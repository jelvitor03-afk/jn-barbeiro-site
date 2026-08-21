import { randomUUID } from "crypto";
import { mkdir, readFile, rename, writeFile } from "fs/promises";
import path from "path";

import {
  BOOKING_STATUSES,
  BOOKING_TIME_SLOTS,
  type Booking,
  type BookingAvailabilitySlot,
  type BookingInput,
  type BookingStatus,
  type BookingTimeSlot,
} from "@/lib/booking-types";
import { getSiteConfig } from "@/lib/site-config";
import { getSupabaseAdmin } from "@/lib/supabase-server";

type BookingFilters = {
  status?: string | null;
  date?: string | null;
  search?: string | null;
};

type SupabaseBookingRow = {
  id: string;
  name: string;
  phone: string;
  service: string;
  booking_date: string;
  booking_time: string;
  notes: string | null;
  status: BookingStatus;
  created_at: string;
  updated_at: string;
};

const SLOT_TAKEN_MESSAGE = "Este horário acabou de ser preenchido. Escolha outro horário.";
const DATE_CLOSED_MESSAGE = "Agenda indisponível para esta data.";
const DATE_CLOSED_PUBLIC_MESSAGE = "Agenda indisponível nesta data.";
const TIME_UNAVAILABLE_MESSAGE = "Este horário não está disponível.";
const BUSINESS_OPEN_MINUTES = 10 * 60;
const BUSINESS_CLOSE_MINUTES = 18 * 60;
const LUNCH_START_MINUTES = 12 * 60;
const LUNCH_END_MINUTES = 13 * 60;

const SERVICE_DURATION_MINUTES: Record<string, number> = {
  "corte masculino": 30,
  barba: 30,
  "corte + barba": 60,
  sobrancelha: 15,
  acabamento: 20,
  "pacote / combo": 60,
  combo: 60,
};

