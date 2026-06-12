"use client";

import { ArrowUpRight, CheckCircle2, Loader2, MessageCircle } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";

import { BOOKING_TIME_SLOTS, type BookingAvailabilitySlot, type BookingInput } from "@/lib/booking-types";
import { buildBookingWhatsappMessage, createWhatsappUrl } from "@/lib/whatsapp";

type BookingFormProps = {
  services: string[];
  selectedService: string;
  whatsappNumber: string;
};

type FormState = BookingInput;

type DateOption = {
  date: string;
  weekday: string;
  day: string;
  month: string;
  isSunday: boolean;
};

type AvailabilityResponse = {
  slots?: BookingAvailabilitySlot[];
  error?: string;
};

const weekdays = ["dom.", "seg.", "ter.", "qua.", "qui.", "sex.", "sáb."];
const months = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];

function formatDateValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function buildDateOptions() {
  return Array.from({ length: 14 }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() + index);

    return {
      date: formatDateValue(date),
      weekday: weekdays[date.getDay()],
      day: String(date.getDate()).padStart(2, "0"),
      month: months[date.getMonth()],
      isSunday: date.getDay() === 0,
    };
  });
}

function defaultDate(options: DateOption[]) {
  return options.find((option) => !option.isSunday)?.date ?? options[0]?.date ?? "";
}

function emptyForm(service: string, date: string): FormState {
  return {
    name: "",
    phone: "",
    service,
    date,
    time: "",
    notes: "",
  };
}

