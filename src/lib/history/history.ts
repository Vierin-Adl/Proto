import { z } from "zod";

export const sendRecordSchema = z.object({
  id: z.string(),
  profileId: z.string(),
  profileName: z.string(),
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
export function findPriorSends(records: SendRecord[], profileId: string, year: number, month: number) {
  return records.filter(
    (r) => r.profileId === profileId && r.year === year && r.month === month && r.status !== "failed",
  );
}
