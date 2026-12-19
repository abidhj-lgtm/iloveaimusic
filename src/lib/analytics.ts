//  src/lib/analytics.ts

export type Granularity = "hourly" | "daily" | "weekly" | "monthly";
export type ComparisonMode = "none" | "previous" | "yoy";

export interface DateRange { from: Date; to: Date; label: string }

const DAY = 86400000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
const shiftDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const utcKey = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());

/** Inclusive calendar-day count, DST-safe. */
export function spanDays(from: Date, to: Date): number {
  return Math.round((utcKey(to) - utcKey(from)) / DAY) + 1;
}

export const DEFAULT_PRESET = "last90";

export const PRESET_RANGES: Record<string, DateRange> = {
  get today() { const n = new Date(); return { from: startOfDay(n), to: endOfDay(n), label: "Today" }; },
  get yesterday() { const n = new Date(); return { from: startOfDay(shiftDays(n, -1)), to: endOfDay(shiftDays(n, -1)), label: "Yesterday" }; },
  get last7() { const n = new Date(); return { from: startOfDay(shiftDays(n, -6)), to: endOfDay(n), label: "Last 7 days" }; },
  get last30() { const n = new Date(); return { from: startOfDay(shiftDays(n, -29)), to: endOfDay(n), label: "Last 30 days" }; },
  get last90() { const n = new Date(); return { from: startOfDay(shiftDays(n, -89)), to: endOfDay(n), label: "Last 90 days" }; },
  get last180() { const n = new Date(); return { from: startOfDay(shiftDays(n, -179)), to: endOfDay(n), label: "Last 180 days" }; },
  get thisMonth() { const n = new Date(); return { from: new Date(n.getFullYear(), n.getMonth(), 1), to: endOfDay(n), label: "This month" }; },
  get lastMonth() { const n = new Date(); return { from: new Date(n.getFullYear(), n.getMonth() - 1, 1), to: endOfDay(new Date(n.getFullYear(), n.getMonth(), 0)), label: "Last month" }; },
  get thisYear() { const n = new Date(); return { from: new Date(n.getFullYear(), 0, 1), to: endOfDay(n), label: "This year" }; },
  get ytd() { const n = new Date(); return { from: new Date(n.getFullYear(), 0, 1), to: endOfDay(n), label: "Year to date" }; },
  get allTime() { const n = new Date(); return { from: new Date(2023, 0, 1), to: endOfDay(n), label: "All time" }; }
};

/** Previous period is always the same number of calendar days, immediately adjacent. */
export function getComparisonRange(from: Date, to: Date, mode: ComparisonMode): { from: Date; to: Date } {
  if (mode === "previous") {
    const n = spanDays(from, to);
    const pf = shiftDays(startOfDay(from), -n);
    const pt = new Date(startOfDay(from).getTime() - 1);
    return { from: pf, to: pt };
  }
  if (mode === "yoy") {
    const pf = new Date(from); pf.setFullYear(pf.getFullYear() - 1);
    const pt = new Date(to); pt.setFullYear(pt.getFullYear() - 1);
    return { from: pf, to: pt };
  }
  return { from, to };
}

export function formatISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function calculateDelta(current: number, previous: number): number {
  if (previous <= 0) return 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export function hasBaseline(previous: number): boolean {
  return previous > 0;
}