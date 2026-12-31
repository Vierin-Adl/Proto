"use client";

import { useRef } from "react";
import { DownloadIcon, UploadIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { backupCompanies, exportProfiles, importProfile } from "@/lib/profiles/profiles";
import type { Profile } from "@/lib/profiles/schema";
import { profileStore, settingsStore } from "@/lib/store";
import { downloadBlob } from "./download";

export function ImportButton() {
  const fileRef = useRef<HTMLInputElement>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    try {
      if (file.size > 1_000_000) throw new Error("This file is too large to be a profile backup.");
      const json = await file.text();
      const next = importProfile(profileStore.read(), json); // validates before asking
      if (profileStore.read().activeId && !window.confirm("Replace your current profile with the one from this file?"))
        return;
      profileStore.update(() => next);
      const companies = backupCompanies(json);
      if (companies) settingsStore.update((settings) => ({ ...settings, companies }));
      toast.success("Profile imported.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Import failed.");
    }
  }

  return (
    <>
      <Button variant="outline" onClick={() => fileRef.current?.click()}>
        <UploadIcon /> Import profile
      </Button>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(event) => {
          void onFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
    </>
  );
}

export function ExportButton({ profiles, label, filename }: { profiles: Profile[]; label: string; filename: string }) {
  return (
    <Button
      variant="outline"
      disabled={!profiles.length}
      onClick={() => downloadBlob(new Blob([exportProfiles(profiles, settingsStore.read().companies)], { type: "application/json" }), filename)}
    >
      <DownloadIcon /> {label}
    </Button>
  );
}
