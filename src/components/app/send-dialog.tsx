"use client";

import { useState } from "react";
import { Loader2Icon, SendIcon } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatPl } from "@/lib/dates/period";
import type { SendRecord } from "@/lib/history/history";
import { PdfPreview } from "./pdf-preview";
import { sendProtocol, type Outgoing } from "./send";

export function SendDialog({
  mail, sender, period, prior, onClose, onFinished,
}: {
  mail: Outgoing;
  sender: string;
  period: { start: string; end: string };
  /** Earlier attempts for this profile and month, captured when the dialog opened. */
  prior: SendRecord[];
  onClose: () => void;
  onFinished: () => void;
}) {
  const [sending, setSending] = useState(false);
  const [resend, setResend] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);

  async function send() {
    setSending(true);
    setError(null);
    const result = await sendProtocol(mail, resend);
    setSending(false);
    onFinished();
    if (result.ok) {
      setDone(result.messageId);
      toast.success("Protocol sent.");
    } else {
      setError(result.error);
      toast.error(result.error);
      // After an unclear outcome or an expired sign-in, start over from the dashboard.
      setBlocked(Boolean(result.uncertain || result.reauth));
    }
  }

  const row = (label: string, value: string) => (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{value}</dd>
    </>
  );

  return (
    <Dialog open onOpenChange={(open) => !open && !sending && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg" showCloseButton={!sending}>
        <DialogHeader>
          <DialogTitle>{done ? "Sent" : "Confirm sending"}</DialogTitle>
          <DialogDescription>
            {done ? "Gmail accepted the message." : "Nothing is sent until you press Send."}
          </DialogDescription>
        </DialogHeader>

        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {row("From", sender)}
          {row("To", mail.to)}
          {row("Subject", mail.subject)}
          {row("Attachment", mail.filename)}
          {row("Period", `${formatPl(period.start)} – ${formatPl(period.end)}`)}
          {done && row("Gmail message ID", done)}
        </dl>

        {!done && (
          <>
            <pre className="max-h-32 overflow-y-auto rounded-lg border bg-muted/40 p-3 font-sans text-sm whitespace-pre-wrap">{mail.body}</pre>
            <div className="mx-auto w-full max-w-xs"><PdfPreview pdf={mail.pdf} /></div>
          </>
        )}

        {!done && prior.length > 0 && (
          <Alert variant="destructive">
            <AlertTitle>
              {prior.some((r) => r.status === "sent") ? "Already sent for this month" : "An earlier attempt may have been delivered"}
            </AlertTitle>
            <AlertDescription>
              <p>
                Last attempt {new Date(prior[0].sentAt).toLocaleString()} to {prior[0].recipient}.
              </p>
              <label className="mt-2 flex items-center gap-2 text-foreground">
                <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={resend}
                  onChange={(e) => setResend(e.target.checked)} />
                Yes, send it again
              </label>
            </AlertDescription>
          </Alert>
        )}

        {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={sending}>{done || blocked ? "Close" : "Cancel"}</Button>
          {!done && !blocked && (
            <Button onClick={send} disabled={sending || (prior.length > 0 && !resend)}>
              {sending ? <Loader2Icon className="animate-spin" /> : <SendIcon />}
              {sending ? "Sending…" : "Send"}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
