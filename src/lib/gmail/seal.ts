/** AES-256-GCM encryption for cookie values. */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const key = (secret: string) => createHash("sha256").update(secret).digest();

export function seal(value: unknown, purpose: string, ttlSeconds: number, secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(secret), iv);
  cipher.setAAD(Buffer.from(purpose));
  const data = JSON.stringify({ value, expires: Date.now() + ttlSeconds * 1000 });
  const encrypted = Buffer.concat([cipher.update(data, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
}

/** null when tampered with, expired, made for another purpose, or signed with another secret. */
export function unseal<T>(token: string | undefined, purpose: string, secret: string): T | null {
  if (!token) return null;
  try {
    const raw = Buffer.from(token, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", key(secret), raw.subarray(0, 12), { authTagLength: 16 });
    decipher.setAAD(Buffer.from(purpose));
    decipher.setAuthTag(raw.subarray(12, 28));
    const data = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
    const { value, expires } = JSON.parse(data);
    return expires > Date.now() ? (value as T) : null;
  } catch {
    return null;
  }
}
