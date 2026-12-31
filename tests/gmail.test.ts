import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildMime, encodeHeader } from "@/lib/email/mime";
import { seal, unseal } from "@/lib/gmail/seal";

const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined),
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string) => void (value ? jar.set(name, value) : jar.delete(name)),
  }),
}));

const SECRET = "test-secret-test-secret-test-secret!";
const ORIGIN = "http://localhost:3000";

describe("encryption and MIME", () => {
  it("rejects tampered, expired, mis-purposed or wrong-key cookies", () => {
    const token = seal({ a: 1 }, "p", 60, SECRET);
    expect(unseal(token, "p", SECRET)).toEqual({ a: 1 });
    expect(unseal(token, "other", SECRET)).toBeNull();
    expect(unseal(token, "p", "x".repeat(32))).toBeNull();
    expect(unseal(token.slice(0, -2) + (token.endsWith("AA") ? "BB" : "AA"), "p", SECRET)).toBeNull();
    expect(unseal(seal(1, "p", -1, SECRET), "p", SECRET)).toBeNull();
  });

  it("encodes Polish headers and blocks header injection", () => {
    const subject = "Protokół z wykonania usługi — zażółć gęślą jaźń ".repeat(3);
    const decoded = encodeHeader(subject).split("\r\n ")
      .map((w) => Buffer.from(w.slice(10, -2), "base64").toString()).join("");
    expect(decoded).toBe(subject);
    expect(encodeHeader("a\r\nBcc: x@y.z")).toBe("a Bcc: x@y.z");
    expect(() => buildMime({ to: "a@b.c\r\nBcc: d@e.f", subject: "s", body: "", filename: "f.pdf", pdf: new Uint8Array() })).toThrow();
  });
});

describe("send route", () => {
  beforeEach(() => {
    jar.clear();
    vi.stubEnv("NEXT_PUBLIC_GMAIL_SENDING", "on");
    vi.stubEnv("GOOGLE_CLIENT_ID", "id");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret");
    vi.stubEnv("SESSION_SECRET", SECRET);
    vi.stubEnv("APP_URL", ORIGIN);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  const signIn = (profileId = "p1", email = "me@example.com") =>
    jar.set(`rtb_gmail_${profileId}`, seal({ email, refreshToken: `r-${profileId}` }, `rtb_gmail_${profileId}`, 60, SECRET));
  const tokens = () => Response.json({ access_token: "a", expires_in: 3600 });

  async function post(origin = ORIGIN, profileId = "p1") {
    const { POST } = await import("@/app/api/gmail/send/route");
    const form = new FormData();
    form.set("profileId", profileId);
    form.set("to", "recipient@example.com");
    form.set("subject", "Protokół");
    form.set("body", "Dzień dobry");
    form.set("filename", "Protokół RTB 01.2027.pdf");
    form.set("pdf", new Blob(["%PDF-1.7 test"]), "x.pdf");
    const response = await POST(new Request(`${ORIGIN}/api/gmail/send`, { method: "POST", body: form, headers: { origin } }));
    return { status: response.status, ...(await response.json()) };
  }

  const google = (...responses: Response[]) => {
    const fetch = vi.fn(async (..._: unknown[]) => responses.shift()!);
    vi.stubGlobal("fetch", fetch);
    return fetch;
  };

  it("sends the MIME message and returns Gmail's id", async () => {
    signIn();
    const fetch = google(tokens(), Response.json({ id: "msg-1" }));
    expect(await post()).toMatchObject({ status: 200, messageId: "msg-1", sender: "me@example.com" });
    const [url, init] = fetch.mock.calls[1] as [string, RequestInit];
    expect(url).toContain("gmail.googleapis.com");
    expect(init.headers).toMatchObject({ Authorization: "Bearer a" });
    expect(init.body).toContain("To: recipient@example.com");
    expect(init.body).toContain("filename*=UTF-8''Protok%C3%B3%C5%82%20RTB%2001.2027.pdf");
  });

  it("sends each profile from its own account", async () => {
    signIn("p1", "first@example.com");
    signIn("p2", "second@example.com");
    const fetch = google(tokens(), Response.json({ id: "msg-2" }));
    expect((await post(ORIGIN, "p2")).sender).toBe("second@example.com");
    expect(String((fetch.mock.calls[0][1] as RequestInit).body)).toContain("refresh_token=r-p2");
    expect((await post(ORIGIN, "p3")).status).toBe(401);
  });

  it("keeps the Google grant while another profile uses the same address", async () => {
    const { POST } = await import("@/app/api/auth/google/disconnect/route");
    const disconnect = (id: string) =>
      POST(new Request(`${ORIGIN}/api/auth/google/disconnect?profile=${id}`, { method: "POST", headers: { origin: ORIGIN } }));
    signIn("p1");
    signIn("p2");
    const fetch = google(new Response());
    await disconnect("p1");
    expect(fetch).not.toHaveBeenCalled();
    expect([...jar.keys()]).toEqual(["rtb_gmail_p2"]);
    await disconnect("p2");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("drops a revoked connection", async () => {
    signIn();
    google(Response.json({ error: "invalid_grant" }, { status: 400 }));
    expect(await post()).toMatchObject({ status: 401, code: "reauth" });
    expect(jar.has("rtb_gmail_p1")).toBe(false);
  });

  it("reports an uncertain outcome on a Gmail server error", async () => {
    signIn();
    google(tokens(), new Response("oops", { status: 503 }));
    expect(await post()).toMatchObject({ status: 502, code: "unknown" });
  });

  it("is unreachable while sending is switched off", async () => {
    vi.stubEnv("NEXT_PUBLIC_GMAIL_SENDING", "");
    signIn();
    const fetch = google();
    const { POST } = await import("@/app/api/gmail/send/route");
    expect((await POST(new Request(`${ORIGIN}/api/gmail/send`, { method: "POST", headers: { origin: ORIGIN } }))).status).toBe(404);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("refuses cross-site and signed-out requests without calling Google", async () => {
    const fetch = google();
    expect((await post()).status).toBe(401);
    signIn();
    expect((await post("https://evil.example")).status).toBe(403);
    expect(fetch).not.toHaveBeenCalled();
  });
});
