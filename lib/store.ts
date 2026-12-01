import { Redis } from "@upstash/redis";
import type { Item } from "./types";

// Vercel's Upstash integration sets KV_REST_API_*; a direct Upstash setup uses UPSTASH_REDIS_REST_*.
const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;

const redis = url && token ? new Redis({ url, token }) : null;

// In-memory fallback for local dev only. Serverless instances don't share memory,
// so on Vercel we refuse to run without Redis rather than silently lose items.
const g = globalThis as unknown as { __pwMem?: Map<string, Map<string, Item>> };
const mem = (g.__pwMem ??= new Map());

function ensureStore() {
  if (!redis && process.env.VERCEL) {
    throw new Error(
      "Storage isn't connected. Add Upstash Redis to this Vercel project (Storage → Marketplace → Upstash for Redis) and redeploy.",
    );
  }
}

// v2 = 3D positions. (v1 2D items from the first version are simply ignored.)
const key = (sceneId: string) => `pw:v2:scene:${sceneId}:items`;

function memScene(sceneId: string) {
  let m = mem.get(sceneId);
  if (!m) mem.set(sceneId, (m = new Map()));
  return m;
}

export async function listItems(sceneId: string): Promise<Item[]> {
  ensureStore();
  const all = redis
    ? Object.values((await redis.hgetall<Record<string, Item>>(key(sceneId))) ?? {})
    : [...memScene(sceneId).values()];
  return all.sort((a, b) => a.createdAt - b.createdAt);
}

export async function getItem(sceneId: string, id: string): Promise<Item | null> {
  ensureStore();
  if (redis) return (await redis.hget<Item>(key(sceneId), id)) ?? null;
  return memScene(sceneId).get(id) ?? null;
}

export async function putItem(sceneId: string, item: Item): Promise<void> {
  ensureStore();
  if (redis) await redis.hset(key(sceneId), { [item.id]: item });
  else memScene(sceneId).set(item.id, item);
}

export async function deleteItem(sceneId: string, id: string): Promise<void> {
  ensureStore();
  if (redis) await redis.hdel(key(sceneId), id);
  else memScene(sceneId).delete(id);
}

export async function countItems(sceneId: string): Promise<number> {
  ensureStore();
  if (redis) return await redis.hlen(key(sceneId));
  return memScene(sceneId).size;
}
