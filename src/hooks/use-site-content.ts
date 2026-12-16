"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { projects as defaultProjects } from "@/data/projects";
import { solutions as defaultSolutions, type Solution } from "@/data/solutions";
import { OLD_CHARGER_IMAGE } from "@/data/solution-images";
import { faqItems as defaultFaq } from "@/data/faq";
import type { FaqItem, Project } from "@/types";
import {
  CONTENT_CHANGE_EVENT,
  CONTENT_KEYS,
  mergeSiteSettings,
  remoteContent,
  safeImageUrl,
  safeUrl,
  writeContent,
  whatsappUrl,
  type SiteSettings,
} from "@/lib/site-content";
import { fetchSiteContent, hasSession, saveSiteContent, uploadContentImages } from "@/lib/backend/site-content";
import { mergeQuoteTexts, quoteTextOverride, type QuoteTextOverrides, type ServiceQuoteTexts } from "@/lib/quotes";
import type { ServiceType } from "@/types";

/**
 * Conteúdo editável do site.
 * - Com o servidor da Cloudflare: lido do banco (vale para todos os visitantes).
 * - Sem ele (modo demonstração): salvo no navegador de quem editou.
 * No servidor e no primeiro render vale o padrão; logo depois as edições aparecem.
 */

const emit = (key: string) => window.dispatchEvent(new CustomEvent(CONTENT_CHANGE_EVENT, { detail: key }));

let loading: Promise<void> | null = null;
/** O banco não respondeu: o site mostra o padrão e o painel não grava por cima. */
let loadFailed = false;

/** Carrega o conteúdo do banco uma vez por visita. */
function ensureRemoteLoaded() {
  loading ??= fetchSiteContent()
    .then(async (rows) => {
      for (const row of rows) remoteContent.values.set(row.key, row.value);
      remoteContent.loaded = true;
      emit("*");
      await migrateLocalContent();
    })
    .catch(() => {
      loadFailed = true;
      remoteContent.loaded = true;
      emit("*");
    });
  return loading;
}

/** Envia ao banco, uma única vez, as edições feitas antes no navegador do administrador. */
async function migrateLocalContent() {
  const flag = "content:migrated";
  try {
    if (window.localStorage.getItem(flag) || !(await hasSession())) return;
    let ok = true;
    for (const key of Object.values(CONTENT_KEYS)) {
      const raw = window.localStorage.getItem(key);
      if (!raw || remoteContent.values.has(key)) continue;
      const value: unknown = JSON.parse(raw);
      remoteContent.values.set(key, value);
      emit(key);
      ok = (await persistRemote(key, value, false)) && ok;
    }
    if (ok) window.localStorage.setItem(flag, "1");
  } catch {
    /* tenta de novo no próximo acesso */
  }
}

/** Grava no banco (enviando fotos novas ao Storage) e atualiza a memória. */
async function persistRemote(key: string, value: unknown, warn = true) {
  try {
    let stored: unknown = value;
    if ((key === CONTENT_KEYS.projects || key === CONTENT_KEYS.solutions) && Array.isArray(value)) {
      stored = await uploadContentImages(value as { image?: string }[]);
    } else if (key === CONTENT_KEYS.settings && value && typeof value === "object") {
      // Foto do topo embutida vira arquivo no servidor, como as fotos das soluções.
      const settings = value as SiteSettings;
      const pageEntries = Object.entries(settings.pageImages ?? {});
      const [heroUploaded, ...pageUploaded] = await uploadContentImages([
        { image: settings.heroImage },
        ...pageEntries.map(([, entry]) => ({ image: entry.image })),
      ]);
      stored = {
        ...settings,
        heroImage: heroUploaded?.image ?? "",
        pageImages: Object.fromEntries(
          pageEntries.map(([key, entry], index) => [key, { ...entry, image: pageUploaded[index]?.image ?? "" }]),
        ),
      };
    }
    await saveSiteContent(key, stored);
    if (stored !== value && remoteContent.values.get(key) === value) {
      remoteContent.values.set(key, stored);
      emit(key);
    }
    return true;
  } catch {
    if (warn) window.alert("Não foi possível salvar no banco de dados. Verifique sua conexão e tente novamente.");
    return false;
  }
}

/** Grava um conteúdo (`null` volta ao padrão). Retorna `false` se não for possível salvar. */
function saveContent<T>(key: string, value: T | null) {
  if (!remoteContent.enabled) return writeContent(key, value);
  if (loadFailed) {
    window.alert("O conteúdo do banco de dados não carregou. Recarregue a página antes de editar.");
    return false;
  }
  if (value === null) remoteContent.values.delete(key);
  else remoteContent.values.set(key, value);
  emit(key);
  void persistRemote(key, value);
  return true;
}

const cache = new Map<string, { raw: string | null; value: unknown }>();

