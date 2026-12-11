import crypto from "crypto";
import { cookies } from "next/headers";

export const GUEST_COOKIE_NAME = "qr_guest_session";

function getSigningSecret(): string {
  return (
    process.env.GUEST_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "dev-qr-waiter-insecure-secret-change-me"
  );
}

function hmacSign(payload: string): string {
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("hex");
}

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function createSignedGuestSessionId(): {
  sessionId: string;
  cookieValue: string;
} {
  const sessionId = crypto.randomUUID();
  const sig = hmacSign(`session:${sessionId}`);
  return { sessionId, cookieValue: `${sessionId}.${sig}` };
}

export function verifyGuestCookieValue(cookieValue?: string): string | null {
  if (!cookieValue) return null;
  const parts = cookieValue.split(".");
  if (parts.length !== 2) return null;
  const [sessionId, sig] = parts;
  if (!sessionId || !sig) return null;
  const expected = hmacSign(`session:${sessionId}`);
  return safeCompare(sig, expected) ? sessionId : null;
}

export async function getExistingGuestSessionId(): Promise<string | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(GUEST_COOKIE_NAME)?.value;
  return verifyGuestCookieValue(raw);
}

export function signOrderToken(orderId: string): string {
  return hmacSign(`order:${orderId}`);
}

export function verifyOrderToken(orderId: string, token?: string | null): boolean {
  if (!orderId || !token) return false;
  const expected = signOrderToken(orderId);
  return safeCompare(token, expected);
}
