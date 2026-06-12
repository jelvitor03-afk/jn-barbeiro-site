export const BOOKING_STATUSES = ["Novo", "Confirmado", "Concluído", "Cancelado"] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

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
