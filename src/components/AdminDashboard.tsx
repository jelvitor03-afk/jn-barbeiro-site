"use client";

import {
  ArrowDown,
  ArrowUp,
  Download,
  ExternalLink,
  ImagePlus,
  Loader2,
  LogOut,
  Plus,
  RefreshCcw,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import { FormEvent, useMemo, useState } from "react";

import {
  BOOKING_STATUSES,
  bookingMinutesToTime,
  bookingTimeToMinutes,
  getServiceDurationMinutes,
  type Booking,
  type BookingStatus,
} from "@/lib/booking-types";
import { createWhatsappUrl, normalizeWhatsappNumber } from "@/lib/whatsapp";
import { GALLERY_CATEGORIES, type GalleryItem, type GeneralSettings, type PublicService, type SiteConfig } from "@/lib/site-config-types";

type AdminDashboardProps = {
  initialBookings: Booking[];
  initialConfig: SiteConfig;
};

type Tab = "bookings" | "services" | "schedule" | "gallery" | "settings";

const tabs: Array<{ id: Tab; label: string }> = [
  { id: "bookings", label: "Marcações" },
  { id: "services", label: "Serviços e preços" },
  { id: "schedule", label: "Agenda" },
  { id: "gallery", label: "Galeria" },
  { id: "settings", label: "Configurações do site" },
];

const emptyService: Omit<PublicService, "id"> = {
  name: "",
  description: "",
  price: "",
  duration: "",
  isActive: true,
  isFeatured: false,
};

const emptyGalleryItem: Omit<GalleryItem, "id" | "order"> = {
  src: "",
  title: "",
  category: "corte",
  isActive: true,
  isHero: false,
  alt: "",
};

function formatDateTime(value: string) {
  if (!value) {
    return "-";
  }

  return new Intl.DateTimeFormat("pt-PT", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

function buildExportUrl(filters: { status: string; date: string; search: string }) {
  const params = new URLSearchParams();

  if (filters.status && filters.status !== "Todos") {
    params.set("status", filters.status);
  }

  if (filters.date) {
    params.set("date", filters.date);
  }

  if (filters.search) {
    params.set("search", filters.search);
  }

  const query = params.toString();
  return query ? `/api/bookings/export?${query}` : "/api/bookings/export";
}

async function readJson<T>(response: Response) {
  const payload = (await response.json().catch(() => ({}))) as T & { error?: string };

  if (!response.ok) {
    throw new Error(payload.error ?? "Pedido falhou.");
  }

  return payload;
}

function AdminField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="grid gap-2 text-sm text-white/76">
      {label}
      {children}
    </label>
  );
}

function statusClassName(status: BookingStatus) {
  const classes: Record<BookingStatus, string> = {
    Novo: "border-copper/35 bg-copper/12 text-copper",
    Confirmado: "border-blue-400/30 bg-blue-400/12 text-blue-100",
    Concluído: "border-emerald-400/30 bg-emerald-400/10 text-emerald-100",
    Cancelado: "border-red-400/30 bg-red-400/12 text-red-100",
  };

  return classes[status];
}

function getBookingDuration(booking: Booking) {
  return getServiceDurationMinutes(booking.service);
}

function getBookingEndTime(booking: Booking) {
  return bookingMinutesToTime(bookingTimeToMinutes(booking.time) + getBookingDuration(booking));
}

function sortBookingsByAgenda(a: Booking, b: Booking) {
  const dateOrder = a.date.localeCompare(b.date);
  if (dateOrder !== 0) return dateOrder;

  const timeOrder = a.time.localeCompare(b.time);
  if (timeOrder !== 0) return timeOrder;

  return a.createdAt.localeCompare(b.createdAt);
}

export function AdminDashboard({ initialBookings, initialConfig }: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<Tab>("bookings");
  const [bookings, setBookings] = useState(initialBookings);
  const [config, setConfig] = useState(initialConfig);
  const [settings, setSettings] = useState<GeneralSettings>(initialConfig.settings);
  const [newService, setNewService] = useState(emptyService);
  const [newGalleryItem, setNewGalleryItem] = useState(emptyGalleryItem);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadCategory, setUploadCategory] = useState<GalleryItem["category"]>("corte");
  const [uploadAsHero, setUploadAsHero] = useState(false);
  const [uploadInputKey, setUploadInputKey] = useState(0);
  const [closedDateDraft, setClosedDateDraft] = useState("");
  const [filters, setFilters] = useState({ status: "Todos", date: "", search: "" });
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  const exportUrl = useMemo(() => buildExportUrl(filters), [filters]);
  const agendaBookings = useMemo(() => [...bookings].sort(sortBookingsByAgenda), [bookings]);
  const closedDates = useMemo(() => [...(settings.closedDates ?? [])].sort(), [settings.closedDates]);
  const statusSummary = useMemo(
    () =>
      BOOKING_STATUSES.map((status) => ({
        status,
        count: bookings.filter((booking) => booking.status === status).length,
      })),
    [bookings],
  );

  function showNotice(message: string) {
    setNotice(message);
    setError("");
  }

  function showError(requestError: unknown) {
    setError(requestError instanceof Error ? requestError.message : "Erro inesperado.");
    setNotice("");
  }

  async function refreshBookings() {
    setIsLoading(true);

    try {
      const params = new URLSearchParams();

      if (filters.status && filters.status !== "Todos") {
        params.set("status", filters.status);
      }

      if (filters.date) {
        params.set("date", filters.date);
      }

      if (filters.search) {
        params.set("search", filters.search);
      }

      const query = params.toString();
      const payload = await readJson<{ bookings: Booking[] }>(
        await fetch(query ? `/api/bookings?${query}` : "/api/bookings"),
      );
      setBookings(payload.bookings);
      showNotice("Marcações atualizadas.");
    } catch (requestError) {
      showError(requestError);
    } finally {
      setIsLoading(false);
    }
  }

  async function updateBookingStatus(id: string, status: BookingStatus) {
    try {
      const payload = await readJson<{ booking: Booking }>(
        await fetch(`/api/bookings/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        }),
      );
      setBookings((current) => current.map((booking) => (booking.id === id ? payload.booking : booking)));
      showNotice("Status atualizado.");
    } catch (requestError) {
      showError(requestError);
    }
  }

  async function deleteBooking(id: string) {
    try {
      await readJson<{ ok: boolean }>(await fetch(`/api/bookings/${id}`, { method: "DELETE" }));
      setBookings((current) => current.filter((booking) => booking.id !== id));
      showNotice("Marcação excluída.");
    } catch (requestError) {
      showError(requestError);
    }
  }

  async function persistSettings(nextSettings: GeneralSettings, message: string) {
    setIsLoading(true);

    try {
      const payload = await readJson<{ settings: GeneralSettings }>(
        await fetch("/api/admin/settings", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(nextSettings),
        }),
      );
      setConfig((current) => ({ ...current, settings: payload.settings }));
      setSettings(payload.settings);
      showNotice(message);
    } catch (requestError) {
      showError(requestError);
    } finally {
      setIsLoading(false);
    }
  }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await persistSettings(settings, "Configurações guardadas. A landing já usa estes dados.");
  }

  async function closeDate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!closedDateDraft) {
      showError(new Error("Escolha uma data para fechar a agenda."));
      return;
    }

    const nextSettings = {
      ...settings,
      closedDates: Array.from(new Set([...(settings.closedDates ?? []), closedDateDraft])).sort(),
    };
    await persistSettings(nextSettings, "Agenda fechada para a data selecionada.");
    setClosedDateDraft("");
  }

  async function reopenDate(date: string) {
    await persistSettings(
      {
        ...settings,
        closedDates: (settings.closedDates ?? []).filter((closedDate) => closedDate !== date),
      },
      "Agenda reaberta para a data selecionada.",
    );
  }

  async function createService(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      const payload = await readJson<{ service: PublicService }>(
        await fetch("/api/admin/services", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(newService),
        }),
      );
      setConfig((current) => ({ ...current, services: [...current.services, payload.service] }));
      setNewService(emptyService);
      showNotice("Serviço criado.");
    } catch (requestError) {
      showError(requestError);
    }
  }

  async function saveService(service: PublicService) {
    try {
      const payload = await readJson<{ service: PublicService }>(
        await fetch(`/api/admin/services/${service.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(service),
        }),
      );
      setConfig((current) => ({
        ...current,
        services: current.services.map((item) => (item.id === service.id ? payload.service : item)),
      }));
      showNotice("Serviço atualizado.");
    } catch (requestError) {
      showError(requestError);
    }
  }

  async function deleteService(id: string) {
    try {
      await readJson<{ ok: boolean }>(await fetch(`/api/admin/services/${id}`, { method: "DELETE" }));
      setConfig((current) => ({ ...current, services: current.services.filter((service) => service.id !== id) }));
      showNotice("Serviço excluído.");
    } catch (requestError) {
      showError(requestError);
    }
  }

  function updateServiceDraft(id: string, patch: Partial<PublicService>) {
    setConfig((current) => ({
      ...current,
      services: current.services.map((service) => (service.id === id ? { ...service, ...patch } : service)),
    }));
  }

  async function createGalleryItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      const payload = await readJson<{ item: GalleryItem }>(
        await fetch("/api/admin/gallery", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(newGalleryItem),
        }),
      );
      setConfig((current) => ({
        ...current,
        gallery: payload.item.isHero
          ? [...current.gallery.map((item) => ({ ...item, isHero: false })), payload.item]
          : [...current.gallery, payload.item],
      }));
      setNewGalleryItem(emptyGalleryItem);
      showNotice("Imagem adicionada.");
    } catch (requestError) {
      showError(requestError);
    }
  }

  async function uploadGalleryImage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!uploadFile) {
      showError(new Error("Escolha uma imagem JPEG, PNG ou WebP para enviar."));
      return;
    }

    setIsUploadingImage(true);

    try {
      const formData = new FormData();
      formData.set("file", uploadFile);
      formData.set("title", uploadTitle);
      formData.set("category", uploadCategory);
      formData.set("isHero", String(uploadAsHero));

      const payload = await readJson<{ item: GalleryItem }>(
        await fetch("/api/admin/gallery/upload", {
          method: "POST",
          body: formData,
        }),
      );
      setConfig((current) => ({
        ...current,
        gallery: payload.item.isHero
          ? [...current.gallery.map((item) => ({ ...item, isHero: false })), payload.item]
          : [...current.gallery, payload.item],
      }));
      setUploadFile(null);
      setUploadTitle("");
      setUploadCategory("corte");
      setUploadAsHero(false);
      setUploadInputKey((current) => current + 1);
      showNotice("Imagem enviada e adicionada à galeria.");
    } catch (requestError) {
      showError(requestError);
    } finally {
      setIsUploadingImage(false);
    }
  }

  async function saveGalleryItem(item: GalleryItem, patch: Partial<GalleryItem> = {}) {
    try {
      const payload = await readJson<{ item: GalleryItem }>(
        await fetch(`/api/admin/gallery/${item.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...item, ...patch }),
        }),
      );
      setConfig((current) => ({
        ...current,
        gallery: current.gallery
          .map((galleryItem) => (payload.item.isHero ? { ...galleryItem, isHero: false } : galleryItem))
          .map((galleryItem) => (galleryItem.id === item.id ? payload.item : galleryItem)),
      }));
      showNotice("Imagem atualizada.");
    } catch (requestError) {
      showError(requestError);
    }
  }

  async function reorderGalleryItem(id: string, direction: "up" | "down") {
    try {
      await readJson<{ item: GalleryItem }>(
        await fetch(`/api/admin/gallery/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ direction }),
        }),
      );
      const payload = await readJson<{ config: SiteConfig }>(await fetch("/api/admin/settings"));
      setConfig(payload.config);
      setSettings(payload.config.settings);
      showNotice("Ordem da galeria atualizada.");
    } catch (requestError) {
      showError(requestError);
    }
  }

  async function deleteGalleryItem(id: string) {
    try {
      await readJson<{ ok: boolean }>(await fetch(`/api/admin/gallery/${id}`, { method: "DELETE" }));
      setConfig((current) => ({ ...current, gallery: current.gallery.filter((item) => item.id !== id) }));
      showNotice("Imagem excluída.");
    } catch (requestError) {
      showError(requestError);
    }
  }

  function updateGalleryDraft(id: string, patch: Partial<GalleryItem>) {
    setConfig((current) => ({
      ...current,
      gallery: current.gallery.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.href = "/admin/login";
  }

  return (
    <main className="min-h-screen bg-ink px-4 py-6 text-bone sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-col gap-4 border-b border-white/10 pb-5 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-copper">Painel administrativo</p>
            <h1 className="mt-2 text-3xl font-black text-white">{config.settings.brandName}</h1>
            <p className="mt-2 text-sm text-white/58">Gestão de marcações, serviços, galeria e dados públicos do site.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-white/14 bg-white/8 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/14"
            >
              Ver site
              <ExternalLink className="size-4" aria-hidden />
            </a>
            <button
              type="button"
              onClick={logout}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-white px-4 py-2 text-sm font-bold text-ink transition hover:bg-copper"
            >
              <LogOut className="size-4" aria-hidden />
              Sair
            </button>
          </div>
        </header>

        <nav className="mt-6 flex gap-2 overflow-x-auto pb-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-11 shrink-0 rounded-md px-4 py-2 text-sm font-semibold transition ${
                activeTab === tab.id ? "bg-copper text-ink" : "border border-white/12 bg-white/6 text-white hover:bg-white/12"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        {notice ? <p className="mt-4 rounded-md border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-100">{notice}</p> : null}
        {error ? <p className="mt-4 rounded-md border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-100">{error}</p> : null}

        {activeTab === "bookings" ? (
          <section className="mt-6 rounded-lg border border-white/10 bg-white/[0.04] p-4 sm:p-5">
            <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {statusSummary.map((item) => (
                <div key={item.status} className={`rounded-lg border p-4 ${statusClassName(item.status)}`}>
                  <p className="text-sm font-semibold">{item.status}</p>
                  <p className="mt-2 text-3xl font-black">{item.count}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h2 className="text-2xl font-bold text-white">Agenda por horario</h2>
                <p className="mt-1 text-sm text-white/58">Marcacoes ordenadas pelo relogio do dia, com duracao e fim calculado.</p>
              </div>
              <div className="grid gap-2 sm:grid-cols-[150px_170px_1fr_auto_auto] lg:min-w-[760px]">
                <select
                  className="field px-3 py-2"
                  value={filters.status}
                  onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}
                  aria-label="Filtrar por status"
                >
                  <option>Todos</option>
                  {BOOKING_STATUSES.map((status) => (
                    <option key={status}>{status}</option>
                  ))}
                </select>
                <input
                  className="field px-3 py-2"
                  type="date"
                  value={filters.date}
                  onChange={(event) => setFilters((current) => ({ ...current, date: event.target.value }))}
                  aria-label="Filtrar por data"
                />
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/40" aria-hidden />
                  <input
                    className="field px-9 py-2"
                    value={filters.search}
                    onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
                    placeholder="Buscar nome, telefone ou serviço"
                  />
                </div>
                <button
                  type="button"
                  onClick={refreshBookings}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-white/14 bg-white/8 px-3 py-2 text-sm font-semibold text-white hover:bg-white/14"
                >
                  {isLoading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <RefreshCcw className="size-4" aria-hidden />}
                  Filtrar
                </button>
                <a
                  href={exportUrl}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-copper px-3 py-2 text-sm font-bold text-ink hover:bg-[#B8ADFF]"
                >
                  <Download className="size-4" aria-hidden />
                  CSV
                </a>
              </div>
            </div>

            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[1200px] border-collapse text-left text-sm">
                <thead className="border-b border-white/10 text-xs uppercase tracking-[0.12em] text-white/46">
                  <tr>
                    <th className="py-3 pr-4">Nome</th>
                    <th className="py-3 pr-4">WhatsApp</th>
                    <th className="py-3 pr-4">Servico</th>
                    <th className="py-3 pr-4">Duracao</th>
                    <th className="py-3 pr-4">Data</th>
                    <th className="py-3 pr-4">Horario</th>
                    <th className="py-3 pr-4">Fim</th>
                    <th className="py-3 pr-4">Observações</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 pr-4">Criado em</th>
                    <th className="py-3">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {agendaBookings.map((booking) => (
                    <tr key={booking.id} className="align-top">
                      <td className="py-3 pr-4 font-semibold text-white">{booking.name}</td>
                      <td className="py-3 pr-4 text-white/72">{booking.phone}</td>
                      <td className="py-3 pr-4 text-white/72">{booking.service}</td>
                      <td className="py-3 pr-4 text-white/72">{getBookingDuration(booking)} min</td>
                      <td className="py-3 pr-4 text-white/72">{booking.date}</td>
                      <td className="py-3 pr-4 text-white/72">{booking.time}</td>
                      <td className="py-3 pr-4 text-white/72">{getBookingEndTime(booking)}</td>
                      <td className="max-w-[260px] py-3 pr-4 text-white/62">{booking.notes || "-"}</td>
                      <td className="py-3 pr-4">
                        <span className={`mb-2 inline-flex rounded-md border px-2 py-1 text-xs font-bold ${statusClassName(booking.status)}`}>
                          {booking.status}
                        </span>
                        <select
                          className="field min-w-36 px-3 py-2"
                          value={booking.status}
                          onChange={(event) => updateBookingStatus(booking.id, event.target.value as BookingStatus)}
                        >
                          {BOOKING_STATUSES.map((status) => (
                            <option key={status}>{status}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 pr-4 text-white/62">{formatDateTime(booking.createdAt)}</td>
                      <td className="py-3">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => updateBookingStatus(booking.id, "Confirmado")}
                            className="inline-flex min-h-10 items-center justify-center rounded-md bg-emerald-500 px-3 py-2 text-xs font-bold text-emerald-950 hover:bg-emerald-400"
                          >
                            Confirmar
                          </button>
                          <button
                            type="button"
                            onClick={() => updateBookingStatus(booking.id, "Concluído")}
                            className="inline-flex min-h-10 items-center justify-center rounded-md bg-copper px-3 py-2 text-xs font-bold text-ink hover:bg-[#B8ADFF]"
                          >
                            Concluir
                          </button>
                          <button
                            type="button"
                            onClick={() => updateBookingStatus(booking.id, "Cancelado")}
                            className="inline-flex min-h-10 items-center justify-center rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-bold text-red-100 hover:bg-red-500/20"
                          >
                            Cancelar
                          </button>
                          <a
                            href={createWhatsappUrl(
                              normalizeWhatsappNumber(booking.phone),
                              `Olá ${booking.name}, sobre a tua marcação de ${booking.service} no dia ${booking.date} às ${booking.time}.`,
                            )}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-white/14 bg-white px-3 py-2 text-xs font-bold text-ink hover:bg-copper"
                            aria-label={`Abrir WhatsApp de ${booking.name}`}
                          >
                            <ExternalLink className="size-4" aria-hidden />
                            WhatsApp
                          </a>
                          <button
                            type="button"
                            onClick={() => deleteBooking(booking.id)}
                            className="inline-flex size-10 items-center justify-center rounded-md border border-red-500/30 bg-red-500/10 text-red-100 hover:bg-red-500/20"
                            aria-label={`Excluir marcação de ${booking.name}`}
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!bookings.length ? (
                    <tr>
                      <td className="py-8 text-center text-white/56" colSpan={11}>
                        Nenhuma marcação encontrada.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {activeTab === "services" ? (
          <section className="mt-6 grid gap-5">
            <div className="rounded-lg border border-white/10 bg-white/[0.04] p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-white">Serviços e preços</h2>
                  <p className="mt-1 text-sm text-white/58">A landing e o formulário usam apenas os serviços ativos.</p>
                </div>
                <label className="flex items-center gap-3 rounded-md border border-white/10 bg-white/6 px-4 py-3 text-sm font-semibold text-white">
                  <input
                    type="checkbox"
                    checked={settings.showPrices}
                    onChange={(event) => setSettings((current) => ({ ...current, showPrices: event.target.checked }))}
                  />
                  Mostrar preços no site
                </label>
              </div>
              <form onSubmit={saveSettings} className="mt-4">
                <button
                  type="submit"
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-copper px-4 py-2 text-sm font-bold text-ink hover:bg-[#B8ADFF]"
                >
                  <Save className="size-4" aria-hidden />
                  Guardar opção de preços
                </button>
              </form>
            </div>

            <form onSubmit={createService} className="rounded-lg border border-white/10 bg-white/[0.04] p-4 sm:p-5">
              <h3 className="text-lg font-bold text-white">Adicionar serviço</h3>
              <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <AdminField label="Nome">
                  <input className="field px-3 py-2" required value={newService.name} onChange={(event) => setNewService((current) => ({ ...current, name: event.target.value }))} />
                </AdminField>
                <AdminField label="Preço">
                  <input className="field px-3 py-2" value={newService.price} onChange={(event) => setNewService((current) => ({ ...current, price: event.target.value }))} placeholder="A partir de 10€" />
                </AdminField>
                <AdminField label="Duração estimada">
                  <input className="field px-3 py-2" value={newService.duration} onChange={(event) => setNewService((current) => ({ ...current, duration: event.target.value }))} placeholder="35 min" />
                </AdminField>
                <div className="flex items-end">
                  <button type="submit" className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-md bg-copper px-4 py-2 text-sm font-bold text-ink hover:bg-[#B8ADFF]">
                    <Plus className="size-4" aria-hidden />
                    Adicionar
                  </button>
                </div>
              </div>
              <AdminField label="Descrição">
                <textarea className="field mt-3 min-h-20 px-3 py-2" value={newService.description} onChange={(event) => setNewService((current) => ({ ...current, description: event.target.value }))} />
              </AdminField>
              <div className="mt-3 flex flex-wrap gap-4 text-sm text-white/76">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={newService.isActive} onChange={(event) => setNewService((current) => ({ ...current, isActive: event.target.checked }))} />
                  Ativo
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={newService.isFeatured} onChange={(event) => setNewService((current) => ({ ...current, isFeatured: event.target.checked }))} />
                  Destaque
                </label>
              </div>
            </form>

            <div className="grid gap-4">
              {config.services.map((service) => (
                <article key={service.id} className="rounded-lg border border-white/10 bg-white/[0.04] p-4 sm:p-5">
                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                    <AdminField label="Nome">
                      <input className="field px-3 py-2" value={service.name} onChange={(event) => updateServiceDraft(service.id, { name: event.target.value })} />
                    </AdminField>
                    <AdminField label="Preço">
                      <input className="field px-3 py-2" value={service.price} onChange={(event) => updateServiceDraft(service.id, { price: event.target.value })} />
                    </AdminField>
                    <AdminField label="Duração">
                      <input className="field px-3 py-2" value={service.duration} onChange={(event) => updateServiceDraft(service.id, { duration: event.target.value })} />
                    </AdminField>
                    <div className="flex items-end gap-2">
                      <button type="button" onClick={() => saveService(service)} className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-md bg-copper px-4 py-2 text-sm font-bold text-ink hover:bg-[#B8ADFF]">
                        <Save className="size-4" aria-hidden />
                        Guardar
                      </button>
                      <button type="button" onClick={() => deleteService(service.id)} className="inline-flex size-10 items-center justify-center rounded-md border border-red-500/30 bg-red-500/10 text-red-100 hover:bg-red-500/20">
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </div>
                  </div>
                  <AdminField label="Descrição">
                    <textarea className="field mt-3 min-h-20 px-3 py-2" value={service.description} onChange={(event) => updateServiceDraft(service.id, { description: event.target.value })} />
                  </AdminField>
                  <div className="mt-3 flex flex-wrap gap-4 text-sm text-white/76">
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={service.isActive} onChange={(event) => updateServiceDraft(service.id, { isActive: event.target.checked })} />
                      Ativo
                    </label>
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={service.isFeatured} onChange={(event) => updateServiceDraft(service.id, { isFeatured: event.target.checked })} />
                      Destaque
                    </label>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {activeTab === "schedule" ? (
          <section className="mt-6 grid gap-5">
            <form onSubmit={closeDate} className="rounded-lg border border-white/10 bg-white/[0.04] p-4 sm:p-5">
              <h2 className="text-2xl font-bold text-white">Agenda</h2>
              <p className="mt-1 text-sm text-white/58">Feche um dia inteiro quando não houver atendimento.</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]">
                <AdminField label="Data para fechar">
                  <input
                    className="field px-3 py-2"
                    type="date"
                    value={closedDateDraft}
                    onChange={(event) => setClosedDateDraft(event.target.value)}
                  />
                </AdminField>
                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-md bg-copper px-4 py-2 text-sm font-bold text-ink hover:bg-[#B8ADFF] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isLoading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}
                    Fechar agenda
                  </button>
                </div>
              </div>
            </form>

            <section className="rounded-lg border border-white/10 bg-white/[0.04] p-4 sm:p-5">
              <h3 className="text-lg font-bold text-white">Dias fechados</h3>
              <div className="mt-4 grid gap-3">
                {closedDates.map((date) => (
                  <div key={date} className="flex flex-col gap-3 rounded-md border border-white/10 bg-white/[0.04] p-3 sm:flex-row sm:items-center sm:justify-between">
                    <span className="font-semibold text-white">{date}</span>
                    <button
                      type="button"
                      onClick={() => reopenDate(date)}
                      disabled={isLoading}
                      className="inline-flex min-h-10 items-center justify-center rounded-md border border-white/14 bg-white/8 px-4 py-2 text-sm font-bold text-white hover:bg-white/14 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      Reabrir
                    </button>
                  </div>
                ))}
                {!closedDates.length ? (
                  <p className="rounded-md border border-white/10 bg-white/[0.04] p-3 text-sm text-white/58">
                    Nenhum dia fechado.
                  </p>
                ) : null}
              </div>
            </section>
          </section>
        ) : null}

        {activeTab === "gallery" ? (
          <section className="mt-6 grid gap-5">
            <form onSubmit={uploadGalleryImage} className="rounded-lg border border-copper/20 bg-white/[0.04] p-4 sm:p-5">
              <h2 className="text-2xl font-bold text-white">Galeria</h2>
              <p className="mt-1 text-sm text-white/58">Envie imagens pelo painel. Funciona no celular e grava no Supabase Storage.</p>
              <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <AdminField label="Arquivo de imagem">
                  <input
                    key={uploadInputKey}
                    className="field px-3 py-2"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    required
                    onChange={(event) => setUploadFile(event.target.files?.[0] ?? null)}
                  />
                </AdminField>
                <AdminField label="Título">
                  <input
                    className="field px-3 py-2"
                    value={uploadTitle}
                    onChange={(event) => setUploadTitle(event.target.value)}
                    placeholder="Imagem da barbearia"
                  />
                </AdminField>
                <AdminField label="Categoria">
                  <select className="field px-3 py-2" value={uploadCategory} onChange={(event) => setUploadCategory(event.target.value as GalleryItem["category"])}>
                    {GALLERY_CATEGORIES.map((category) => (
                      <option key={category}>{category}</option>
                    ))}
                  </select>
                </AdminField>
                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={isUploadingImage}
                    className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-md bg-copper px-4 py-2 text-sm font-bold text-ink hover:bg-[#B8ADFF] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isUploadingImage ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ImagePlus className="size-4" aria-hidden />}
                    Enviar nova imagem
                  </button>
                </div>
              </div>
              <label className="mt-3 flex items-center gap-2 text-sm text-white/76">
                <input type="checkbox" checked={uploadAsHero} onChange={(event) => setUploadAsHero(event.target.checked)} />
                Usar como imagem principal
              </label>
            </form>

            <form onSubmit={createGalleryItem} className="rounded-lg border border-white/10 bg-white/[0.04] p-4 sm:p-5">
              <h3 className="text-lg font-bold text-white">Adicionar por URL ou path</h3>
              <p className="mt-1 text-sm text-white/58">Opção manual para imagem já hospedada ou arquivo em public/images/gallery.</p>
              <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <AdminField label="URL ou path">
                  <input className="field px-3 py-2" required value={newGalleryItem.src} onChange={(event) => setNewGalleryItem((current) => ({ ...current, src: event.target.value }))} placeholder="/images/gallery/work-01.svg" />
                </AdminField>
                <AdminField label="Título">
                  <input className="field px-3 py-2" required value={newGalleryItem.title} onChange={(event) => setNewGalleryItem((current) => ({ ...current, title: event.target.value }))} />
                </AdminField>
                <AdminField label="Categoria">
                  <select className="field px-3 py-2" value={newGalleryItem.category} onChange={(event) => setNewGalleryItem((current) => ({ ...current, category: event.target.value as GalleryItem["category"] }))}>
                    {GALLERY_CATEGORIES.map((category) => (
                      <option key={category}>{category}</option>
                    ))}
                  </select>
                </AdminField>
                <div className="flex items-end">
                  <button type="submit" className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-md bg-copper px-4 py-2 text-sm font-bold text-ink hover:bg-[#B8ADFF]">
                    <ImagePlus className="size-4" aria-hidden />
                    Adicionar imagem
                  </button>
                </div>
              </div>
              <AdminField label="Texto alternativo">
                <input className="field mt-3 px-3 py-2" value={newGalleryItem.alt} onChange={(event) => setNewGalleryItem((current) => ({ ...current, alt: event.target.value }))} />
              </AdminField>
              <div className="mt-3 flex flex-wrap gap-4 text-sm text-white/76">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={newGalleryItem.isActive} onChange={(event) => setNewGalleryItem((current) => ({ ...current, isActive: event.target.checked }))} />
                  Ativa
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={newGalleryItem.isHero} onChange={(event) => setNewGalleryItem((current) => ({ ...current, isHero: event.target.checked }))} />
                  Destaque hero
                </label>
              </div>
            </form>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {[...config.gallery].sort((a, b) => a.order - b.order).map((item) => (
                <article key={item.id} className="rounded-lg border border-white/10 bg-white/[0.04] p-4">
                  <div className="aspect-[4/3] overflow-hidden rounded-md bg-steel">
                    <img src={item.src} alt={item.alt} className="h-full w-full object-cover" />
                  </div>
                  <div className="mt-4 grid gap-3">
                    <AdminField label="URL ou path">
                      <input className="field px-3 py-2" value={item.src} onChange={(event) => updateGalleryDraft(item.id, { src: event.target.value })} />
                    </AdminField>
                    <AdminField label="Título">
                      <input className="field px-3 py-2" value={item.title} onChange={(event) => updateGalleryDraft(item.id, { title: event.target.value })} />
                    </AdminField>
                    <AdminField label="Categoria">
                      <select className="field px-3 py-2" value={item.category} onChange={(event) => updateGalleryDraft(item.id, { category: event.target.value as GalleryItem["category"] })}>
                        {GALLERY_CATEGORIES.map((category) => (
                          <option key={category}>{category}</option>
                        ))}
                      </select>
                    </AdminField>
                    <AdminField label="Texto alternativo">
                      <input className="field px-3 py-2" value={item.alt} onChange={(event) => updateGalleryDraft(item.id, { alt: event.target.value })} />
                    </AdminField>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-4 text-sm text-white/76">
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={item.isActive} onChange={(event) => updateGalleryDraft(item.id, { isActive: event.target.checked })} />
                      Ativa
                    </label>
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={item.isHero} onChange={(event) => updateGalleryDraft(item.id, { isHero: event.target.checked })} />
                      Destaque hero
                    </label>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => saveGalleryItem(item, { isHero: true })}
                      disabled={item.isHero}
                      className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-md border border-copper/30 bg-copper/10 px-4 py-2 text-sm font-bold text-white hover:bg-copper/20 disabled:cursor-not-allowed disabled:opacity-55"
                    >
                      <ImagePlus className="size-4" aria-hidden />
                      {item.isHero ? "Imagem principal" : "Usar como imagem principal"}
                    </button>
                    <button type="button" onClick={() => saveGalleryItem(item)} className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-md bg-copper px-4 py-2 text-sm font-bold text-ink hover:bg-[#B8ADFF]">
                      <Save className="size-4" aria-hidden />
                      Guardar
                    </button>
                    <button type="button" onClick={() => reorderGalleryItem(item.id, "up")} className="inline-flex size-10 items-center justify-center rounded-md border border-white/14 bg-white/8 text-white hover:bg-white/14">
                      <ArrowUp className="size-4" aria-hidden />
                    </button>
                    <button type="button" onClick={() => reorderGalleryItem(item.id, "down")} className="inline-flex size-10 items-center justify-center rounded-md border border-white/14 bg-white/8 text-white hover:bg-white/14">
                      <ArrowDown className="size-4" aria-hidden />
                    </button>
                    <button type="button" onClick={() => deleteGalleryItem(item.id)} className="inline-flex size-10 items-center justify-center rounded-md border border-red-500/30 bg-red-500/10 text-red-100 hover:bg-red-500/20">
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {activeTab === "settings" ? (
          <section className="mt-6 rounded-lg border border-white/10 bg-white/[0.04] p-4 sm:p-5">
            <h2 className="text-2xl font-bold text-white">Configurações do site</h2>
            <p className="mt-1 text-sm text-white/58">Estes dados alimentam automaticamente a landing page.</p>
            <form onSubmit={saveSettings} className="mt-5 grid gap-4">
              <div className="grid gap-4 md:grid-cols-2">
                <AdminField label="Nome da marca">
                  <input className="field px-3 py-2" value={settings.brandName} onChange={(event) => setSettings((current) => ({ ...current, brandName: event.target.value }))} />
                </AdminField>
                <AdminField label="WhatsApp de marcação">
                  <input className="field px-3 py-2" value={settings.whatsappNumber} onChange={(event) => setSettings((current) => ({ ...current, whatsappNumber: event.target.value }))} />
                </AdminField>
              </div>
              <AdminField label="Slogan">
                <textarea className="field min-h-24 px-3 py-2" value={settings.slogan} onChange={(event) => setSettings((current) => ({ ...current, slogan: event.target.value }))} />
              </AdminField>
              <div className="grid gap-4 md:grid-cols-2">
                <AdminField label="Instagram handle">
                  <input className="field px-3 py-2" value={settings.instagramHandle} onChange={(event) => setSettings((current) => ({ ...current, instagramHandle: event.target.value }))} />
                </AdminField>
                <AdminField label="Instagram URL">
                  <input className="field px-3 py-2" value={settings.instagramUrl} onChange={(event) => setSettings((current) => ({ ...current, instagramUrl: event.target.value }))} />
                </AdminField>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <AdminField label="Endereço">
                  <input className="field px-3 py-2" value={settings.address} onChange={(event) => setSettings((current) => ({ ...current, address: event.target.value }))} />
                </AdminField>
                <AdminField label="Horário">
                  <input className="field px-3 py-2" value={settings.hours} onChange={(event) => setSettings((current) => ({ ...current, hours: event.target.value }))} />
                </AdminField>
              </div>
              <AdminField label="Link Google Maps">
                <input className="field px-3 py-2" value={settings.mapsUrl} onChange={(event) => setSettings((current) => ({ ...current, mapsUrl: event.target.value }))} />
              </AdminField>
              <label className="flex items-center gap-3 text-sm font-semibold text-white">
                <input type="checkbox" checked={settings.showPrices} onChange={(event) => setSettings((current) => ({ ...current, showPrices: event.target.checked }))} />
                Mostrar preços no site
              </label>
              <button type="submit" disabled={isLoading} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-copper px-4 py-2 text-sm font-bold text-ink hover:bg-[#B8ADFF] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto">
                {isLoading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}
                Guardar configurações
              </button>
            </form>
          </section>
        ) : null}
      </div>
    </main>
  );
}
