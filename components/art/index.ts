import type { KINDS } from "@/lib/scenes";
import { christmasArt } from "./christmas";
import type { KindArt } from "./types";

export const ART: Record<keyof typeof KINDS, KindArt> = {
  christmas: christmasArt,
};
