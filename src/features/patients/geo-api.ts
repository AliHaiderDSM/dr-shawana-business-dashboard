import { useEffect, useState } from 'react';
import { BUILT_IN_COUNTRIES } from './country-codes';

const GEO_API = 'https://api.geocoded.me/v2';
const CITY_LIMIT = 100;

export interface GeoCountry {
  iso2: string;
  name: string;
  emoji?: string | null;
}

export interface GeoCity {
  id: string;
  name: string;
  stateName?: string | null;
}

const cache = new Map<string, Promise<unknown>>();

function cachedGet<T>(path: string): Promise<T> {
  let request = cache.get(path) as Promise<T> | undefined;
  if (!request) {
    request = fetch(`${GEO_API}/${path}`).then(async (res) => {
      if (!res.ok) throw new Error(`Geo API ${res.status}`);
      const body = (await res.json()) as { data: T };
      return body.data;
    });
    request.catch(() => cache.delete(path));
    cache.set(path, request);
  }
  return request;
}

interface GeoState<T> {
  path: string | null;
  data: T | null;
  error: boolean;
}

function useGeo<T>(path: string | null) {
  const [state, setState] = useState<GeoState<T>>({ path: null, data: null, error: false });
  useEffect(() => {
    if (!path) return;
    let active = true;
    cachedGet<T>(path).then(
      (data) => {
        if (active) setState({ path, data, error: false });
      },
      () => {
        if (active) setState({ path, data: null, error: true });
      },
    );
    return () => {
      active = false;
    };
  }, [path]);
  const current = path !== null && state.path === path;
  return {
    data: current ? state.data : null,
    error: current && state.error,
    loading: path !== null && !current,
  };
}

export function useCountries() {
  const countries = useGeo<GeoCountry[]>('countries?limit=300');
  const empty = countries.error || (countries.data !== null && countries.data.length === 0);
  return empty ? { data: BUILT_IN_COUNTRIES, error: false, loading: false } : countries;
}

export function useCities(countryCode: string | null, search: string) {
  const q = search.trim();
  const params = new URLSearchParams({ limit: String(CITY_LIMIT), sort: '-population' });
  if (q) params.set('q', q);
  return useGeo<GeoCity[]>(countryCode ? `countries/${countryCode}/cities?${params.toString()}` : null);
}
