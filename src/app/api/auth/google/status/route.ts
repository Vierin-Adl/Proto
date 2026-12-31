import { googleConfig } from "@/lib/gmail/config";
import { readSession } from "@/lib/gmail/session";

export async function GET() {
  const session = await readSession();
  return Response.json(
    { configured: googleConfig() !== null, email: session?.email ?? null },
    { headers: { "Cache-Control": "no-store" } },
  );
}
