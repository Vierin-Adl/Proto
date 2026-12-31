"use client";

import { gmailSendingEnabled } from "@/lib/features";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm, type FieldErrors } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { COMPANIES, COMPANY_IDS, type CompanyId } from "@/lib/companies";
import type { Profile } from "@/lib/profiles/schema";
import { settingsFormSchema, type Client, type Settings } from "@/lib/settings";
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
  const form = useForm<Settings>({ resolver: zodResolver(settingsFormSchema), defaultValues: settings });

  const { errors } = form.formState;
  const [tab, setTab] = useState("mine");

  /** Opens the tab that holds the first problem. */
  function showError(found: FieldErrors<Settings>) {
    setTab(Object.keys(found)[0] === "companies" ? "company" : "mine");
  }

  const clientField = (
    company: CompanyId, key: keyof Client, label: string, className?: string, type?: string,
  ) => (
    <Field label={label} error={errors.companies?.[company]?.[key]?.message} className={className}>
      {(id) => <Input id={id} type={type} {...form.register(`companies.${company}.${key}`)} />}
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
              {gmailSendingEnabled() && <>
                <Field label="Default email subject (new profiles)" error={errors.emailSubject?.message} className="sm:col-span-2">
                  {(id) => <Input id={id} {...form.register("emailSubject")} />}
                </Field>
                <Field label="Default email body (new profiles)" className="sm:col-span-2">
                  {(id) => <Textarea id={id} rows={7} {...form.register("emailBody")} />}
                </Field>
              </>}
            </TabsContent>
            <TabsContent value="company" keepMounted className="grid gap-3 pt-3 sm:grid-cols-2">
              {COMPANY_IDS.map((company) => (
                <fieldset key={company} className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
                  <legend className="mb-3 text-sm font-semibold">{COMPANIES[company].label}</legend>
                  {clientField(company, "name", "Company name", "sm:col-span-2")}
                  {clientField(company, "street", "Street and building number", "sm:col-span-2")}
                  {clientField(company, "postalCode", "Postal code")}
                  {clientField(company, "city", "City")}
                  {clientField(company, "nip", "NIP")}
                  {clientField(company, "contractDate", "Contract date (umowa z dnia)", undefined, "date")}
                </fieldset>
              ))}
              <p className="text-xs text-muted-foreground sm:col-span-2">
                Printed as the client on protocols for the company selected in the header.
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
                <ExportButton profiles={profiles} label="Export profile" filename="rtb-profile.json" />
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
