import { z } from "zod";
import { COMPANY_IDS, type CompanyId } from "@/lib/companies";

export const sendRecordSchema = z.object({
  id: z.string(),
  profileId: z.string(),
  profileName: z.string(),
  company: z.enum(COMPANY_IDS).catch("rtb"),
  year: z.number(),
  month: z.number(),
  filename: z.string(),
  recipient: z.string(),
  sentAt: z.string(),
  /** "unknown": the request left the browser but no answer confirmed the outcome. */
  status: z.enum(["sending", "sent", "failed", "unknown"]),
  messageId: z.string().optional(),
  sender: z.string().optional(),
  error: z.string().optional(),
});

export type SendRecord = z.infer<typeof sendRecordSchema>;

/** Earlier attempts that may already have delivered this profile's protocol for the period. */
export function findPriorSends(
  records: SendRecord[], profileId: string, year: number, month: number, company: CompanyId = "rtb",
) {
  return records.filter(
    (r) => r.profileId === profileId && r.year === year && r.month === month && r.company === company && r.status !== "failed",
  );
}
