import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildMime, encodeHeader } from "@/lib/email/mime";
import { seal, unseal } from "@/lib/gmail/seal";

const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined),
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
    vi.stubEnv("GOOGLE_CLIENT_ID", "id");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret");
    vi.stubEnv("SESSION_SECRET", SECRET);
    vi.stubEnv("APP_URL", ORIGIN);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  const signIn = (accessExpiresAt = Date.now() + 3_600_000) =>
    jar.set("rtb_gmail", seal({ email: "me@example.com", refreshToken: "r", accessToken: "a", accessExpiresAt }, "rtb_gmail", 60, SECRET));

  async function post(origin = ORIGIN) {
    const { POST } = await import("@/app/api/gmail/send/route");
    const form = new FormData();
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
    const fetch = google(Response.json({ id: "msg-1" }));
    expect(await post()).toMatchObject({ status: 200, messageId: "msg-1", sender: "me@example.com" });
    const [url, init] = fetch.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("gmail.googleapis.com");
    expect(init.body).toContain("To: recipient@example.com");
    expect(init.body).toContain("filename*=UTF-8''Protok%C3%B3%C5%82%20RTB%2001.2027.pdf");
  });

  it("refreshes an expired access token first", async () => {
    signIn(0);
    const fetch = google(Response.json({ access_token: "new", expires_in: 3600 }), Response.json({ id: "msg-2" }));
    expect((await post()).messageId).toBe("msg-2");
    expect((fetch.mock.calls[1][1] as RequestInit).headers).toMatchObject({ Authorization: "Bearer new" });
  });

  it("drops a revoked connection", async () => {
    signIn(0);
    google(Response.json({ error: "invalid_grant" }, { status: 400 }));
    expect(await post()).toMatchObject({ status: 401, code: "reauth" });
    expect(jar.has("rtb_gmail")).toBe(false);
  });

  it("reports an uncertain outcome on a Gmail server error", async () => {
    signIn();
    google(new Response("oops", { status: 503 }));
    expect(await post()).toMatchObject({ status: 502, code: "unknown" });
  });

  it("refuses cross-site and signed-out requests without calling Google", async () => {
    const fetch = google();
    expect((await post()).status).toBe(401);
    signIn();
    expect((await post("https://evil.example")).status).toBe(403);
    expect(fetch).not.toHaveBeenCalled();
  });
});
