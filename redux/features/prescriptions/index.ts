import { baseApi, fromApi } from '@redux/api/baseApi';
import { createCrud } from '@redux/api/crud';
import { api, unwrap } from '@/lib/api/client';
import type {
  AllBranchesPrescriptionPage,
  FollowUpPage,
  Prescription,
  PrescriptionCatalog,
  PrescriptionInput,
  PrescriptionPrintResponse,
  PrescriptionUpdate,
} from './types';

export * from './types';

export const prescriptionsApi = createCrud<Prescription, PrescriptionInput, PrescriptionUpdate>(
  'prescriptions',
  '/branch/prescriptions',
  { invalidates: ['clinical'] },
);

export const prescriptionsQueryApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getAllBranchesPrescriptions: build.query<AllBranchesPrescriptionPage, Record<string, unknown>>({
      queryFn: (query) =>
        fromApi<AllBranchesPrescriptionPage>(() =>
          unwrap(api.GET('/admin/prescriptions', { params: { query } })),
        ),
      providesTags: ['prescriptions'],
    }),
    getFollowUps: build.query<FollowUpPage, Record<string, unknown>>({
      queryFn: (query) =>
        fromApi<FollowUpPage>(() =>
          unwrap(api.GET('/branch/prescriptions/follow-ups', { params: { query } })),
        ),
      providesTags: ['prescriptions', 'appointments'],
    }),
    getPrescriptionCatalog: build.query<PrescriptionCatalog, void>({
      queryFn: () =>
        fromApi<PrescriptionCatalog>(() =>
          unwrap(api.GET('/branch/prescription-catalog')).then((r) => r.data),
        ),
      providesTags: ['prescriptions'],
    }),
    getPrescriptionPrint: build.query<PrescriptionPrintResponse, string>({
      queryFn: (id) =>
        fromApi<PrescriptionPrintResponse>(() =>
          unwrap(api.GET('/branch/prescriptions/{id}/print', { params: { path: { id } } })).then(
            (r) => r.data,
          ),
        ),
      providesTags: ['prescriptions'],
    }),
    getAllBranchesPrescriptionPrint: build.query<PrescriptionPrintResponse, string>({
      queryFn: (id) =>
        fromApi<PrescriptionPrintResponse>(() =>
          unwrap(api.GET('/admin/prescriptions/{id}/print', { params: { path: { id } } })).then(
            (r) => r.data,
          ),
        ),
      providesTags: ['prescriptions'],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetAllBranchesPrescriptionsQuery,
  useGetAllBranchesPrescriptionPrintQuery,
  useGetFollowUpsQuery,
  useGetPrescriptionCatalogQuery,
  useGetPrescriptionPrintQuery,
} = prescriptionsQueryApi;

export function useAllBranchesPrescriptions(query: Record<string, unknown>, enabled = true) {
  return useGetAllBranchesPrescriptionsQuery(query, { skip: !enabled });
}

export function usePrescriptionCatalog(enabled = true) {
  return useGetPrescriptionCatalogQuery(undefined, { skip: !enabled, refetchOnMountOrArgChange: 600 });
}

export function usePrescriptionPrint(id: string, allBranches = false) {
  const branchScoped = useGetPrescriptionPrintQuery(id, { skip: !id || allBranches });
  const everyBranch = useGetAllBranchesPrescriptionPrintQuery(id, { skip: !id || !allBranches });
  return allBranches ? everyBranch : branchScoped;
}
