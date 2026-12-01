import type { Surface, Vec3 } from "./types";

export const MAX_ITEMS_PER_SCENE = 500;
export const MAX_NOTE = 140;

/** Scene bounds: ground disc radius ~9, tree ~5.3 tall. */
const LIMIT_XZ = 9;
const LIMIT_Y: [number, number] = [0, 7];

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function cleanPos(v: unknown): Vec3 | null {
  if (!Array.isArray(v) || v.length !== 3) return null;
  if (!v.every((n) => typeof n === "number" && Number.isFinite(n))) return null;
  const [x, y, z] = v as number[];
  return [clamp(x, -LIMIT_XZ, LIMIT_XZ), clamp(y, LIMIT_Y[0], LIMIT_Y[1]), clamp(z, -LIMIT_XZ, LIMIT_XZ)];
}

export function cleanSurface(v: unknown): Surface | null {
  return v === "tree" || v === "ground" ? v : null;
}

export function cleanNote(v: unknown): string {
  return typeof v === "string" ? v.trim().slice(0, MAX_NOTE) : "";
}
