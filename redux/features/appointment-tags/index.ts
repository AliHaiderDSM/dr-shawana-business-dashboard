import { api, unwrap } from '@/lib/api/client';
import { baseApi, fromApi, toApi } from '@redux/api/baseApi';
import type {
  AppointmentTag,
  AppointmentTagDetail,
  AssignAppointmentTagInput,
  CreateAppointmentTagInput,
  UpdateAppointmentTagInput,
} from './types';

export * from './types';

export const appointmentTagsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listAppointmentTags: build.query<AppointmentTag[], { patientId?: string } | void>({
      queryFn: (arg) =>
        fromApi<AppointmentTag[]>(() =>
          unwrap(
            api.GET('/branch/appointment-tags', {
              params: { query: arg && arg.patientId ? { patientId: arg.patientId } : {} },
            }),
          ).then((r) => r.data),
        ),
      providesTags: ['appointment-tags'],
    }),
    getAppointmentTag: build.query<AppointmentTagDetail, string>({
      queryFn: (id) =>
        fromApi<AppointmentTagDetail>(() =>
          unwrap(api.GET('/branch/appointment-tags/{id}', { params: { path: { id } } })).then((r) => r.data),
        ),
      providesTags: ['appointment-tags'],
    }),
    createAppointmentTag: build.mutation<{ data: AppointmentTag }, CreateAppointmentTagInput>({
      queryFn: (body) =>
        toApi<{ data: AppointmentTag }>(() => unwrap(api.POST('/branch/appointment-tags', { body }))),
      invalidatesTags: (_r, error) => (error ? [] : ['appointment-tags']),
    }),
    assignAppointmentTag: build.mutation<{ data: AppointmentTag }, AssignAppointmentTagInput>({
      queryFn: (body) =>
        toApi<{ data: AppointmentTag }>(() =>
          unwrap(api.POST('/branch/appointment-tags/assign', { body })),
        ),
      invalidatesTags: (_r, error) => (error ? [] : ['appointment-tags']),
    }),
    updateAppointmentTag: build.mutation<
      { data: AppointmentTag },
      { id: string } & UpdateAppointmentTagInput
    >({
      queryFn: ({ id, ...body }) =>
        toApi<{ data: AppointmentTag }>(() =>
          unwrap(api.PATCH('/branch/appointment-tags/{id}', { params: { path: { id } }, body })),
        ),
      invalidatesTags: (_r, error) => (error ? [] : ['appointment-tags']),
    }),
    removeAppointmentTag: build.mutation<unknown, string>({
      queryFn: (id) =>
        toApi(() => unwrap(api.DELETE('/branch/appointment-tags/{id}', { params: { path: { id } } }))),
      invalidatesTags: (_r, error) => (error ? [] : ['appointment-tags']),
    }),
    removePatientFromTag: build.mutation<unknown, { id: string; patientId: string }>({
      queryFn: ({ id, patientId }) =>
        toApi(() =>
          unwrap(
            api.DELETE('/branch/appointment-tags/{id}/patients/{patientId}', {
              params: { path: { id, patientId } },
            }),
          ),
        ),
      invalidatesTags: (_r, error) => (error ? [] : ['appointment-tags']),
    }),
  }),
  overrideExisting: false,
});

export const {
  useListAppointmentTagsQuery,
  useGetAppointmentTagQuery,
  useCreateAppointmentTagMutation,
  useAssignAppointmentTagMutation,
  useUpdateAppointmentTagMutation,
  useRemoveAppointmentTagMutation,
  useRemovePatientFromTagMutation,
} = appointmentTagsApi;
