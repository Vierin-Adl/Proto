"use client";

import { gmailSendingEnabled } from "@/lib/features";
import { useEffect, useMemo, useState } from "react";
import { DownloadIcon, Loader2Icon, PlusIcon, RefreshCwIcon, SendIcon } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { defaultMonth } from "@/lib/dates/period";
import type { CompanyId } from "@/lib/companies";
import { extrasKey, setExtras } from "@/lib/extras";
import { emailValues, fillTemplate } from "@/lib/email/template";
import { findPriorSends, type SendRecord } from "@/lib/history/history";
import { loadAssets } from "@/lib/pdf/assets";
import { protocolFilename } from "@/lib/pdf/filename";
import { generateProtocol, type ProtocolData } from "@/lib/pdf/generate";
import { deleteProfile, newProfileFields, saveProfile, type ProfileState } from "@/lib/profiles/profiles";
import type { Profile } from "@/lib/profiles/schema";
import type { Settings } from "@/lib/settings";
import { extrasStore, historyStore, profileStore, settingsStore } from "@/lib/store";
import { ImportButton } from "./backup";
import { buildProtocol, type Draft } from "./document";
import { downloadBlob } from "./download";
import { GenerationCard } from "./generation-card";
import { Header } from "./header";
import { HistoryCard } from "./history-card";
import { PdfPreview } from "./pdf-preview";
import { ProfileDialog } from "./profile-dialog";
import type { Outgoing } from "./send";
import { SendDialog } from "./send-dialog";
import { SettingsDialog } from "./settings-dialog";
import { useGmail } from "./use-gmail";

export function Dashboard() {
  const state = profileStore.useValue();
  const history = historyStore.useValue();
  const settings = settingsStore.useValue();
  if (!state || !history || !settings)
    return (
      <div className="grid min-h-dvh place-items-center" role="status">
        <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
        <span className="sr-only">Loading</span>
      </div>
    );
  return <Loaded state={state} history={history} settings={settings} />;
}

async function createPdf(data: ProtocolData): Promise<Blob> {
  const bytes = await generateProtocol(data, await loadAssets(data.company));
  return new Blob([bytes as BlobPart], { type: "application/pdf" });
}

interface Pending {
  mail: Outgoing;
  period: { start: string; end: string };
  prior: SendRecord[];
}

