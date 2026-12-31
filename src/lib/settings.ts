import { z } from "zod";

export const DEFAULT_SUBJECT = "Protokół z wykonania usługi {{month}}.{{year}} - {{fullName}}";
export const DEFAULT_BODY = `Dzień dobry,

w załączniku przesyłam protokół z wykonania usługi za okres od {{startDate}} do {{endDate}}.

Pozdrawiam,
{{fullName}}`;

export const settingsSchema = z.object({
  dateMode: z.enum(["working", "calendar"]).catch("working"),
  issueCity: z.string().trim().max(60).catch("Warszawa"),
  emailSubject: z.string().max(300).catch(DEFAULT_SUBJECT),
  emailBody: z.string().max(5000).catch(DEFAULT_BODY),
});

export type Settings = z.infer<typeof settingsSchema>;

export const DEFAULT_SETTINGS: Settings = {
  dateMode: "working",
  issueCity: "Warszawa",
  emailSubject: DEFAULT_SUBJECT,
  emailBody: DEFAULT_BODY,
};
