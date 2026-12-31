/** Pure operations on profiles; persistence lives in lib/store.ts. */
import { z } from "zod";
import type { Settings } from "@/lib/settings";
import { profileSchema, type Profile, type ProfileFields } from "./schema";

export interface ProfileState {
  profiles: Profile[];
  activeId: string | null;
}

export const EMPTY_PROFILES: ProfileState = { profiles: [], activeId: null };

export function newProfileFields(settings: Settings): ProfileFields {
  return {
    firstName: "",
    lastName: "",
    fullName: "",
    street: "",
    postalCode: "",
    city: settings.issueCity,
    nip: "",
    contractDate: "",
    monthlyAmount: 1000,
    monthlyHours: 160,
    recipientEmail: "",
    emailSubject: settings.emailSubject,
    emailBody: settings.emailBody,
  };
}

export function saveProfile(state: ProfileState, fields: ProfileFields, id?: string): ProfileState {
  const now = new Date().toISOString();
  const existing = state.profiles.find((p) => p.id === id);
  const profile: Profile = existing
    ? { ...existing, ...fields, updatedAt: now }
    : { ...fields, id: crypto.randomUUID(), createdAt: now, updatedAt: now };
  return {
    profiles: existing
      ? state.profiles.map((p) => (p.id === profile.id ? profile : p))
      : [...state.profiles, profile],
    activeId: profile.id,
  };
}

export function duplicateProfile(state: ProfileState, id: string): ProfileState {
  const source = state.profiles.find((p) => p.id === id);
  if (!source) return state;
  const { id: _id, createdAt: _created, updatedAt: _updated, ...fields } = source; // eslint-disable-line @typescript-eslint/no-unused-vars
  return saveProfile(state, fields);
}

/** What the profile selector shows: the person's name, numbered when repeated. */
export function profileLabel(profiles: Profile[], profile: Profile): string {
  const same = profiles.filter((p) => p.fullName === profile.fullName);
  return same.length > 1 ? `${profile.fullName} (${same.indexOf(same.find((p) => p.id === profile.id)!) + 1})` : profile.fullName;
}

export function deleteProfile(state: ProfileState, id: string): ProfileState {
  const profiles = state.profiles.filter((p) => p.id !== id);
  return {
    profiles,
    activeId: state.activeId === id ? (profiles[0]?.id ?? null) : state.activeId,
  };
}

const exportSchema = z.object({
  app: z.literal("rtb-protocol-generator"),
  version: z.literal(1),
  profiles: z.array(profileSchema).min(1).max(100),
});

export function exportProfiles(profiles: Profile[]): string {
  return JSON.stringify({ app: "rtb-protocol-generator", version: 1, profiles }, null, 2);
}

/** Adds the profiles from a backup. Existing profiles are never overwritten. */
export function importProfiles(state: ProfileState, json: string): { state: ProfileState; count: number } {
  let parsed: z.infer<typeof exportSchema>;
  try {
    parsed = exportSchema.parse(JSON.parse(json));
  } catch {
    throw new Error("This is not a valid RTB Protocol Generator profile backup.");
  }
  const taken = new Set(state.profiles.map((p) => p.id));
  const added = parsed.profiles.map((profile) => {
    const id = taken.has(profile.id) ? crypto.randomUUID() : profile.id;
    taken.add(id);
    return { ...profile, id };
  });
  return {
    state: { profiles: [...state.profiles, ...added], activeId: state.activeId ?? added[0].id },
    count: added.length,
  };
}
