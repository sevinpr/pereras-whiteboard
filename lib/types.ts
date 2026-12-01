export type Item = {
  id: string;
  type: string;
  /** 0..1, relative to canvas width */
  x: number;
  /** 0..1, relative to canvas height */
  y: number;
  by: string;
  note: string;
  createdAt: number;
  updatedAt: number;
};
