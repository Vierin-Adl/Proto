import { NextResponse } from "next/server";
import { appOrigin, emailAllowed, googleConfig, redirectUri, SCOPES } from "@/lib/gmail/config";
import { emailFromIdToken, exchangeCode, revoke } from "@/lib/gmail/google";
import { clearPending, readPending, writeSession } from "@/lib/gmail/session";

export async function GET(request: Request) {
  const back = (result: string) => NextResponse.redirect(`${appOrigin(request)}/?gmail=${result}`);
  const config = googleConfig();
  if (!config) return back("not_configured");

  const params = new URL(request.url).searchParams;
  const pending = await readPending();
  await clearPending();
  if (params.get("error")) return back("denied");
  const code = params.get("code");
  if (!pending || !code || params.get("state") !== pending.state) return back("state");

  try {
    const tokens = await exchangeCode({ ...config, code, verifier: pending.verifier, redirectUri: redirectUri(request) });
    const email = tokens.id_token ? emailFromIdToken(tokens.id_token) : null;
    if (!email || !tokens.refresh_token) return back("failed");
    // Google lets the user untick individual permissions on the consent screen.
    if (!tokens.scope?.split(" ").includes(SCOPES[2])) {
      await revoke(tokens.refresh_token).catch(() => {});
      return back("scope");
    }
    if (!emailAllowed(email)) {
      await revoke(tokens.refresh_token).catch(() => {});
      return back("domain");
    }
    await writeSession({
      email,
      refreshToken: tokens.refresh_token,
      accessToken: tokens.access_token,
      accessExpiresAt: Date.now() + tokens.expires_in * 1000,
    });
    return back("connected");
  } catch {
    return back("failed");
  }
}
