export const GALLERY_CATEGORIES = ["corte", "barba", "degradê", "freestyle", "domicílio"] as const;

export type GalleryCategory = (typeof GALLERY_CATEGORIES)[number];

export type GeneralSettings = {
  brandName: string;
  slogan: string;
  whatsappNumber: string;
  instagramHandle: string;
  instagramUrl: string;
  address: string;
  hours: string;
  mapsUrl: string;
  showPrices: boolean;
  closedDates?: string[];
};

export type PublicService = {
  id: string;
  name: string;
  description: string;
  price: string;
  duration: string;
  isActive: boolean;
  isFeatured: boolean;
};

export type GalleryItem = {
  id: string;
  src: string;
  title: string;
  category: GalleryCategory;
  isActive: boolean;
  isHero: boolean;
  order: number;
  alt: string;
};

export type SiteConfig = {
  settings: GeneralSettings;
  services: PublicService[];
  gallery: GalleryItem[];
};

export type PublicSiteConfig = SiteConfig & {
  activeServices: PublicService[];
  activeGallery: GalleryItem[];
  heroImage: GalleryItem;
};
