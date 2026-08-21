"use client";

import { ArrowUpRight, CheckCircle2, Loader2, MessageCircle } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";

import {
  BOOKING_TIME_SLOTS,
  bookingMinutesToTime,
  bookingTimeToMinutes,
  getServiceDurationMinutes,
  type BookingAvailabilitySlot,
  type BookingInput,
} from "@/lib/booking-types";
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
  message?: string;
  isClosed?: boolean;
  error?: string;
};

type ServiceOption = {
  id: string;
  label: string;
  minutes: number;
};

const FALLBACK_SERVICE_OPTIONS: ServiceOption[] = [
  { id: "Corte Masculino", label: "Corte Masculino", minutes: 30 },
  { id: "Barba", label: "Barba", minutes: 30 },
  { id: "Corte + Barba", label: "Corte + Barba", minutes: 60 },
  { id: "Sobrancelha", label: "Sobrancelha", minutes: 15 },
  { id: "Acabamento", label: "Acabamento", minutes: 20 },
  { id: "Pacote / Combo", label: "Pacote / Combo", minutes: 60 },
];

const weekdays = ["dom.", "seg.", "ter.", "qua.", "qui.", "sex.", "sab."];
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

function buildServiceOptions(services: string[]) {
  const uniqueServices = Array.from(new Set(services.map((service) => service.trim()).filter(Boolean)));

  if (uniqueServices.length) {
    return uniqueServices.map((service) => ({
      id: service,
      label: service,
      minutes: getServiceDurationMinutes(service),
    }));
  }

  return FALLBACK_SERVICE_OPTIONS;
}

