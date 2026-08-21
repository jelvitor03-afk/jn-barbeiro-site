import { randomUUID } from "crypto";
import { mkdir, readFile, rename, writeFile } from "fs/promises";
import path from "path";

import {
  GALLERY_CATEGORIES,
  type GalleryCategory,
  type GalleryItem,
  type GeneralSettings,
  type PublicService,
  type PublicSiteConfig,
  type SiteConfig,
} from "@/lib/site-config-types";
import { getSupabaseAdmin } from "@/lib/supabase-server";

function publicEnv(key: string, fallback: string) {
  return process.env[key]?.trim() || fallback;
}

const defaultSettings: GeneralSettings = {
  brandName: publicEnv("NEXT_PUBLIC_SITE_NAME", "JR Barbearia"),
  slogan: "Corte, barba e presença com padrão premium.",
  whatsappNumber: publicEnv("NEXT_PUBLIC_WHATSAPP_NUMBER", "351000000000"),
  instagramHandle: publicEnv("NEXT_PUBLIC_INSTAGRAM_HANDLE", "jr_barbearia"),
  instagramUrl: publicEnv("NEXT_PUBLIC_INSTAGRAM_URL", "https://www.instagram.com/jr_barbearia/"),
  address: publicEnv("NEXT_PUBLIC_BUSINESS_ADDRESS", "Rua Luiz Barroso Nº44, Vila Nova de Famalicão"),
  hours: publicEnv("NEXT_PUBLIC_BUSINESS_HOURS", "10h às 18h"),
  mapsUrl: "",
  showPrices: true,
  closedDates: [],
};

const defaultServices: PublicService[] = [
  {
    id: "corte-masculino",
    name: "Corte Masculino",
    description: "Corte alinhado, acabamento limpo e presença para o dia a dia.",
    price: "A partir de 10€",
    duration: "30 min",
    isActive: true,
    isFeatured: true,
  },
  {
    id: "barba",
    name: "Barba",
    description: "Barba alinhada, contorno definido e acabamento com padrão premium.",
    price: "A partir de 10€",
    duration: "30 min",
    isActive: true,
    isFeatured: true,
  },
  {
    id: "corte-barba",
    name: "Corte + Barba",
    description: "Serviço completo para renovar o teu visual com força e estilo.",
    price: "A partir de 18€",
    duration: "60 min",
    isActive: true,
    isFeatured: true,
  },
  {
    id: "sobrancelha",
    name: "Sobrancelha",
    description: "Acabamento de sobrancelha com cuidado preciso e definição natural.",
    price: "A partir de 8€",
    duration: "15 min",
    isActive: true,
    isFeatured: false,
  },
  {
    id: "acabamento",
    name: "Acabamento",
    description: "Toque final com navalha, limpeza e brilho para um visual impecável.",
    price: "A partir de 10€",
    duration: "20 min",
    isActive: true,
    isFeatured: false,
  },
  {
    id: "pacote-combo",
    name: "Pacote / Combo",
    description: "Combo Corte + Barba para quem quer atendimento completo em uma unica marcacao.",
    price: "Sob consulta",
    duration: "60 min",
    isActive: true,
    isFeatured: false,
  },
];

const defaultGallery: GalleryItem[] = [
  ["authorized/jn-beard-02.jpeg", "Barba alinhada", "barba", true],
  ["authorized/jn-cut-03.jpeg", "Degradê limpo", "degradê", false],
  ["authorized/jn-cut-01.jpeg", "Corte moderno", "corte", false],
  ["authorized/jn-cut-02.jpeg", "Corte texturizado", "corte", false],
  ["authorized/jn-beard-01.jpeg", "Corte + barba", "barba", false],
  ["authorized/jn-cut-04.jpeg", "Corte finalizado", "corte", false],
  ["authorized/jn-freestyle-01.jpeg", "Freestyle/design", "freestyle", false],
  ["authorized/jn-color-01.jpeg", "Coloração platinada", "freestyle", false],
  ["authorized/jn-profile-01.jpeg", "Perfil Instagram", "corte", false],
  ["authorized/jn-grid-01.jpeg", "Grade de trabalhos", "corte", false],
].map(([fileName, title, category, isHero], index) => ({
  id: `gallery-${index + 1}`,
  src: `/images/gallery/${fileName}`,
  title: String(title),
  category: category as GalleryCategory,
  isActive: true,
  isHero: Boolean(isHero),
  order: index + 1,
  alt: `Imagem da JR Barbearia - ${title}`,
}));

