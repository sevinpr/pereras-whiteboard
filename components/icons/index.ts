import type { KINDS } from "@/lib/scenes";
import { christmasIcons } from "./christmas";
import type { KindIcons } from "./types";

/** 2D icons for the palette, and the page colours for each kind. */
export const ICONS: Record<keyof typeof KINDS, KindIcons> = {
  christmas: christmasIcons,
};
