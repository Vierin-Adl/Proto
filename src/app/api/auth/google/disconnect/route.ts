import { sameOrigin } from "@/lib/gmail/config";
import { revoke } from "@/lib/gmail/google";
import { clearSession, emailUsedByOtherProfile, readSession } from "@/lib/gmail/session";
import { PROFILE_ID } from "@/lib/profiles/id";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "Forbidden." }, { status: 403 });
  const profileId = new URL(request.url).searchParams.get("profile") ?? "";
  if (!PROFILE_ID.test(profileId)) return Response.json({ error: "Unknown profile." }, { status: 400 });
  const session = await readSession(profileId);
  await clearSession(profileId);
  if (!session || (await emailUsedByOtherProfile(session.email, profileId))) return Response.json({ revoked: true });
  const revoked = await revoke(session.refreshToken).then(() => true, () => false);
  return Response.json({ revoked });
}
