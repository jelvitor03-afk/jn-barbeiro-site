export type BookingMessagePayload = {
  name?: string;
  service?: string;
  promotion?: string;
  date?: string;
  time?: string;
  notes?: string;
};

export function normalizeWhatsappNumber(value?: string) {
  return String(value ?? "").replace(/\D/g, "");
}

export function buildBookingWhatsappMessage(payload: BookingMessagePayload) {
  const lines = [
    "Olá JR, quero marcar um horário.",
    payload.name ? `Nome: ${payload.name}` : null,
    payload.service ? `Serviço: ${payload.service}` : null,
    payload.promotion ? `Promoção/Pacote: ${payload.promotion}` : null,
    payload.date ? `Data: ${payload.date}` : null,
    payload.time ? `Horário: ${payload.time}` : null,
    payload.notes ? `Observação: ${payload.notes}` : "Observação: Sem observações",
  ].filter(Boolean);

  return lines.join("\n");
}

export function createWhatsappUrl(phoneNumber: string | undefined, message: string) {
  const number = normalizeWhatsappNumber(phoneNumber);
  const text = encodeURIComponent(message);
  return number ? `https://wa.me/${number}?text=${text}` : `https://wa.me/?text=${text}`;
}

export function createDirectWhatsappUrl(phoneNumber: string | undefined) {
  const number = normalizeWhatsappNumber(phoneNumber);
  return number ? `https://wa.me/${number}` : "#";
}
