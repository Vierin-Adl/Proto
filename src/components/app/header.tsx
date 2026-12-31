"use client";

import { gmailSendingEnabled } from "@/lib/features";
import { LogOutIcon, MailIcon, MoonIcon, PencilIcon, SettingsIcon, SunIcon, Trash2Icon, UserIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { COMPANIES, COMPANY_IDS, type CompanyId } from "@/lib/companies";
import type { Profile } from "@/lib/profiles/schema";
import type { GmailStatus } from "./use-gmail";

/** A status dot and one "Gmail" button, whatever the state. */
function GmailButton({
  profileId, gmail, onDisconnect,
}: {
  profileId: string | null;
  gmail: GmailStatus | null;
  onDisconnect: () => void;
}) {
  const email = gmail?.email;
  const state = email ? `connected as ${email}` : "not connected";
  const content = (
    <>
      <span aria-hidden className={`size-2 rounded-full ${email ? "bg-emerald-500" : "bg-muted-foreground/40"}`} />
      <MailIcon /> Gmail
      <span className="sr-only">: {state}</span>
    </>
  );

  if (email)
    return (
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" title={state} />}>{content}</DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto min-w-44">
          <DropdownMenuGroup>
            <DropdownMenuLabel>{email}</DropdownMenuLabel>
          </DropdownMenuGroup>
          <DropdownMenuItem onClick={onDisconnect}><LogOutIcon /> Disconnect</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );

  if (profileId && gmail?.configured)
    // A full navigation: this route redirects to Google.
    return (
      <a href={`/api/auth/google/start?profile=${profileId}`} title="Connect Gmail" className={buttonVariants({ variant: "outline" })}>
        {content}
      </a>
    );

  return (
    <Button
      variant="outline"
      disabled={!gmail}
      onClick={() =>
        toast.info(profileId ? "Gmail is not set up on the server yet (Google keys are missing)." : "Create your profile first.")
      }
    >
      {content}
    </Button>
  );
}

export function Header({
  profile, company, onCompany, gmail, onEdit, onDelete, onDisconnect, onSettings,
}: {
  company: CompanyId;
  onCompany: (company: CompanyId) => void;
  profile: Profile | null;
  gmail: GmailStatus | null;
  onEdit: () => void;
  onDelete: () => void;
  onDisconnect: () => void;
  onSettings: () => void;
}) {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <header className="border-b bg-card">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <div className="mr-auto text-lg font-semibold">Proto</div>

        <div role="group" aria-label="Company" className="flex rounded-full border bg-muted p-0.5 text-sm">
          {COMPANY_IDS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={company === id}
              onClick={() => onCompany(id)}
              className="cursor-pointer rounded-full px-3 py-1 text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-primary aria-pressed:font-medium aria-pressed:text-primary-foreground"
            >
              {COMPANIES[id].label}
            </button>
          ))}
        </div>

        {profile && (
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" aria-label="Profile menu" />}>
              <UserIcon />
              <span className="max-w-48 truncate">{profile.fullName}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem onClick={onEdit}><PencilIcon /> Edit profile</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={onDelete}>
                <Trash2Icon /> Delete profile
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        {gmailSendingEnabled() && (
          <GmailButton profileId={profile?.id ?? null} gmail={gmail} onDisconnect={onDisconnect} />
        )}

        <button
          type="button"
          role="switch"
          aria-checked={resolvedTheme === "dark"}
          aria-label="Dark theme"
          title="Dark theme"
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          className="relative h-8 w-14 shrink-0 cursor-pointer rounded-full border bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span className="absolute top-1/2 left-0.5 grid size-6.5 -translate-y-1/2 place-items-center rounded-full bg-background shadow-sm transition-transform duration-200 dark:translate-x-6 dark:bg-primary dark:text-primary-foreground">
            <SunIcon className="size-4 dark:hidden" />
            <MoonIcon className="hidden size-4 dark:block" />
          </span>
        </button>
        <Button variant="outline" size="icon" aria-label="Settings" title="Settings" onClick={onSettings}><SettingsIcon /></Button>
      </div>
    </header>
  );
}
