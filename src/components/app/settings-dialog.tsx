"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTheme } from "next-themes";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Profile } from "@/lib/profiles/schema";
import { settingsSchema, type Settings } from "@/lib/settings";
import { settingsStore } from "@/lib/store";
import { ExportButton, ImportButton } from "./backup";
import { Field, NativeSelect } from "./fields";

export function SettingsDialog({
  settings, profiles, onClose,
}: {
  settings: Settings;
  profiles: Profile[];
  onClose: () => void;
}) {
  const { theme, setTheme } = useTheme();
  const form = useForm<Settings>({ resolver: zodResolver(settingsSchema), defaultValues: settings });

  function save(values: Settings) {
    settingsStore.update(() => values);
    toast.success("Settings saved.");
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Settings</DialogTitle>
          <DialogDescription>Apply to this browser only.</DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit(save)} className="grid gap-3 sm:grid-cols-2">
          <Field label="Default date mode">
            {(id) => (
              <NativeSelect id={id} {...form.register("dateMode")}>
                <option value="working">Working days</option>
                <option value="calendar">Calendar days</option>
              </NativeSelect>
            )}
          </Field>
          <Field label="Default city of issue">
            {(id) => <Input id={id} {...form.register("issueCity")} />}
          </Field>
          <Field label="Theme">
            {(id) => (
              <NativeSelect id={id} value={theme ?? "system"} onChange={(e) => setTheme(e.target.value)}>
                <option value="system">System</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </NativeSelect>
            )}
          </Field>
          <Field label="Default email subject (new profiles)" className="sm:col-span-2">
            {(id) => <Input id={id} {...form.register("emailSubject")} />}
          </Field>
          <Field label="Default email body (new profiles)" className="sm:col-span-2">
            {(id) => <Textarea id={id} rows={7} {...form.register("emailBody")} />}
          </Field>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit">Save settings</Button>
          </div>
        </form>
        <div className="flex flex-col gap-2 border-t pt-4">
          <p className="text-sm font-semibold">Profile backup</p>
          <p className="text-xs text-muted-foreground">
            The file contains personal data (name, address, NIP). Store and share it accordingly.
          </p>
          <div className="flex flex-wrap gap-2">
            <ExportButton profiles={profiles} label="Export all" filename="rtb-profiles.json" />
            <ImportButton />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
