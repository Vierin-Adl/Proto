import "server-only";
import { cookies } from "next/headers";
import { seal, unseal } from "./seal";

/** One Gmail connection per app profile, each in its own encrypted cookie. */
export interface GmailSession {
  email: string;
  refreshToken: string;
}

export interface OAuthPending {
  state: string;
  verifier: string;
  profileId: string;
}

interface CookieSpec {
  name: string;
  ttl: number;
  path: string;
}

const SESSION_PREFIX = "rtb_gmail_";
// 400 days is the longest browsers keep a cookie; it is renewed on every visit and send.
const session = (profileId: string): CookieSpec => ({
  name: `${SESSION_PREFIX}${profileId}`,
  ttl: 60 * 60 * 24 * 400,
  path: "/api",
});
const PENDING: CookieSpec = { name: "rtb_oauth", ttl: 600, path: "/api/auth/google" };

async function write(spec: CookieSpec, value: unknown) {
  (await cookies()).set(spec.name, seal(value, spec.name, spec.ttl, process.env.SESSION_SECRET!), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: spec.path,
    maxAge: spec.ttl,
  });
}

async function read<T>(spec: CookieSpec): Promise<T | null> {
  const secret = process.env.SESSION_SECRET;
  const token = (await cookies()).get(spec.name)?.value;
  return secret ? unseal<T>(token, spec.name, secret) : null;
}

async function clear(spec: CookieSpec) {
  (await cookies()).set(spec.name, "", { path: spec.path, maxAge: 0 });
}

export const readSession = (profileId: string) => read<GmailSession>(session(profileId));
export const writeSession = (profileId: string, value: GmailSession) => write(session(profileId), value);
export const clearSession = (profileId: string) => clear(session(profileId));
export const readPending = () => read<OAuthPending>(PENDING);
export const writePending = (pending: OAuthPending) => write(PENDING, pending);
export const clearPending = () => clear(PENDING);

/**
 * Revoking a token at Google ends the whole grant for that account, so it must
 * not happen while another profile still sends from the same address.
 */
export async function emailUsedByOtherProfile(email: string, profileId: string): Promise<boolean> {
  const own = session(profileId).name;
  for (const { name } of (await cookies()).getAll()) {
    if (!name.startsWith(SESSION_PREFIX) || name === own) continue;
    const other = await read<GmailSession>(session(name.slice(SESSION_PREFIX.length)));
    if (other?.email === email) return true;
  }
  return false;
}
