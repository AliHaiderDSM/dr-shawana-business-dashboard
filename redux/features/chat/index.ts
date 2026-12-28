import { baseApi, fromApi, toApi } from '@redux/api/baseApi';
import { store } from '@redux/store';
import { api, unwrap, uploadForm } from '@/lib/api/client';
import type {
  AdminChatListArg,
  AdminChatOverview,
  AdminChatPage,
  ChatMessage,
  DoctorChatFileArg,
  DoctorChatFileUrl,
  DoctorChatRealtimeConfig,
  DoctorChatThreadPage,
  DoctorConversations,
  OrganizeDoctorChatArg,
  SendDoctorChatReplyArg,
} from './types';

export * from './types';

export const chatApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getDoctorConversations: build.query<DoctorConversations, void>({
      queryFn: () => fromApi<DoctorConversations>(() => unwrap(api.GET('/branch/chats')).then((r) => r.data)),
      providesTags: ['doctor-chats', { type: 'doctor-chats', id: 'list' }],
    }),
    getDoctorChatThread: build.infiniteQuery<DoctorChatThreadPage, string, string | undefined>({
      infiniteQueryOptions: {
        initialPageParam: undefined,
        getNextPageParam: (last) => (last.hasMore ? last.items[0]?.createdAt : undefined),
      },
      queryFn: ({ queryArg: conversationId, pageParam }) =>
        fromApi<DoctorChatThreadPage>(() =>
          unwrap(
            api.GET('/branch/chats/{conversationId}/messages', {
              params: {
                path: { conversationId },
                query: pageParam ? { before: pageParam } : {},
              },
            }),
          ).then((r) => r.data),
        ),
      providesTags: ['doctor-chats', { type: 'doctor-chats', id: 'thread' }],
    }),
    sendDoctorChatReply: build.mutation<ChatMessage, SendDoctorChatReplyArg>({
      queryFn: ({ conversationId, body, file, replyToId, durationMs }) =>
        toApi<ChatMessage>(() => {
          const form = new FormData();
          if (body.trim()) form.append('body', body.trim());
          if (file) form.append('file', file);
          if (replyToId) form.append('replyToId', replyToId);
          if (durationMs) form.append('durationMs', String(Math.round(durationMs)));
          return uploadForm<ChatMessage>(`/branch/chats/${conversationId}/messages`, form);
        }),
      invalidatesTags: (_r, error) => (error ? [] : ['doctor-chats', 'sidebar-badges']),
    }),
    deleteDoctorChatMessage: build.mutation<ChatMessage, DoctorChatFileArg>({
      queryFn: ({ conversationId, messageId }) =>
        toApi<ChatMessage>(() =>
          unwrap(
            api.DELETE('/branch/chats/{conversationId}/messages/{messageId}', {
              params: { path: { conversationId, messageId } },
            }),
          ).then((r) => r.data),
        ),
      invalidatesTags: (_r, error) => (error ? [] : ['doctor-chats', 'sidebar-badges']),
    }),
    organizeDoctorChat: build.mutation<unknown, OrganizeDoctorChatArg>({
      queryFn: ({ conversationId, ...body }) =>
        toApi(() =>
          unwrap(api.PATCH('/branch/chats/{conversationId}', { params: { path: { conversationId } }, body })),
        ),
      invalidatesTags: (_r, error) => (error ? [] : [{ type: 'doctor-chats', id: 'list' }, 'sidebar-badges']),
    }),
    getDoctorChatFileUrl: build.query<DoctorChatFileUrl, DoctorChatFileArg>({
      queryFn: ({ conversationId, messageId }) =>
        toApi<DoctorChatFileUrl>(() =>
          unwrap(
            api.GET('/branch/chats/{conversationId}/messages/{messageId}/file', {
              params: { path: { conversationId, messageId } },
            }),
          ).then((r) => r.data),
        ),
      providesTags: ['doctor-chats'],
    }),
    getAdminChatOverview: build.query<AdminChatOverview, { doctorId?: string } | void>({
      queryFn: (arg) =>
        fromApi<AdminChatOverview>(() =>
          unwrap(
            api.GET('/admin/chats/overview', {
              params: { query: arg?.doctorId ? { doctorId: arg.doctorId } : {} },
            }),
          ).then((r) => r.data),
        ),
      providesTags: ['admin-chats'],
    }),
    getAdminChats: build.infiniteQuery<AdminChatPage, AdminChatListArg, number>({
      infiniteQueryOptions: {
        initialPageParam: 1,
        getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
      },
      queryFn: ({ queryArg, pageParam }) =>
        fromApi<AdminChatPage>(() =>
          unwrap(
            api.GET('/admin/chats', {
              params: {
                query: {
                  page: pageParam,
                  status: queryArg.status,
                  ...(queryArg.search ? { search: queryArg.search } : {}),
                  ...(queryArg.doctorId ? { doctorId: queryArg.doctorId } : {}),
                  ...(queryArg.tag ? { tag: queryArg.tag } : {}),
                },
              },
            }),
          ).then((r) => ({
            items: r.data,
            page: r.meta?.page ?? pageParam,
            totalPages: r.meta?.totalPages ?? 1,
            total: r.meta?.total ?? r.data.length,
          })),
        ),
      providesTags: ['admin-chats'],
    }),
    getAdminChatThread: build.infiniteQuery<DoctorChatThreadPage, string, string | undefined>({
      infiniteQueryOptions: {
        initialPageParam: undefined,
        getNextPageParam: (last) => (last.hasMore ? last.items[0]?.createdAt : undefined),
      },
      queryFn: ({ queryArg: conversationId, pageParam }) =>
        fromApi<DoctorChatThreadPage>(() =>
          unwrap(
            api.GET('/admin/chats/{conversationId}/messages', {
              params: {
                path: { conversationId },
                query: pageParam ? { before: pageParam } : {},
              },
            }),
          ).then((r) => r.data),
        ),
      providesTags: ['admin-chats'],
    }),
    sendAdminChatReply: build.mutation<ChatMessage, SendDoctorChatReplyArg>({
      queryFn: ({ conversationId, body, file, replyToId, durationMs }) =>
        toApi<ChatMessage>(() => {
          const form = new FormData();
          if (body.trim()) form.append('body', body.trim());
          if (file) form.append('file', file);
          if (replyToId) form.append('replyToId', replyToId);
          if (durationMs) form.append('durationMs', String(Math.round(durationMs)));
          return uploadForm<ChatMessage>(`/admin/chats/${conversationId}/messages`, form);
        }),
      invalidatesTags: (_r, error) => (error ? [] : ['admin-chats']),
    }),
    getAdminChatFileUrl: build.query<DoctorChatFileUrl, DoctorChatFileArg>({
      queryFn: ({ conversationId, messageId }) =>
        toApi<DoctorChatFileUrl>(() =>
          unwrap(
            api.GET('/admin/chats/{conversationId}/messages/{messageId}/file', {
              params: { path: { conversationId, messageId } },
            }),
          ).then((r) => r.data),
        ),
    }),
    getDoctorChatRealtimeConfig: build.query<DoctorChatRealtimeConfig, void>({
      queryFn: () =>
        toApi<DoctorChatRealtimeConfig>(() => unwrap(api.GET('/branch/chats/realtime')).then((r) => r.data)),
      providesTags: ['doctor-chats', { type: 'doctor-chats', id: 'realtime' }],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetDoctorConversationsQuery,
  useGetDoctorChatThreadInfiniteQuery,
  useSendDoctorChatReplyMutation,
  useOrganizeDoctorChatMutation,
  useDeleteDoctorChatMessageMutation,
  useGetDoctorChatRealtimeConfigQuery,
  useGetAdminChatOverviewQuery,
  useGetAdminChatsInfiniteQuery,
  useGetAdminChatThreadInfiniteQuery,
  useSendAdminChatReplyMutation,
} = chatApi;

export async function adminChatFileUrl(conversationId: string, messageId: string) {
  return store
    .dispatch(
      chatApi.endpoints.getAdminChatFileUrl.initiate(
        { conversationId, messageId },
        { subscribe: false, forceRefetch: true },
      ),
    )
    .unwrap();
}

export function useConversations() {
  return useGetDoctorConversationsQuery();
}

export function useThread(conversationId: string | null) {
  return useGetDoctorChatThreadInfiniteQuery(conversationId ?? '', { skip: !conversationId });
}

export async function chatFileUrl(
  conversationId: string,
  messageId: string,
): Promise<(typeof chatApi.endpoints.getDoctorChatFileUrl)['Types']['ResultType']> {
  return store
    .dispatch(
      chatApi.endpoints.getDoctorChatFileUrl.initiate(
        { conversationId, messageId },
        { subscribe: false, forceRefetch: true },
      ),
    )
    .unwrap();
}
