/**
 * ============================================================================
 * ORÇAMENTOS — modelo de dados, cálculos e textos padrão
 * ============================================================================
 * Funções puras (sem acesso a armazenamento), reutilizáveis no editor, na
 * visualização/PDF e, futuramente, em rotas de servidor com Supabase.
 * ============================================================================
 */
import type { ServiceType } from "@/types";

export const QUOTE_STATUSES = ["rascunho", "enviado", "aprovado", "recusado"] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];

export const QUOTE_STATUS_LABELS: Record<QuoteStatus, string> = {
  rascunho: "Rascunho",
  enviado: "Enviado",
  aprovado: "Aprovado",
  recusado: "Recusado",
};

export const QUOTE_UNITS = ["un", "cj", "vb", "m", "m²", "kWp", "h", "pç"] as const;

export interface QuoteItem {
  id: string;
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
}

export interface Quote {
  id: string;
  /** Número sequencial no formato AAAA/NNNN. */
  number: string;
  title: string;
  /** Datas no formato ISO (AAAA-MM-DD). */
  issueDate: string;
  validUntil: string;
  status: QuoteStatus;
  /** Tipo de serviço (define textos padrão e rótulos dos destaques). Ausente = energia solar. */
  service?: ServiceType;
  leadId: string | null;
  client: {
    name: string;
    phone: string;
    email: string;
    address: string;
    installationAddress: string;
  };
  presentation: string;
  highlights: {
    power: string;
    generation: string;
    savings: string;
  };
  items: QuoteItem[];
  discount: number;
  conditions: {
    payment: string;
    deadline: string;
    validity: string;
    warranty: string;
    notes: string;
  };
  /** Orçamento de exemplo (modo demonstração). */
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

/* --------------------------------- Cálculos -------------------------------- */

export const lineTotal = (item: QuoteItem) => roundMoney((Number(item.quantity) || 0) * (Number(item.unitPrice) || 0));

export function quoteTotals(quote: Pick<Quote, "items" | "discount">) {
  const subtotal = roundMoney(quote.items.reduce((sum, item) => sum + lineTotal(item), 0));
  const discount = Math.min(Math.max(Number(quote.discount) || 0, 0), subtotal);
  return { subtotal, discount, total: roundMoney(subtotal - discount) };
}

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

/* ---------------------------------- Datas ---------------------------------- */

export function todayIso() {
  const now = new Date();
  return toIsoDate(now);
}

export function addDaysIso(iso: string, days: number) {
  const date = new Date(`${iso}T12:00:00`);
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
}

export function daysBetween(fromIso: string, toIso: string) {
  return Math.round((new Date(`${toIso}T12:00:00`).getTime() - new Date(`${fromIso}T12:00:00`).getTime()) / 86_400_000);
}

function toIsoDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function formatIsoDate(iso: string) {
  if (!iso) return "—";
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year}`;
}

/** Texto padrão de validade, ex.: "15 dias (até 16/10/2026)." */
export function validityText(issueDate: string, validUntil: string) {
  const days = daysBetween(issueDate, validUntil);
  return `${days} dias (até ${formatIsoDate(validUntil)}).`;
}

/* ----------------------------- Valor por extenso ---------------------------- */

const UNITS = ["zero", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
const TENS = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
const HUNDREDS = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];
const SCALES: [string, string][] = [
  ["", ""],
  ["mil", "mil"],
  ["milhão", "milhões"],
  ["bilhão", "bilhões"],
];

function below1000(value: number): string {
  if (value === 0) return "";
  if (value === 100) return "cem";
  const hundreds = Math.floor(value / 100);
  const rest = value % 100;
  const parts: string[] = [];
  if (hundreds) parts.push(HUNDREDS[hundreds]!);
  if (rest) {
    if (rest < 20) parts.push(UNITS[rest]!);
    else {
      const tens = Math.floor(rest / 10);
      const units = rest % 10;
      parts.push(units ? `${TENS[tens]} e ${UNITS[units]}` : TENS[tens]!);
    }
  }
  return parts.join(" e ");
}

/** Número inteiro por extenso (pt-BR). */
export function integerToWords(value: number): string {
  const n = Math.floor(Math.abs(value));
  if (n === 0) return "zero";

  const groups: number[] = [];
  for (let rest = n; rest > 0; rest = Math.floor(rest / 1000)) groups.push(rest % 1000);

  const pieces: { text: string; value: number }[] = [];
  for (let index = groups.length - 1; index >= 0; index -= 1) {
    const group = groups[index]!;
    if (!group) continue;
    const [singular, plural] = SCALES[index]!;
    const text = index === 1 && group === 1 ? "mil" : `${below1000(group)}${singular ? ` ${group === 1 ? singular : plural}` : ""}`;
    pieces.push({ text, value: group });
  }

  // "mil e quinhentos", "dois mil e trinta", mas "dois mil trezentos e quarenta".
  return pieces
    .map((piece, index) => {
      if (index === 0) return piece.text;
      const isLast = index === pieces.length - 1;
      const useE = isLast && (piece.value < 100 || piece.value % 100 === 0);
      return `${useE ? " e " : " "}${piece.text}`;
    })
    .join("");
}

/** Valor em reais por extenso, ex.: 24900 → "vinte e quatro mil e novecentos reais". */
export function currencyToWords(value: number): string {
  const cents = Math.round(Math.abs(value) * 100);
  const reais = Math.floor(cents / 100);
  const centavos = cents % 100;

  const parts: string[] = [];
  if (reais > 0) {
    const words = integerToWords(reais);
    // "um milhão de reais", "dois milhões de reais"
    const exactMillions = reais >= 1_000_000 && reais % 1_000_000 === 0;
    parts.push(`${words}${exactMillions ? " de" : ""} ${reais === 1 ? "real" : "reais"}`);
  }
  if (centavos > 0) parts.push(`${integerToWords(centavos)} ${centavos === 1 ? "centavo" : "centavos"}`);
  return parts.length ? parts.join(" e ") : "zero real";
}

/* ------------------------------- Textos padrão ------------------------------ */

export interface ServiceQuoteTexts {
  presentation: string;
  payment: string;
  deadline: string;
  warranty: string;
  notes: string;
  /** Rótulos e exemplos dos 3 destaques do PDF (potência, geração, economia). */
  highlights: Record<keyof Quote["highlights"], { label: string; placeholder: string }>;
}

const CHARGER_WARRANTY = "Carregadores: conforme o fabricante. Instalação e infraestrutura: 12 meses.";
const COMPANY_PAYMENT =
  "40% na aprovação, 40% na entrega dos equipamentos e 20% na conclusão, via PIX, transferência ou boleto. Faturamento para empresas sob consulta.";

/**
 * Textos padrão do orçamento por tipo de serviço (os mesmos serviços do site).
 * Ao trocar o serviço no editor, só os textos ainda no padrão são substituídos.
 */
export const QUOTE_SERVICE_TEXTS: Record<ServiceType, ServiceQuoteTexts> = {
  energia_solar: {
    presentation:
      "Apresentamos nossa proposta para a implantação de um sistema de energia solar fotovoltaica conectado à rede, dimensionado a partir do seu histórico de consumo. A solução inclui projeto, homologação junto à concessionária, fornecimento dos equipamentos e instalação completa.",
    payment:
      "50% de entrada na aprovação e 50% na conclusão, via PIX ou transferência. Consulte condições de financiamento e parcelamento no cartão.",
    deadline: "Até 45 dias após a aprovação e a liberação do local.",
    warranty:
      "Módulos: 12 anos contra defeitos e 25 anos de performance (fabricante). Inversor: 10 anos (fabricante). Instalação: 12 meses.",
    notes:
      "Valores de geração e economia são estimativas baseadas na irradiação média da região e na tarifa vigente, podendo variar conforme clima e regras tarifárias.",
    highlights: {
      power: { label: "Potência do sistema", placeholder: "Ex.: 6,6 kWp" },
      generation: { label: "Geração estimada", placeholder: "Ex.: ≈ 820 kWh/mês" },
      savings: { label: "Economia estimada", placeholder: "Ex.: ≈ R$ 690/mês" },
    },
  },
  carregador_residencial: {
    presentation:
      "Apresentamos nossa proposta para a instalação de um carregador veicular residencial (wallbox) na sua garagem, com circuito elétrico exclusivo e as proteções exigidas pela NBR 5410. A solução inclui visita técnica, avaliação do padrão de entrada, fornecimento dos materiais, instalação, configuração do aplicativo e teste de recarga com o seu veículo.",
    payment: "50% de entrada na aprovação e 50% na conclusão, via PIX ou transferência. Parcelamento no cartão sob consulta.",
    deadline: "Instalação em até 7 dias úteis após a aprovação e a visita técnica.",
    warranty: "Carregador: conforme o fabricante. Instalação e materiais: 12 meses.",
    notes:
      "Considera a distância entre o quadro de distribuição e a vaga informada nos itens. Se o padrão de entrada precisar de aumento de carga junto à concessionária, o serviço é orçado à parte. Autonomia e economia são estimativas e variam conforme o veículo e a tarifa de energia.",
    highlights: {
      power: { label: "Potência do carregador", placeholder: "Ex.: 7,4 kW" },
      generation: { label: "Autonomia por hora de recarga", placeholder: "Ex.: ≈ 40 km" },
      savings: { label: "Economia estimada", placeholder: "Ex.: até 70% menos por km que gasolina" },
    },
  },
  carregador_empresarial: {
    presentation:
      "Apresentamos nossa proposta de infraestrutura de recarga para veículos elétricos no seu estabelecimento, para colaboradores e clientes. A solução inclui estudo da carga disponível, projeto elétrico com responsável técnico, fornecimento e instalação dos carregadores e configuração da plataforma de gestão, com controle de usuários, relatórios de uso e cobrança opcional.",
    payment: COMPANY_PAYMENT,
    deadline: "Até 30 dias após a aprovação, conforme a disponibilidade dos equipamentos e a liberação do local.",
    warranty: `${CHARGER_WARRANTY} Plataforma de gestão: conforme o plano contratado.`,
    notes:
      "Não inclui aumento de carga junto à concessionária nem obras civis não descritas nos itens. A cobrança pela recarga, quando usada, segue as regras da plataforma e a regulamentação vigente.",
    highlights: {
      power: { label: "Pontos de recarga", placeholder: "Ex.: 4 pontos" },
      generation: { label: "Potência por ponto", placeholder: "Ex.: 22 kW AC" },
      savings: { label: "Gestão", placeholder: "Ex.: controle de usuários e cobrança" },
    },
  },
  condominio: {
    presentation:
      "Apresentamos nossa proposta de infraestrutura de recarga coletiva para o condomínio, com medição individualizada e balanceamento de carga: cada morador paga apenas pela energia que consumir. A proposta inclui estudo da carga disponível, projeto elétrico para apresentação em assembleia, infraestrutura das vagas, fornecimento e instalação dos carregadores e configuração do sistema de gestão.",
    payment:
      "40% na aprovação em assembleia, 40% na entrega dos equipamentos e 20% na conclusão, via boleto ou transferência em nome do condomínio.",
    deadline: "Até 45 dias após a aprovação em assembleia e a liberação das áreas comuns.",
    warranty: `${CHARGER_WARRANTY} Sistema de gestão e medição: conforme o plano contratado.`,
    notes:
      "Novos moradores podem aderir depois, aproveitando a infraestrutura já preparada. Não inclui aumento de carga junto à concessionária nem obras civis não descritas nos itens.",
    highlights: {
      power: { label: "Vagas atendidas", placeholder: "Ex.: 12 vagas" },
      generation: { label: "Potência por vaga", placeholder: "Ex.: 7,4 kW" },
      savings: { label: "Medição", placeholder: "Ex.: individual, por morador" },
    },
  },
  eletroposto: {
    presentation:
      "Apresentamos nossa proposta para a implantação de um eletroposto, uma estação de recarga aberta ao público. A solução inclui estudo técnico do local, projeto elétrico com responsável técnico, infraestrutura (entrada de energia, cabeamento, bases e sinalização), fornecimento e instalação dos carregadores AC e DC, configuração da plataforma de gestão e cobrança e plano de manutenção.",
    payment:
      "30% na aprovação, 50% na entrega dos equipamentos e 20% no comissionamento, via transferência ou boleto. Condições de financiamento sob consulta.",
    deadline: "Até 60 dias após a aprovação, conforme a disponibilidade dos equipamentos e as liberações da concessionária.",
    warranty: `${CHARGER_WARRANTY} Manutenção: conforme o plano contratado.`,
    notes:
      "Pode exigir aumento de carga ou subestação, orçados à parte após a análise da concessionária. A receita depende do fluxo de veículos, da tarifa praticada e da regulamentação vigente.",
    highlights: {
      power: { label: "Potência instalada", placeholder: "Ex.: 60 kW DC + 2 × 22 kW AC" },
      generation: { label: "Pontos de recarga", placeholder: "Ex.: 3 pontos" },
      savings: { label: "Modelo de cobrança", placeholder: "Ex.: por kWh, pelo aplicativo" },
    },
  },
  frota: {
    presentation:
      "Apresentamos nossa proposta de infraestrutura de recarga para a sua frota, dimensionada para os turnos da operação. A solução inclui estudo da rotina dos veículos, projeto elétrico, fornecimento e instalação dos carregadores AC e/ou DC, agendamento inteligente de recarga e relatórios de consumo por veículo, com infraestrutura preparada para a frota crescer.",
    payment: COMPANY_PAYMENT,
    deadline: "Até 45 dias após a aprovação, conforme a disponibilidade dos equipamentos e a liberação do local.",
    warranty: `${CHARGER_WARRANTY} Plataforma de gestão: conforme o plano contratado.`,
    notes:
      "O tempo de recarga e o consumo dependem dos modelos de veículo e da rotina de uso. Não inclui aumento de carga junto à concessionária nem obras civis não descritas nos itens.",
    highlights: {
      power: { label: "Veículos atendidos", placeholder: "Ex.: 10 veículos" },
      generation: { label: "Potência de recarga", placeholder: "Ex.: 4 × 22 kW AC" },
      savings: { label: "Recarga por turno", placeholder: "Ex.: toda a frota durante a noite" },
    },
  },
  manutencao: {
    presentation:
      "Apresentamos nossa proposta de manutenção para o seu sistema, com inspeção técnica, limpeza, testes e relatório das condições encontradas. O objetivo é manter o desempenho e a segurança do sistema e identificar cedo qualquer problema.",
    payment: "Pagamento na conclusão do serviço, via PIX ou transferência. Planos de manutenção periódica com pagamento mensal sob consulta.",
    deadline: "Atendimento agendado em até 7 dias úteis após a aprovação.",
    warranty: "Serviços executados: 90 dias. Peças substituídas: conforme o fabricante.",
    notes:
      "Peças e componentes que precisarem de troca são orçados à parte, após a inspeção, e só são substituídos com a sua aprovação.",
    highlights: {
      power: { label: "Equipamento atendido", placeholder: "Ex.: sistema solar 8,5 kWp" },
      generation: { label: "Periodicidade", placeholder: "Ex.: semestral" },
      savings: { label: "Entrega", placeholder: "Ex.: relatório técnico com fotos" },
    },
  },
  outro: {
    presentation: "Apresentamos nossa proposta conforme o escopo detalhado nos itens abaixo, elaborada a partir das informações levantadas com você.",
    payment: "50% de entrada na aprovação e 50% na conclusão, via PIX ou transferência.",
    deadline: "Prazo combinado após a aprovação e a liberação do local.",
    warranty: "Serviços executados: 90 dias. Equipamentos: conforme o fabricante.",
    notes: "Valores e prazos válidos para o escopo descrito; alterações são orçadas à parte.",
    highlights: {
      power: { label: "Potência", placeholder: "Ex.: 10 kW" },
      generation: { label: "Destaque", placeholder: "Opcional" },
      savings: { label: "Benefício", placeholder: "Opcional" },
    },
  },
};

export type QuoteTexts = Record<ServiceType, ServiceQuoteTexts>;

/** Personalizações salvas pelo painel: só o que difere do texto original. */
export type QuoteTextOverrides = Partial<Record<ServiceType, Partial<Omit<ServiceQuoteTexts, "highlights">> & { highlights?: Partial<ServiceQuoteTexts["highlights"]> }>>;

export const QUOTE_TEXT_FIELDS = ["presentation", "payment", "deadline", "warranty", "notes"] as const;
const HIGHLIGHT_KEYS = ["power", "generation", "savings"] as const;

/** Textos em uso: os originais com as personalizações do painel por cima. */
export function mergeQuoteTexts(overrides: QuoteTextOverrides | null | undefined): QuoteTexts {
  const merged = {} as QuoteTexts;
  for (const service of Object.keys(QUOTE_SERVICE_TEXTS) as ServiceType[]) {
    const base = QUOTE_SERVICE_TEXTS[service];
    const custom = overrides?.[service] ?? {};
    const highlights = {} as ServiceQuoteTexts["highlights"];
    for (const key of HIGHLIGHT_KEYS) highlights[key] = { ...base.highlights[key], ...custom.highlights?.[key] };
    merged[service] = { ...base, ...pickStrings(custom), highlights };
  }
  return merged;
}

function pickStrings(custom: Partial<Record<string, unknown>>) {
  const out: Partial<Record<(typeof QUOTE_TEXT_FIELDS)[number], string>> = {};
  for (const field of QUOTE_TEXT_FIELDS) if (typeof custom[field] === "string") out[field] = custom[field] as string;
  return out;
}

/** O que deve ser salvo para um serviço: só os campos diferentes do original (vazio = nada personalizado). */
export function quoteTextOverride(service: ServiceType, texts: ServiceQuoteTexts) {
  const base = QUOTE_SERVICE_TEXTS[service];
  const out: NonNullable<QuoteTextOverrides[ServiceType]> = {};
  for (const field of QUOTE_TEXT_FIELDS) if (texts[field] !== base[field]) out[field] = texts[field];
  for (const key of HIGHLIGHT_KEYS) {
    const changed: Partial<{ label: string; placeholder: string }> = {};
    if (texts.highlights[key].label !== base.highlights[key].label) changed.label = texts.highlights[key].label;
    if (texts.highlights[key].placeholder !== base.highlights[key].placeholder) changed.placeholder = texts.highlights[key].placeholder;
    if (Object.keys(changed).length) (out.highlights ??= {})[key] = changed as ServiceQuoteTexts["highlights"][typeof key];
  }
  return out;
}

/** Textos padrão de energia solar (orçamentos antigos, sem serviço definido). */
export const DEFAULT_QUOTE_TEXTS = QUOTE_SERVICE_TEXTS.energia_solar;

/** Serviço do orçamento (os criados antes deste campo eram de energia solar). */
export const quoteService = (quote: Pick<Quote, "service">): ServiceType => quote.service ?? "energia_solar";

/**
 * Troca o serviço do orçamento. Cada texto só é trocado se ainda estiver no
 * padrão do serviço anterior (ou vazio): o que foi editado à mão fica.
 */
export function applyQuoteService(quote: Quote, service: ServiceType, texts: QuoteTexts = QUOTE_SERVICE_TEXTS): Quote {
  const previous = quoteService(quote);
  const next = texts[service];
  // "Ainda no padrão" = igual ao texto em uso ou ao original do serviço anterior (ou vazio).
  const pick = (current: string, field: (typeof QUOTE_TEXT_FIELDS)[number]) =>
    !current.trim() || current === texts[previous][field] || current === QUOTE_SERVICE_TEXTS[previous][field] ? next[field] : current;
  return {
    ...quote,
    service,
    presentation: pick(quote.presentation, "presentation"),
    conditions: {
      ...quote.conditions,
      payment: pick(quote.conditions.payment, "payment"),
      deadline: pick(quote.conditions.deadline, "deadline"),
      warranty: pick(quote.conditions.warranty, "warranty"),
      notes: pick(quote.conditions.notes, "notes"),
    },
  };
}

export const DEFAULT_VALIDITY_DAYS = 15;

/** Orçamento em branco, já com textos padrão e datas preenchidas. */
export function emptyQuote(id: string, number: string): Quote {
  const issueDate = todayIso();
  const validUntil = addDaysIso(issueDate, DEFAULT_VALIDITY_DAYS);
  const now = new Date().toISOString();
  return {
    id,
    number,
    title: "",
    issueDate,
    validUntil,
    status: "rascunho",
    service: "energia_solar",
    leadId: null,
    client: { name: "", phone: "", email: "", address: "", installationAddress: "" },
    presentation: DEFAULT_QUOTE_TEXTS.presentation,
    highlights: { power: "", generation: "", savings: "" },
    items: [{ id: `${id}-1`, description: "", quantity: 1, unit: "un", unitPrice: 0 }],
    discount: 0,
    conditions: {
      payment: DEFAULT_QUOTE_TEXTS.payment,
      deadline: DEFAULT_QUOTE_TEXTS.deadline,
      validity: validityText(issueDate, validUntil),
      warranty: DEFAULT_QUOTE_TEXTS.warranty,
      notes: DEFAULT_QUOTE_TEXTS.notes,
    },
    createdAt: now,
    updatedAt: now,
  };
}

/** Orçamento de exemplo (o mesmo do PDF modelo), exibido no modo demonstração. */
export function sampleQuote(): Quote {
  const issueDate = "2026-10-01";
  const validUntil = "2026-10-16";
  return {
    id: "demo-quote-0001",
    number: "2026/0001",
    title: "Sistema solar residencial 6,6 kWp",
    issueDate,
    validUntil,
    status: "enviado",
    leadId: null,
    client: {
      name: "Ana Ferreira (cliente fictícia)",
      phone: "(19) 90000-0000",
      email: "ana.ferreira@exemplo.com",
      address: "Rua Exemplo, 123 — Jardim Demonstração, Campinas/SP",
      installationAddress: "Rua Exemplo, 123 — Jardim Demonstração, Campinas/SP",
    },
    presentation: DEFAULT_QUOTE_TEXTS.presentation,
    highlights: { power: "6,6 kWp", generation: "≈ 820 kWh/mês", savings: "≈ R$ 690/mês" },
    items: [
      { id: "d1", description: "Módulo fotovoltaico 550 W", quantity: 12, unit: "un", unitPrice: 890 },
      { id: "d2", description: "Inversor solar on-grid 6 kW", quantity: 1, unit: "un", unitPrice: 5200 },
      { id: "d3", description: "Estrutura de fixação para telhado cerâmico", quantity: 1, unit: "cj", unitPrice: 1650 },
      { id: "d4", description: "String box, cabos e conectores", quantity: 1, unit: "cj", unitPrice: 1320 },
      { id: "d5", description: "Projeto, homologação na concessionária, instalação e ART", quantity: 1, unit: "vb", unitPrice: 6500 },
    ],
    discount: 450,
    conditions: {
      payment: DEFAULT_QUOTE_TEXTS.payment,
      deadline: DEFAULT_QUOTE_TEXTS.deadline,
      validity: validityText(issueDate, validUntil),
      warranty: DEFAULT_QUOTE_TEXTS.warranty,
      notes: DEFAULT_QUOTE_TEXTS.notes,
    },
    isDemo: true,
    createdAt: "2026-10-01T12:00:00.000Z",
    updatedAt: "2026-10-01T12:00:00.000Z",
  };
}
