/**
 * ============================================================================
 * CONTEÚDO EDITÁVEL PELO PAINEL (MODO DEMONSTRAÇÃO)
 * ============================================================================
 * Projetos, serviços, FAQ e dados da empresa podem ser editados em /admin.
 * Com o Supabase configurado, as edições ficam na tabela `site_content` e
 * valem para todos os visitantes (carregadas por `src/hooks/use-site-content.ts`).
 * Sem ele, ficam no navegador (localStorage) de quem editou.
 * Sem edição, valem os padrões de `src/config` e `src/data`.
 * ============================================================================
 */

import { siteConfig } from "@/config/site";
import { companyStats } from "@/config/stats";
import type { CompanyStat } from "@/types";

export const CONTENT_KEYS = {
  settings: "content:site-settings",
  projects: "content:projects",
  solutions: "content:solutions",
  faq: "content:faq",
  /** Textos padrão dos orçamentos por serviço (só as personalizações). */
  quoteTexts: "content:quote-texts",
} as const;

export const CONTENT_CHANGE_EVENT = "site-content-change";

/* ------------------------------ Armazenamento ------------------------------ */

/** Conteúdo vindo do banco; preenchido por `use-site-content` quando o Supabase está configurado. */
export const remoteContent = {
  enabled: process.env.NEXT_PUBLIC_BACKEND === "cloudflare",
  loaded: false,
  values: new Map<string, unknown>(),
};

/** Lê um conteúdo salvo; `null` quando não há edição (ou fora do navegador). */
export function readContent<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  if (remoteContent.enabled) return (remoteContent.values.get(key) as T | undefined) ?? null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

/** Grava (ou, com `null`, apaga e volta ao padrão) um conteúdo. Retorna `false` se não couber. */
export function writeContent<T>(key: string, value: T | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent(CONTENT_CHANGE_EVENT, { detail: key }));
    return true;
  } catch {
    return false;
  }
}

/* --------------------------- Dados da empresa ------------------------------ */

export interface BusinessHour {
  label: string;
  value: string;
}

/** Páginas internas com foto de tópico editável no painel. */
export type PageImageKey = "energiaSolar" | "carregadores" | "eletropostos" | "sobre" | "projetos" | "contato" | "orcamento";

export interface PageImageOverride {
  image: string;
  alt: string;
}

export interface SiteSettings {
  /** Foto do topo (hero) da página inicial; "" usa a foto padrão da usina. */
  heroImage: string;
  heroImageAlt: string;
  /** Fotos das páginas internas; sem troca, vale a foto padrão do tópico. */
  pageImages: Partial<Record<PageImageKey, PageImageOverride>>;
  legalName: string;
  cnpj: string;
  contact: {
    phoneDisplay: string;
    whatsappDisplay: string;
    email: string;
  };
  whatsappDefaultMessage: string;
  address: {
    street: string;
    district: string;
    city: string;
    state: string;
    zipCode: string;
    mapsUrl: string;
  };
  serviceArea: string;
  businessHours: BusinessHour[];
  social: {
    instagram: string;
    facebook: string;
    linkedin: string;
    youtube: string;
  };
  stats: CompanyStat[];
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  heroImage: "",
  heroImageAlt: "",
  pageImages: {},
  legalName: siteConfig.legalName,
  cnpj: siteConfig.cnpj,
  contact: {
    phoneDisplay: siteConfig.contact.phoneDisplay,
    whatsappDisplay: siteConfig.contact.whatsappDisplay,
    email: siteConfig.contact.email,
  },
  whatsappDefaultMessage: siteConfig.whatsappDefaultMessage,
  address: { ...siteConfig.address, mapsUrl: siteConfig.address.mapsUrl ?? "" },
  serviceArea: siteConfig.serviceArea,
  businessHours: siteConfig.businessHours.map((item) => ({ ...item })),
  social: {
    instagram: siteConfig.social.instagram ?? "",
    facebook: siteConfig.social.facebook ?? "",
    linkedin: siteConfig.social.linkedin ?? "",
    youtube: siteConfig.social.youtube ?? "",
  },
  stats: companyStats.map((stat) => ({ ...stat })),
};