const defaultConfig: SiteConfig = {
  settings: {
    ...defaultSettings,
    mapsUrl: publicEnv(
      "NEXT_PUBLIC_GOOGLE_MAPS_URL",
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(defaultSettings.address)}`,
    ),
  },
  services: defaultServices,
  gallery: defaultGallery,
};

type SupabaseSiteConfigRow = {
  id: string;
  config: SiteConfig;
  updated_at: string;
};

function getDataFilePath() {
  const configured = process.env.SITE_CONFIG_DATA_FILE?.trim();
  return configured ? path.resolve(process.cwd(), configured) : path.join(process.cwd(), "data", "site-config.json");
}

function normalizeText(value: unknown, fallback = "", maxLength = 500) {
  const text = String(value ?? fallback)
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);

  return text || fallback;
}

function normalizeBoolean(value: unknown, fallback = false) {
  return typeof value === "boolean" ? value : fallback;
}

function normalizeClosedDates(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return Array.from(
    new Set(
      value
        .map((date) => normalizeText(date, "", 30))
        .filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date)),
    ),
  ).sort();
}

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
}

function normalizeCategory(value: unknown): GalleryCategory {
  return GALLERY_CATEGORIES.includes(value as GalleryCategory) ? (value as GalleryCategory) : "corte";
}

function sanitizeSettings(settings: Partial<GeneralSettings> = {}): GeneralSettings {
  const address = normalizeText(settings.address, defaultConfig.settings.address, 200);
  const mapsUrl =
    normalizeText(settings.mapsUrl, "", 400) ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  const instagramHandle = normalizeText(settings.instagramHandle, defaultConfig.settings.instagramHandle, 80).replace(/^@/, "");

  return {
    brandName: normalizeText(settings.brandName, defaultConfig.settings.brandName, 120),
    slogan: normalizeText(settings.slogan, defaultConfig.settings.slogan, 220),
    whatsappNumber: normalizeText(settings.whatsappNumber, defaultConfig.settings.whatsappNumber, 40),
    instagramHandle,
    instagramUrl:
      normalizeText(settings.instagramUrl, "", 300) || `https://www.instagram.com/${instagramHandle.replace(/^@/, "")}/`,
    address,
    hours: normalizeText(settings.hours, defaultConfig.settings.hours, 80),
    mapsUrl,
    showPrices: normalizeBoolean(settings.showPrices, defaultConfig.settings.showPrices),
    closedDates: normalizeClosedDates(settings.closedDates),
  };
}

function sanitizeService(service: Partial<PublicService>, index = 0): PublicService {
  const name = normalizeText(service.name, "Novo serviço", 120);
  return {
    id: normalizeText(service.id, slugify(name) || randomUUID(), 100),
    name,
    description: normalizeText(service.description, "Descrição curta do serviço.", 260),
    price: normalizeText(service.price, "Sob consulta", 80),
    duration: normalizeText(service.duration, "A confirmar", 80),
    isActive: normalizeBoolean(service.isActive, true),
    isFeatured: normalizeBoolean(service.isFeatured, false),
  };
}

function sanitizeGalleryItem(item: Partial<GalleryItem>, index = 0): GalleryItem {
  const title = normalizeText(item.title, "Imagem da galeria", 120);
  return {
    id: normalizeText(item.id, randomUUID(), 100),
    src: normalizeText(item.src, "/images/gallery/work-01.svg", 300),
    title,
    category: normalizeCategory(item.category),
    isActive: normalizeBoolean(item.isActive, true),
    isHero: normalizeBoolean(item.isHero, false),
    order: Number.isFinite(Number(item.order)) ? Number(item.order) : index + 1,
    alt: normalizeText(item.alt, `Imagem autorizada ou placeholder de ${title}`, 180),
  };
}

function sanitizeConfig(config: Partial<SiteConfig> = {}): SiteConfig {
  const settings = sanitizeSettings({ ...defaultConfig.settings, ...config.settings });
  const services = (config.services?.length ? config.services : defaultConfig.services).map(sanitizeService);
  const gallery = (config.gallery?.length ? config.gallery : defaultConfig.gallery)
    .map(sanitizeGalleryItem)
    .sort((a, b) => a.order - b.order)
    .map((item, index) => ({ ...item, order: index + 1 }));

  const heroId = gallery.find((item) => item.isHero)?.id;
  const normalizedGallery = gallery.map((item, index) => ({
    ...item,
    isHero: heroId ? item.id === heroId : index === 0,
  }));

  return { settings, services, gallery: normalizedGallery };
}

async function ensureStore() {
  const dataFile = getDataFilePath();
  await mkdir(path.dirname(dataFile), { recursive: true });

  try {
    await readFile(dataFile, "utf8");
  } catch {
    await writeConfigToFile(defaultConfig);
  }
}

async function writeConfigToFile(config: SiteConfig) {
  const dataFile = getDataFilePath();
  const tempFile = `${dataFile}.tmp`;
  await mkdir(path.dirname(dataFile), { recursive: true });
  await writeFile(tempFile, `${JSON.stringify(sanitizeConfig(config), null, 2)}\n`, "utf8");
  await rename(tempFile, dataFile);
}

async function writeSiteConfig(config: SiteConfig) {
  const sanitized = sanitizeConfig(config);
  const supabase = getSupabaseAdmin();

  if (supabase) {
    const { error } = await supabase.from("site_config").upsert({
      id: "default",
      config: sanitized,
      updated_at: new Date().toISOString(),
    });

    if (error) {
      throw new Error(`Erro ao guardar configuração no Supabase: ${error.message}`);
    }

    return;
  }

  await writeConfigToFile(sanitized);
}

