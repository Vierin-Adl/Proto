/** Thin wrapper over Google's OAuth and Gmail REST endpoints (server only). */

export class GmailError extends Error {
  constructor(
    message: string,
    /** reauth: reconnect needed. unknown: the message may or may not have been sent. */
    readonly code: "reauth" | "rejected" | "unknown",
  ) {
    super(message);
  }
}

export interface TokenResponse {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  id_token?: string;
  scope?: string;
}

async function token(params: Record<string, string>): Promise<TokenResponse> {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams(params),
    signal: AbortSignal.timeout(15_000),
  }).catch(() => {
    throw new GmailError("Could not reach Google. Try again.", "rejected");
  });
  const data = await response.json().catch(() => ({}));
  if (response.ok) return data as TokenResponse;
  if (data.error === "invalid_grant")
    throw new GmailError("Your Gmail connection expired or was revoked. Connect again.", "reauth");
  throw new GmailError(`Google rejected the sign-in (${data.error ?? response.status}).`, "rejected");
}

export const exchangeCode = (p: {
  code: string; verifier: string; clientId: string; clientSecret: string; redirectUri: string;
}) =>
  token({
    grant_type: "authorization_code",
    code: p.code,
    code_verifier: p.verifier,
    client_id: p.clientId,
    client_secret: p.clientSecret,
    redirect_uri: p.redirectUri,
  });

export const refreshAccess = (refreshToken: string, clientId: string, clientSecret: string) =>
  token({ grant_type: "refresh_token", refresh_token: refreshToken, client_id: clientId, client_secret: clientSecret });

/** The ID token comes straight from Google over TLS, so reading its payload is sufficient. */
export function emailFromIdToken(idToken: string): string | null {
  try {
    const payload = JSON.parse(Buffer.from(idToken.split(".")[1], "base64url").toString("utf8"));
    return typeof payload.email === "string" ? payload.email : null;
  } catch {
    return null;
  }
}

export async function revoke(refreshToken: string): Promise<void> {
  await fetch("https://oauth2.googleapis.com/revoke", {
    method: "POST",
    body: new URLSearchParams({ token: refreshToken }),
    signal: AbortSignal.timeout(10_000),
  });
}

export async function sendMessage(accessToken: string, mime: string): Promise<string> {
  const uncertain = "No confirmation from Gmail. Check your Sent folder before retrying.";
  let response: Response;
  try {
    response = await fetch("https://gmail.googleapis.com/upload/gmail/v1/users/me/messages/send?uploadType=media", {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "message/rfc822" },
      body: mime,
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new GmailError(uncertain, "unknown");
  }
  const data = await response.json().catch(() => ({}));
  if (response.ok && typeof data.id === "string") return data.id;
  if (response.ok || response.status >= 500) throw new GmailError(uncertain, "unknown");
  if (response.status === 401) throw new GmailError("Gmail access expired. Connect again.", "reauth");
  throw new GmailError(`Gmail refused the message: ${data.error?.message ?? response.status}`, "rejected");
}