function normalizeService(value: string, fallback: string, serviceOptions: ServiceOption[]) {
  if (serviceOptions.some((service) => service.id === value)) {
    return value;
  }

  if (serviceOptions.some((service) => service.id === fallback)) {
    return fallback;
  }

  return serviceOptions[0]?.id ?? FALLBACK_SERVICE_OPTIONS[0].id;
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
  const serviceOptions = useMemo(() => buildServiceOptions(services), [services]);
  const defaultService = normalizeService(selectedService || services[0] || "", serviceOptions[0]?.id ?? FALLBACK_SERVICE_OPTIONS[0].id, serviceOptions);
  const [form, setForm] = useState<FormState>(() => emptyForm(defaultService, firstDate));
  const [slots, setSlots] = useState<BookingAvailabilitySlot[]>(
    BOOKING_TIME_SLOTS.map((time) => ({ time, occupied: false, available: true })),
  );
  const [isLoadingAvailability, setIsLoadingAvailability] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [availabilityMessage, setAvailabilityMessage] = useState("");
  const [successUrl, setSuccessUrl] = useState("");

  useEffect(() => {
    if (selectedService) {
      const nextService = normalizeService(selectedService, serviceOptions[0]?.id ?? FALLBACK_SERVICE_OPTIONS[0].id, serviceOptions);
      setForm((current) => (current.service === nextService ? current : { ...current, service: nextService, time: "" }));
    }
  }, [selectedService, serviceOptions]);

  async function loadAvailability(date: string, service: string, signal?: AbortSignal) {
    setIsLoadingAvailability(true);

    try {
      const params = new URLSearchParams({ availability: "1", date, service });
      const response = await fetch(`/api/bookings?${params.toString()}`, { signal });
      const payload = (await response.json()) as AvailabilityResponse;

      if (!response.ok) {
        throw new Error(payload.error ?? "Nao foi possivel consultar a disponibilidade.");
      }

      const nextSlots = payload.slots ?? [];
      setSlots(nextSlots);
      setAvailabilityMessage(payload.message ?? "");
      setForm((current) => {
        const selectedSlot = nextSlots.find((slot) => slot.time === current.time);
        return selectedSlot?.available ? current : { ...current, time: "" };
      });
    } catch (requestError) {
      if (requestError instanceof DOMException && requestError.name === "AbortError") {
        return;
      }

      setError(requestError instanceof Error ? requestError.message : "Erro ao consultar horarios.");
      setAvailabilityMessage("");
    } finally {
      setIsLoadingAvailability(false);
    }
  }

  useEffect(() => {
    if (!form.date || !form.service) {
      return;
    }

    const controller = new AbortController();
    void loadAvailability(form.date, form.service, controller.signal);

    return () => controller.abort();
  }, [form.date, form.service]);

  function updateField(field: keyof FormState, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setError("");
    setSuccessUrl("");
  }

  function selectService(value: string) {
    const nextService = normalizeService(value, serviceOptions[0]?.id ?? FALLBACK_SERVICE_OPTIONS[0].id, serviceOptions);
    setForm((current) => ({ ...current, service: nextService, time: "" }));
    setError("");
    setAvailabilityMessage("");
    setSuccessUrl("");
  }

  function selectDate(option: DateOption) {
    if (option.isSunday) {
      return;
    }

    setForm((current) => ({ ...current, date: option.date, time: "" }));
    setError("");
    setAvailabilityMessage("");
    setSuccessUrl("");
  }

  function getServiceById(id: string) {
    return serviceOptions.find((service) => service.id === id) ?? serviceOptions[0] ?? FALLBACK_SERVICE_OPTIONS[0];
  }

  const selectedServiceOption = getServiceById(form.service);
  const availableTimeOptions = slots.filter((slot) => slot.available);
  const selectedDateIsSunday = dateOptions.find((option) => option.date === form.date)?.isSunday ?? false;
  const hasAvailableSlots = availableTimeOptions.length > 0;
  const selectedTimeIsAvailable = availableTimeOptions.some((slot) => slot.time === form.time);
  const dateUnavailableMessage = selectedDateIsSunday ? "Agenda indisponível nesta data." : availabilityMessage;
  const selectedEndTime = form.time
    ? bookingMinutesToTime(bookingTimeToMinutes(form.time) + selectedServiceOption.minutes)
    : "";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setError("");
    setSuccessUrl("");

    try {
      if (!selectedTimeIsAvailable) {
        throw new Error("Escolha um horário disponível da agenda.");
      }

      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const payload = (await response.json()) as { error?: string };

      if (!response.ok) {
        throw new Error(payload.error ?? "Nao foi possivel guardar a marcacao.");
      }

      const message = buildBookingWhatsappMessage({
        name: form.name,
        service: form.service,
        date: form.date,
        time: form.time,
        notes: form.notes,
      });
      setSuccessUrl(createWhatsappUrl(whatsappNumber, message));
      await loadAvailability(form.date, form.service);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Erro inesperado ao enviar.");

      if (
        requestError instanceof Error &&
        (requestError.message.includes("horário acabou de ser preenchido") ||
          requestError.message.includes("horario acabou de ser preenchido"))
      ) {
        await loadAvailability(form.date, form.service);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto grid max-w-3xl gap-5 rounded-[28px] border border-blue-400/20 bg-[#07111f]/95 p-5 shadow-[0_28px_90px_rgba(35,89,255,0.20)] sm:p-7">
      <div className="grid gap-2 text-center sm:text-left">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-300">Marcacao rapida</p>
        <h2 className="text-2xl font-semibold text-white sm:text-3xl">Escolhe servico, data e horario.</h2>
        <p className="text-sm leading-6 text-white/62">
          A agenda mostra apenas horários entre 10:00 e 18:00, sem almoço e sem conflito com outra marcação.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-[1fr_0.72fr]">
        <label className="grid gap-2 text-sm text-white/80">
          Servico desejado
          <select className="field min-h-12 px-4 py-3" value={form.service} onChange={(event) => selectService(event.target.value)}>
            {serviceOptions.map((service) => (
              <option key={service.id} value={service.id}>
                {service.label}
              </option>
            ))}
          </select>
        </label>
        <div className="rounded-2xl border border-blue-300/20 bg-blue-500/10 p-4 text-sm text-white/72">
          <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-blue-200">Duracao</span>
          <strong className="mt-1 block text-2xl text-white">{selectedServiceOption.minutes} min</strong>
          <span className="mt-1 block">
            {selectedEndTime ? `Termina por volta das ${selectedEndTime}.` : "Fim calculado automaticamente."}
          </span>
        </div>
      </div>

      <div className="grid gap-3">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-white">Data</p>
          <span className="text-xs text-white/50">Proximos 14 dias</span>
        </div>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 no-scrollbar">
          {dateOptions.map((option) => {
            const isSelected = form.date === option.date;

            return (
              <button
                key={option.date}
                type="button"
                onClick={() => selectDate(option)}
                disabled={option.isSunday}
                className={`grid min-w-[76px] gap-1 rounded-xl border px-3 py-3 text-center transition ${
                  isSelected
                    ? "border-blue-300 bg-blue-500/25 text-white shadow-[0_16px_40px_rgba(56,116,255,0.24)]"
                    : "border-white/10 bg-white/[0.045] text-white/72 hover:border-blue-300/45 hover:bg-white/[0.075]"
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

      <label className="grid gap-2 text-sm text-white/80">
        Horario disponivel
        <select
          className="field min-h-12 px-4 py-3"
          value={form.time}
          onChange={(event) => updateField("time", event.target.value)}
          disabled={selectedDateIsSunday || isLoadingAvailability || !hasAvailableSlots}
        >
          <option value="">
            {isLoadingAvailability ? "A verificar horários..." : hasAvailableSlots ? "Seleciona um horário" : "Sem horários disponíveis"}
          </option>
          {availableTimeOptions.map((slot) => (
            <option key={slot.time} value={slot.time}>
              {slot.time}
            </option>
          ))}
        </select>
      </label>

      {dateUnavailableMessage ? (
        <p className="rounded-md border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-100">
          {dateUnavailableMessage}
        </p>
      ) : null}
      {!dateUnavailableMessage && !isLoadingAvailability && !hasAvailableSlots ? (
        <p className="rounded-md border border-copper/25 bg-copper/10 p-3 text-sm text-white">
          Não existem horários disponíveis nesta data.
        </p>
      ) : null}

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
        Observacoes
        <textarea
          className="field min-h-24 resize-y px-4 py-3"
          value={form.notes}
          onChange={(event) => updateField("notes", event.target.value)}
          placeholder="Ex.: preferencia de horario, tipo de degrade, barba..."
        />
      </label>

      {error ? <p className="rounded-md border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-100">{error}</p> : null}

      {successUrl ? (
        <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-50">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-300" aria-hidden />
            <div>
              <p className="font-semibold">Marcacao guardada no painel.</p>
              <p className="mt-1 text-emerald-50/80">Agora abre o WhatsApp para confirmar diretamente com a JR Barbearia.</p>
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
        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-blue-500 px-5 py-3 text-sm font-bold text-white shadow-[0_18px_42px_rgba(56,116,255,0.24)] transition hover:bg-blue-400 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <MessageCircle className="size-4" aria-hidden />}
        Enviar pedido de marcacao
      </button>
    </form>
  );
}
