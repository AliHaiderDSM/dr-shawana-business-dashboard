import { api, unwrap, uploadForm } from '@/lib/api/client';
import { baseApi, fromApi, toApi } from '@redux/api/baseApi';
import type { Announcement, AnnouncementInput, AnnouncementUpdate } from './types';

export * from './types';

export const announcementsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listAnnouncements: build.query<Announcement[], void>({
      queryFn: () =>
        fromApi<Announcement[]>(() => unwrap(api.GET('/admin/announcements')).then((r) => r.data)),
      providesTags: ['announcements'],
    }),
    saveAnnouncement: build.mutation<
      { data: Announcement },
      { id?: string; body: AnnouncementInput | AnnouncementUpdate }
    >({
      queryFn: ({ id, body }) =>
        toApi<{ data: Announcement }>(() =>
          id
            ? unwrap(api.PATCH('/admin/announcements/{id}', { params: { path: { id } }, body }))
            : unwrap(api.POST('/admin/announcements', { body: body as AnnouncementInput })),
        ),
      invalidatesTags: (_r, error) => (error ? [] : ['announcements']),
    }),
    uploadAnnouncementImage: build.mutation<Announcement, { id: string; file: File }>({
      queryFn: ({ id, file }) =>
        toApi<Announcement>(() => {
          const form = new FormData();
          form.append('image', file);
          return uploadForm<Announcement>(`/admin/announcements/${id}/image`, form);
        }),
      invalidatesTags: (_r, error) => (error ? [] : ['announcements']),
    }),
    removeAnnouncement: build.mutation<unknown, string>({
      queryFn: (id) =>
        toApi(() => unwrap(api.DELETE('/admin/announcements/{id}', { params: { path: { id } } }))),
      invalidatesTags: (_r, error) => (error ? [] : ['announcements']),
    }),
  }),
  overrideExisting: false,
});

export const {
  useListAnnouncementsQuery,
  useSaveAnnouncementMutation,
  useUploadAnnouncementImageMutation,
  useRemoveAnnouncementMutation,
} = announcementsApi;
