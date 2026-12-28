import type { Schemas } from '@/lib/api/types';
import type { ClinicGetResponse } from '@redux/features/patients/types';

export type ChatConversation = Schemas['ChatConversation'];
export type ChatMessage = Schemas['ChatMessage'];
export type ChatOrganize = Schemas['ChatOrganize'];
export type AdminChatConversation = Schemas['AdminChatConversation'];
export type AdminChatOverview = Schemas['AdminChatOverview'];

export interface AdminChatListArg {
  search?: string;
  doctorId?: string;
  tag?: string;
  status: 'all' | 'awaiting_reply';
}

export interface AdminChatPage {
  items: AdminChatConversation[];
  page: number;
  totalPages: number;
  total: number;
}

export interface OrganizeDoctorChatArg extends ChatOrganize {
  conversationId: string;
}

export type DoctorConversations = ClinicGetResponse<'/branch/chats'>['data'];
export type DoctorChatThreadPage = ClinicGetResponse<'/branch/chats/{conversationId}/messages'>['data'];
export type DoctorChatFileUrl =
  ClinicGetResponse<'/branch/chats/{conversationId}/messages/{messageId}/file'>['data'];
export type DoctorChatRealtimeConfig = ClinicGetResponse<'/branch/chats/realtime'>['data'];

export interface SendDoctorChatReplyArg {
  conversationId: string | null;
  body: string;
  file: File | null;
  replyToId?: string | null;
  durationMs?: number | null;
}

export interface DoctorChatFileArg {
  conversationId: string;
  messageId: string;
}
