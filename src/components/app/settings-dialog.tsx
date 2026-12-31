"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTheme } from "next-themes";
import { useState } from "react";
import { useForm, type FieldErrors } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { Profile } from "@/lib/profiles/schema";
import { settingsFormSchema, type Settings } from "@/lib/settings";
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
  const form = useForm<Settings>({ resolver: zodResolver(settingsFormSchema), defaultValues: settings });

  const { errors } = form.formState;
  const [tab, setTab] = useState("mine");

  /** Opens the tab that holds the first problem. */
  function showError(found: FieldErrors<Settings>) {
    setTab(Object.keys(found)[0]?.startsWith("client") ? "company" : "mine");
  }

  const company = (name: keyof Settings, label: string, className?: string) => (
    <Field label={label} error={errors[name]?.message} className={className}>
      {(id) => <Input id={id} aria-invalid={!!errors[name]} {...form.register(name)} />}
    </Field>
  );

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
        <Tabs value={tab} onValueChange={(value) => setTab(String(value))}>
          <TabsList className="w-full">
            <TabsTrigger value="mine">My settings</TabsTrigger>
            <TabsTrigger value="company">Company</TabsTrigger>
          </TabsList>
          <form id="settings-form" onSubmit={form.handleSubmit(save, showError)} noValidate>
            <TabsContent value="mine" keepMounted className="grid gap-3 pt-3 sm:grid-cols-2">
              <Field label="Default date mode">
                {(id) => (
                  <NativeSelect id={id} {...form.register("dateMode")}>
                    <option value="working">Working days</option>
                    <option value="calendar">Calendar days</option>
                  </NativeSelect>
                )}
              </Field>
              <Field label="Default city of issue" error={errors.issueCity?.message}>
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
              <Field label="Default email subject (new profiles)" error={errors.emailSubject?.message} className="sm:col-span-2">
                {(id) => <Input id={id} {...form.register("emailSubject")} />}
              </Field>
              <Field label="Default email body (new profiles)" className="sm:col-span-2">
                {(id) => <Textarea id={id} rows={7} {...form.register("emailBody")} />}
              </Field>
            </TabsContent>
            <TabsContent value="company" keepMounted className="grid gap-3 pt-3 sm:grid-cols-2">
              {company("clientName", "Company name", "sm:col-span-2")}
              {company("clientStreet", "Street and building number", "sm:col-span-2")}
              {company("clientPostalCode", "Postal code")}
              {company("clientCity", "City")}
              {company("clientNip", "NIP")}
              <p className="text-xs text-muted-foreground sm:col-span-2">
                Printed as the client on every protocol, for all profiles in this browser.
              </p>
            </TabsContent>
          </form>
          <TabsContent value="mine">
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
          </TabsContent>
        </Tabs>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="settings-form">Save settings</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
