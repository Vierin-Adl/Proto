/** Pure operations on profiles; persistence lives in lib/store.ts. */
import { z } from "zod";
import { companiesSchema, type Settings } from "@/lib/settings";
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
    monthlyAmount: 1000,
    adlookMonthlyAmount: 1000,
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
  companies: companiesSchema.optional(),
});

export function exportProfiles(profiles: Profile[], companies?: Settings["companies"]): string {
  return JSON.stringify({ app: "rtb-protocol-generator", version: 1, profiles, companies }, null, 2);
}

function parseBackup(json: string): z.infer<typeof exportSchema> {
  try {
    return exportSchema.parse(JSON.parse(json));
  } catch {
    throw new Error("This is not a valid RTB Protocol Generator profile backup.");
  }
}

/** Company details and contract dates stored in a backup, if it has them. */
export const backupCompanies = (json: string): Settings["companies"] | undefined => parseBackup(json).companies;

/**
 * One computer holds one profile, so a backup replaces the current one. The current
 * id is kept: the Gmail connection and the duplicate-send guard are tied to it.
 */
export function importProfile(state: ProfileState, json: string): ProfileState {
  const parsed = parseBackup(json);
  const id = state.activeId ?? parsed.profiles[0].id;
  return { profiles: [{ ...parsed.profiles[0], id }], activeId: id };
}