function Loaded({ state, history, settings }: { state: ProfileState; history: SendRecord[]; settings: Settings }) {
  const profile = state.profiles.find((p) => p.id === state.activeId) ?? null;
  const gmail = useGmail(profile?.id ?? null);
  const [editing, setEditing] = useState<"new" | "edit" | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [deleting, setDeleting] = useState<Profile | null>(null);

  return (
    <>
      <Header
        profile={profile}
        gmail={gmail.status}
        onEdit={() => setEditing("edit")}
        onDelete={() => setDeleting(profile)}
        company={settings.company}
        onCompany={(company) => settingsStore.update((s) => ({ ...s, company }))}
        onDisconnect={gmail.disconnect}
        onSettings={() => setShowSettings(true)}
      />

      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6">
        {profile ? (
          // Keyed so that a replaced profile drops manual overrides.
          <Workspace key={profile.id} profile={profile} settings={settings} history={history}
            gmail={gmail} onEdit={() => setEditing("edit")} />
        ) : (
          <Card className="mx-auto w-full max-w-lg text-center">
            <CardHeader>
              <CardTitle>Create your profile</CardTitle>
              <CardDescription>
                Your details stay in this browser. Already have a backup file? Import it.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => setEditing("new")}><PlusIcon /> Create profile</Button>
              <ImportButton />
            </CardContent>
          </Card>
        )}
        {gmailSendingEnabled() && <HistoryCard records={history} />}
      </main>

      {editing && (
        <ProfileDialog
          title={editing === "new" ? "New profile" : "Edit profile"}
          initial={editing === "edit" && profile ? profile : newProfileFields(settings)}
          onClose={() => setEditing(null)}
          onSave={(fields) => {
            try {
              profileStore.update((s) => saveProfile(s, fields, editing === "edit" ? profile?.id : undefined));
              setEditing(null);
              toast.success("Profile saved.");
            } catch {
              toast.error("The browser refused to save (storage full or blocked).");
            }
          }}
        />
      )}
      {showSettings && (
        <SettingsDialog settings={settings} profiles={state.profiles} onClose={() => setShowSettings(false)} />
      )}
      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{deleting?.fullName}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the profile and its Gmail connection from this browser and cannot be undone. Export a backup first if you may
              need it. Sending history is kept.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                void fetch(`/api/auth/google/disconnect?profile=${deleting!.id}`, { method: "POST" }).catch(() => {});
                profileStore.update((s) => deleteProfile(s, deleting!.id));
                setDeleting(null);
                toast.success("Profile deleted.");
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function Workspace({
  profile, settings, history, gmail, onEdit,
}: {
  profile: Profile;
  settings: Settings;
  history: SendRecord[];
  gmail: ReturnType<typeof useGmail>;
  onEdit: () => void;
}) {
  const { company } = settings;
  // The selected month stays when switching companies; typed amounts are per company.
  const [base, setBase] = useState<Omit<Draft, "amount" | "extras">>(() => ({
    ...defaultMonth(new Date()),
    mode: settings.dateMode,
  }));
  const [amounts, setAmounts] = useState<Partial<Record<CompanyId, number>>>({});
  const allExtras = extrasStore.useValue();
  const period = extrasKey(company, base.year, base.month);
  const draft = useMemo<Draft>(
    () => ({ ...base, amount: amounts[company], extras: allExtras?.[period] ?? [] }),
    [base, amounts, company, allExtras, period],
  );

  function setDraft({ amount, extras, ...rest }: Draft) {
    setBase(rest);
    if (amount !== draft.amount) setAmounts((current) => ({ ...current, [company]: amount }));
    if (extras !== draft.extras) extrasStore.update((all) => setExtras(all, period, extras));
  }

  const [attempt, setAttempt] = useState(0);
  const [preview, setPreview] = useState<{ key: string; pdf?: Blob; error?: string } | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);

  const result = useMemo(() => buildProtocol(draft, profile, settings), [draft, profile, settings]);
  const filename = protocolFilename(settings.company, draft.year, draft.month);
  const dataKey = result.data ? `${attempt}:${JSON.stringify(result.data)}` : "";
  const current = preview?.key === dataKey ? preview : null;

  useEffect(() => {
    if (!result.data) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      createPdf(result.data).then(
        (pdf) => !cancelled && setPreview({ key: dataKey, pdf }),
        (error) =>
          !cancelled &&
          setPreview({ key: dataKey, error: error instanceof Error ? error.message : "Could not generate the PDF." }),
      );
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // dataKey captures everything in result.data (and the regenerate counter).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataKey]);

  async function generateAndSend() {
    if (!result.data) return void toast.error(result.errors[0]);
    if (!profile.recipientEmail) {
      toast.error("Add a recipient email to this profile first.");
      return onEdit();
    }
    if (!gmail.status?.email) return void toast.error("Connect Gmail for this profile first.");
    setPreparing(true);
    try {
      const pdf = await createPdf(result.data);
      const values = emailValues({
        year: draft.year, month: draft.month, filename,
        fullName: result.data.contractor.fullName,
        start: result.data.periodStart, end: result.data.periodEnd,
        amount: result.data.amount, hours: result.data.hours,
      });
      setPending({
        period: { start: result.data.periodStart, end: result.data.periodEnd },
        prior: findPriorSends(historyStore.read(), profile.id, draft.year, draft.month, settings.company),
        mail: {
          profileId: profile.id, profileName: profile.fullName, company: settings.company,
          year: draft.year, month: draft.month, filename, pdf,
          to: profile.recipientEmail,
          subject: fillTemplate(profile.emailSubject, values),
          body: fillTemplate(profile.emailBody, values),
        },
      });
    } catch {
      toast.error("Could not generate the PDF.");
    } finally {
      setPreparing(false);
    }
  }

  const alreadySent = findPriorSends(history, profile.id, draft.year, draft.month, settings.company).some((r) => r.status === "sent");

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <div className="flex flex-col gap-4">
        <GenerationCard draft={draft} profile={profile} company={settings.company} onChange={setDraft} />
        {result.errors && (
          <Alert variant="destructive">
            <AlertTitle>Fix these before generating</AlertTitle>
            <AlertDescription>
              <ul className="list-disc pl-4">{result.errors.map((e) => <li key={e}>{e}</li>)}</ul>
            </AlertDescription>
          </Alert>
        )}
        {gmailSendingEnabled() && alreadySent && (
          <p className="text-sm text-muted-foreground">A protocol for this month has already been sent from this profile.</p>
        )}
        {gmailSendingEnabled() && (
          <Button size="lg" className="h-12 text-base font-semibold" disabled={!result.data || preparing} onClick={generateAndSend}>
            {preparing ? <Loader2Icon className="animate-spin" /> : <SendIcon />}
            Generate &amp; Send
          </Button>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Preview</CardTitle>
          <CardDescription className="break-all">{filename}</CardDescription>
          <CardAction>
            <Button disabled={!current?.pdf} onClick={() => downloadBlob(current!.pdf!, filename)}>
              <DownloadIcon /> Download PDF
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={!result.data} onClick={() => setAttempt((n) => n + 1)}>
              <RefreshCwIcon /> Regenerate PDF
            </Button>
          </div>
          {!result.data ? (
            <p className="text-sm text-muted-foreground">The preview appears once the fields are valid.</p>
          ) : current?.error ? (
            <p role="alert" className="text-sm text-destructive">{current.error}</p>
          ) : current?.pdf ? (
            <PdfPreview pdf={current.pdf} />
          ) : (
            <div role="status" className="grid aspect-[596/842] place-items-center rounded-lg border">
              <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
              <span className="sr-only">Generating preview</span>
            </div>
          )}
        </CardContent>
      </Card>

      {pending && gmail.status?.email && (
        <SendDialog {...pending} sender={gmail.status.email} onClose={() => setPending(null)} onFinished={gmail.refresh} />
      )}
    </div>
  );
}
