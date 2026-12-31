/** Additional payments belong to one company and one month; they never carry over. */
import { z } from "zod";
import type { CompanyId } from "./companies";

export type ExtrasByPeriod = Record<string, number[]>;

export const extrasKey = (company: CompanyId, year: number, month: number) =>
  `${company}:${year}-${String(month).padStart(2, "0")}`;

// JSON has no NaN (a row still being typed), so it is stored as null.
const storedSchema = z.record(z.string(), z.array(z.number().nullable()).transform((v) => v.map((n) => n ?? Number.NaN)));

export const parseExtras = (data: unknown): ExtrasByPeriod => storedSchema.parse(data);

export function setExtras(all: ExtrasByPeriod, key: string, values: number[]): ExtrasByPeriod {
  const next = { ...all, [key]: values };
  if (!values.length) delete next[key];
  return next;
}
