import { addDays, polishHolidays, toIso, type IsoDate } from "./holidays";

export type DateMode = "working" | "calendar";

export function isWorkingDay(date: IsoDate): boolean {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  if (weekday === 0 || weekday === 6) return false;
  return !polishHolidays(Number(date.slice(0, 4))).has(date);
}

/** First and last day of the month (month is 1-12) under the given mode. */
export function periodFor(year: number, month: number, mode: DateMode): { start: IsoDate; end: IsoDate } {
  let start = toIso(year, month, 1);
  let end = toIso(year, month + 1, 0);
  if (mode === "working") {
    while (!isWorkingDay(start)) start = addDays(start, 1);
    while (!isWorkingDay(end)) end = addDays(end, -1);
  }
  return { start, end };
}

/** Early in a month people are usually still closing the previous one. */
export function defaultMonth(now: Date): { year: number; month: number } {
  const date = new Date(now.getFullYear(), now.getMonth() - (now.getDate() <= 10 ? 1 : 0), 1);
  return { year: date.getFullYear(), month: date.getMonth() + 1 };
}

export function formatPl(date: IsoDate): string {
  const [year, month, day] = date.split("-");
  return `${day}.${month}.${year}`;
}

export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value);
}

export const MONTHS_PL = [
  "styczeń", "luty", "marzec", "kwiecień", "maj", "czerwiec",
  "lipiec", "sierpień", "wrzesień", "październik", "listopad", "grudzień",
];
export type { IsoDate };
