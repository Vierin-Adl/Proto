import { gmailSendingEnabled } from "@/lib/features";
import { z } from "zod";
import { buildMime } from "@/lib/email/mime";
import { emailAllowed, googleConfig, sameOrigin } from "@/lib/gmail/config";
import { GmailError, refreshAccess, sendMessage } from "@/lib/gmail/google";
import { clearSession, readSession, writeSession } from "@/lib/gmail/session";
import { PROFILE_ID } from "@/lib/profiles/id";

export const maxDuration = 60;

const MAX_PDF_BYTES = 3_000_000;
const inputSchema = z.object({
  profileId: z.string().regex(PROFILE_ID),
  to: z.email(),
  subject: z.string().trim().min(1).max(500),
  body: z.string().max(10_000),
  filename: z.string().regex(/^[^\\/\r\n"]{1,120}\.pdf$/),
});

const fail = (status: number, error: string, code: GmailError["code"] = "rejected") =>
  Response.json({ error, code }, { status });

// Nothing here is logged: requests carry personal data.
export async function POST(request: Request) {
  if (!gmailSendingEnabled()) return new Response("Not found", { status: 404 });
  if (!sameOrigin(request)) return fail(403, "Forbidden.");
  const config = googleConfig();
  if (!config) return fail(503, "Gmail is not configured on this server.");
  const form = await request.formData().catch(() => null);
  const parsed = inputSchema.safeParse(form && Object.fromEntries(form));
  const file = form?.get("pdf");
  if (!parsed.success || !(file instanceof File)) return fail(400, "Check the recipient, subject and attachment.");
  const { profileId, ...mail } = parsed.data;
  const session = await readSession(profileId);
  if (!session) return fail(401, "Connect Gmail for this profile first.", "reauth");
  if (!emailAllowed(session.email)) return fail(403, "This Google account is not allowed here.");
  if (file.size > MAX_PDF_BYTES) return fail(413, "The attachment is too large.");
  const pdf = new Uint8Array(await file.arrayBuffer());
  if (Buffer.from(pdf.subarray(0, 5)).toString() !== "%PDF-") return fail(400, "The attachment is not a PDF.");

  try {
    const tokens = await refreshAccess(session.refreshToken, config.clientId, config.clientSecret);
    const messageId = await sendMessage(tokens.access_token, buildMime({ ...mail, pdf }));
    await writeSession(profileId, session);
    return Response.json({ messageId, sender: session.email });
  } catch (error) {
    if (!(error instanceof GmailError)) return fail(500, "Unexpected error while sending.", "unknown");
    if (error.code === "reauth") await clearSession(profileId);
    return fail(error.code === "reauth" ? 401 : 502, error.message, error.code);
  }
}
