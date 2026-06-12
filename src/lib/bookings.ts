import { randomUUID } from "crypto";
import { mkdir, readFile, rename, writeFile } from "fs/promises";
import path from "path";

import { BOOKING_STATUSES, type Booking, type BookingInput, type BookingStatus } from "@/lib/booking-types";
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

function assertBookingInput(input: BookingInput) {
  const required: Array<keyof BookingInput> = ["name", "phone", "service", "date", "time"];

  for (const key of required) {
    if (!sanitizeText(input[key], 120)) {
      throw new Error(`Campo obrigatório em falta: ${key}`);
    }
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

  const supabase = getSupabaseAdmin();

  if (supabase) {
    const { data, error } = await supabase
      .from("bookings")
      .insert(toSupabaseInsert(booking))
      .select("*")
      .single();

    if (error) {
      throw new Error(`Erro ao guardar marcação no Supabase: ${error.message}`);
    }

    return fromSupabaseRow(data as SupabaseBookingRow);
  }

  const bookings = await listBookings();
  bookings.unshift(booking);
  await writeBookings(bookings);

  return booking;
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
