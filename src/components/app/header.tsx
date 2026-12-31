"use client";

import { CopyIcon, MailIcon, PencilIcon, PlusIcon, SettingsIcon, Trash2Icon } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { profileLabel, type ProfileState } from "@/lib/profiles/profiles";
import { NativeSelect } from "./fields";
import type { GmailStatus } from "./use-gmail";

export function Header({
  state, gmail, onSelect, onNew, onEdit, onDuplicate, onDelete, onDisconnect, onSettings,
}: {
  state: ProfileState;
  gmail: GmailStatus | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onDisconnect: () => void;
  onSettings: () => void;
}) {
  const active = state.activeId !== null;
  return (
    <header className="border-b bg-card">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <div className="mr-auto text-lg font-semibold">Proto</div>

        <div className="flex w-full items-center gap-1 sm:w-auto">
          <NativeSelect aria-label="Active profile" className="sm:w-48" value={state.activeId ?? ""}
            disabled={!active} onChange={(e) => onSelect(e.target.value)}>
            {!active && <option value="">No profile</option>}
            {state.profiles.map((p) => <option key={p.id} value={p.id}>{profileLabel(state.profiles, p)}</option>)}
          </NativeSelect>
          <Button variant="ghost" size="icon" aria-label="New profile" title="New profile" onClick={onNew}><PlusIcon /></Button>
          <Button variant="ghost" size="icon" aria-label="Edit profile" title="Edit profile" disabled={!active} onClick={onEdit}><PencilIcon /></Button>
          <Button variant="ghost" size="icon" aria-label="Duplicate profile" title="Duplicate profile" disabled={!active} onClick={onDuplicate}><CopyIcon /></Button>
          <Button variant="ghost" size="icon" aria-label="Delete profile" title="Delete profile" disabled={!active} onClick={onDelete}><Trash2Icon /></Button>
        </div>

        <div className="flex items-center gap-2 text-sm">
          <span aria-hidden className={`size-2 rounded-full ${gmail?.email ? "bg-emerald-500" : "bg-muted-foreground/40"}`} />
          {!active ? (
            <span className="text-muted-foreground">Create a profile to connect Gmail</span>
          ) : !gmail ? (
            <span className="text-muted-foreground">Checking Gmail…</span>
          ) : gmail.email ? (
            <>
              <span className="max-w-48 truncate" title={gmail.email}>{gmail.email}</span>
              <Button variant="outline" size="sm" onClick={onDisconnect}>Disconnect</Button>
            </>
          ) : gmail.configured ? (
            // A full navigation: this route redirects to Google.
            <a href={`/api/auth/google/start?profile=${state.activeId}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
              <MailIcon /> Connect Gmail
            </a>
          ) : (
            <span className="text-muted-foreground">Gmail not configured on server</span>
          )}
        </div>

        <Button variant="outline" size="icon" aria-label="Settings" title="Settings" onClick={onSettings}><SettingsIcon /></Button>
      </div>
    </header>
  );
}
