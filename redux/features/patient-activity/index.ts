import { baseApi, fromApi } from '@redux/api/baseApi';
import { api, unwrap } from '@/lib/api/client';
import type { PatientActivity, PatientActivityArg, PatientActivityOption } from './types';

export * from './types';

export const patientActivityApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    searchPatientActivity: build.query<PatientActivityOption[], string>({
      queryFn: (search) =>
        fromApi<PatientActivityOption[]>(() =>
          unwrap(
            api.GET('/admin/patient-activity', {
              params: { query: search ? { search } : {} },
            }),
          ).then((r) => r.data),
        ),
      providesTags: ['patients'],
    }),
    getPatientActivity: build.query<PatientActivity, PatientActivityArg>({
      queryFn: ({ patientId, category, branch }) =>
        fromApi<PatientActivity>(() => {
          const params = { path: { patientId }, query: category ? { category } : {} };
          return unwrap(
            branch
              ? api.GET('/branch/patient-activity/{patientId}', { params })
              : api.GET('/admin/patient-activity/{patientId}', { params }),
          ).then((r) => r.data);
        }),
      providesTags: (_r, _e, { patientId }) => [
        'patients',
        'consultations',
        { type: 'patients', id: `activity:${patientId}` },
      ],
    }),
  }),
  overrideExisting: false,
});

export const { useSearchPatientActivityQuery, useGetPatientActivityQuery } = patientActivityApi;

export function usePatientActivitySearch(search: string, enabled = true) {
  return useSearchPatientActivityQuery(search.trim(), {
    skip: !enabled,
    refetchOnMountOrArgChange: 30,
  });
}

export function usePatientActivity(
  patientId: string | null,
  category?: PatientActivityArg['category'],
  branch = false,
) {
  return useGetPatientActivityQuery({ patientId: patientId ?? '', category, branch }, { skip: !patientId });
}
