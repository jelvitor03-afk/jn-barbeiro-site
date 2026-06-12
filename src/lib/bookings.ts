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

  if (isSunday(date)) {
    throw new Error("Domingo não está disponível para marcações.");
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

export async function listOccupiedTimes(date: string) {
  const normalizedDate = sanitizeText(date, 30);

  if (!parseDateParts(normalizedDate)) {
    throw new Error("Data inválida.");
  }

  const supabase = getSupabaseAdmin();

  if (supabase) {
    const { data, error } = await supabase
      .from("bookings")
      .select("booking_time, status")
      .eq("booking_date", normalizedDate);

    if (error) {
      throw new Error(`Erro ao ler disponibilidade no Supabase: ${error.message}`);
    }

    return Array.from(
      new Set(
        ((data ?? []) as Array<{ booking_time: string; status: BookingStatus }>)
          .filter((booking) => isOccupiedStatus(booking.status))
          .map((booking) => booking.booking_time),
      ),
    );
  }

  const bookings = await listBookings();

  return Array.from(
    new Set(
      bookings
        .filter((booking) => booking.date === normalizedDate && isOccupiedStatus(booking.status))
        .map((booking) => booking.time),
    ),
  );
}

export async function getBookingAvailability(date: string) {
  const normalizedDate = sanitizeText(date, 30);
  const occupiedTimes = await listOccupiedTimes(normalizedDate);
  const occupied = new Set(occupiedTimes);
  const slots: BookingAvailabilitySlot[] = BOOKING_TIME_SLOTS.map((time) => ({
    time,
    occupied: occupied.has(time),
    available: !occupied.has(time) && !isSunday(normalizedDate),
  }));

  return {
    date: normalizedDate,
    slots,
    occupiedTimes,
    availableTimes: slots.filter((slot) => slot.available).map((slot) => slot.time),
  };
}

async function assertSlotAvailable(date: string, time: string) {
  const occupiedTimes = await listOccupiedTimes(date);

  if (occupiedTimes.includes(time)) {
    throw new Error(SLOT_TAKEN_MESSAGE);
  }
}

export async function listBookings() {
  const supabase = getSupabaseAdmin();

  if (supabase) {
    const { data, error } = await supabase
      .from("bookings")
      .select("*")
      .order("created_at", { ascending: false });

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

  return parsed.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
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

    await assertSlotAvailable(booking.date, booking.time);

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
