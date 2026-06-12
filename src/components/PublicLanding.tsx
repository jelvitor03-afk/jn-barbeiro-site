"use client";

import {
  ArrowUpRight,
  CalendarCheck,
  Clock,
  Instagram,
  MapPin,
  MessageCircle,
  Scissors,
  Sparkles,
  X,
} from "lucide-react";
import { ReactNode, useEffect, useMemo, useRef, useState } from "react";

import { BookingForm } from "@/components/BookingForm";
import type { GalleryItem, PublicService, PublicSiteConfig } from "@/lib/site-config-types";
import { buildBookingWhatsappMessage, createWhatsappUrl } from "@/lib/whatsapp";

type PublicLandingProps = {
  config: PublicSiteConfig;
};

function SectionTitle({ eyebrow, title, copy }: { eyebrow: string; title: string; copy: string }) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-copper">{eyebrow}</p>
      <h2 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">{title}</h2>
      <p className="mt-4 text-base leading-7 text-white/68">{copy}</p>
    </div>
  );
}

function Reveal({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;

    if (!node) {
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.08 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={`reveal ${isVisible ? "is-visible" : ""} ${className}`}>
      {children}
    </div>
  );
}

function formatServicePrice(service: PublicService, showPrices: boolean) {
  if (!showPrices) {
    return "Consultar valor no WhatsApp";
  }

  return service.price || "Sob consulta";
}

export function PublicLanding({ config }: PublicLandingProps) {
  const [selectedService, setSelectedService] = useState(config.activeServices[0]?.name ?? "");
  const [lightboxImage, setLightboxImage] = useState<GalleryItem | null>(null);
  const formRef = useRef<HTMLElement | null>(null);

  const generalWhatsappUrl = useMemo(
    () =>
      createWhatsappUrl(
        config.settings.whatsappNumber,
        buildBookingWhatsappMessage({
          service: selectedService,
        }),
      ),
    [config.settings.whatsappNumber, selectedService],
  );

  function chooseService(serviceName: string) {
    setSelectedService(serviceName);
    window.setTimeout(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 40);
  }

  return (
    <main className="min-h-screen bg-ink text-bone">
      <header className="relative flex min-h-[92vh] items-center overflow-hidden border-b border-white/10">
        <div className="depth-shift absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${config.heroImage.src})` }} />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(8,10,18,0.97)_0%,rgba(17,19,29,0.84)_48%,rgba(59,63,120,0.34)_100%)]" />
        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-ink to-transparent" />

        <nav className="absolute inset-x-0 top-0 z-10">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
            <a href="#" className="flex items-center gap-3 text-white" aria-label="JN Barbeiro">
              <span className="grid size-10 place-items-center rounded-md bg-copper text-sm font-black text-ink">JN</span>
              <span className="font-semibold">{config.settings.brandName}</span>
            </a>
            <div className="hidden items-center gap-6 text-sm text-white/72 md:flex">
              <a className="transition hover:text-white" href="#trabalhos">
                Trabalhos
              </a>
              <a className="transition hover:text-white" href="#servicos">
                Serviços
              </a>
              <a className="transition hover:text-white" href="#marcacao">
                Marcação
              </a>
              <a className="transition hover:text-white" href="#localizacao">
                Localização
              </a>
            </div>
          </div>
        </nav>

        <div className="relative z-10 mx-auto grid w-full max-w-7xl gap-10 px-5 pb-16 pt-28 sm:px-8 lg:grid-cols-[1.02fr_0.98fr] lg:items-end lg:pt-36">
          <div className="max-w-3xl">
            <div className="flex flex-wrap gap-2">
              <span className="soft-pulse hero-enter inline-flex items-center gap-2 rounded-md border border-copper/30 bg-copper/12 px-3 py-2 text-xs font-semibold text-white">
                <CalendarCheck className="size-4" aria-hidden /> Agenda aberta
              </span>
              <span className="hero-enter hero-enter-delay-1 inline-flex items-center gap-2 rounded-md border border-white/12 bg-white/8 px-3 py-2 text-xs font-semibold text-white/82">
                <Clock className="size-4" aria-hidden /> {config.settings.hours}
              </span>
              <span className="hero-enter hero-enter-delay-2 inline-flex items-center gap-2 rounded-md border border-white/12 bg-white/8 px-3 py-2 text-xs font-semibold text-white/82">
                <MapPin className="size-4" aria-hidden /> Vila Nova de Famalicão
              </span>
            </div>

            <h1 className="hero-enter hero-enter-delay-1 mt-7 max-w-4xl text-4xl font-black leading-[1.02] text-white sm:text-6xl lg:text-7xl">
              {config.settings.slogan}
            </h1>
            <p className="hero-enter hero-enter-delay-2 mt-6 max-w-2xl text-lg leading-8 text-white/74 sm:text-xl">
              Atendimento por marcação, cortes atuais, degradê, barba e finalização com atenção ao detalhe.
            </p>

            <div className="hero-enter hero-enter-delay-2 mt-8 flex flex-col gap-3 sm:flex-row">
              <a
                href={generalWhatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="premium-button inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-emerald-500 px-5 py-3 text-sm font-bold text-emerald-950 hover:bg-emerald-400"
              >
                <MessageCircle className="size-4" aria-hidden />
                Marcar pelo WhatsApp
              </a>
              <a
                href={config.settings.instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-copper/28 bg-ember/55 px-5 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-copper/20"
              >
                <Instagram className="size-4" aria-hidden />
                Ver cortes no Instagram
              </a>
            </div>
          </div>

          <div className="hidden justify-end lg:flex">
            <div className="hero-enter hero-enter-delay-2 glass-panel max-w-sm rounded-lg p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-copper">Destaque</p>
              <p className="mt-3 text-2xl font-bold text-white">{config.heroImage.title}</p>
              <p className="mt-3 text-sm leading-6 text-white/64">
                Cortes modernos, acabamento limpo e marcação direta para garantir o teu horário.
              </p>
            </div>
          </div>
        </div>
      </header>

      <section id="trabalhos" className="border-b border-white/10 bg-[#101010] px-5 py-16 sm:px-8 sm:py-20">
        <Reveal>
          <SectionTitle
            eyebrow="Prova visual"
            title="Cortes reais. Acabamento de respeito."
            copy="O corte certo muda a presença. Veja alguns trabalhos reais do JN Barbeiro."
          />
        </Reveal>

        <div className="mx-auto mt-10 grid max-w-7xl gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {config.activeGallery.map((image, index) => (
            <Reveal key={image.id}>
              <figure
                className="group overflow-hidden rounded-lg border border-white/10 bg-graphite shadow-[0_18px_45px_rgba(0,0,0,0.28)]"
                style={{ transitionDelay: `${Math.min(index * 45, 320)}ms` }}
              >
                <button type="button" onClick={() => setLightboxImage(image)} className="block w-full text-left">
                  <div className="relative aspect-[4/5] overflow-hidden bg-steel">
                    <img src={image.src} alt={image.alt} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                    <div className="absolute inset-0 flex items-end bg-gradient-to-t from-ink/90 via-ember/18 to-transparent opacity-0 transition group-hover:opacity-100">
                      <div className="p-4">
                        <p className="text-sm font-bold text-white">{image.title}</p>
                        <p className="mt-1 text-xs uppercase text-white/62">{image.category}</p>
                      </div>
                    </div>
                  </div>
                </button>
                <figcaption className="flex items-center justify-between gap-3 px-4 py-3">
                  <span className="text-sm font-semibold text-white">{image.title}</span>
                  <span className="rounded-md bg-white/8 px-2 py-1 text-[11px] uppercase tracking-[0.12em] text-white/52">
                    {image.category}
                  </span>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </section>

      {lightboxImage ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/86 p-4" role="dialog" aria-modal="true">
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            className="absolute right-4 top-4 grid size-11 place-items-center rounded-md bg-white text-ink transition hover:bg-copper"
            aria-label="Fechar imagem"
          >
            <X className="size-5" aria-hidden />
          </button>
          <figure className="w-full max-w-4xl">
            <img src={lightboxImage.src} alt={lightboxImage.alt} className="max-h-[78vh] w-full rounded-lg object-contain" />
            <figcaption className="mt-3 flex items-center justify-between gap-3 text-white">
              <span className="font-semibold">{lightboxImage.title}</span>
              <span className="rounded-md bg-white/10 px-3 py-1 text-xs uppercase text-white/62">{lightboxImage.category}</span>
            </figcaption>
          </figure>
        </div>
      ) : null}

      <section id="servicos" className="border-b border-white/10 px-5 py-16 sm:px-8 sm:py-20">
        <Reveal>
          <SectionTitle
            eyebrow="Serviços"
            title="Escolhe o serviço e envia o pedido em poucos segundos."
            copy="Corte masculino, degradê, barba e finalização com marcação direta pelo WhatsApp."
          />
        </Reveal>

        <div className="mx-auto mt-10 grid max-w-7xl gap-4 md:grid-cols-2 xl:grid-cols-3">
          {config.activeServices.map((service, index) => (
            <Reveal key={service.id}>
              <article
                className="rounded-lg border border-white/10 bg-white/[0.045] p-5 transition hover:-translate-y-0.5 hover:border-copper/45 hover:bg-white/[0.065]"
                style={{ transitionDelay: `${Math.min(index * 60, 360)}ms` }}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-bold text-white">{service.name}</h3>
                    <p className="mt-3 min-h-14 text-sm leading-6 text-white/64">{service.description}</p>
                  </div>
                  <span className="grid size-11 shrink-0 place-items-center rounded-md bg-copper/14 text-copper">
                    {service.isFeatured ? <Sparkles className="size-5" aria-hidden /> : <Scissors className="size-5" aria-hidden />}
                  </span>
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
                  <span className="rounded-md bg-white/8 px-3 py-2 font-semibold text-white">
                    {formatServicePrice(service, config.settings.showPrices)}
                  </span>
                  <span className="rounded-md bg-white/8 px-3 py-2 text-white/62">{service.duration}</span>
                </div>
                <button
                  type="button"
                  onClick={() => chooseService(service.name)}
                  className="premium-button mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-white px-4 py-2.5 text-sm font-bold text-ink hover:bg-copper"
                >
                  {config.settings.showPrices ? "Marcar este serviço" : "Consultar valor no WhatsApp"}
                  <ArrowUpRight className="size-4" aria-hidden />
                </button>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="border-b border-white/10 bg-[#101010] px-5 py-16 sm:px-8 sm:py-20">
        <Reveal>
          <SectionTitle
            eyebrow="Como funciona"
            title="Quatro passos simples para garantir o horário."
            copy="O pedido fica guardado no painel e a confirmação final acontece no WhatsApp."
          />
        </Reveal>
        <div className="mx-auto mt-10 grid max-w-6xl gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {["Escolha o serviço", "Envie seu pedido de marcação", "Confirme o horário no WhatsApp", "Compareça no horário combinado"].map(
            (step, index) => (
              <Reveal key={step}>
                <div className="rounded-lg border border-white/10 bg-ink p-5">
                  <span className="grid size-9 place-items-center rounded-md bg-ember text-sm font-black text-white">{index + 1}</span>
                  <p className="mt-5 text-lg font-semibold text-white">{step}</p>
                </div>
              </Reveal>
            ),
          )}
        </div>
      </section>

      <section id="marcacao" ref={formRef} className="border-b border-white/10 px-5 py-16 sm:px-8 sm:py-20">
        <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
          <Reveal className="pt-2">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-copper">Formulário</p>
            <h2 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">Seu próximo corte começa com uma marcação.</h2>
            <p className="mt-4 text-base leading-7 text-white/68">Clique no botão, escolha seu horário e fale direto com o JN.</p>
            <div className="mt-6 rounded-lg border border-white/10 bg-white/[0.045] p-5">
              <p className="font-semibold text-white">WhatsApp configurado</p>
              <p className="mt-2 break-words text-sm text-white/64">{config.settings.whatsappNumber || "Configurar no painel"}</p>
            </div>
          </Reveal>
          <Reveal>
            <BookingForm
              services={config.activeServices.map((service) => service.name)}
              selectedService={selectedService}
              whatsappNumber={config.settings.whatsappNumber}
            />
          </Reveal>
        </div>
      </section>

      <section id="localizacao" className="border-b border-white/10 bg-[#101010] px-5 py-16 sm:px-8 sm:py-20">
        <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[1fr_1fr] lg:items-center">
          <Reveal>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-copper">Localização</p>
            <h2 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">Atendimento em Vila Nova de Famalicão.</h2>
            <p className="mt-4 text-base leading-7 text-white/68">
              {config.settings.address}, das {config.settings.hours}.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <a
                href={config.settings.mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-white px-5 py-3 text-sm font-bold text-ink transition hover:-translate-y-0.5 hover:bg-copper"
              >
                <MapPin className="size-4" aria-hidden />
                Abrir no Google Maps
              </a>
              <a
                href={generalWhatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-white/18 bg-white/8 px-5 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-white/14"
              >
                <MessageCircle className="size-4" aria-hidden />
                Marcar no WhatsApp
              </a>
            </div>
          </Reveal>
          <Reveal className="rounded-lg border border-white/10 bg-ink p-6">
            <dl className="grid gap-5">
              <div>
                <dt className="text-sm text-white/48">Endereço</dt>
                <dd className="mt-1 text-lg font-semibold text-white">{config.settings.address}</dd>
              </div>
              <div>
                <dt className="text-sm text-white/48">Horário</dt>
                <dd className="mt-1 text-lg font-semibold text-white">{config.settings.hours}</dd>
              </div>
              <div>
                <dt className="text-sm text-white/48">Instagram</dt>
                <dd className="mt-1 text-lg font-semibold text-white">@{config.settings.instagramHandle}</dd>
              </div>
            </dl>
          </Reveal>
        </div>
      </section>

      <section className="px-5 py-16 sm:px-8 sm:py-20">
        <Reveal className="mx-auto max-w-5xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-copper">Instagram</p>
          <h2 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">Veja mais cortes e trabalhos no Instagram.</h2>
          <a
            href={config.settings.instagramUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-white/18 bg-white/8 px-5 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-white/14"
          >
            <Instagram className="size-4" aria-hidden />
            Abrir Instagram @{config.settings.instagramHandle}
          </a>
          <div className="mt-14 rounded-lg border border-copper/35 bg-copper/10 px-5 py-10">
            <h2 className="text-3xl font-bold text-white">Quer garantir seu horário?</h2>
            <p className="mx-auto mt-3 max-w-2xl text-white/70">Clique abaixo e fale direto no WhatsApp.</p>
            <a
              href={generalWhatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="premium-button mt-7 inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-emerald-500 px-5 py-3 text-sm font-bold text-emerald-950 hover:bg-emerald-400"
            >
              <MessageCircle className="size-4" aria-hidden />
              Marcar agora no WhatsApp
            </a>
          </div>
        </Reveal>
      </section>

      <a
        href={generalWhatsappUrl}
        target="_blank"
        rel="noreferrer"
        className="premium-button fixed bottom-4 right-4 z-40 inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-emerald-500 px-4 py-3 text-sm font-black text-emerald-950 shadow-lg hover:bg-emerald-400 sm:hidden"
      >
        <MessageCircle className="size-4" aria-hidden />
        Marcar horário
      </a>
    </main>
  );
}
