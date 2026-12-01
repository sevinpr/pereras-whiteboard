// Scene catalogue. Shared by server and client — no server-only imports here.
//
// A "kind" is a reusable look (Christmas, …): its palette of items and its toggle.
// A "scene" is one dated instance of a kind. To do Christmas again next year, add one
// line to SCENES with kind "christmas" and a new id — the art is reused, items start fresh.

export type ItemDef = {
  type: string;
  label: string;
  /** Rendered width as % of canvas width */
  size: number;
};

export type KindDef = {
  hint: string; // what you're tapping on
  toggle: { off: string; on: string };
  items: ItemDef[];
};

export type SceneDef = {
  id: string;
  kind: keyof typeof KINDS;
  title: string;
  subtitle: string;
  /** ISO timestamp. The newest scene that has started is the live one. */
  startsAt: string;
};

export const KINDS = {
  christmas: {
    hint: "the tree",
    toggle: { off: "Lights on", on: "Lights off" },
    items: [
      { type: "bauble-red", label: "Red bauble", size: 9 },
      { type: "bauble-gold", label: "Gold bauble", size: 9 },
      { type: "bauble-blue", label: "Blue bauble", size: 9 },
      { type: "bauble-silver", label: "Silver bauble", size: 9 },
      { type: "light", label: "Fairy light", size: 6 },
      { type: "star", label: "Star", size: 15 },
      { type: "tinsel", label: "Tinsel", size: 24 },
      { type: "candy-cane", label: "Candy cane", size: 9 },
      { type: "bell", label: "Bell", size: 9 },
      { type: "gingerbread", label: "Gingerbread", size: 11 },
      { type: "snowflake", label: "Snowflake", size: 8 },
      { type: "present-red", label: "Red present", size: 16 },
      { type: "present-green", label: "Green present", size: 16 },
    ],
  },
} satisfies Record<string, KindDef>;

export const SCENES: SceneDef[] = [
  {
    id: "christmas-2026",
    kind: "christmas",
    title: "Our Christmas Tree",
    subtitle: "Christmas 2026",
    startsAt: "2026-12-01T00:00:00+05:30",
  },
];

export function getScene(id: string): SceneDef | undefined {
  return SCENES.find((s) => s.id === id);
}

export function getKind(scene: SceneDef): KindDef {
  return KINDS[scene.kind];
}

export function getItemDef(scene: SceneDef, type: string): ItemDef | undefined {
  return getKind(scene).items.find((i) => i.type === type);
}

// --- server-side helpers (read process.env; only meaningful on the server) ---

/** Scenes that have started, oldest first. FORCE_SCENE lets you preview a future one. */
export function startedScenes(now = new Date()): SceneDef[] {
  const forced = process.env.FORCE_SCENE;
  return [...SCENES]
    .filter((s) => new Date(s.startsAt) <= now || s.id === forced)
    .sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt));
}

export function getActiveScene(now = new Date()): SceneDef {
  const forced = process.env.FORCE_SCENE && getScene(process.env.FORCE_SCENE);
  if (forced) return forced;
  const started = startedScenes(now);
  return started[started.length - 1] ?? SCENES[0];
}

export function isStarted(sceneId: string, now = new Date()): boolean {
  return startedScenes(now).some((s) => s.id === sceneId);
}
