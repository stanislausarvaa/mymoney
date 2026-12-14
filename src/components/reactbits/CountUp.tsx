"use client";

import { useEffect, useRef, useState } from "react";

interface CountUpProps {
  to: number;
  durationMs?: number;
  format?: (val: number) => string;
  className?: string;
}

export function CountUp({
  to,
  durationMs = 450,
  format = (v) => String(Math.round(v)),
  className,
}: CountUpProps) {
  const [display, setDisplay] = useState(to);
  const prevRef = useRef(to);

  useEffect(() => {
    const from = prevRef.current;
    prevRef.current = to;
    if (from === to) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDisplay(to);
      return;
    }

    let rafId = 0;
    const start = performance.now();

    function step(now: number) {
      const elapsed = now - start;
      const progress = Math.min(elapsed / durationMs, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + (to - from) * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    }

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [to, durationMs]);

  return <span className={className}>{format(display)}</span>;
}
