export type Surface = "tree" | "ground";

export type Vec3 = [number, number, number];

export type Item = {
  id: string;
  type: string;
  /** World position in the 3D scene (already offset off the surface). */
  pos: Vec3;
  surface: Surface;
  by: string;
  note: string;
  createdAt: number;
  updatedAt: number;
};