export function BookingForm({ services, selectedService, whatsappNumber }: BookingFormProps) {
  const dateOptions = useMemo(() => buildDateOptions(), []);
  const firstDate = useMemo(() => defaultDate(dateOptions), [dateOptions]);
  const [form, setForm] = useState<FormState>(() => emptyForm(selectedService || services[0] || "", firstDate));
  const [slots, setSlots] = useState<BookingAvailabilitySlot[]>(
    BOOKING_TIME_SLOTS.map((time) => ({ time, occupied: false, available: true })),
  );
  const [isLoadingAvailability, setIsLoadingAvailability] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successUrl, setSuccessUrl] = useState("");

  useEffect(() => {
    if (selectedService) {
      setForm((current) => ({ ...current, service: selectedService }));
    }
  }, [selectedService]);

  async function loadAvailability(date: string, signal?: AbortSignal) {
    setIsLoadingAvailability(true);

    try {
      const response = await fetch(`/api/bookings?availability=1&date=${encodeURIComponent(date)}`, { signal });
      const payload = (await response.json()) as AvailabilityResponse;

      if (!response.ok) {
        throw new Error(payload.error ?? "Não foi possível consultar a disponibilidade.");
      }

      const nextSlots = payload.slots ?? [];
      setSlots(nextSlots);
      setForm((current) => {
        const selectedSlot = nextSlots.find((slot) => slot.time === current.time);
        return selectedSlot?.available ? current : { ...current, time: "" };
      });
    } catch (requestError) {
      if (requestError instanceof DOMException && requestError.name === "AbortError") {
        return;
      }

      setError(requestError instanceof Error ? requestError.message : "Erro ao consultar horários.");
    } finally {
      setIsLoadingAvailability(false);
    }
  }

  useEffect(() => {
    if (!form.date) {
      return;
    }

    const controller = new AbortController();
    void loadAvailability(form.date, controller.signal);

    return () => controller.abort();
  }, [form.date]);

  function updateField(field: keyof FormState, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setError("");
    setSuccessUrl("");
  }

  function selectDate(option: DateOption) {
    if (option.isSunday) {
      return;
    }

    setForm((current) => ({ ...current, date: option.date, time: "" }));
    setError("");
    setSuccessUrl("");
  }

  function selectTime(slot: BookingAvailabilitySlot) {
    if (!slot.available) {
      return;
    }

    updateField("time", slot.time);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setError("");
    setSuccessUrl("");

    try {
      const selectedSlot = slots.find((slot) => slot.time === form.time);
      const isOfficialTime = BOOKING_TIME_SLOTS.includes(form.time as (typeof BOOKING_TIME_SLOTS)[number]);

      if (!isOfficialTime || !selectedSlot?.available) {
        throw new Error("Escolha um horário disponível da agenda.");
      }

      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const payload = (await response.json()) as { error?: string };

      if (!response.ok) {
        throw new Error(payload.error ?? "Não foi possível guardar a marcação.");
      }

      const message = buildBookingWhatsappMessage({
        name: form.name,
        service: form.service,
        date: form.date,
        time: form.time,
        notes: form.notes,
      });
      setSuccessUrl(createWhatsappUrl(whatsappNumber, message));
      await loadAvailability(form.date);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Erro inesperado ao enviar.");

      if (requestError instanceof Error && requestError.message.includes("horário acabou de ser preenchido")) {
        await loadAvailability(form.date);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  const selectedDateIsSunday = dateOptions.find((option) => option.date === form.date)?.isSunday ?? false;
  const hasAvailableSlots = slots.some((slot) => slot.available);

  return (
    <form onSubmit={handleSubmit} className="glass-panel grid gap-5 rounded-lg p-5 sm:p-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-copper">Marcação</p>
        <h2 className="mt-2 text-2xl font-semibold text-white">Escolhe o serviço, data e horário disponível.</h2>
      </div>

      <label className="grid gap-2 text-sm text-white/80">
        Serviço desejado
        <select
          className="field px-4 py-3"
          required
          value={form.service}
          onChange={(event) => updateField("service", event.target.value)}
        >
          <option value="">Escolher serviço</option>
          {services.map((service) => (
            <option key={service} value={service}>
              {service}
            </option>
          ))}
        </select>
      </label>

      <div className="grid gap-3">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-white">Data</p>
          <span className="text-xs text-white/50">Próximos 14 dias</span>
        </div>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {dateOptions.map((option) => {
            const isSelected = form.date === option.date;

            return (
              <button
                key={option.date}
                type="button"
                onClick={() => selectDate(option)}
                disabled={option.isSunday}
                className={`grid min-w-[76px] gap-1 rounded-lg border px-3 py-3 text-center transition ${
                  isSelected
                    ? "border-copper bg-copper/20 text-white shadow-[0_14px_34px_rgba(109,93,246,0.2)]"
                    : "border-white/10 bg-white/[0.045] text-white/72 hover:border-copper/45 hover:bg-white/[0.075]"
                } ${option.isSunday ? "cursor-not-allowed opacity-40 hover:border-white/10 hover:bg-white/[0.045]" : ""}`}
                aria-pressed={isSelected}
              >
                <span className="text-xs font-semibold uppercase">{option.weekday}</span>
                <span className="text-2xl font-black leading-none">{option.day}</span>
                <span className="text-xs uppercase">{option.month}</span>
                {option.isSunday ? <span className="text-[10px] font-semibold text-red-100">Fechado</span> : null}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-3">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-white">Horário</p>
          {isLoadingAvailability ? <span className="text-xs text-white/50">A verificar...</span> : null}
        </div>
        {selectedDateIsSunday ? (
          <p className="rounded-md border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-100">
            Domingo não está disponível para marcações.
          </p>
        ) : null}
        {!selectedDateIsSunday && !isLoadingAvailability && !hasAvailableSlots ? (
          <p className="rounded-md border border-copper/25 bg-copper/10 p-3 text-sm text-white">
            Não há horários disponíveis nesta data.
          </p>
        ) : null}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {slots.map((slot) => (
            <button
              key={slot.time}
              type="button"
              disabled={!slot.available}
              onClick={() => selectTime(slot)}
              className={`min-h-12 rounded-md border px-3 py-2 text-sm font-bold transition ${
                form.time === slot.time
                  ? "border-copper bg-copper text-ink"
                  : slot.available
                    ? "border-white/12 bg-white/[0.06] text-white hover:border-copper/45 hover:bg-copper/12"
                    : "cursor-not-allowed border-white/8 bg-white/[0.025] text-white/34"
              }`}
            >
              <span>{slot.time}</span>
              {slot.occupied ? <span className="mt-1 block text-[10px] uppercase tracking-[0.12em] text-red-100/80">Ocupado</span> : null}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 text-sm text-white/80">
          Nome
          <input
            className="field px-4 py-3"
            required
            autoComplete="name"
            value={form.name}
            onChange={(event) => updateField("name", event.target.value)}
            placeholder="O teu nome"
          />
        </label>
        <label className="grid gap-2 text-sm text-white/80">
          Telefone/WhatsApp
          <input
            className="field px-4 py-3"
            required
            inputMode="tel"
            autoComplete="tel"
            value={form.phone}
            onChange={(event) => updateField("phone", event.target.value)}
            placeholder="+351 900 000 000"
          />
        </label>
      </div>

      <label className="grid gap-2 text-sm text-white/80">
        Observações
        <textarea
          className="field min-h-28 resize-y px-4 py-3"
          value={form.notes}
          onChange={(event) => updateField("notes", event.target.value)}
          placeholder="Ex.: preferência de horário, tipo de degradê, barba..."
        />
      </label>

      {error ? <p className="rounded-md border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-100">{error}</p> : null}

      {successUrl ? (
        <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-50">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-300" aria-hidden />
            <div>
              <p className="font-semibold">Marcação guardada no painel.</p>
              <p className="mt-1 text-emerald-50/80">Agora abre o WhatsApp para confirmar diretamente com o JN.</p>
            </div>
          </div>
          <a
            href={successUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-md bg-emerald-500 px-4 py-3 text-sm font-bold text-emerald-950 transition hover:bg-emerald-400 sm:w-auto"
          >
            Abrir WhatsApp
            <ArrowUpRight className="size-4" aria-hidden />
          </a>
        </div>
      ) : null}

      <button
        type="submit"
        disabled={isSubmitting || isLoadingAvailability}
        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-copper px-5 py-3 text-sm font-bold text-ink transition hover:bg-[#B8ADFF] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <MessageCircle className="size-4" aria-hidden />}
        Enviar pedido de marcação
      </button>
    </form>
  );
}
