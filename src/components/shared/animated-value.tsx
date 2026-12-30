import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { formatMoney } from '@/lib/format';

const COUNT_MS = 900;

const InView = createContext(true);

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const easeOut = (t: number) => 1 - (1 - t) ** 3;

export function AnimateInView({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === 'undefined') {
      const frame = requestAnimationFrame(() => setSeen(true));
      return () => cancelAnimationFrame(frame);
    }
    const observer = new IntersectionObserver(([entry]) => setSeen(entry?.isIntersecting ?? false), {
      rootMargin: '0px 0px -15% 0px',
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <InView.Provider value={seen}>
      <div ref={ref} className={className}>
        {children}
      </div>
    </InView.Provider>
  );
}

export function useGrowIn() {
  const active = useContext(InView);
  const [grown, setGrown] = useState(reducedMotion);
  useEffect(() => {
    if (reducedMotion()) return;
    const frame = requestAnimationFrame(() => setGrown(active));
    return () => cancelAnimationFrame(frame);
  }, [active]);
  return grown;
}

export function useCountUp(target: number, duration = COUNT_MS) {
  const active = useContext(InView);
  const [value, setValue] = useState(0);
  const current = useRef(0);
  const still = reducedMotion();
  useEffect(() => {
    if (still) return;
    if (!active) {
      current.current = 0;
      const frame = requestAnimationFrame(() => setValue(0));
      return () => cancelAnimationFrame(frame);
    }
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
  }, [target, duration, still, active]);
  if (still) return target;
  return active ? value : 0;
}

export function AnimatedMoney({ value }: { value: number | string }) {
  const shown = useCountUp(Number(value) || 0);
  return <>{formatMoney(Math.round(shown * 100) / 100)}</>;
}
