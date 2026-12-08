import { api, unwrap } from '@/lib/api/client';
import { baseApi, fromApi, toApi } from '@redux/api/baseApi';
import type {
  AppointmentTag,
  AppointmentTagDetail,
  AssignAppointmentTagInput,
  CreateAppointmentTagInput,
} from './types';

export * from './types';

export const appointmentTagsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listAppointmentTags: build.query<AppointmentTag[], { appointmentId?: string } | void>({
      queryFn: (arg) =>
        fromApi<AppointmentTag[]>(() =>
          unwrap(
            api.GET('/branch/appointment-tags', {
              params: { query: arg && arg.appointmentId ? { appointmentId: arg.appointmentId } : {} },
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
    removeAppointmentTag: build.mutation<unknown, string>({
      queryFn: (id) =>
        toApi(() => unwrap(api.DELETE('/branch/appointment-tags/{id}', { params: { path: { id } } }))),
      invalidatesTags: (_r, error) => (error ? [] : ['appointment-tags']),
    }),
    removeAppointmentFromTag: build.mutation<unknown, { id: string; appointmentId: string }>({
      queryFn: ({ id, appointmentId }) =>
        toApi(() =>
          unwrap(
            api.DELETE('/branch/appointment-tags/{id}/appointments/{appointmentId}', {
              params: { path: { id, appointmentId } },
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
  useRemoveAppointmentTagMutation,
  useRemoveAppointmentFromTagMutation,
} = appointmentTagsApi;
