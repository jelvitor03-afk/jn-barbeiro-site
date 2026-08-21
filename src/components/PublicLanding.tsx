"use client";

import {
  ArrowLeft,
  ArrowRight,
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
    if (!node) return;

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

function getVisibleSlides(gallery: GalleryItem[], startIndex: number, count: number) {
  if (!gallery.length) return [];
  return Array.from({ length: count }, (_, index) => gallery[(startIndex + index) % gallery.length]);
}

export function PublicLanding({ config }: PublicLandingProps) {
  const [selectedService, setSelectedService] = useState(config.activeServices[0]?.name ?? "");
  const [lightboxImage, setLightboxImage] = useState<GalleryItem | null>(null);
  const [splashVisible, setSplashVisible] = useState(true);
  const [typedText, setTypedText] = useState("");
  const [activeSlide, setActiveSlide] = useState(0);
  const [isCarouselPaused, setIsCarouselPaused] = useState(false);
  const [windowWidth, setWindowWidth] = useState(0);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const formRef = useRef<HTMLElement | null>(null);

  const visibleSlideCount = windowWidth >= 1280 ? 4 : windowWidth >= 960 ? 3 : 1;
  const slideCount = Math.max(config.activeGallery.length, 1);
  const visibleSlides = useMemo(() => getVisibleSlides(config.activeGallery, activeSlide, visibleSlideCount), [config.activeGallery, activeSlide, visibleSlideCount]);
  const showDesktopArrows = windowWidth >= 1024;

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

  useEffect(() => {
    const title = "Seja bem-vindo à JR Barbearia";
    let index = 0;

    const interval = window.setInterval(() => {
      setTypedText(title.slice(0, index + 1));
      index += 1;
      if (index >= title.length) {
        window.clearInterval(interval);
      }
    }, 75);

    const timeout = window.setTimeout(() => {
      setSplashVisible(false);
    }, 2800);

    return () => {
      window.clearInterval(interval);
      window.clearTimeout(timeout);
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setWindowWidth(window.innerWidth);
    const onResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (isCarouselPaused || !config.activeGallery.length) return;
    const interval = window.setInterval(() => {
      setActiveSlide((current) => (current + 1) % slideCount);
    }, 4200);
    return () => window.clearInterval(interval);
  }, [isCarouselPaused, slideCount, config.activeGallery.length]);

  function chooseService(serviceName: string) {
    setSelectedService(serviceName);
    window.setTimeout(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 40);
  }

  function prevSlide() {
    setActiveSlide((current) => (current - 1 + slideCount) % slideCount);
  }

  function nextSlide() {
    setActiveSlide((current) => (current + 1) % slideCount);
  }

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    setTouchStartX(event.clientX);
    setIsCarouselPaused(true);
  }

  function handlePointerUp(event: React.PointerEvent<HTMLDivElement>) {
    if (touchStartX === null) {
      setIsCarouselPaused(false);
      return;
    }

    const delta = event.clientX - touchStartX;
    if (delta > 40) {
      prevSlide();
    } else if (delta < -40) {
      nextSlide();
    }

    setTouchStartX(null);
    setIsCarouselPaused(false);
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-ink text-bone">
      {splashVisible ? (
        <div className="splash-overlay" aria-hidden="true">
          <div className="splash-card">
            <h1 className="splash-title">JR</h1>
            <p className="splash-subtitle">
              <span className="typing-text">{typedText}</span>
            </p>
          </div>
        </div>
      ) : null}

      <header className="relative min-h-[92vh] overflow-hidden border-b border-white/10">
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${config.heroImage.src})` }} />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(4,9,18,0.96)_0%,rgba(4,8,18,0.90)_55%,rgba(4,8,18,0.78)_100%)]" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-ink to-transparent" />

        <nav className="absolute inset-x-0 top-0 z-10">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
            <a href="#home" className="flex items-center gap-3 text-white" aria-label="JR Barbearia">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-copper text-sm font-black text-ink">JR</span>
              <span className="font-semibold text-white">{config.settings.brandName}</span>
            </a>
            <div className="hidden items-center gap-6 text-sm text-white/72 md:flex">
              <a className="transition hover:text-white" href="#trabalhos">
                Cortes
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

        <div className="relative z-10 mx-auto grid w-full max-w-7xl gap-10 px-5 pb-16 pt-24 sm:px-8 sm:pt-28 lg:grid-cols-[1.02fr_0.98fr] lg:items-end lg:pt-32">
          <div className="max-w-3xl">
            <div className="flex flex-wrap gap-3">
              <span className="service-pill">Padrão premium</span>
              <span className="service-pill">Glow azul</span>
            </div>

            <h1 className="mt-8 max-w-3xl text-4xl font-black leading-tight text-white sm:text-5xl lg:text-6xl">
              Corte, barba e presença com padrão premium.
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-white/75 sm:text-xl">
              Bem-vindo à JR Barbearia. Escolhe o teu serviço, confere as promoções ativas e marca o teu horário com rapidez, organização e estilo.
            </p>

            <div className="mt-10 flex flex-col gap-3 sm:flex-row">
              <a href="#marcacao" className="premium-button inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-copper px-6 py-3 text-sm font-bold text-ink shadow-glow transition hover:bg-[#6b9eff]">
                Marcar horário
              </a>
              <a href="#servicos" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/15 bg-white/6 px-6 py-3 text-sm font-semibold text-white transition hover:border-copper/50 hover:bg-white/12">
                Ver serviços
              </a>
              <a href={generalWhatsappUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-copper/20 bg-copper/10 px-6 py-3 text-sm font-semibold text-white transition hover:border-copper/40 hover:bg-copper/20">
                Suporte WhatsApp
              </a>
            </div>
          </div>

          <div className="hidden justify-end lg:flex">
            <div className="glass-panel max-w-md rounded-[32px] border border-white/10 p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-copper">Destaque</p>
              <h2 className="mt-4 text-2xl font-semibold text-white">Corte moderno, barba alinhada e acabamento com presença.</h2>
              <p className="mt-4 text-sm leading-6 text-white/70">
                Atendimento pensado para quem busca um visual limpo, confiante e alinhado. Cada serviço é feito com cuidado, acabamento e toque premium.
              </p>
              <div className="mt-6 grid gap-3 text-sm text-white/75">
                <div className="service-pill">Detalhe no acabamento</div>
                <div className="service-pill">Suporte pelo WhatsApp</div>
                <div className="service-pill">Visual moderno e premium</div>
              </div>
            </div>
          </div>
        </div>
      </header>

      <section id="marcacao" ref={formRef} className="border-b border-white/10 px-5 py-16 sm:px-8 sm:py-20">
        <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
          <Reveal className="pt-2">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-copper">Marcação</p>
            <h2 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">Seu próximo corte começa com uma marcação.</h2>
            <p className="mt-4 text-base leading-7 text-white/68">Clique no botão, escolha seu horário e fale direto com o JR.</p>
            <div className="mt-6 rounded-lg border border-white/10 bg-white/[0.045] p-5">
              <p className="font-semibold text-white">Os horários disponíveis mudam conforme o serviço escolhido.</p>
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


      <section id="trabalhos" className="border-b border-white/10 px-5 py-16 sm:px-8 sm:py-20">
        <Reveal>
          <SectionTitle
            eyebrow="Galeria"
            title="Cortes em destaque"
            copy="Veja a galeria automática e escolha o estilo que combina com você."
          />
        </Reveal>

        <div className="mx-auto mt-10 max-w-7xl">
          <div
            className="relative overflow-hidden rounded-[28px] border border-white/10 bg-[#090d14] p-4 shadow-glow"
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerCancel={() => {
              setTouchStartX(null);
              setIsCarouselPaused(false);
            }}
            onPointerLeave={() => {
              setTouchStartX(null);
              setIsCarouselPaused(false);
            }}
            onMouseEnter={() => setIsCarouselPaused(true)}
            onMouseLeave={() => setIsCarouselPaused(false)}
            style={{ touchAction: "pan-y" }}
          >
            {showDesktopArrows ? (
              <button type="button" onClick={prevSlide} className="carousel-arrow left-4 hidden lg:grid">
                <ArrowLeft className="size-5" aria-hidden />
              </button>
            ) : null}
            {showDesktopArrows ? (
              <button type="button" onClick={nextSlide} className="carousel-arrow right-4 hidden lg:grid">
                <ArrowRight className="size-5" aria-hidden />
              </button>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-1 lg:grid-cols-4">
              {visibleSlides.map((image) => (
                <article key={image.id} className="carousel-card group">
                  <button type="button" onClick={() => setLightboxImage(image)} className="block w-full text-left">
                    <div className="relative overflow-hidden bg-[#0d1424]">
                      <img src={image.src} alt={image.alt} className="h-80 w-full object-cover transition duration-500 group-hover:scale-105" />
                    </div>
                    <div className="caption">
                      <p className="text-lg font-semibold text-white">{image.title}</p>
                      <p className="mt-2 text-sm uppercase tracking-[0.18em] text-white/50">{image.category}</p>
                    </div>
                  </button>
                </article>
              ))}
            </div>

            <div className="mt-5 flex items-center justify-center gap-2 px-2">
              {config.activeGallery.map((_, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => setActiveSlide(index)}
                  className={`carousel-dot ${activeSlide === index ? "active" : ""}`}
                  aria-label={`Slide ${index + 1}`}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {lightboxImage ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/90 p-4" role="dialog" aria-modal="true">
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-full bg-white text-ink transition hover:bg-copper"
            aria-label="Fechar imagem"
          >
            <X className="size-5" aria-hidden />
          </button>
          <figure className="w-full max-w-4xl">
            <img src={lightboxImage.src} alt={lightboxImage.alt} className="max-h-[78vh] w-full rounded-[28px] object-contain" />
            <figcaption className="mt-4 flex flex-col gap-2 text-white">
              <span className="text-lg font-semibold">{lightboxImage.title}</span>
              <span className="text-sm uppercase tracking-[0.16em] text-white/60">{lightboxImage.category}</span>
            </figcaption>
          </figure>
        </div>
      ) : null}

      <section id="servicos" className="border-b border-white/10 px-5 py-16 sm:px-8 sm:py-20">
        <Reveal>
          <SectionTitle
            eyebrow="Serviços"
            title="Escolhe o serviço e envia o pedido em poucos segundos."
            copy="Corte masculino, barba, sobrancelha, acabamento e pacotes com marcação pelo sistema e suporte no WhatsApp."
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
                  <span className="grid h-11 w-11 place-items-center rounded-md bg-copper/14 text-copper">
                    {service.isFeatured ? <Sparkles className="size-5" aria-hidden /> : <Scissors className="size-5" aria-hidden />}
                  </span>
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
                  <span className="rounded-md bg-white/8 px-3 py-2 font-semibold text-white">{formatServicePrice(service, config.settings.showPrices)}</span>
                  <span className="rounded-md bg-white/8 px-3 py-2 text-white/62">{service.duration}</span>
                </div>
                <button
                  type="button"
                  onClick={() => chooseService(service.name)}
                  className="premium-button mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-white px-4 py-2.5 text-sm font-bold text-ink hover:bg-copper"
                >
                  Marcar este serviço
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
            eyebrow="Promoções"
            title="Aproveite as promoções ativas"
            copy="Ofertas pensadas para quem busca corte, barba e presença com economia e estilo premium."
          />
        </Reveal>
        <div className="mx-auto mt-10 grid max-w-7xl gap-6 sm:grid-cols-2">
          {["Corte + Barba Especial", "Combo Corte + Barba", "Cliente Fiel", "Sobrancelha + Corte"].map((item) => (
            <Reveal key={item}>
              <div className="rounded-lg border border-white/10 bg-ink p-6">
                <p className="text-lg font-semibold text-white">{item}</p>
                <p className="mt-3 text-sm leading-6 text-white/65">Solicite a promoção no WhatsApp e garanta condições especiais para a sua próxima visita.</p>
              </div>
            </Reveal>
          ))}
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
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-copper px-5 py-3 text-sm font-bold text-ink transition hover:bg-[#6b9eff]"
              >
                <MapPin className="size-4" aria-hidden />
                Ver no Google Maps
              </a>
              <a
                href={generalWhatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/18 bg-white/8 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/14"
              >
                <MessageCircle className="size-4" aria-hidden />
                Suporte WhatsApp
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
            className="mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/18 bg-white/8 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/14"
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
              className="premium-button mt-7 inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-copper px-5 py-3 text-sm font-bold text-ink hover:bg-[#6b9eff]"
            >
              <MessageCircle className="size-4" aria-hidden />
              Suporte WhatsApp
            </a>
          </div>
        </Reveal>
      </section>

      <a
        href={generalWhatsappUrl}
        target="_blank"
        rel="noreferrer"
        className="premium-button fixed bottom-4 right-4 z-40 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-copper px-4 py-3 text-sm font-black text-ink shadow-lg hover:bg-[#6b9eff] sm:hidden"
      >
        <MessageCircle className="size-4" aria-hidden />
        Suporte WhatsApp
      </a>
    </main>
  );
}
