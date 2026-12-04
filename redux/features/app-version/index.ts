import { api, unwrap } from '@/lib/api/client';
import { baseApi, fromApi, toApi } from '@redux/api/baseApi';
import type { AppVersion, AppVersionInput } from './types';

export * from './types';

export const appVersionApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getAppVersion: build.query<AppVersion | null, void>({
      queryFn: () =>
        fromApi<AppVersion | null>(() => unwrap(api.GET('/admin/app-version')).then((r) => r.data ?? null)),
      providesTags: ['app-version'],
    }),
    saveAppVersion: build.mutation<AppVersion, AppVersionInput>({
      queryFn: (body) =>
        toApi<AppVersion>(() => unwrap(api.PUT('/admin/app-version', { body })).then((r) => r.data)),
      invalidatesTags: (_r, error) => (error ? [] : ['app-version']),
    }),
  }),
  overrideExisting: false,
});

export const { useGetAppVersionQuery, useSaveAppVersionMutation } = appVersionApi;
