"use client";

import { motion } from "framer-motion";
import brandEmblem from "@/assets/brand/dc-emblem-dark.png";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/primitives";
import { DEFAULT_HERO_IMAGE, DEFAULT_HERO_IMAGE_ALT } from "@/data/hero-image";
import { useSiteSettings } from "@/hooks/use-site-content";

const ease = [0.21, 0.6, 0.35, 1] as const;

export function Hero() {
  const { settings } = useSiteSettings();
  const heroImage = settings.heroImage || DEFAULT_HERO_IMAGE;
  const heroImageAlt = settings.heroImageAlt.trim() || DEFAULT_HERO_IMAGE_ALT;
  return (
    <section className="relative isolate overflow-hidden pt-32 pb-20 sm:pt-36 lg:min-h-[100dvh] lg:pt-40 lg:pb-28">
      <Container className="grid items-center gap-14 lg:grid-cols-12 lg:gap-10">
        {/*
          Foto de usina fotovoltaica (editável no painel em Conteúdo do Site;
          sem troca, vale a foto padrão). Celular: abaixo dos botões.
          Desktop: metade direita do hero, com o emblema da marca sobre a foto.
        */}
        <motion.figure
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.25, ease }}
          className="relative order-2 lg:col-span-6"
        >
          <div aria-hidden="true" className="absolute -inset-6 rounded-[2.5rem] bg-brand-500/15 blur-3xl" />
          <div className="relative overflow-hidden rounded-[2rem] shadow-2xl shadow-black/60 ring-1 ring-white/15">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={heroImage} alt={heroImageAlt} className="aspect-[16/10] w-full object-cover lg:aspect-[4/3] xl:aspect-[16/11]" />
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={brandEmblem.src}
              alt=""
              aria-hidden="true"
              className="absolute bottom-4 left-4 size-14 rounded-full bg-black/45 object-contain p-1.5 ring-1 ring-white/25 backdrop-blur-sm sm:size-16"
            />
          </div>
        </motion.figure>

        <div className="order-1 lg:col-span-6">
          <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease }} className="label-caps text-spark">
            Energia inteligente para um futuro sustentável.
          </motion.p>

          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.08, ease }}
            className="text-headline mt-7 text-white"
          >
            Especializada em Sistemas Fotovoltaicos, CVE e Eletropostos.
          </motion.h1>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2, ease }}
            className="mt-10 grid gap-10 md:grid-cols-[1fr_auto] md:items-end"
          >
            <p className="text-lead max-w-md text-white">
              Projetamos soluções completas em energia solar, carregadores para veículos elétricos e eletropostos para residências,
              empresas, condomínios e indústrias.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.3, ease }}
            className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-3"
          >
            <ButtonLink href="/orcamento" size="lg">
              Solicitar orçamento
            </ButtonLink>
            <ButtonLink href="#simulador-solar" variant="ghost">
              Simular economia
            </ButtonLink>
            <ButtonLink href="#solucoes" variant="ghost">
              Conhecer soluções
            </ButtonLink>
          </motion.div>
        </div>
      </Container>

      <Container className="mt-24 lg:mt-32">
        <dl className="grid gap-10 sm:grid-cols-3">
          {[
            { term: "Projeto e engenharia", text: "Dimensionamento técnico e segurança em cada etapa." },
            { term: "Energia limpa", text: "Soluções renováveis para reduzir custos e emissões." },
            { term: "Solução completa", text: "Da análise à manutenção, com um único parceiro." },
          ].map((item) => (
            <div key={item.term} className="border-t border-white/10 pt-6">
              <dt className="text-lg text-white">{item.term}</dt>
              <dd className="mt-2 text-sm font-extralight text-mist">{item.text}</dd>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  );
}
