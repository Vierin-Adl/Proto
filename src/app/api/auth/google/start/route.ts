import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { appOrigin, googleConfig, redirectUri, SCOPES } from "@/lib/gmail/config";
import { writePending } from "@/lib/gmail/session";

export async function GET(request: Request) {
  const config = googleConfig();
  if (!config) return NextResponse.redirect(`${appOrigin(request)}/?gmail=not_configured`);
  // The cookie set here must come back on the same host Google redirects to.
  if (new URL(request.url).origin !== appOrigin(request))
    return NextResponse.redirect(`${appOrigin(request)}/api/auth/google/start`);

  const state = randomBytes(24).toString("base64url");
  const verifier = randomBytes(48).toString("base64url");
  await writePending({ state, verifier });

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: redirectUri(request),
    response_type: "code",
    scope: SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent select_account",
    state,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
  }).toString();
  return NextResponse.redirect(url);
}
