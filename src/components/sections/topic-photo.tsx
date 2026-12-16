"use client";

import { useSiteSettings } from "@/hooks/use-site-content";
import type { PageImageKey } from "@/lib/site-content";
import { SOLAR_PLANT_IMAGE } from "@/data/solution-images";
import {
  ATENDIMENTO_IMAGE,
  CONTATO_IMAGE,
  ELETROPOSTO_IMAGE,
  ORCAMENTO_IMAGE,
  SOLAR_INSTALL_IMAGE,
  WALLBOX_INSTALL_IMAGE,
} from "@/data/topic-images";
import { cn } from "@/lib/utils";

/** Foto padrão de cada página: sempre do assunto exato da página. */
export const PAGE_IMAGE_DEFAULTS: Record<PageImageKey, { label: string; image: string; alt: string }> = {
  energiaSolar: {
    label: "Página Energia Solar",
    image: SOLAR_INSTALL_IMAGE,
    alt: "Técnico instalando placa solar fotovoltaica no telhado de uma casa",
  },
  carregadores: {
    label: "Página Carregadores",
    image: WALLBOX_INSTALL_IMAGE,
    alt: "Técnico de uniforme instalando um carregador wallbox na parede da garagem, com o carro elétrico ao lado",
  },
  eletropostos: {
    label: "Página Eletropostos",
    image: ELETROPOSTO_IMAGE,
    alt: "Eletroposto com dois carregadores rápidos e carros elétricos recarregando em vagas sinalizadas",
  },
  sobre: {
    label: "Página Sobre",
    image: SOLAR_PLANT_IMAGE,
    alt: "Engenheiros de capacete inspecionando painéis de uma usina de energia solar",
  },
  projetos: {
    label: "Página Projetos",
    image: ATENDIMENTO_IMAGE,
    alt: "Especialista apresentando projeto de energia solar e carregador para clientes em frente à casa com painéis no telhado",
  },
  contato: {
    label: "Página Contato",
    image: CONTATO_IMAGE,
    alt: "Casa com painéis solares no telhado e carro elétrico carregando no wallbox da garagem",
  },
  orcamento: {
    label: "Página Orçamento",
    image: ORCAMENTO_IMAGE,
    alt: "Especialista explicando a proposta de energia solar no tablet para um casal de clientes",
  },
};

/**
 * Foto do tópico da página (editável no painel em Conteúdo do Site →
 * Fotos das páginas; sem troca, vale a foto padrão do assunto).
 * Usada como apoio visual do cabeçalho das páginas internas.
 */
export function TopicPhoto({ topic, className, framed = false }: { topic: PageImageKey; className?: string; framed?: boolean }) {
  const { settings } = useSiteSettings();
  const fallback = PAGE_IMAGE_DEFAULTS[topic];
  const override = settings.pageImages[topic];
  return (
    <div className={cn("relative size-full overflow-hidden", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={override?.image || fallback.image}
        alt={override?.alt.trim() || fallback.alt}
        className="absolute inset-0 size-full object-cover"
      />
      {!framed && (
        <>
          {/* Degradê para o fundo, para o título continuar legível sobre a foto. */}
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-[var(--color-black)] via-[var(--color-black)]/35 to-transparent" />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[var(--color-black)]/70 via-transparent to-transparent" />
        </>
      )}
    </div>
  );
}
