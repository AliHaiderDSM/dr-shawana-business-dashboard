import { baseApi, fromApi } from '@redux/api/baseApi';
import { api, unwrap } from '@/lib/api/client';
import type { paths } from '@/lib/api/schema';
import type { PageMeta, Schemas } from '@/lib/api/types';

export type AuditLogEntry = Schemas['AuditLogEntry'];
export type AuditLogFilters = Schemas['AuditLogFilters'];
export type AuditLogsQuery = NonNullable<paths['/admin/audit-logs']['get']['parameters']['query']>;

export const auditLogsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getAuditLogs: build.query<{ data: AuditLogEntry[]; meta?: PageMeta }, AuditLogsQuery>({
      queryFn: (query) =>
        fromApi<{ data: AuditLogEntry[]; meta?: PageMeta }>(() =>
          unwrap(api.GET('/admin/audit-logs', { params: { query } })),
        ),
    }),
    getAuditLogFilters: build.query<AuditLogFilters, void>({
      queryFn: () =>
        fromApi<AuditLogFilters>(() => unwrap(api.GET('/admin/audit-logs/filters')).then((r) => r.data)),
    }),
  }),
  overrideExisting: false,
});

export const { useGetAuditLogsQuery, useGetAuditLogFiltersQuery } = auditLogsApi;
