import { z } from "zod";
import { isIsoDate, periodFor, type DateMode } from "@/lib/dates/period";
import { MAX_AMOUNT } from "@/lib/money/amount";
import type { ProtocolData } from "@/lib/pdf/generate";
import { profileFieldsSchema, type Profile } from "@/lib/profiles/schema";
import { settingsFormSchema, type Settings } from "@/lib/settings";

export interface Draft {
  year: number;
  month: number;
  mode: DateMode;
  /** Manual values; undefined means "calculate automatically". */
  start?: string;
  end?: string;
  issue?: string;
  amount?: number;
  hours?: number;
}

export function resolveDraft(draft: Draft, profile: Profile) {
  const auto = periodFor(draft.year, draft.month, draft.mode);
  const end = draft.end ?? auto.end;
  return {
    start: draft.start ?? auto.start,
    end,
    issue: draft.issue ?? end,
    amount: draft.amount ?? profile.monthlyAmount,
    hours: draft.hours ?? profile.monthlyHours,
  };
}

const date = (label: string) => z.string().refine(isIsoDate, `${label} is not a valid date`);
const documentSchema = z
  .object({
    start: date("Start date"),
    end: date("End date"),
    issue: date("Issue date"),
    amount: z.number("Enter the amount").positive("Amount must be above 0").max(MAX_AMOUNT),
    hours: z.number("Enter the hours").positive("Hours must be above 0").max(744),
  })
  .refine((d) => d.start <= d.end, "The start date is after the end date");

export type Validation = { data: ProtocolData; errors: null } | { data: null; errors: string[] };

export function buildProtocol(draft: Draft, profile: Profile, settings: Settings): Validation {
  const values = resolveDraft(draft, profile);
  const document = documentSchema.safeParse(values);
  const stored = profileFieldsSchema.safeParse(profile);
  const shared = settingsFormSchema.safeParse(settings);
  const errors = [
    ...(document.error?.issues.map((i) => i.message) ?? []),
    ...(stored.error?.issues.map((i) => `Profile – ${String(i.path[0])}: ${i.message}`) ?? []),
    ...(shared.error?.issues.map((i) => `Settings – ${String(i.path[0])}: ${i.message}`) ?? []),
  ];
  if (errors.length) return { data: null, errors };
  return {
    errors: null,
    data: {
      issueCity: settings.issueCity.trim(),
      issueDate: values.issue,
      contractDate: profile.contractDate,
      periodStart: values.start,
      periodEnd: values.end,
      amount: values.amount,
      hours: values.hours,
      contractor: {
        fullName: profile.fullName, street: profile.street,
        postalCode: profile.postalCode, city: profile.city, nip: profile.nip,
      },
      client: {
        name: settings.clientName, street: settings.clientStreet,
        postalCode: settings.clientPostalCode, city: settings.clientCity, nip: settings.clientNip,
      },
    },
  };
}
