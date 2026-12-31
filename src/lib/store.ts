"use client";

/** localStorage-backed state shared by the whole UI (and kept in sync across tabs). */
import { useSyncExternalStore } from "react";
import { z } from "zod";
import { parseExtras, type ExtrasByPeriod } from "./extras";
import { sendRecordSchema, type SendRecord } from "./history/history";
import { EMPTY_PROFILES, type ProfileState } from "./profiles/profiles";
import { profileSchema } from "./profiles/schema";
import { adoptContractDates, DEFAULT_SETTINGS, settingsSchema, upgradeBody, upgradeSubject, type Settings } from "./settings";

function createStore<T>(key: string, fallback: T, parse: (data: unknown) => T) {
  const listeners = new Set<() => void>();
  let cachedRaw: string | null | undefined;
  let cached = fallback;

  function read(): T {
    const raw = localStorage.getItem(key);
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      try {
        cached = raw === null ? fallback : parse(JSON.parse(raw));
      } catch {
        // Keep a copy so a damaged value can still be recovered by hand.
        if (raw !== null) localStorage.setItem(`${key}.corrupt`, raw);
        cached = fallback;
      }
    }
    return cached;
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    window.addEventListener("storage", listener);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", listener);
    };
  }

  return {
    read,
    update(change: (value: T) => T) {
      localStorage.setItem(key, JSON.stringify(change(read())));
      listeners.forEach((listener) => listener());
    },
    /** null while server-rendering, before localStorage can be read. */
    useValue: (): T | null => useSyncExternalStore(subscribe, read, () => null),
  };
}

/** Invalid entries are dropped one by one, so a single bad record can't hide the rest. */
const validItems = <S extends z.ZodType>(schema: S, data: unknown): z.infer<S>[] =>
  Array.isArray(data) ? data.flatMap((item) => schema.safeParse(item).data ?? []) : [];

export const profileStore = createStore<ProfileState>("rtb.profiles.v1", EMPTY_PROFILES, (data) => {
  const value = data as Partial<ProfileState>;
  const profiles = validItems(profileSchema, value.profiles).map((p) => ({
    ...p,
    emailSubject: upgradeSubject(p.emailSubject),
    emailBody: upgradeBody(p.emailBody),
  }));
  if (Array.isArray(value.profiles) && profiles.length < value.profiles.length) {
    localStorage.setItem("rtb.profiles.v1.corrupt", JSON.stringify(data));
  }
  const activeId = profiles.some((p) => p.id === value.activeId) ? value.activeId! : (profiles[0]?.id ?? null);
  return { profiles, activeId };
});

export const historyStore = createStore<SendRecord[]>("rtb.history.v1", [], (data) =>
  validItems(sendRecordSchema, data),
);

export const settingsStore = createStore<Settings>("rtb.settings.v1", DEFAULT_SETTINGS, (data) => {
  const settings = settingsSchema.parse(data);
  return {
    ...settings,
    emailSubject: upgradeSubject(settings.emailSubject),
    emailBody: upgradeBody(settings.emailBody),
  };
});

export const extrasStore = createStore<ExtrasByPeriod>("rtb.extras.v1", {}, parseExtras);

/** Runs before anything rewrites the stored profile and drops its old date fields. */
function migrateContractDates() {
  try {
    const stored = JSON.parse(localStorage.getItem("rtb.profiles.v1") ?? "null");
    const profile = stored?.profiles?.find((p: { id: string }) => p.id === stored.activeId) ?? stored?.profiles?.[0];
    if (!profile || !(profile.contractDate || profile.adlookContractDate)) return;
    const current = settingsStore.read();
    const next = adoptContractDates(current, profile);
    if (JSON.stringify(next) !== JSON.stringify(current)) settingsStore.update(() => next);
  } catch {
    // Unreadable storage: the dates can be entered in Settings.
  }
}

if (typeof window !== "undefined") migrateContractDates();
