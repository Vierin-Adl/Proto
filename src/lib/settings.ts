import { z } from "zod";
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

const COMPANY = {
  clientName: "RTB House Services Sp. z o.o.",
  clientStreet: "ul. Złota 61/101",
  clientPostalCode: "00-819",
  clientCity: "Warszawa",
  clientNip: "527-282-32-15",
};

/** Validation for the settings form. */
export const settingsFormSchema = z.object({
  dateMode: z.enum(["working", "calendar"]),
  issueCity: required("City of issue", 60),
  emailSubject: required("Email subject", 300),
  emailBody: z.string().max(5000),
  clientName: required("Company name"),
  clientStreet: required("Company street"),
  clientPostalCode: postalSchema,
  clientCity: required("Company city", 60),
  clientNip: nipSchema,
});

export type Settings = z.infer<typeof settingsFormSchema>;

export const DEFAULT_SETTINGS: Settings = {
  dateMode: "working",
  issueCity: "Warszawa",
  emailSubject: DEFAULT_SUBJECT,
  emailBody: DEFAULT_BODY,
  ...COMPANY,
};

/** Reading stored settings: a missing or damaged value falls back to its default. */
export const settingsSchema = z.object(
  Object.fromEntries(
    Object.entries(settingsFormSchema.shape).map(([key, schema]) => [
      key,
      schema.catch(DEFAULT_SETTINGS[key as keyof Settings] as never),
    ]),
  ) as unknown as typeof settingsFormSchema.shape,
);