function normalizeServiceName(value: string) {
  return sanitizeText(value, 120)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function getServiceDurationMinutes(service: string) {
  const normalized = normalizeServiceName(service);

  if (SERVICE_DURATION_MINUTES[normalized]) {
    return SERVICE_DURATION_MINUTES[normalized];
  }

  if (normalized.includes("corte") && normalized.includes("barba")) return 60;
  if (normalized.includes("combo") || normalized.includes("pacote")) return 60;
  if (normalized.includes("barba") || normalized.includes("corte")) return 30;
  if (normalized.includes("sobrancelha")) return 15;
  if (normalized.includes("acabamento")) return 20;
  return 30;
}

function timeToMinutes(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

function overlaps(startA: number, endA: number, startB: number, endB: number) {
  return startA < endB && startB < endA;
}

function fitsWithinBusinessHours(start: number, end: number) {
  return start >= BUSINESS_OPEN_MINUTES && end <= BUSINESS_CLOSE_MINUTES;
}

function crossesLunch(start: number, end: number) {
  return overlaps(start, end, LUNCH_START_MINUTES, LUNCH_END_MINUTES);
}

async function isDateUnavailable(date: string) {
  if (isSunday(date)) {
    return true;
  }

  const config = await getSiteConfig();
  return (config.settings.closedDates ?? []).includes(date);
}

let createBookingQueue = Promise.resolve();

function getDataFilePath() {
  const configured = process.env.BOOKINGS_DATA_FILE?.trim();
  return configured ? path.resolve(process.cwd(), configured) : path.join(process.cwd(), "data", "bookings.json");
}

function sanitizeText(value: unknown, maxLength = 500) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function parseDateParts(date: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);

  if (!match) {
    return null;
  }

  const [, year, month, day] = match;
  return new Date(Number(year), Number(month) - 1, Number(day));
}

function isSunday(date: string) {
  const parsed = parseDateParts(date);
  return parsed ? parsed.getDay() === 0 : false;
}

function isBookingTimeSlot(value: string): value is BookingTimeSlot {
  return BOOKING_TIME_SLOTS.includes(value as BookingTimeSlot);
}

function isOccupiedStatus(status: BookingStatus) {
  return status !== "Cancelado";
}

function assertBookingInput(input: BookingInput) {
  const required: Array<keyof BookingInput> = ["name", "phone", "service", "date", "time"];

  for (const key of required) {
    if (!sanitizeText(input[key], 120)) {
      throw new Error(`Campo obrigatório em falta: ${key}`);
    }
  }

  const date = sanitizeText(input.date, 30);
  const time = sanitizeText(input.time, 30);

  if (!parseDateParts(date)) {
    throw new Error("Data inválida.");
  }

  if (!isBookingTimeSlot(time)) {
    throw new Error("Horário inválido. Escolha um horário disponível da agenda.");
  }
}

function isBookingStatus(value: string): value is BookingStatus {
  return BOOKING_STATUSES.includes(value as BookingStatus);
}

async function ensureStore() {
  const dataFile = getDataFilePath();
  await mkdir(path.dirname(dataFile), { recursive: true });

  try {
    await readFile(dataFile, "utf8");
  } catch {
    await writeFile(dataFile, "[]\n", "utf8");
  }
}

async function writeBookings(bookings: Booking[]) {
  const dataFile = getDataFilePath();
  const tempFile = `${dataFile}.tmp`;
  await writeFile(tempFile, `${JSON.stringify(bookings, null, 2)}\n`, "utf8");
  await rename(tempFile, dataFile);
}

function fromSupabaseRow(row: SupabaseBookingRow): Booking {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    service: row.service,
    date: row.booking_date,
    time: row.booking_time,
    notes: row.notes ?? "",
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toSupabaseInsert(booking: Booking) {
  return {
    id: booking.id,
    name: booking.name,
    phone: booking.phone,
    service: booking.service,
    booking_date: booking.date,
    booking_time: booking.time,
    notes: booking.notes,
    status: booking.status,
    created_at: booking.createdAt,
    updated_at: booking.updatedAt,
  };
}

async function listOccupiedIntervals(date: string) {
  const normalizedDate = sanitizeText(date, 30);

  if (!parseDateParts(normalizedDate)) {
    throw new Error("Data invalida.");
  }

  const bookings = await listBookings();

  return bookings
    .filter((booking) => booking.date === normalizedDate && isOccupiedStatus(booking.status))
    .map((booking) => {
      const start = timeToMinutes(booking.time);
      return {
        start,
        end: start + getServiceDurationMinutes(booking.service),
        time: booking.time,
      };
    });
}

export async function listOccupiedTimes(date: string) {
  const intervals = await listOccupiedIntervals(date);
  const blocked = new Set<string>();

  for (const time of BOOKING_TIME_SLOTS) {
    const slotStart = timeToMinutes(time);

    if (intervals.some((interval) => slotStart >= interval.start && slotStart < interval.end)) {
      blocked.add(time);
    }
  }

  return Array.from(blocked);
}

export async function getBookingAvailability(date: string, service = "") {
  const normalizedDate = sanitizeText(date, 30);
  const serviceDuration = getServiceDurationMinutes(service);
  const dateUnavailable = await isDateUnavailable(normalizedDate);
  const intervals = await listOccupiedIntervals(normalizedDate);
  const slots: BookingAvailabilitySlot[] = BOOKING_TIME_SLOTS.map((time) => {
    const slotStart = timeToMinutes(time);
    const slotEnd = slotStart + serviceDuration;
    const insideExistingBooking = intervals.some((interval) => slotStart >= interval.start && slotStart < interval.end);
    const collidesWithService = intervals.some((interval) => overlaps(slotStart, slotEnd, interval.start, interval.end));
    const available =
      !dateUnavailable &&
      fitsWithinBusinessHours(slotStart, slotEnd) &&
      !crossesLunch(slotStart, slotEnd) &&
      !collidesWithService;

    return {
      time,
      occupied: insideExistingBooking,
      available,
    };
  });

  return {
    date: normalizedDate,
    service,
    serviceDurationMinutes: serviceDuration,
    isClosed: dateUnavailable,
    message: dateUnavailable ? DATE_CLOSED_PUBLIC_MESSAGE : undefined,
    slots,
    occupiedTimes: slots.filter((slot) => slot.occupied).map((slot) => slot.time),
    availableTimes: slots.filter((slot) => slot.available).map((slot) => slot.time),
  };
}

async function assertSlotAvailable(date: string, time: string, service: string) {
  if (await isDateUnavailable(date)) {
    throw new Error(DATE_CLOSED_MESSAGE);
  }

  const serviceDuration = getServiceDurationMinutes(service);
  const start = timeToMinutes(time);
  const end = start + serviceDuration;

  if (!fitsWithinBusinessHours(start, end) || crossesLunch(start, end)) {
    throw new Error(TIME_UNAVAILABLE_MESSAGE);
  }

  const intervals = await listOccupiedIntervals(date);

  if (intervals.some((interval) => overlaps(start, end, interval.start, interval.end))) {
    throw new Error(SLOT_TAKEN_MESSAGE);
  }
}

export async function listBookings() {
  const supabase = getSupabaseAdmin();

  if (supabase) {
    const { data, error } = await supabase
      .from("bookings")
      .select("*")
      .order("booking_date", { ascending: true })
      .order("booking_time", { ascending: true })
      .order("created_at", { ascending: true });

    if (error) {
      throw new Error(`Erro ao ler marcações no Supabase: ${error.message}`);
    }

    return ((data ?? []) as SupabaseBookingRow[]).map(fromSupabaseRow);
  }

  await ensureStore();
  const raw = await readFile(getDataFilePath(), "utf8");
  const parsed = JSON.parse(raw) as Booking[];

  if (!Array.isArray(parsed)) {
    throw new Error("Ficheiro de marcações inválido.");
  }

  return parsed.sort((a, b) => {
    const dateOrder = a.date.localeCompare(b.date);
    if (dateOrder !== 0) return dateOrder;

    const timeOrder = a.time.localeCompare(b.time);
    if (timeOrder !== 0) return timeOrder;

    return a.createdAt.localeCompare(b.createdAt);
  });
}

export async function createBooking(input: BookingInput) {
  const run = async () => {
    assertBookingInput(input);

    const now = new Date().toISOString();
    const booking: Booking = {
      id: randomUUID(),
      name: sanitizeText(input.name, 120),
      phone: sanitizeText(input.phone, 80),
      service: sanitizeText(input.service, 120),
      date: sanitizeText(input.date, 30),
      time: sanitizeText(input.time, 30),
      notes: sanitizeText(input.notes, 500),
      status: "Novo",
      createdAt: now,
      updatedAt: now,
    };

    await assertSlotAvailable(booking.date, booking.time, booking.service);

    const supabase = getSupabaseAdmin();

    if (supabase) {
      const { data, error } = await supabase
        .from("bookings")
        .insert(toSupabaseInsert(booking))
        .select("*")
        .single();

      if (error) {
        if (error.code === "23505" || String(error.message).toLowerCase().includes("duplicate")) {
          throw new Error(SLOT_TAKEN_MESSAGE);
        }

        throw new Error(`Erro ao guardar marcação no Supabase: ${error.message}`);
      }

      return fromSupabaseRow(data as SupabaseBookingRow);
    }

    const bookings = await listBookings();
    bookings.unshift(booking);
    await writeBookings(bookings);

    return booking;
  };

  const currentRun = createBookingQueue.then(run, run);
  createBookingQueue = currentRun.then(
    () => undefined,
    () => undefined,
  );

  return currentRun;
}

export async function updateBookingStatus(id: string, status: string) {
  if (!isBookingStatus(status)) {
    throw new Error("Estado inválido.");
  }

  const supabase = getSupabaseAdmin();

  if (supabase) {
    const { data, error } = await supabase
      .from("bookings")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (error) {
      throw new Error(`Erro ao atualizar marcação no Supabase: ${error.message}`);
    }

    return data ? fromSupabaseRow(data as SupabaseBookingRow) : null;
  }

  const bookings = await listBookings();
  const index = bookings.findIndex((booking) => booking.id === id);

  if (index === -1) {
    return null;
  }

  bookings[index] = {
    ...bookings[index],
    status,
    updatedAt: new Date().toISOString(),
  };

  await writeBookings(bookings);
  return bookings[index];
}

export async function deleteBooking(id: string) {
  const supabase = getSupabaseAdmin();

  if (supabase) {
    const { error } = await supabase.from("bookings").delete().eq("id", id);

    if (error) {
      throw new Error(`Erro ao excluir marcação no Supabase: ${error.message}`);
    }

    return true;
  }

  const bookings = await listBookings();
  const nextBookings = bookings.filter((booking) => booking.id !== id);

  if (nextBookings.length === bookings.length) {
    return false;
  }

  await writeBookings(nextBookings);
  return true;
}

export function filterBookings(bookings: Booking[], filters: BookingFilters) {
  const status = filters.status?.trim();
  const date = filters.date?.trim();
  const search = filters.search?.trim().toLowerCase();

  return bookings.filter((booking) => {
    const matchesStatus = !status || status === "Todos" || booking.status === status;
    const matchesDate = !date || booking.date === date;
    const matchesSearch =
      !search ||
      booking.name.toLowerCase().includes(search) ||
      booking.phone.toLowerCase().includes(search) ||
      booking.service.toLowerCase().includes(search);

    return matchesStatus && matchesDate && matchesSearch;
  });
}

function csvValue(value: string) {
  return `"${value.replace(/"/g, '""')}"`;
}

export function bookingsToCsv(bookings: Booking[]) {
  const headers = ["Nome", "WhatsApp", "Serviço", "Data", "Horário", "Observações", "Status", "Criado em"];
  const rows = bookings.map((booking) => [
    booking.name,
    booking.phone,
    booking.service,
    booking.date,
    booking.time,
    booking.notes,
    booking.status,
    booking.createdAt,
  ]);

  return [headers, ...rows].map((row) => row.map(csvValue).join(",")).join("\n");
}
