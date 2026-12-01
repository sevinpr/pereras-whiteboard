import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { currentPlayer } from "@/lib/auth";
import { getActiveScene, getItemDef, getScene, isStarted } from "@/lib/scenes";
import { countItems, listItems, putItem } from "@/lib/store";
import type { Item } from "@/lib/types";
import { cleanNote, cleanPos, cleanSurface, MAX_ITEMS_PER_SCENE } from "@/lib/validate";

type Ctx = { params: Promise<{ sceneId: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  if (!(await currentPlayer())) return NextResponse.json({ error: "Sign in" }, { status: 401 });
  const { sceneId } = await ctx.params;
  if (!getScene(sceneId) || !isStarted(sceneId)) {
    return NextResponse.json({ error: "No such scene" }, { status: 404 });
  }
  return NextResponse.json({ items: await listItems(sceneId) });
}

export async function POST(req: Request, ctx: Ctx) {
  const me = await currentPlayer();
  if (!me) return NextResponse.json({ error: "Sign in" }, { status: 401 });

  const { sceneId } = await ctx.params;
  const scene = getScene(sceneId);
  if (!scene || getActiveScene().id !== sceneId) {
    return NextResponse.json({ error: "This scene is archived — view only." }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const def = typeof body.type === "string" ? getItemDef(scene, body.type) : undefined;
  if (!def) return NextResponse.json({ error: "Unknown item" }, { status: 400 });
  const pos = cleanPos(body.pos);
  const surface = cleanSurface(body.surface);
  if (!pos || !surface || !def.surfaces.includes(surface)) {
    return NextResponse.json({ error: `A ${def.label.toLowerCase()} can't go there.` }, { status: 400 });
  }
  if ((await countItems(sceneId)) >= MAX_ITEMS_PER_SCENE) {
    return NextResponse.json({ error: "The scene is full!" }, { status: 409 });
  }

  const now = Date.now();
  const item: Item = {
    id: randomUUID(),
    type: def.type,
    pos,
    surface,
    by: me,
    note: cleanNote(body.note),
    createdAt: now,
    updatedAt: now,
  };
  await putItem(sceneId, item);
  return NextResponse.json({ item }, { status: 201 });
}
