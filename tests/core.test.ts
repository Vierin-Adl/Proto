import { describe, expect, it } from "vitest";
import { easterSunday, polishHolidays } from "@/lib/dates/holidays";
import { defaultMonth, periodFor } from "@/lib/dates/period";
import { fillTemplate } from "@/lib/email/template";
import { findPriorSends, type SendRecord } from "@/lib/history/history";
import { extrasKey, parseExtras, setExtras } from "@/lib/extras";
import { amountInWords, formatAmount, formatDocumentAmount } from "@/lib/money/amount";
import { backupCompanies, deleteProfile, EMPTY_PROFILES, exportProfiles, importProfile, newProfileFields, saveProfile } from "@/lib/profiles/profiles";
import { profileFieldsSchema } from "@/lib/profiles/schema";
import { adoptContractDates, DEFAULT_SETTINGS, settingsSchema } from "@/lib/settings";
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
    expect([2105.5, 2105.05, 23450, 350].map(formatDocumentAmount)).toEqual(["2105,5", "2105,05", "23 450", "350"]);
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

  it("creates, edits, deletes, exports and imports the single profile", () => {
    let state = saveProfile(EMPTY_PROFILES, fields);
    const id = state.activeId!;
    state = saveProfile(state, { ...fields, city: "Kraków" }, id);
    expect(state.profiles).toHaveLength(1);

    const backup = exportProfiles(state.profiles);
    state = saveProfile(state, { ...fields, city: "Gdańsk" }, id);
    state = importProfile(state, backup.replace(id, "other-computer"));
    expect(state.profiles.map((p) => [p.id, p.city])).toEqual([[id, "Kraków"]]);
    expect(importProfile(EMPTY_PROFILES, backup).activeId).toBe(id);

    expect(deleteProfile(state, id)).toEqual(EMPTY_PROFILES);
    expect(() => importProfile(state, '{"profiles":[]}')).toThrow(/not a valid/);
  });
});

describe("settings", () => {
  it("fills company data into settings saved before it existed, keeping the rest", () => {
    const stored = settingsSchema.parse({ issueCity: "Łódź", companies: "bad" });
    expect(stored).toEqual({ ...DEFAULT_SETTINGS, issueCity: "Łódź" });
  });
});

describe("additional payments", () => {
  it("are kept per company and month, including a row still being typed", () => {
    const key = extrasKey("adlook", 2026, 10);
    const all = setExtras({}, key, [350, Number.NaN]);
    expect(parseExtras(JSON.parse(JSON.stringify(all)))[key]).toEqual([350, Number.NaN]);
    expect(all[extrasKey("rtb", 2026, 10)]).toBeUndefined();
    expect(all[extrasKey("adlook", 2026, 11)]).toBeUndefined();
    expect(setExtras(all, key, [])).toEqual({});
  });
});

describe("contract dates", () => {
  it("travel with a backup", () => {
    const companies = adoptContractDates(DEFAULT_SETTINGS, { adlookContractDate: "2025-04-25" }).companies;
    const backup = exportProfiles(saveProfile(EMPTY_PROFILES, sample.profile).profiles, companies);
    expect(backupCompanies(backup)).toEqual(companies);
    expect(backupCompanies(exportProfiles(saveProfile(EMPTY_PROFILES, sample.profile).profiles))).toBeUndefined();
  });

  it("moves old profile dates into the company settings without overwriting", () => {
    const moved = adoptContractDates(DEFAULT_SETTINGS, { contractDate: "2024-07-01", adlookContractDate: "bad" });
    expect([moved.companies.rtb.contractDate, moved.companies.adlook.contractDate]).toEqual(["2024-07-01", ""]);
    expect(adoptContractDates(moved, { contractDate: "2020-01-01" }).companies.rtb.contractDate).toBe("2024-07-01");
  });
});

describe("history and templates", () => {
  const record = (status: SendRecord["status"]) =>
    ({ profileId: "a", company: "rtb", year: 2027, month: 1, status }) as SendRecord;

  it("blocks duplicates unless the earlier attempt definitely failed", () => {
    expect(findPriorSends([record("failed")], "a", 2027, 1)).toHaveLength(0);
    expect(findPriorSends([record("sent"), record("unknown"), record("sending")], "a", 2027, 1)).toHaveLength(3);
    expect(findPriorSends([record("sent")], "b", 2027, 1)).toHaveLength(0);
  });

  it("keeps unknown placeholders visible", () =>
    expect(fillTemplate("{{month}}.{{year}} {{typo}} {{constructor}}", { month: "01", year: "2027" }))
      .toBe("01.2027 {{typo}} {{constructor}}"));
});
