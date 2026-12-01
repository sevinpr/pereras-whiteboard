export const MAX_ITEMS_PER_SCENE = 500;
export const MAX_NOTE = 140;

export function clamp01(v: unknown): number {
  const n = typeof v === "number" && Number.isFinite(v) ? v : 0.5;
  return Math.min(1, Math.max(0, n));
}

export function cleanNote(v: unknown): string {
  return typeof v === "string" ? v.trim().slice(0, MAX_NOTE) : "";
}
