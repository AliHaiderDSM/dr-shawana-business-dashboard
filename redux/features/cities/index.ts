import { api, unwrap } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { baseApi, fromApi, toApi } from '@redux/api/baseApi';

export type SavedCity = Schemas['City'];

export const citiesApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listSavedCities: build.query<SavedCity[], string>({
      queryFn: (country) =>
        fromApi<SavedCity[]>(() =>
          unwrap(api.GET('/branch/cities', { params: { query: { country } } })).then((r) => r.data),
        ),
      providesTags: ['cities'],
    }),
    addCity: build.mutation<SavedCity, { country: string; name: string }>({
      queryFn: (body) =>
        toApi<SavedCity>(() => unwrap(api.POST('/branch/cities', { body })).then((r) => r.data)),
      invalidatesTags: (_r, error) => (error ? [] : ['cities']),
    }),
  }),
});

export const { useListSavedCitiesQuery, useAddCityMutation } = citiesApi;
