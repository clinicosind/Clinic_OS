import type { CSSProperties } from "react";

/** Colours a slider up to its handle. */
export const fill = (value: number, min: number, max: number) =>
  ({ "--fill": `${((value - min) / (max - min)) * 100}%` }) as CSSProperties;
