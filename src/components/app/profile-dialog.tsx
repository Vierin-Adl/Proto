"use client";

import { gmailSendingEnabled } from "@/lib/features";
import { Fragment } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, type Path } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PLACEHOLDERS } from "@/lib/email/template";
import { AMOUNT_FIELD, COMPANIES, COMPANY_IDS } from "@/lib/companies";
import { profileFieldsSchema, type ProfileFields } from "@/lib/profiles/schema";
import { Field } from "./fields";

export function ProfileDialog({
  title, initial, onSave, onClose,
}: {
  title: string;
  initial: ProfileFields;
  onSave: (fields: ProfileFields) => void;
  onClose: () => void;
}) {
  const form = useForm<ProfileFields>({ resolver: zodResolver(profileFieldsSchema), defaultValues: initial });
  const { errors } = form.formState;

  // Full name follows first + last name until it is edited by hand.
  function syncFullName(field: "firstName" | "lastName", value: string) {
    const { firstName, lastName, fullName } = form.getValues();
    if (fullName && fullName !== `${firstName} ${lastName}`.trim()) return;
    const next = { firstName, lastName, [field]: value };
    form.setValue("fullName", `${next.firstName} ${next.lastName}`.trim());
  }

  const input = (name: Path<ProfileFields>, label: string, props: React.ComponentProps<"input"> = {}, className?: string) => (
    <Field label={label} error={errors[name]?.message} className={className}>
      {(id) => (
        <Input
          id={id}
          aria-invalid={!!errors[name]}
          {...props}
          {...form.register(name, props.type === "number" ? { valueAsNumber: true } : undefined)}
        />
      )}
    </Field>
  );

  const nameInput = (name: "firstName" | "lastName", label: string) => (
    <Field label={label} error={errors[name]?.message}>
      {(id) => {
        const field = form.register(name);
        return (
          <Input
            id={id}
            aria-invalid={!!errors[name]}
            {...field}
            onChange={(event) => {
              syncFullName(name, event.target.value);
              void field.onChange(event);
            }}
          />
        );
      }}
    </Field>
  );

  const section = (heading: string, children: React.ReactNode) => (
    <fieldset className="grid gap-3 sm:grid-cols-2">
      <legend className="mb-3 text-sm font-semibold">{heading}</legend>
      {children}
    </fieldset>
  );

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Stored only in this browser. Export a backup to move it to another device.</DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit(onSave)} noValidate className="flex flex-col gap-6">
          {section("Personal information", <>
            {nameInput("firstName", "First name")}
            {nameInput("lastName", "Last name")}
            {input("fullName", "Full name (as printed)", {}, "sm:col-span-2")}
            {input("street", "Street and building number", { placeholder: "ul. …" }, "sm:col-span-2")}
            {input("postalCode", "Postal code", { placeholder: "00-000" })}
            {input("city", "City")}
            {input("nip", "NIP", { inputMode: "numeric" })}
          </>)}
          {section("Monthly net amount (PLN)", <>
            {COMPANY_IDS.map((company) => (
              <Fragment key={company}>
                {input(AMOUNT_FIELD[company], COMPANIES[company].label, { type: "number", step: "0.01", min: 0 })}
              </Fragment>
            ))}
          </>)}
          {section("Hours", input("monthlyHours", "Monthly working hours", { type: "number", step: "0.5", min: 0 }))}
          {gmailSendingEnabled() && section("Email", <>
            {input("recipientEmail", "Recipient email", { type: "email" }, "sm:col-span-2")}
            {input("emailSubject", "Subject", {}, "sm:col-span-2")}
            <Field
              label="Body"
              error={errors.emailBody?.message}
              hint={`Placeholders: ${PLACEHOLDERS.map((p) => `{{${p}}}`).join(" ")}`}
              className="sm:col-span-2"
            >
              {(id) => <Textarea id={id} rows={7} {...form.register("emailBody")} />}
            </Field>
          </>)}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit">Save profile</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
