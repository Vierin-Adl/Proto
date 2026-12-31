import "server-only";

export const SCOPES = ["openid", "email", "https://www.googleapis.com/auth/gmail.send"];

export function googleConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const secret = process.env.SESSION_SECRET;
  if (!clientId || !clientSecret || !secret || secret.length < 32) return null;
  return { clientId, clientSecret };
}

export function appOrigin(request: Request): string {
  return process.env.APP_URL?.replace(/\/+$/, "") || new URL(request.url).origin;
}

export const redirectUri = (request: Request) => `${appOrigin(request)}/api/auth/google/callback`;

/** Optional comma-separated allow-list, e.g. "example.com". Empty means any account. */
export function emailAllowed(email: string): boolean {
  const domains = (process.env.ALLOWED_EMAIL_DOMAINS ?? "")
    .split(",")
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
  return !domains.length || domains.includes(email.split("@").pop()?.toLowerCase() ?? "");
}

/** Rejects cross-site POSTs (CSRF). */
export function sameOrigin(request: Request): boolean {
  return request.headers.get("origin") === appOrigin(request);
}