function snapshot(key: string): unknown {
  if (remoteContent.enabled) return remoteContent.values.get(key) ?? null;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    /* armazenamento indisponível */
  }
  const cached = cache.get(key);
  if (cached && cached.raw === raw) return cached.value;
  let value: unknown = null;
  try {
    value = raw ? JSON.parse(raw) : null;
  } catch {
    value = null;
  }
  cache.set(key, { raw, value });
  return value;
}

function subscribe(callback: () => void) {
  if (remoteContent.enabled) void ensureRemoteLoaded();
  window.addEventListener(CONTENT_CHANGE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(CONTENT_CHANGE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

const noopSubscribe = () => () => {};

/** `true` depois que o componente já está no navegador e as edições foram carregadas. */
export function useContentReady() {
  return useSyncExternalStore(
    remoteContent.enabled ? subscribe : noopSubscribe,
    () => !remoteContent.enabled || remoteContent.loaded,
    () => false,
  );
}

/** Valor salvo de uma chave (`null` = sem edição, usar o padrão). */
function useStoredContent<T>(key: string): T | null {
  return useSyncExternalStore(
    subscribe,
    () => snapshot(key) as T | null,
    () => null,
  );
}

/** Lista editável com padrão: retorna os itens atuais e funções de gravação. */
function useContentList<T>(key: string, defaults: T[]) {
  const saved = useStoredContent<T[]>(key);
  const items = saved ?? defaults;
  const save = useCallback((next: T[]) => saveContent(key, next), [key]);
  const reset = useCallback(() => saveContent(key, null), [key]);
  return { items, customized: saved !== null, save, reset };
}

/* --------------------------------- Hooks ----------------------------------- */

export function useSiteSettings() {
  const saved = useStoredContent<Partial<SiteSettings>>(CONTENT_KEYS.settings);
  const settings = useMemo(() => mergeSiteSettings(saved), [saved]);
  const save = useCallback((next: SiteSettings) => saveContent(CONTENT_KEYS.settings, next), []);
  const reset = useCallback(() => saveContent(CONTENT_KEYS.settings, null), []);
  return { settings, customized: saved !== null, save, reset };
}

/** Link do WhatsApp com o número atual da empresa. */
export function useWhatsAppUrl(message?: string) {
  const { settings } = useSiteSettings();
  return whatsappUrl(settings, message);
}

export function useProjects() {
  const list = useContentList<Project>(CONTENT_KEYS.projects, defaultProjects);
  // Projeto salvo sem foto ganha a foto padrão do assunto (pelo slug).
  const items = useMemo(
    () =>
      list.items.map((item) => {
        if (item.image) return item;
        const fallback = defaultProjects.find((project) => project.slug === item.slug);
        return fallback?.image ? { ...item, image: fallback.image } : item;
      }),
    [list.items],
  );
  return { ...list, items };
}

export function useSolutions() {
  const list = useContentList<Solution>(CONTENT_KEYS.solutions, defaultSolutions);
  // Links editados no painel passam pelo mesmo filtro dos dados da empresa.
  const items = useMemo(
    () =>
      list.items.map((item) => {
        const fallback = defaultSolutions.find((solution) => solution.id === item.id);
        // Foto antiga do carregador (parecia tomada) e solução sem foto
        // ganham a foto padrão nova do assunto exato.
        const image =
          !item.image || item.image === OLD_CHARGER_IMAGE ? fallback?.image : safeImageUrl(item.image) || undefined;
        const imageAlt = image === fallback?.image ? fallback?.imageAlt : item.imageAlt;
        return {
          ...item,
          href: safeUrl(item.href),
          cta: { ...item.cta, href: safeUrl(item.cta.href) },
          image,
          imageAlt,
        };
      }),
    [list.items],
  );
  return { ...list, items };
}

export function useFaq() {
  return useContentList<FaqItem>(CONTENT_KEYS.faq, defaultFaq);
}

/**
 * Textos padrão dos orçamentos por serviço (editáveis em Orçamentos → Textos padrão).
 * Guarda só o que difere do original; `saveService` com os textos originais desfaz a personalização.
 */
export function useQuoteTexts() {
  const saved = useStoredContent<QuoteTextOverrides>(CONTENT_KEYS.quoteTexts);
  const texts = useMemo(() => mergeQuoteTexts(saved), [saved]);
  const saveService = useCallback(
    (service: ServiceType, next: ServiceQuoteTexts) => {
      const override = quoteTextOverride(service, next);
      const all: QuoteTextOverrides = { ...saved };
      if (Object.keys(override).length) all[service] = override;
      else delete all[service];
      return saveContent(CONTENT_KEYS.quoteTexts, Object.keys(all).length ? all : null);
    },
    [saved],
  );
  const customized = useCallback((service: ServiceType) => Boolean(saved?.[service]), [saved]);
  return { texts, saveService, customized };
}
