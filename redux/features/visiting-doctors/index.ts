import { baseApi, fromApi, toApi } from '@redux/api/baseApi';
import type { TagType } from '@redux/api/tagTypes';
import { api, unwrap } from '@/lib/api/client';
import type {
  RemoveDoctorVisitArg,
  SaveDoctorVisitArg,
  VisitingDoctor,
  VisitingDoctorSalePage,
  VisitingDoctorSalesArg,
  VisitingDoctorSummary,
  VisitingDoctorSummaryArg,
} from './types';

export type * from './types';

const DEPENDENTS: TagType[] = ['visiting-doctors', 'doctors', 'dashboard'];

const invalidateDependents = (_result: unknown, error: unknown) => (error ? [] : DEPENDENTS);

export const visitingDoctorsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getVisitingDoctors: build.query<VisitingDoctor[], void>({
      queryFn: () =>
        fromApi<VisitingDoctor[]>(() => unwrap(api.GET('/admin/visiting-doctors')).then((r) => r.data)),
      providesTags: ['visiting-doctors'],
    }),
    getVisitingDoctorSummary: build.query<VisitingDoctorSummary, VisitingDoctorSummaryArg>({
      queryFn: ({ doctorId, ...query }) =>
        fromApi<VisitingDoctorSummary>(() =>
          unwrap(
            api.GET('/admin/visiting-doctors/{id}/summary', { params: { path: { id: doctorId }, query } }),
          ).then((r) => r.data),
        ),
      providesTags: ['visiting-doctors', 'sales', 'appointments'],
    }),
    getVisitingDoctorSales: build.query<VisitingDoctorSalePage, VisitingDoctorSalesArg>({
      queryFn: ({ doctorId, query }) =>
        fromApi<VisitingDoctorSalePage>(() =>
          unwrap(
            api.GET('/admin/visiting-doctors/{id}/sales', { params: { path: { id: doctorId }, query } }),
          ),
        ),
      providesTags: ['visiting-doctors', 'sales'],
    }),
    addVisitingDoctor: build.mutation<VisitingDoctor[], string>({
      queryFn: (doctorId) =>
        toApi<VisitingDoctor[]>(() =>
          unwrap(api.POST('/admin/visiting-doctors', { body: { doctorId } })).then((r) => r.data),
        ),
      invalidatesTags: invalidateDependents,
    }),
    removeVisitingDoctor: build.mutation<unknown, string>({
      queryFn: (id) =>
        toApi<unknown>(() =>
          unwrap(api.DELETE('/admin/visiting-doctors/{id}', { params: { path: { id } } })),
        ),
      invalidatesTags: invalidateDependents,
    }),
    saveDoctorVisit: build.mutation<VisitingDoctor[], SaveDoctorVisitArg>({
      queryFn: ({ doctorId: id, visitId, body }) =>
        toApi<VisitingDoctor[]>(() =>
          (visitId
            ? unwrap(
                api.PUT('/admin/visiting-doctors/{id}/visits/{visitId}', {
                  params: { path: { id, visitId } },
                  body,
                }),
              )
            : unwrap(api.POST('/admin/visiting-doctors/{id}/visits', { params: { path: { id } }, body }))
          ).then((r) => r.data),
        ),
      invalidatesTags: invalidateDependents,
    }),
    removeDoctorVisit: build.mutation<unknown, RemoveDoctorVisitArg>({
      queryFn: ({ doctorId: id, visitId }) =>
        toApi<unknown>(() =>
          unwrap(
            api.DELETE('/admin/visiting-doctors/{id}/visits/{visitId}', {
              params: { path: { id, visitId } },
            }),
          ),
        ),
      invalidatesTags: invalidateDependents,
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetVisitingDoctorsQuery,
  useGetVisitingDoctorSummaryQuery,
  useGetVisitingDoctorSalesQuery,
  useAddVisitingDoctorMutation,
  useRemoveVisitingDoctorMutation,
  useSaveDoctorVisitMutation,
  useRemoveDoctorVisitMutation,
} = visitingDoctorsApi;
