import { useEffect, useRef, useState } from 'react';
import { formatMoney } from '@/lib/format';

const COUNT_MS = 900;

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const easeOut = (t: number) => 1 - (1 - t) ** 3;

export function useGrowIn() {
  const [grown, setGrown] = useState(reducedMotion);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return grown;
}

export function useCountUp(target: number, duration = COUNT_MS) {
  const [value, setValue] = useState(0);
  const current = useRef(0);
  const still = reducedMotion();
  useEffect(() => {
    if (still) return;
    const origin = current.current;
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const next = progress === 1 ? target : origin + (target - origin) * easeOut(progress);
      current.current = next;
      setValue(next);
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, duration, still]);
  return still ? target : value;
}

export function AnimatedMoney({ value }: { value: number | string }) {
  const shown = useCountUp(Number(value) || 0);
  return <>{formatMoney(Math.round(shown * 100) / 100)}</>;
}
