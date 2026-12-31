import { z } from "zod";
import { isIsoDate, periodFor, type DateMode } from "@/lib/dates/period";
import { MAX_AMOUNT } from "@/lib/money/amount";
import { AMOUNT_FIELD, COMPANIES } from "@/lib/companies";
import { MAX_EXTRAS, type ProtocolData } from "@/lib/pdf/generate";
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
  extras: number[];
}

export function resolveDraft(draft: Draft, profile: Profile, company: Settings["company"]) {
  const auto = periodFor(draft.year, draft.month, draft.mode);
  const end = draft.end ?? auto.end;
  return {
    start: draft.start ?? auto.start,
    end,
    issue: draft.issue ?? end,
    amount: draft.amount ?? profile[AMOUNT_FIELD[company]],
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
    extras: z
      .array(z.number("Enter every additional payment").positive("Additional payments must be above 0").max(MAX_AMOUNT))
      .max(MAX_EXTRAS),
  })
  .refine((d) => d.start <= d.end, "The start date is after the end date");

export type Validation = { data: ProtocolData; errors: null } | { data: null; errors: string[] };

export function buildProtocol(draft: Draft, profile: Profile, settings: Settings): Validation {
  const { company } = settings;
  const values = { ...resolveDraft(draft, profile, company), extras: draft.extras };
  const { contractDate, ...client } = settings.companies[company];
  const document = documentSchema.safeParse(values);
  const stored = profileFieldsSchema.safeParse(profile);
  const shared = settingsFormSchema.safeParse(settings);
  const errors = [
    ...(document.error?.issues.map((i) => i.message) ?? []),
    ...(stored.error?.issues.map((i) => `Profile – ${String(i.path[0])}: ${i.message}`) ?? []),
    ...(contractDate ? [] : [`Set the ${COMPANIES[company].label} contract date in Settings → Company`]),
    ...(shared.error?.issues.map((i) => `Settings – ${String(i.path[0])}: ${i.message}`) ?? []),
  ];
  if (errors.length) return { data: null, errors };
  return {
    errors: null,
    data: {
      company,
      extras: values.extras,
      issueCity: settings.issueCity.trim(),
      issueDate: values.issue,
      contractDate,
      periodStart: values.start,
      periodEnd: values.end,
      amount: values.amount,
      hours: values.hours,
      contractor: {
        fullName: profile.fullName, street: profile.street,
        postalCode: profile.postalCode, city: profile.city, nip: profile.nip,
      },
      client,
    },
  };
}
