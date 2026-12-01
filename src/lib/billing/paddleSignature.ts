import { createHmac, timingSafeEqual } from "node:crypto";

// Paddle-Signature: "ts=1671552777;h1=<hex>", an HMAC-SHA256 of "<ts>:<raw body>" with the notification
// secret. Five minutes of tolerance keeps an old request from being replayed.
export function verifyPaddleSignature(rawBody: string, header: string | null, secret: string, now = Date.now()) {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(";").map((part) => part.split("=") as [string, string]));
  const ts = Number(parts.ts);
  const h1 = parts.h1;
  if (!ts || !h1 || Math.abs(now / 1000 - ts) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${ts}:${rawBody}`).digest("hex");
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(h1, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}
