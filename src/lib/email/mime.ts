/** Minimal RFC 5322 message with a UTF-8 text body and one PDF attachment. */
export interface Mail {
  to: string;
  subject: string;
  body: string;
  filename: string;
  pdf: Uint8Array;
}

const base64Lines = (data: Uint8Array | string) =>
  Buffer.from(data as Uint8Array).toString("base64").replace(/.{76}(?=.)/g, "$&\r\n");

/** RFC 2047 encoded words, never splitting a character. */
export function encodeHeader(value: string): string {
  const clean = value.replace(/[\r\n]+/g, " ");
  if (/^[\x20-\x7e]*$/.test(clean)) return clean;
  const words: string[] = [];
  let chunk = "";
  for (const char of clean) {
    if (Buffer.byteLength(chunk + char) > 42) {
      words.push(chunk);
      chunk = "";
    }
    chunk += char;
  }
  words.push(chunk);
  return words.map((w) => `=?UTF-8?B?${Buffer.from(w).toString("base64")}?=`).join("\r\n ");
}

export function buildMime({ to, subject, body, filename, pdf }: Mail): string {
  if (/[\r\n]/.test(to)) throw new Error("Invalid recipient.");
  const boundary = `rtb_${crypto.randomUUID()}`;
  const safeName = filename.replace(/[\r\n"\\/]+/g, "_");
  const extended = encodeURIComponent(safeName).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`);
  return [
    `To: ${to}`,
    `Subject: ${encodeHeader(subject)}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    base64Lines(body.replace(/\r?\n/g, "\r\n")),
    `--${boundary}`,
    `Content-Type: application/pdf; name="${encodeHeader(safeName)}"`,
    `Content-Disposition: attachment; filename*=UTF-8''${extended}`,
    "Content-Transfer-Encoding: base64",
    "",
    base64Lines(pdf),
    `--${boundary}--`,
    "",
  ].join("\r\n");
}
