import type { Meta, MetaPeriod } from "@shared/types";
import {
  parseDateFromURL,
  shiftDateString,
} from "@shared/utils/dateUtils";

const PERIOD_LABELS: Record<Exclude<MetaPeriod, "custom">, string> = {
  week: "Semana",
  month: "Mensal",
  year: "Ano",
  forever: "Infinito",
};

const PERIOD_LENGTH_DAYS: Record<
  Exclude<MetaPeriod, "custom" | "forever" | "month">,
  number
> = {
  week: 7,
  year: 365,
};

const MONTH_SHORT_LABELS = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

function formatShortDate(iso?: string): string {
  if (!iso) return "";
  const [year, month, day] = iso.split("-");
  if (!year || !month || !day) return iso;
  return `${day}/${month}`;
}

function normalizeMetaMonths(months?: number[]): number[] {
  if (!months || months.length === 0) return [];
  return [...new Set(months.filter((month) => Number.isInteger(month) && month >= 1 && month <= 12))].sort(
    (a, b) => a - b,
  );
}

function formatMonthList(months: number[]): string {
  return months.map((month) => MONTH_SHORT_LABELS[month - 1]).join(", ");
}

function endOfMonthIso(year: number, month: number): string {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
}

function startOfMonthIso(year: number, month: number): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-01`;
}

function resolveMonthlyWindow(
  meta: Pick<Meta, "months" | "startDate">,
  today: string,
): MetaWindow {
  const selectedMonths = normalizeMetaMonths(meta.months);
  const todayDate = parseDateFromURL(today);
  const todayYear = todayDate.getUTCFullYear();
  const months = selectedMonths.length > 0 ? selectedMonths : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

  const candidates: { year: number; month: number }[] = [];
  for (const year of [todayYear - 1, todayYear, todayYear + 1]) {
    for (const month of months) {
      candidates.push({ year, month });
    }
  }

  const startAnchor = meta.startDate ?? today;
  const resolved = candidates
    .map(({ year, month }) => ({
      start: startOfMonthIso(year, month),
      end: endOfMonthIso(year, month),
    }))
    .filter((window) => window.end >= startAnchor)
    .sort((a, b) => a.start.localeCompare(b.start));

  const current = resolved.find((window) => today >= window.start && today <= window.end);
  if (current) {
    return {
      start: current.start,
      end: current.end,
      daysLeft: daysBetween(today, current.end),
      expired: false,
    };
  }

  const next = resolved.find((window) => window.start > today);
  if (next) {
    return {
      start: next.start,
      end: next.end,
      daysLeft: daysBetween(today, next.end),
      expired: false,
    };
  }

  const last = resolved[resolved.length - 1];
  if (last) {
    const daysLeft = daysBetween(today, last.end);
    return { start: last.start, end: last.end, daysLeft, expired: daysLeft < 0 };
  }

  return { start: null, end: null, daysLeft: null, expired: false };
}

/**
 * Rótulo curto do período da meta, exibido no chip da linha e no carrossel.
 */
export function describeMetaPeriod(
  meta: Pick<Meta, "period" | "startDate" | "endDate" | "months">,
): string {
  if (meta.period === "custom") {
    const start = formatShortDate(meta.startDate);
    const end = formatShortDate(meta.endDate);
    if (start && end) return `${start} – ${end}`;
    if (start) return `desde ${start}`;
    if (end) return `até ${end}`;
    return "Personalizado";
  }
  if (meta.period === "month") {
    const months = normalizeMetaMonths(meta.months);
    if (months.length > 0 && months.length < 12) {
      return `Mensal · ${formatMonthList(months)}`;
    }
  }
  return PERIOD_LABELS[meta.period];
}

function daysBetween(startIso: string, endIso: string): number {
  const start = parseDateFromURL(startIso);
  const end = parseDateFromURL(endIso);
  return Math.round((end.getTime() - start.getTime()) / 86_400_000);
}

export interface MetaWindow {
  start: string | null;
  end: string | null;
  daysLeft: number | null;
  expired: boolean;
}

/**
 * Janela de validade da meta. Períodos fixos contam a partir de `startDate`
 * (ou de hoje, quando a meta ainda não tem início gravado). Mensal recorre nos
 * meses selecionados (ou todos, quando nenhum é escolhido). Personalizado usa
 * as datas escolhidas e infinito não tem fim.
 */
export function resolveMetaWindow(
  meta: Pick<Meta, "period" | "startDate" | "endDate" | "months">,
  today: string,
): MetaWindow {
  if (meta.period === "forever") {
    return { start: null, end: null, daysLeft: null, expired: false };
  }

  if (meta.period === "custom") {
    const end = meta.endDate ?? null;
    const daysLeft = end ? daysBetween(today, end) : null;
    return {
      start: meta.startDate ?? null,
      end,
      daysLeft,
      expired: daysLeft !== null && daysLeft < 0,
    };
  }

  if (meta.period === "month") {
    return resolveMonthlyWindow(meta, today);
  }

  const start = meta.startDate ?? today;
  const end = shiftDateString(start, PERIOD_LENGTH_DAYS[meta.period] - 1);
  const daysLeft = daysBetween(today, end);

  return { start, end, daysLeft, expired: daysLeft < 0 };
}

export function isMetaExpired(
  meta: Pick<Meta, "period" | "startDate" | "endDate" | "months">,
  today: string,
): boolean {
  return resolveMetaWindow(meta, today).expired;
}

/**
 * Chip da meta com o prazo: "Ano · faltam 120 dias", "Semana · termina hoje",
 * "Mensal · encerrada". Personalizado já mostra as próprias datas.
 */
export function describeMetaStatus(
  meta: Pick<Meta, "period" | "startDate" | "endDate" | "months">,
  today: string,
): string {
  const label = describeMetaPeriod(meta);
  const window = resolveMetaWindow(meta, today);

  if (window.expired) return `${label} · encerrada`;
  if (meta.period === "custom" || window.daysLeft === null) return label;
  if (window.daysLeft === 0) return `${label} · termina hoje`;
  if (window.daysLeft === 1) return `${label} · falta 1 dia`;
  return `${label} · faltam ${window.daysLeft} dias`;
}

/**
 * Ancoragem para metas antigas sem início gravado: períodos fixos passam a
 * contar de hoje na primeira carga. Personalizado e infinito não precisam.
 */
export function ensureMetaStartDates(metas: Meta[], today: string): Meta[] {
  return metas.map((meta) => {
    if (meta.startDate) return meta;
    if (meta.period === "custom" || meta.period === "forever") return meta;
    return { ...meta, startDate: today };
  });
}
