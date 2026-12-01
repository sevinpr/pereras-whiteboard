import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

export const COOKIE = "pw_session";
export const COOKIE_MAX_AGE = 60 * 60 * 24 * 400; // browsers cap at 400 days

export function players(): string[] {
  return (process.env.PLAYERS ?? "Pasindu,Friend")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

/** null = no passcode configured in production → nobody can sign in. */
function passcode(): string | null {
  if (process.env.ROOM_PASSCODE) return process.env.ROOM_PASSCODE;
  return process.env.NODE_ENV === "production" ? null : "pereras";
}

function secret(): string {
  return process.env.SESSION_SECRET || process.env.ROOM_PASSCODE || "pereras-dev-secret";
}

function sign(name: string): string {
  return createHmac("sha256", secret()).update(name).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export function checkPasscode(input: unknown): "ok" | "wrong" | "unconfigured" {
  const expected = passcode();
  if (expected === null) return "unconfigured";
  return typeof input === "string" && safeEqual(input, expected) ? "ok" : "wrong";
}

export function makeToken(name: string): string {
  return `${Buffer.from(name).toString("base64url")}.${sign(name)}`;
}

export function readToken(token: string | undefined): string | null {
  if (!token) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;
  const name = Buffer.from(encoded, "base64url").toString();
  if (!safeEqual(sig, sign(name))) return null;
  return players().includes(name) ? name : null;
}

export async function currentPlayer(): Promise<string | null> {
  const jar = await cookies();
  return readToken(jar.get(COOKIE)?.value);
}
