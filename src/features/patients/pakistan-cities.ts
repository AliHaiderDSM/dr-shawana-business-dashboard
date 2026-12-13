import { useEffect, useState } from 'react';

const CITIES_URL =
  'https://cdn.jsdelivr.net/gh/HafizHamzaCS/pakistan-cities-dataset@main/data/pakistan_cities_titlecase.json';

let cache: string[] | null = null;
let pending: Promise<string[]> | null = null;

async function loadCities(): Promise<string[]> {
  if (cache) return cache;
  if (!pending) {
    pending = fetch(CITIES_URL)
      .then((res) => {
        if (!res.ok) throw new Error('cities');
        return res.json() as Promise<string[]>;
      })
      .then((list) => {
        cache = Array.from(new Set(list)).sort((a, b) => a.localeCompare(b));
        return cache;
      })
      .catch(() => {
        pending = null;
        return [];
      });
  }
  return pending;
}

export function usePakistanCities(): string[] {
  const [cities, setCities] = useState<string[]>(cache ?? []);
  useEffect(() => {
    let active = true;
    loadCities().then((list) => {
      if (active) setCities(list);
    });
    return () => {
      active = false;
    };
  }, []);
  return cities;
}
