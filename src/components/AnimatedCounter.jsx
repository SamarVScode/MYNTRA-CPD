import React, { useEffect, useRef, useState } from 'react';

/**
 * Smoothly animates a numeric value with cubic-out easing.
 * Uses JetBrains Mono / tabular-nums via parent class so digits never jitter.
 */
export default function AnimatedCounter({ value = 0, duration = 650, decimals = 0, suffix = '' }) {
  const target = Number(value || 0);
  const [display, setDisplay] = useState(0);
  const prevRef = useRef(0);

  useEffect(() => {
    const startVal = prevRef.current;
    const diff = target - startVal;
    if (Math.abs(diff) < 0.001) {
      setDisplay(target);
      prevRef.current = target;
      return undefined;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setDisplay(target);
      prevRef.current = target;
      return undefined;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3); // cubic-out
      const current = startVal + diff * eased;
      setDisplay(current);
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setDisplay(target);
        prevRef.current = target;
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [target, duration]);

  const formatted =
    decimals > 0
      ? display.toLocaleString('en-IN', {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        })
      : Math.round(display).toLocaleString('en-IN');

  return (
    <span className="tabular-nums">
      {formatted}
      {suffix}
    </span>
  );
}
