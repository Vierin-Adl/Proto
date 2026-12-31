/** Sends one protocol and records the outcome, guarding against duplicates. */
import type { CompanyId } from "@/lib/companies";
import { findPriorSends, type SendRecord } from "@/lib/history/history";
import { savePdf } from "@/lib/history/pdf-files";
import { historyStore } from "@/lib/store";

export interface Outgoing {
  profileId: string;
  profileName: string;
  company: CompanyId;
  year: number;
  month: number;
  filename: string;
  to: string;
  subject: string;
  body: string;
  pdf: Blob;
}

export type SendResult =
  | { ok: true; messageId: string }
  | { ok: false; error: string; reauth?: boolean; uncertain?: boolean };

async function deliver(mail: Outgoing, resendConfirmed: boolean): Promise<SendResult> {
  // Re-read at the last moment: another tab may have sent it meanwhile.
  const prior = findPriorSends(historyStore.read(), mail.profileId, mail.year, mail.month, mail.company);
  if (prior.length && !resendConfirmed)
    return { ok: false, error: "This period was already sent. Review the history and confirm resending." };

  const record: SendRecord = {
    id: crypto.randomUUID(),
    profileId: mail.profileId,
    profileName: mail.profileName,
    company: mail.company,
    year: mail.year,
    month: mail.month,
    filename: mail.filename,
    recipient: mail.to,
    sentAt: new Date().toISOString(),
    status: "sending",
  };
  // Written before the request, so a closed tab can't lead to a silent double send.
  historyStore.update((records) => [record, ...records]);
  const finish = (change: Partial<SendRecord>) =>
    historyStore.update((records) => records.map((r) => (r.id === record.id ? { ...r, ...change } : r)));
  await savePdf(record.id, mail.pdf).catch(() => {});

  const form = new FormData();
  form.set("profileId", mail.profileId);
  form.set("to", mail.to);
  form.set("subject", mail.subject);
  form.set("body", mail.body);
  form.set("filename", mail.filename);
  form.set("pdf", mail.pdf, mail.filename);

  try {
    const response = await fetch("/api/gmail/send", { method: "POST", body: form });
    const result = await response.json();
    if (response.ok) {
      finish({ status: "sent", messageId: result.messageId, sender: result.sender });
      return { ok: true, messageId: result.messageId };
    }
    const uncertain = result.code === "unknown";
    finish({ status: uncertain ? "unknown" : "failed", error: result.error });
    return { ok: false, error: result.error, reauth: result.code === "reauth", uncertain };
  } catch {
    const error = "No confirmation received. Check your Gmail Sent folder before retrying.";
    finish({ status: "unknown", error });
    return { ok: false, error, uncertain: true };
  }
}

export async function sendProtocol(mail: Outgoing, resendConfirmed: boolean): Promise<SendResult> {
  if (!navigator.locks) return deliver(mail, resendConfirmed);
  const lock = `rtb-send:${mail.profileId}:${mail.company}:${mail.year}-${mail.month}`;
  return navigator.locks.request(lock, { ifAvailable: true }, async (held) =>
    held ? deliver(mail, resendConfirmed) : { ok: false as const, error: "This protocol is already being sent in another tab." },
  );
}
