import { z } from "zod";
import { isIsoDate } from "./dates/period";
import { COMPANY_IDS, type CompanyId } from "./companies";
import { nipSchema, postalSchema, required } from "./profiles/schema";

export const DEFAULT_SUBJECT = "Protokół {{month}}.{{year}} - {{fullName}}";
const PREVIOUS_SUBJECT = "Protokół z wykonania usługi {{month}}.{{year}} - {{fullName}}";

/** Moves subjects still on the old default to the current one; edited ones are left alone. */
export const upgradeSubject = (subject: string) => (subject === PREVIOUS_SUBJECT ? DEFAULT_SUBJECT : subject);
export const DEFAULT_BODY = `Dzień dobry,

podsyłam w załączniku protokół za {{month}}/{{year}}, faktura została wysłana przez KSeF.`;
const PREVIOUS_BODY = `Dzień dobry,

w załączniku przesyłam protokół z wykonania usługi za okres od {{startDate}} do {{endDate}}.

Pozdrawiam,
{{fullName}}`;
export const upgradeBody = (body: string) => (body === PREVIOUS_BODY ? DEFAULT_BODY : body);

const clientSchema = z.object({
  name: required("Company name"),
  street: required("Company street"),
  postalCode: postalSchema,
  city: required("Company city", 60),
  nip: nipSchema,
  // Empty until entered: it is each contractor's own date, and only needed for companies they work for.
  contractDate: z.string().refine((v) => v === "" || isIsoDate(v), "Not a valid date"),
});

export type Client = z.infer<typeof clientSchema>;
export const companiesSchema = z.object({ rtb: clientSchema, adlook: clientSchema });

const ADDRESS = { street: "ul. Złota 61/101", postalCode: "00-819", city: "Warszawa", contractDate: "" };
const DEFAULT_CLIENTS: Record<CompanyId, Client> = {
  rtb: { name: "RTB House Services Sp. z o.o.", ...ADDRESS, nip: "527-282-32-15" },
  adlook: { name: "Adlook Services Sp. z o.o.", ...ADDRESS, nip: "5273019231" },
};

/** Validation for the settings form. */
export const settingsFormSchema = z.object({
  dateMode: z.enum(["working", "calendar"]),
  issueCity: required("City of issue", 60),
  emailSubject: required("Email subject", 300),
  emailBody: z.string().max(5000),
  company: z.enum(COMPANY_IDS),
  companies: companiesSchema,
});

export type Settings = z.infer<typeof settingsFormSchema>;

export const DEFAULT_SETTINGS: Settings = {
  dateMode: "working",
  issueCity: "Warszawa",
  emailSubject: DEFAULT_SUBJECT,
  emailBody: DEFAULT_BODY,
  company: "rtb",
  companies: DEFAULT_CLIENTS,
};

/** Reading stored settings: a missing or damaged value falls back to its default. */
export const settingsSchema = z.object(
  Object.fromEntries(
    Object.entries(settingsFormSchema.shape).map(([key, schema]) => [
      key,
      (schema as z.ZodType).catch(DEFAULT_SETTINGS[key as keyof Settings]),
    ]),
  ) as unknown as typeof settingsFormSchema.shape,
);

/** Contract dates used to be stored in the profile; carry them over once. */
export function adoptContractDates(settings: Settings, profile: Record<string, unknown>): Settings {
  const adopt = (client: Client, old: unknown): Client =>
    !client.contractDate && typeof old === "string" && isIsoDate(old) ? { ...client, contractDate: old } : client;
  return {
    ...settings,
    companies: {
      rtb: adopt(settings.companies.rtb, profile.contractDate),
      adlook: adopt(settings.companies.adlook, profile.adlookContractDate),
    },
  };
}
