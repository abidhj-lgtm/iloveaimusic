// src/lib/analytics.ts

export type Granularity = "hourly" | "daily" | "weekly" | "monthly";
export type ComparisonMode = "none" | "previous" | "yoy";

export interface DateRange {
  from: Date;
  to: Date;
  label: string;
}

export const PRESET_RANGES: Record<string, DateRange> = {
  today: { from: new Date(new Date().setHours(0, 0, 0, 0)), to: new Date(), label: "Today" },
  yesterday: { 
    from: new Date(new Date().setDate(new Date().getDate() - 1)), 
    to: new Date(new Date().setDate(new Date().getDate() - 1)), 
    label: "Yesterday" 
  },
  last7: { from: new Date(new Date().setDate(new Date().getDate() - 7)), to: new Date(), label: "Last 7 days" },
  last30: { from: new Date(new Date().setDate(new Date().getDate() - 30)), to: new Date(), label: "Last 30 days" },
  last90: { from: new Date(new Date().setDate(new Date().getDate() - 90)), to: new Date(), label: "Last 90 days" },
  thisMonth: { from: new Date(new Date().getFullYear(), new Date().getMonth(), 1), to: new Date(), label: "This month" },
  lastMonth: { 
    from: new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1), 
    to: new Date(new Date().getFullYear(), new Date().getMonth(), 0), 
    label: "Last month" 
  },
  thisYear: { from: new Date(new Date().getFullYear(), 0, 1), to: new Date(), label: "This year" },
  ytd: { from: new Date(new Date().getFullYear(), 0, 1), to: new Date(), label: "Year to date" },
  allTime: { from: new Date(2023, 0, 1), to: new Date(), label: "All time" } // Adjust year to your launch
};

export function getComparisonRange(from: Date, to: Date, mode: ComparisonMode): { from: Date; to: Date } {
  const duration = to.getTime() - from.getTime();
  if (mode === "previous") {
    return {
      from: new Date(from.getTime() - duration),
      to: new Date(from.getTime() - 1)
    };
  }
  if (mode === "yoy") {
    const prevFrom = new Date(from);
    prevFrom.setFullYear(prevFrom.getFullYear() - 1);
    const prevTo = new Date(to);
    prevTo.setFullYear(prevTo.getFullYear() - 1);
    return { from: prevFrom, to: prevTo };
  }
  return { from, to };
}

export function formatISODate(date: Date): string {
  return date.toISOString().split("T")[0];
}

export function calculateDelta(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 1000) / 10; // 1 decimal place
}