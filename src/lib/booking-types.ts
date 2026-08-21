export const BOOKING_STATUSES = ["Novo", "Confirmado", "Concluído", "Cancelado"] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const BOOKING_TIME_SLOTS = [
  "10:00",
  "10:30",
  "11:00",
  "11:30",
  "13:00",
  "13:30",
  "14:00",
  "14:30",
  "15:00",
  "15:30",
  "16:00",
  "16:30",
  "17:00",
  "17:30",
] as const;

export type BookingTimeSlot = (typeof BOOKING_TIME_SLOTS)[number];

export const BOOKING_OPEN_MINUTES = 10 * 60;
export const BOOKING_LUNCH_START_MINUTES = 12 * 60;
export const BOOKING_LUNCH_END_MINUTES = 13 * 60;
export const BOOKING_CLOSE_MINUTES = 18 * 60;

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
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function getServiceDurationMinutes(service: string) {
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

export function bookingTimeToMinutes(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

export function bookingMinutesToTime(minutes: number) {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export type BookingAvailabilitySlot = {
  time: BookingTimeSlot;
  occupied: boolean;
  available: boolean;
};

export type Booking = {
  id: string;
  name: string;
  phone: string;
  service: string;
  date: string;
  time: string;
  notes: string;
  status: BookingStatus;
  createdAt: string;
  updatedAt: string;
};

export type BookingInput = {
  name: string;
  phone: string;
  service: string;
  date: string;
  time: string;
  notes?: string;
};
