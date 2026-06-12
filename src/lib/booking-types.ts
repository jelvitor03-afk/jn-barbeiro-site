export const BOOKING_STATUSES = ["Novo", "Confirmado", "Concluído", "Cancelado"] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const BOOKING_TIME_SLOTS = [
  "09:00",
  "09:30",
  "10:00",
  "10:30",
  "11:00",
  "11:30",
  "14:00",
  "14:30",
  "15:00",
  "15:30",
  "16:00",
  "16:30",
  "17:00",
  "17:30",
  "18:00",
  "18:30",
] as const;

export type BookingTimeSlot = (typeof BOOKING_TIME_SLOTS)[number];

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
