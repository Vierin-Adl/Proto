"use client";

import { PlusIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { MONTHS_PL, type DateMode } from "@/lib/dates/period";
import type { CompanyId } from "@/lib/companies";
import { amountInWords } from "@/lib/money/amount";
import { MAX_EXTRAS } from "@/lib/pdf/generate";
import type { Profile } from "@/lib/profiles/schema";
import { resolveDraft, type Draft } from "./document";
import { Field, NativeSelect } from "./fields";

export function GenerationCard({
  draft, profile, company, onChange,
}: {
  company: CompanyId;
  draft: Draft;
  profile: Profile;
  onChange: (draft: Draft) => void;
}) {
  const values = resolveDraft(draft, profile, company);
  const set = (change: Partial<Draft>) => onChange({ ...draft, ...change });
  // Changing the period or mode recalculates the dates.
  const setPeriod = (change: Partial<Draft>) => set({ ...change, start: undefined, end: undefined, issue: undefined });
  const overridden = draft.start !== undefined || draft.end !== undefined || draft.issue !== undefined;
  const years = Array.from({ length: 7 }, (_, i) => new Date().getFullYear() - 4 + i);
  const number = (value: string) => (value === "" ? Number.NaN : Number(value));
  const shown = (value: number) => (Number.isNaN(value) ? "" : value);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Document</CardTitle>
        <CardDescription>Dates are calculated automatically; edit any of them to override.</CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-3">
        <Field label="Month">
          {(id) => (
            <NativeSelect id={id} value={draft.month} onChange={(e) => setPeriod({ month: Number(e.target.value) })}>
              {MONTHS_PL.map((name, i) => (
                <option key={name} value={i + 1}>{String(i + 1).padStart(2, "0")} – {name}</option>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Field label="Year">
          {(id) => (
            <NativeSelect id={id} value={draft.year} onChange={(e) => setPeriod({ year: Number(e.target.value) })}>
              {years.map((year) => <option key={year}>{year}</option>)}
            </NativeSelect>
          )}
        </Field>
        <Field label="Date mode" className="col-span-2">
          {(id) => (
            <NativeSelect id={id} value={draft.mode} onChange={(e) => setPeriod({ mode: e.target.value as DateMode })}>
              <option value="working">Working days (skips weekends and Polish holidays)</option>
              <option value="calendar">Calendar days (first to last day)</option>
            </NativeSelect>
          )}
        </Field>
        <Field label="Start date">
          {(id) => <Input id={id} type="date" value={values.start} onChange={(e) => set({ start: e.target.value })} />}
        </Field>
        <Field label="End date">
          {(id) => <Input id={id} type="date" value={values.end} onChange={(e) => set({ end: e.target.value })} />}
        </Field>
        <Field label="Issue date" className="col-span-2 sm:col-span-1">
          {(id) => <Input id={id} type="date" value={values.issue} onChange={(e) => set({ issue: e.target.value })} />}
        </Field>
        {overridden && (
          <Button variant="ghost" className="col-span-2 self-end sm:col-span-1" onClick={() => setPeriod({})}>
            Reset to automatic dates
          </Button>
        )}
        <Field label="Net amount (PLN)" className="col-start-1">
          {(id) => (
            <Input id={id} type="number" step="0.01" min="0" value={shown(values.amount)}
              onChange={(e) => set({ amount: number(e.target.value) })} />
          )}
        </Field>
        <Field label="Working hours">
          {(id) => (
            <Input id={id} type="number" step="0.5" min="0" value={shown(values.hours)}
              onChange={(e) => set({ hours: number(e.target.value) })} />
          )}
        </Field>
        <p className="col-span-2 text-xs text-muted-foreground">{amountInWords(values.amount)}</p>
        {draft.extras.map((extra, i) => {
          const update = (value: number) => set({ extras: draft.extras.map((e, j) => (j === i ? value : e)) });
          return (
            <Field key={i} label={`Additional payment ${i + 1} (PLN)`} hint={amountInWords(extra)} className="col-span-2">
              {(id) => (
                <div className="flex gap-2">
                  <Input id={id} type="number" step="0.01" min="0" value={shown(extra)}
                    onChange={(e) => update(number(e.target.value))} />
                  <Button variant="ghost" size="icon" aria-label={`Remove additional payment ${i + 1}`}
                    onClick={() => set({ extras: draft.extras.filter((_, j) => j !== i) })}>
                    <XIcon />
                  </Button>
                </div>
              )}
            </Field>
          );
        })}
        {draft.extras.length > 0 && (
          <p className="col-span-2 text-xs text-muted-foreground">
            Saved for this company and month only. Other months start empty.
          </p>
        )}
        {draft.extras.length < MAX_EXTRAS && (
          <Button variant="outline" className="col-span-2" onClick={() => set({ extras: [...draft.extras, Number.NaN] })}>
            <PlusIcon /> Add additional payment
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
