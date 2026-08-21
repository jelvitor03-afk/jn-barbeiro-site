export type Service = {
  id: string;
  title: string;
  description: string;
  optional?: boolean;
};

export type GalleryImage = {
  src: string;
  alt: string;
  caption: string;
};

function publicEnv(key: string, fallback: string) {
  return process.env[key]?.trim() || fallback;
}

export const services: Service[] = [
  {
    id: "corte-masculino",
    title: "Corte masculino",
    description: "Corte alinhado ao teu estilo, com acabamento limpo e atenção ao detalhe.",
  },
  {
    id: "degrade",
    title: "Degradê",
    description: "Transição limpa, laterais bem trabalhadas e finalização moderna.",
  },
  {
    id: "barba",
    title: "Barba",
    description: "Barba alinhada, contorno definido e acabamento cuidado.",
  },
  {
    id: "corte-barba",
    title: "Corte + barba",
    description: "Serviço completo para sair com presença e visual pronto.",
  },
  {
    id: "freestyle-design",
    title: "Freestyle/design",
    description: "Detalhes personalizados para quem quer um corte com assinatura própria.",
  },
  {
    id: "domicilio",
    title: "Atendimento ao domicílio",
    description: "Opção configurável, sujeita a confirmação direta com o barbeiro.",
    optional: true,
  },
];

export const galleryImages: GalleryImage[] = [
  { src: "/gallery/work-01.svg", alt: "Placeholder de degradê limpo", caption: "Degradê limpo" },
  { src: "/gallery/work-02.svg", alt: "Placeholder de corte moderno", caption: "Corte moderno" },
  { src: "/gallery/work-03.svg", alt: "Placeholder de barba alinhada", caption: "Barba alinhada" },
  { src: "/gallery/work-04.svg", alt: "Placeholder de freestyle", caption: "Freestyle" },
  { src: "/gallery/work-05.svg", alt: "Placeholder de corte e finalização", caption: "Corte + finalização" },
  { src: "/gallery/work-06.svg", alt: "Placeholder de degradê sombreado", caption: "Degradê limpo" },
  { src: "/gallery/work-07.svg", alt: "Placeholder de corte texturizado", caption: "Corte moderno" },
  { src: "/gallery/work-08.svg", alt: "Placeholder de barba com contorno", caption: "Barba alinhada" },
  { src: "/gallery/work-09.svg", alt: "Placeholder de design lateral", caption: "Freestyle" },
  { src: "/gallery/work-10.svg", alt: "Placeholder de acabamento com navalha", caption: "Corte + finalização" },
];

export function getSiteConfig() {
  const address = publicEnv("NEXT_PUBLIC_BUSINESS_ADDRESS", "Rua Luiz Barroso Nº44, Vila Nova de Famalicão");

  return {
  brandName: publicEnv("NEXT_PUBLIC_SITE_NAME", "JR Barbearia"),
  instagramHandle: publicEnv("NEXT_PUBLIC_INSTAGRAM_HANDLE", "jr_barbearia"),
  instagramUrl: publicEnv("NEXT_PUBLIC_INSTAGRAM_URL", "https://www.instagram.com/jr_barbearia/"),
    whatsappNumber: publicEnv("NEXT_PUBLIC_WHATSAPP_NUMBER", ""),
    address,
    mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`,
    hours: publicEnv("NEXT_PUBLIC_BUSINESS_HOURS", "09h às 20h"),
    location: "Vila Nova de Famalicão",
    services,
    galleryImages,
  };
}

export type SiteConfig = ReturnType<typeof getSiteConfig>;
