import { formatPl, MONTHS_PL, type IsoDate } from "@/lib/dates/period";
import { formatAmount } from "@/lib/money/amount";

export const PLACEHOLDERS = [
  "month", "year", "monthName", "fullName", "startDate", "endDate", "amount", "hours", "filename",
] as const;

export function emailValues(v: {
  year: number; month: number; fullName: string; start: IsoDate; end: IsoDate;
  amount: number; hours: number; filename: string;
}): Record<(typeof PLACEHOLDERS)[number], string> {
  return {
    month: String(v.month).padStart(2, "0"),
    year: String(v.year),
    monthName: MONTHS_PL[v.month - 1],
    fullName: v.fullName,
    startDate: formatPl(v.start),
    endDate: formatPl(v.end),
    amount: formatAmount(v.amount),
    hours: String(v.hours),
    filename: v.filename,
  };
}

/** Replaces {{name}}; unknown placeholders are left visible so typos get noticed. */
export function fillTemplate(template: string, values: Record<string, string>): string {
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (all, key) =>
    Object.hasOwn(values, key) ? values[key] : all,
  );
}
