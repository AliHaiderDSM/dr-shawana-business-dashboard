import { api, unwrap } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { baseApi, fromApi, toApi } from '@redux/api/baseApi';

export type Occupation = Schemas['Occupation'];

export const occupationsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listOccupations: build.query<Occupation[], void>({
      queryFn: () => fromApi<Occupation[]>(() => unwrap(api.GET('/branch/occupations')).then((r) => r.data)),
      providesTags: ['occupations'],
    }),
    addOccupation: build.mutation<Occupation, string>({
      queryFn: (name) =>
        toApi<Occupation>(() =>
          unwrap(api.POST('/branch/occupations', { body: { name } })).then((r) => r.data),
        ),
      invalidatesTags: (_r, error) => (error ? [] : ['occupations']),
    }),
  }),
});

export const { useListOccupationsQuery, useAddOccupationMutation } = occupationsApi;
