import { gmailSendingEnabled } from "@/lib/features";
import { NextResponse } from "next/server";
import { appOrigin, emailAllowed, googleConfig, redirectUri, SCOPES } from "@/lib/gmail/config";
import { emailFromIdToken, exchangeCode, revoke } from "@/lib/gmail/google";
import { clearPending, emailUsedByOtherProfile, readPending, writeSession } from "@/lib/gmail/session";

export async function GET(request: Request) {
  if (!gmailSendingEnabled()) return new Response("Not found", { status: 404 });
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
    const discard = async (token: string) => {
      if (!(await emailUsedByOtherProfile(email, pending.profileId))) await revoke(token).catch(() => {});
    };
    // Google lets the user untick individual permissions on the consent screen.
    if (!tokens.scope?.split(" ").includes(SCOPES[2])) {
      await discard(tokens.refresh_token);
      return back("scope");
    }
    if (!emailAllowed(email)) {
      await discard(tokens.refresh_token);
      return back("domain");
    }
    await writeSession(pending.profileId, { email, refreshToken: tokens.refresh_token });
    return back("connected");
  } catch {
    return back("failed");
  }
}
