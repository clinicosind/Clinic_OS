"use client";

import { useEffect, useRef, useState } from "react";

/** Counts from the last value to the new one. Screen readers get only the final value. */
export function RollingNumber({ value, format = String }: { value: number; format?: (n: number) => string }) {
  const [shown, setShown] = useState(value);
  const current = useRef(value);

  useEffect(() => {
    const from = current.current;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const part = still ? 1 : Math.min(1, Math.max(0, now - start) / 450);
      current.current = part === 1 ? value : Math.round(from + (value - from) * (1 - (1 - part) ** 4));
      setShown(current.current);
      if (part < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return (
    <>
      <span aria-hidden="true">{format(shown)}</span>
      <span className="only-read-aloud">{format(value)}</span>
    </>
  );
}
