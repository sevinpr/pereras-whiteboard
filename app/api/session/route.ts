import { NextResponse } from "next/server";
import { COOKIE, COOKIE_MAX_AGE, checkPasscode, makeToken, players } from "@/lib/auth";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name : "";

  if (!players().includes(name)) {
    return NextResponse.json({ error: "Pick who you are." }, { status: 400 });
  }
  const result = checkPasscode(body.passcode);
  if (result === "unconfigured") {
    return NextResponse.json(
      { error: "ROOM_PASSCODE isn't set on the server yet." },
      { status: 500 },
    );
  }
  if (result === "wrong") {
    return NextResponse.json({ error: "That passcode isn't right." }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, makeToken(name), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: COOKIE_MAX_AGE,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(COOKIE);
  return res;
}