/**
 * Só aceita links http(s), mailto:, tel: e caminhos internos ("/..."); qualquer
 * outro (ex.: "javascript:") vira "" e o link não aparece. Proteção extra para
 * links editados no painel.
 */
export function safeUrl(value: string | null | undefined) {
  const url = (value ?? "").trim();
  return /^(https?:\/\/|mailto:|tel:|\/(?![\/\\]))/i.test(url) ? url : "";
}

/**
 * Foto editada no painel: só endereço do próprio site/servidor, https ou
 * imagem embutida (data:) nos formatos aceitos pelo envio de fotos.
 * Qualquer outro valor vira "" e a foto não aparece.
 */
export function safeImageUrl(value: string | null | undefined) {
  const url = (value ?? "").trim();
  return /^(https:\/\/|\/(?![\/\\])|data:image\/(?:jpeg|png|webp);base64,)/i.test(url) ? url : "";
}

const PAGE_IMAGE_KEYS: PageImageKey[] = ["energiaSolar", "carregadores", "eletropostos", "sobre", "projetos", "contato", "orcamento"];

/** Só mantém fotos de páginas conhecidas e com endereço seguro. */
function sanitizePageImages(saved: SiteSettings["pageImages"] | undefined): SiteSettings["pageImages"] {
  if (!saved || typeof saved !== "object") return {};
  const result: SiteSettings["pageImages"] = {};
  for (const key of PAGE_IMAGE_KEYS) {
    const entry = saved[key];
    const image = safeImageUrl(entry?.image);
    if (image) result[key] = { image, alt: typeof entry?.alt === "string" ? entry.alt : "" };
  }
  return result;
}

/** Completa um registro salvo com os padrões (campos novos continuam funcionando). */
export function mergeSiteSettings(saved: Partial<SiteSettings> | null): SiteSettings {
  if (!saved) return DEFAULT_SITE_SETTINGS;
  const base = DEFAULT_SITE_SETTINGS;
  const social = { ...base.social, ...saved.social };
  return {
    ...base,
    ...saved,
    heroImage: safeImageUrl(saved.heroImage),
    heroImageAlt: typeof saved.heroImageAlt === "string" ? saved.heroImageAlt : "",
    pageImages: sanitizePageImages(saved.pageImages),
    contact: { ...base.contact, ...saved.contact },
    address: { ...base.address, ...saved.address, mapsUrl: safeUrl(saved.address?.mapsUrl ?? base.address.mapsUrl) },
    social: {
      instagram: safeUrl(social.instagram),
      facebook: safeUrl(social.facebook),
      linkedin: safeUrl(social.linkedin),
      youtube: safeUrl(social.youtube),
    },
    businessHours: saved.businessHours ?? base.businessHours,
    stats: saved.stats ?? base.stats,
  };
}

/** Dados atuais da empresa (para código fora de componentes, ex.: contratos). */
export function getSiteSettings() {
  return mergeSiteSettings(readContent<Partial<SiteSettings>>(CONTENT_KEYS.settings));
}

const digits = (value: string) => value.replace(/\D/g, "");

/** "(11) 96298-6718" → "5511962986718" (acrescenta o 55 quando faltar). */
export function toInternationalPhone(display: string) {
  const value = digits(display);
  return value.startsWith("55") && value.length >= 12 ? value : `55${value}`;
}

export function phoneHref(settings: SiteSettings) {
  return `+${toInternationalPhone(settings.contact.phoneDisplay)}`;
}

export function whatsappUrl(settings: SiteSettings, message = settings.whatsappDefaultMessage) {
  return `https://wa.me/${toInternationalPhone(settings.contact.whatsappDisplay)}?text=${encodeURIComponent(message)}`;
}

export function companyAddressLine(settings: SiteSettings) {
  const { street, district, city, state, zipCode } = settings.address;
  return `${street}, ${district}, ${city}/${state}, CEP ${zipCode}`;
}
