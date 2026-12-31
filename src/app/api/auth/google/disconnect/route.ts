import { sameOrigin } from "@/lib/gmail/config";
import { revoke } from "@/lib/gmail/google";
import { clearSession, readSession } from "@/lib/gmail/session";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "Forbidden." }, { status: 403 });
  const session = await readSession();
  await clearSession();
  const revoked = session ? await revoke(session.refreshToken).then(() => true, () => false) : true;
  return Response.json({ revoked });
}
