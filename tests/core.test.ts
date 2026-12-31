import { describe, expect, it } from "vitest";
import { easterSunday, polishHolidays } from "@/lib/dates/holidays";
import { defaultMonth, periodFor } from "@/lib/dates/period";
import { fillTemplate } from "@/lib/email/template";
import { findPriorSends, type SendRecord } from "@/lib/history/history";
import { amountInWords, formatAmount } from "@/lib/money/amount";
import { deleteProfile, duplicateProfile, EMPTY_PROFILES, exportProfiles, importProfiles, newProfileFields, profileLabel, saveProfile } from "@/lib/profiles/profiles";
import { profileFieldsSchema } from "@/lib/profiles/schema";
import { DEFAULT_SETTINGS, settingsSchema } from "@/lib/settings";
import { sample } from "./sample";

describe("Polish calendar", () => {
  it.each([[2024, "2024-03-31"], [2025, "2025-04-20"], [2026, "2026-04-05"], [2027, "2027-03-28"], [2038, "2038-04-25"]])(
    "Easter %i", (year, date) => expect(easterSunday(year)).toBe(date));

  it("includes movable and fixed holidays", () => {
    const h = polishHolidays(2026);
    for (const d of ["2026-04-06", "2026-05-24", "2026-06-04", "2026-01-06", "2026-12-24"]) expect(h.has(d)).toBe(true);
    expect(h.size).toBe(14);
  });

  it("treats Christmas Eve as a holiday only from 2025", () => {
    expect(polishHolidays(2024).has("2024-12-24")).toBe(false);
    expect(polishHolidays(2025).has("2025-12-24")).toBe(true);
  });

  it.each([
    [2026, 10, "2026-10-01", "2026-10-30"], // matches the original protocol
    [2027, 1, "2027-01-04", "2027-01-29"],
    [2026, 5, "2026-05-04", "2026-05-29"],
    [2026, 11, "2026-11-02", "2026-11-30"],
    [2024, 2, "2024-02-01", "2024-02-29"],
  ])("working days %i-%i", (y, m, start, end) => expect(periodFor(y, m, "working")).toEqual({ start, end }));

  it("calendar days", () => expect(periodFor(2027, 2, "calendar")).toEqual({ start: "2027-02-01", end: "2027-02-28" }));

  it("defaults to the previous month early in a month", () => {
    expect(defaultMonth(new Date(2027, 0, 5))).toEqual({ year: 2026, month: 12 });
    expect(defaultMonth(new Date(2026, 11, 31))).toEqual({ year: 2026, month: 12 });
  });
});

describe("amounts", () => {
  it.each([
    [1000, "jeden tysiąc złotych 00/100"],
    [1, "jeden złoty 00/100"],
    [22, "dwadzieścia dwa złote 00/100"],
    [112, "sto dwanaście złotych 00/100"],
    [2500.5, "dwa tysiące pięćset złotych 50/100"],
    [5021, "pięć tysięcy dwadzieścia jeden złotych 00/100"],
    [1_000_000, "jeden milion złotych 00/100"],
    [0.07, "zero złotych 07/100"],
  ])("%d in words", (n, words) => expect(amountInWords(n)).toBe(words));

  it("formats digits", () => {
    expect(formatAmount(1000)).toBe("1000");
    expect(formatAmount(1234.5)).toBe("1234,50");
  });
});

describe("profiles", () => {
  const fields = sample.profile;

  it("validates a complete profile and rejects a bad NIP", () => {
    expect(profileFieldsSchema.safeParse(fields).success).toBe(true);
    expect(profileFieldsSchema.safeParse({ ...fields, nip: "123" }).success).toBe(false);
  });

  it("ships no personal data in new profiles", () => {
    const empty = newProfileFields(DEFAULT_SETTINGS);
    expect([empty.fullName, empty.street, empty.nip, empty.recipientEmail]).toEqual(["", "", "", ""]);
    expect([empty.monthlyAmount, empty.monthlyHours]).toEqual([1000, 160]);
  });

  it("creates, edits, duplicates, deletes, exports and imports", () => {
    let state = saveProfile(EMPTY_PROFILES, fields);
    const id = state.activeId!;
    state = saveProfile(state, { ...fields, city: "Kraków" }, id);
    expect(state.profiles).toHaveLength(1);
    state = duplicateProfile(state, id);
    expect(state.profiles.map((p) => profileLabel(state.profiles, p))).toEqual([`${fields.fullName} (1)`, `${fields.fullName} (2)`]);

    const imported = importProfiles(state, exportProfiles(state.profiles));
    expect(imported.count).toBe(2);
    expect(new Set(imported.state.profiles.map((p) => p.id)).size).toBe(4);

    state = deleteProfile(state, state.activeId!);
    expect(state.activeId).toBe(id);
    expect(() => importProfiles(state, '{"profiles":[]}')).toThrow(/not a valid/);
  });
});

describe("settings", () => {
  it("fills company data into settings saved before it existed, keeping the rest", () => {
    const stored = settingsSchema.parse({ issueCity: "Łódź", clientNip: "bad" });
    expect(stored).toEqual({ ...DEFAULT_SETTINGS, issueCity: "Łódź" });
  });
});

describe("history and templates", () => {
  const record = (status: SendRecord["status"]) =>
    ({ profileId: "a", year: 2027, month: 1, status }) as SendRecord;

  it("blocks duplicates unless the earlier attempt definitely failed", () => {
    expect(findPriorSends([record("failed")], "a", 2027, 1)).toHaveLength(0);
    expect(findPriorSends([record("sent"), record("unknown"), record("sending")], "a", 2027, 1)).toHaveLength(3);
    expect(findPriorSends([record("sent")], "b", 2027, 1)).toHaveLength(0);
  });

  it("keeps unknown placeholders visible", () =>
    expect(fillTemplate("{{month}}.{{year}} {{typo}} {{constructor}}", { month: "01", year: "2027" }))
      .toBe("01.2027 {{typo}} {{constructor}}"));
});
