"use client";

import { ArrowUpRight, CheckCircle2, Loader2, MessageCircle } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";

import type { BookingInput } from "@/lib/booking-types";
import { buildBookingWhatsappMessage, createWhatsappUrl } from "@/lib/whatsapp";

type BookingFormProps = {
  services: string[];
  selectedService: string;
  whatsappNumber: string;
};

type FormState = BookingInput;

const emptyForm: FormState = {
  name: "",
  phone: "",
  service: "",
  date: "",
  time: "",
  notes: "",
};

export function BookingForm({ services, selectedService, whatsappNumber }: BookingFormProps) {
  const [form, setForm] = useState<FormState>(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successUrl, setSuccessUrl] = useState("");

  useEffect(() => {
    if (selectedService) {
      setForm((current) => ({ ...current, service: selectedService }));
    }
  }, [selectedService]);

  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);

  function updateField(field: keyof FormState, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setError("");
    setSuccessUrl("");

    try {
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
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Erro inesperado ao enviar.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="glass-panel grid gap-4 rounded-lg p-5 sm:p-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-copper">Marcação</p>
        <h2 className="mt-2 text-2xl font-semibold text-white">Escolhe o horário e fala direto com o JN.</h2>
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

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 text-sm text-white/80">
          Data desejada
          <input
            className="field px-4 py-3"
            required
            min={today}
            type="date"
            value={form.date}
            onChange={(event) => updateField("date", event.target.value)}
          />
        </label>
        <label className="grid gap-2 text-sm text-white/80">
          Horário desejado
          <input
            className="field px-4 py-3"
            required
            type="time"
            value={form.time}
            onChange={(event) => updateField("time", event.target.value)}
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
        disabled={isSubmitting}
        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-copper px-5 py-3 text-sm font-bold text-ink transition hover:bg-[#B8ADFF] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <MessageCircle className="size-4" aria-hidden />}
        Enviar pedido de marcação
      </button>
    </form>
  );
}
