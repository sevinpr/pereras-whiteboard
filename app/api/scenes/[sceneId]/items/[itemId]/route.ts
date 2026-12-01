import { NextResponse } from "next/server";
import { currentPlayer } from "@/lib/auth";
import { getActiveScene } from "@/lib/scenes";
import { deleteItem, getItem, putItem } from "@/lib/store";
import { clamp01, cleanNote } from "@/lib/validate";

type Ctx = { params: Promise<{ sceneId: string; itemId: string }> };

/** Loads the item and checks the caller may change it. Returns a Response on failure. */
async function authorise(ctx: Ctx) {
  const me = await currentPlayer();
  if (!me) return { error: NextResponse.json({ error: "Sign in" }, { status: 401 }) };

  const { sceneId, itemId } = await ctx.params;
  if (getActiveScene().id !== sceneId) {
    return { error: NextResponse.json({ error: "This scene is archived — view only." }, { status: 403 }) };
  }
  const item = await getItem(sceneId, itemId);
  if (!item) return { error: NextResponse.json({ error: "Not found" }, { status: 404 }) };
  if (item.by !== me) {
    return { error: NextResponse.json({ error: `That one is ${item.by}'s.` }, { status: 403 }) };
  }
  return { sceneId, item };
}

export async function PATCH(req: Request, ctx: Ctx) {
  const r = await authorise(ctx);
  if ("error" in r) return r.error;

  const body = await req.json().catch(() => ({}));
  const next = { ...r.item, updatedAt: Date.now() };
  if (body.x !== undefined) next.x = clamp01(body.x);
  if (body.y !== undefined) next.y = clamp01(body.y);
  if (body.note !== undefined) next.note = cleanNote(body.note);

  await putItem(r.sceneId, next);
  return NextResponse.json({ item: next });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const r = await authorise(ctx);
  if ("error" in r) return r.error;
  await deleteItem(r.sceneId, r.item.id);
  return NextResponse.json({ ok: true });
}
