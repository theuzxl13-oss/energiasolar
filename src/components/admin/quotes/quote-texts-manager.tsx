"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Check, RotateCcw, Save } from "lucide-react";
import { useAdminAuth } from "../auth/admin-auth";
import { useContentReady, useQuoteTexts } from "@/hooks/use-site-content";
import { SERVICE_LABELS } from "@/lib/labels";
import { QUOTE_SERVICE_TEXTS, type ServiceQuoteTexts } from "@/lib/quotes";
import { cn } from "@/lib/utils";
import { SERVICE_TYPES, type ServiceType } from "@/types";
import { Field, inputClass } from "../form-fields";
import { AdminPageHeader, Panel } from "../ui";

const buttonGhost = "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-50";
const buttonPrimary = "inline-flex items-center gap-2 rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50";

const HIGHLIGHTS = [
  ["power", "Destaque 1"],
  ["generation", "Destaque 2"],
  ["savings", "Destaque 3"],
] as const;

/**
 * Textos padrão dos orçamentos por serviço. Valem para os orçamentos criados
 * depois de salvar; os já existentes não mudam. Só administradores salvam.
 */
export function QuoteTextsManager() {
  const ready = useContentReady();
  const { profile, enabled } = useAdminAuth();
  const canEdit = !enabled || profile?.role === "admin";
  const { texts, saveService, customized } = useQuoteTexts();
  const [service, setService] = useState<ServiceType>("energia_solar");
  // O rascunho guarda de qual serviço é: trocar de aba nunca leva o texto de um serviço para outro.
  const [edit, setEdit] = useState<{ service: ServiceType; values: ServiceQuoteTexts } | null>(null);
  const [status, setStatus] = useState<"idle" | "saved" | "restored">("idle");

  if (!ready) return <p className="text-sm text-slate-500">Carregando…</p>;

  const draft = edit?.service === service ? edit.values : texts[service];
  const dirty = JSON.stringify(draft) !== JSON.stringify(texts[service]);
  const update = (patch: Partial<ServiceQuoteTexts>) => {
    setEdit({ service, values: { ...draft, ...patch } });
    setStatus("idle");
  };
  const updateHighlight = (key: (typeof HIGHLIGHTS)[number][0], patch: Partial<{ label: string; placeholder: string }>) =>
    update({ highlights: { ...draft.highlights, [key]: { ...draft.highlights[key], ...patch } } });

  function changeService(next: ServiceType) {
    if (dirty && !window.confirm("Há alterações não salvas neste serviço. Trocar mesmo assim?")) return;
    setService(next);
    setEdit(null);
    setStatus("idle");
  }

  function save(event: React.FormEvent) {
    event.preventDefault();
    // Campo apagado volta ao texto original (orçamento não fica sem texto).
    const original = QUOTE_SERVICE_TEXTS[service];
    const clean: ServiceQuoteTexts = {
      presentation: draft.presentation.trim() || original.presentation,
      payment: draft.payment.trim() || original.payment,
      deadline: draft.deadline.trim() || original.deadline,
      warranty: draft.warranty.trim() || original.warranty,
      notes: draft.notes.trim() || original.notes,
      highlights: {
        power: { label: draft.highlights.power.label.trim() || original.highlights.power.label, placeholder: draft.highlights.power.placeholder.trim() },
        generation: { label: draft.highlights.generation.label.trim() || original.highlights.generation.label, placeholder: draft.highlights.generation.placeholder.trim() },
        savings: { label: draft.highlights.savings.label.trim() || original.highlights.savings.label, placeholder: draft.highlights.savings.placeholder.trim() },
      },
    };
    if (saveService(service, clean)) {
      setEdit(null);
      setStatus("saved");
    }
  }

  function restore() {
    if (!window.confirm(`Voltar os textos de "${SERVICE_LABELS[service]}" ao original? As personalizações deste serviço serão perdidas.`)) return;
    if (saveService(service, structuredClone(QUOTE_SERVICE_TEXTS[service]))) {
      setEdit(null);
      setStatus("restored");
    }
  }

  return (
    <form onSubmit={save} className="space-y-6">
      <Link href="/admin/orcamentos" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-night-900">
        <ArrowLeft className="size-4" aria-hidden="true" /> Voltar para orçamentos
      </Link>
      <AdminPageHeader
        title="Textos padrão dos orçamentos"
        description="O que já vem preenchido em cada orçamento novo, conforme o tipo de serviço. Orçamentos já criados não mudam."
        actions={
          canEdit && (
            <>
              {customized(service) && (
                <button type="button" onClick={restore} className={buttonGhost}>
                  <RotateCcw className="size-4" aria-hidden="true" /> Voltar ao original
                </button>
              )}
              <button type="submit" disabled={!dirty} className={buttonPrimary}>
                <Save className="size-4" aria-hidden="true" /> Salvar
              </button>
            </>
          )
        }
      />

      {!canEdit && (
        <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600 ring-1 ring-slate-200">Só administradores podem alterar os textos padrão.</p>
      )}

      {status !== "idle" && (
        <p role="status" className="flex items-center gap-2 rounded-xl bg-brand-50 px-4 py-3 text-sm font-medium text-brand-800 ring-1 ring-brand-200">
          <Check className="size-4" aria-hidden="true" />
          {status === "saved" ? "Textos salvos. Os próximos orçamentos deste serviço já saem com eles." : "Textos originais restaurados."}
        </p>
      )}

      <Panel title="Serviço">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Tipo de serviço">
          {SERVICE_TYPES.map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={value === service}
              onClick={() => changeService(value)}
              className={cn(
                "rounded-full px-4 py-2 text-sm font-semibold ring-1 transition",
                value === service ? "bg-night-950 text-white ring-night-950" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50",
              )}
            >
              {SERVICE_LABELS[value]}
              {customized(value) && <span className="ml-1.5 text-xs font-normal opacity-70">(personalizado)</span>}
            </button>
          ))}
        </div>
      </Panel>

      <fieldset disabled={!canEdit} className="space-y-6">
        <Panel title="Apresentação" description="Primeiro parágrafo da proposta.">
          <textarea aria-label="Apresentação" className={cn(inputClass, "min-h-28")} value={draft.presentation} onChange={(event) => update({ presentation: event.target.value })} />
        </Panel>

        <Panel title="Destaques do PDF" description="Os três quadros abaixo da apresentação. O nome aparece no PDF; o exemplo só ajuda quem preenche o orçamento.">
          <div className="grid gap-4 sm:grid-cols-3">
            {HIGHLIGHTS.map(([key, title]) => (
              <div key={key} className="grid gap-2">
                <Field label={`${title}: nome`}>
                  <input className={inputClass} value={draft.highlights[key].label} onChange={(event) => updateHighlight(key, { label: event.target.value })} />
                </Field>
                <Field label={`${title}: exemplo`}>
                  <input className={inputClass} value={draft.highlights[key].placeholder} onChange={(event) => updateHighlight(key, { placeholder: event.target.value })} />
                </Field>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Condições comerciais">
          <div className="grid gap-4">
            <Field label="Forma de pagamento">
              <textarea className={cn(inputClass, "min-h-20")} value={draft.payment} onChange={(event) => update({ payment: event.target.value })} />
            </Field>
            <Field label="Prazo de execução">
              <input className={inputClass} value={draft.deadline} onChange={(event) => update({ deadline: event.target.value })} />
            </Field>
            <Field label="Garantia">
              <textarea className={cn(inputClass, "min-h-20")} value={draft.warranty} onChange={(event) => update({ warranty: event.target.value })} />
            </Field>
            <Field label="Observações">
              <textarea className={cn(inputClass, "min-h-20")} value={draft.notes} onChange={(event) => update({ notes: event.target.value })} />
            </Field>
          </div>
        </Panel>
      </fieldset>
    </form>
  );
}
