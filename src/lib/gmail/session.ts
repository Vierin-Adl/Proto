import "server-only";
import { cookies } from "next/headers";
import { seal, unseal } from "./seal";

export interface GmailSession {
  email: string;
  refreshToken: string;
  accessToken: string;
  accessExpiresAt: number;
}

export interface OAuthPending {
  state: string;
  verifier: string;
}

const SESSION = { name: "rtb_gmail", ttl: 60 * 60 * 24 * 180, path: "/api" };
const PENDING = { name: "rtb_oauth", ttl: 600, path: "/api/auth/google" };

async function write(spec: typeof SESSION, value: unknown) {
  (await cookies()).set(spec.name, seal(value, spec.name, spec.ttl, process.env.SESSION_SECRET!), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: spec.path,
    maxAge: spec.ttl,
  });
}

async function read<T>(spec: typeof SESSION): Promise<T | null> {
  const secret = process.env.SESSION_SECRET;
  const token = (await cookies()).get(spec.name)?.value;
  return secret ? unseal<T>(token, spec.name, secret) : null;
}

async function clear(spec: typeof SESSION) {
  (await cookies()).set(spec.name, "", { path: spec.path, maxAge: 0 });
}

export const readSession = () => read<GmailSession>(SESSION);
export const writeSession = (session: GmailSession) => write(SESSION, session);
export const clearSession = () => clear(SESSION);
export const readPending = () => read<OAuthPending>(PENDING);
export const writePending = (pending: OAuthPending) => write(PENDING, pending);
export const clearPending = () => clear(PENDING);