export async function getSiteConfig(): Promise<SiteConfig> {
  const supabase = getSupabaseAdmin();

  if (supabase) {
    const { data, error } = await supabase
      .from("site_config")
      .select("id, config, updated_at")
      .eq("id", "default")
      .maybeSingle();

    if (error) {
      throw new Error(`Erro ao ler configuração no Supabase: ${error.message}`);
    }

    if (!data) {
      await writeSiteConfig(defaultConfig);
      return sanitizeConfig(defaultConfig);
    }

    return sanitizeConfig((data as SupabaseSiteConfigRow).config);
  }

  await ensureStore();

  try {
    const raw = await readFile(getDataFilePath(), "utf8");
    return sanitizeConfig(JSON.parse(raw) as SiteConfig);
  } catch {
    await writeConfigToFile(defaultConfig);
    return sanitizeConfig(defaultConfig);
  }
}

export async function getPublicSiteConfig(): Promise<PublicSiteConfig> {
  const config = await getSiteConfig();
  const activeServices = config.services.filter((service) => service.isActive);
  const activeGallery = config.gallery.filter((item) => item.isActive).sort((a, b) => a.order - b.order);
  const heroImage = activeGallery.find((item) => item.isHero) ?? activeGallery[0] ?? config.gallery[0];

  return {
    ...config,
    activeServices,
    activeGallery,
    heroImage,
  };
}

export async function updateGeneralSettings(settings: Partial<GeneralSettings>) {
  const config = await getSiteConfig();
  const nextConfig = {
    ...config,
    settings: sanitizeSettings({ ...config.settings, ...settings }),
  };
  await writeSiteConfig(nextConfig);
  return nextConfig.settings;
}

export async function createService(input: Partial<PublicService>) {
  const config = await getSiteConfig();
  const service = sanitizeService({
    ...input,
    id: input.id || `${slugify(String(input.name ?? "servico"))}-${randomUUID().slice(0, 8)}`,
  });
  const nextConfig = { ...config, services: [...config.services, service] };
  await writeSiteConfig(nextConfig);
  return service;
}

export async function updateService(id: string, input: Partial<PublicService>) {
  const config = await getSiteConfig();
  const index = config.services.findIndex((service) => service.id === id);

  if (index === -1) {
    return null;
  }

  const nextServices = [...config.services];
  nextServices[index] = sanitizeService({ ...nextServices[index], ...input, id });
  await writeSiteConfig({ ...config, services: nextServices });
  return nextServices[index];
}

export async function deleteService(id: string) {
  const config = await getSiteConfig();
  const nextServices = config.services.filter((service) => service.id !== id);

  if (nextServices.length === config.services.length) {
    return false;
  }

  await writeSiteConfig({ ...config, services: nextServices });
  return true;
}

export async function createGalleryItem(input: Partial<GalleryItem>) {
  const config = await getSiteConfig();
  const item = sanitizeGalleryItem({
    ...input,
    id: input.id || randomUUID(),
    order: config.gallery.length + 1,
  });
  const nextGallery = input.isHero
    ? config.gallery.map((galleryItem) => ({ ...galleryItem, isHero: false }))
    : config.gallery;
  const nextConfig = { ...config, gallery: [...nextGallery, item] };
  await writeSiteConfig(nextConfig);
  return item;
}

export async function updateGalleryItem(id: string, input: Partial<GalleryItem>) {
  const config = await getSiteConfig();
  const index = config.gallery.findIndex((item) => item.id === id);

  if (index === -1) {
    return null;
  }

  const nextGallery = config.gallery.map((item) => (input.isHero ? { ...item, isHero: false } : item));
  nextGallery[index] = sanitizeGalleryItem({ ...nextGallery[index], ...input, id }, index);
  await writeSiteConfig({ ...config, gallery: nextGallery });
  return nextGallery[index];
}

export async function deleteGalleryItem(id: string) {
  const config = await getSiteConfig();
  const nextGallery = config.gallery.filter((item) => item.id !== id);

  if (nextGallery.length === config.gallery.length) {
    return false;
  }

  await writeSiteConfig({ ...config, gallery: nextGallery });
  return true;
}

export async function reorderGalleryItem(id: string, direction: "up" | "down") {
  const config = await getSiteConfig();
  const gallery = [...config.gallery].sort((a, b) => a.order - b.order);
  const index = gallery.findIndex((item) => item.id === id);
  const targetIndex = direction === "up" ? index - 1 : index + 1;

  if (index === -1 || targetIndex < 0 || targetIndex >= gallery.length) {
    return null;
  }

  const [item] = gallery.splice(index, 1);
  gallery.splice(targetIndex, 0, item);
  const nextGallery = gallery.map((galleryItem, orderIndex) => ({ ...galleryItem, order: orderIndex + 1 }));
  await writeSiteConfig({ ...config, gallery: nextGallery });
  return nextGallery[targetIndex];
}
