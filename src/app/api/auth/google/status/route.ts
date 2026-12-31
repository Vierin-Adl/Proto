import { googleConfig } from "@/lib/gmail/config";
import { readSession, writeSession } from "@/lib/gmail/session";
import { PROFILE_ID } from "@/lib/profiles/id";

export async function GET(request: Request) {
  const profileId = new URL(request.url).searchParams.get("profile") ?? "";
  const session = PROFILE_ID.test(profileId) ? await readSession(profileId) : null;
  // Re-issuing the cookie keeps a regularly used connection from ever expiring.
  if (session) await writeSession(profileId, session);
  return Response.json(
    { configured: googleConfig() !== null, email: session?.email ?? null },
    { headers: { "Cache-Control": "no-store" } },
  );
}
