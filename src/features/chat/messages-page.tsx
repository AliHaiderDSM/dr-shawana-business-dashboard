import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Ban,
  ChevronDown,
  ChevronRight,
  FileImage,
  FileText,
  FolderHeart,
  Loader2,
  MessageCircle,
  MessageCircleOff,
  MessagesSquare,
  Mic,
  Paperclip,
  Pin,
  PinOff,
  Play,
  Reply,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { openSignedUrl } from '@/components/shared/attachment-list';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { PatientId } from '@/components/shared/patient-id';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { toastError } from '@/lib/api/errors';
import { useAuth } from '@/lib/auth/auth-context';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { baseApi } from '@redux/api/baseApi';
import {
  chatFileUrl,
  useConversations,
  useDeleteDoctorChatMessageMutation,
  useOrganizeDoctorChatMutation,
  useSendDoctorChatReplyMutation,
  useThread,
  type ChatConversation,
  type ChatMessage,
} from '@redux/features/chat';
import { useAppDispatch } from '@redux/hooks';
import { MAX_VOICE_SECONDS, useVoiceRecorder, voiceSupported } from './use-voice-recorder';

const ACCEPT = 'application/pdf,image/jpeg,image/png,image/webp';
const MAX_BYTES = 10 * 1024 * 1024;

function clock(total: number) {
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function time(value: string) {
  const date = new Date(value);
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function ChatMenu({ conversation }: { conversation: ChatConversation }) {
  const [organize] = useOrganizeDoctorChatMutation();
  const unread = conversation.unread > 0 || conversation.markedUnread;
  const change = (body: { pinned?: boolean; archived?: boolean; unread?: boolean }) =>
    void organize({ conversationId: conversation.id, ...body })
      .unwrap()
      .catch(toastError);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Chat options for ${conversation.patient.name}`}
          className="rounded-full p-1 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:bg-muted focus-visible:opacity-100 data-[state=open]:opacity-100"
        >
          <ChevronDown className="size-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {conversation.archived ? null : (
          <DropdownMenuItem onSelect={() => change({ pinned: !conversation.pinned })}>
            {conversation.pinned ? <PinOff /> : <Pin />}
            {conversation.pinned ? 'Unpin chat' : 'Pin chat'}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={() => change({ archived: !conversation.archived })}>
          {conversation.archived ? <ArchiveRestore /> : <Archive />}
          {conversation.archived ? 'Unarchive chat' : 'Archive chat'}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => change({ unread: !unread })}>
          {unread ? <MessageCircleOff /> : <MessageCircle />}
          {unread ? 'Mark as read' : 'Mark as unread'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ConversationList({
  items,
  activeId,
  onOpen,
}: {
  items: ChatConversation[];
  activeId: string | null;
  onOpen: (id: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const term = search.trim().toLowerCase();
  const archived = items.filter((c) => c.archived);
  const archivedUnread = archived.filter((c) => c.unread > 0 || c.markedUnread).length;
  const inView = items.filter((c) => c.archived === showArchived);
  const shown = term
    ? inView.filter((c) => c.patient.name.toLowerCase().includes(term) || c.patient.phone.includes(term))
    : inView;
  return (
    <div className="flex min-h-0 flex-col border-b lg:border-r lg:border-b-0">
      <div className="space-y-2 border-b p-3">
        {showArchived ? (
          <button
            type="button"
            onClick={() => setShowArchived(false)}
            className="flex items-center gap-2 text-sm font-semibold hover:text-primary"
          >
            <ArrowLeft className="size-4" />
            Archived
          </button>
        ) : null}
        <Input
          placeholder="Search patient or phone"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <ul className="min-h-0 flex-1 divide-y overflow-y-auto">
        {!showArchived && archived.length ? (
          <li>
            <button
              type="button"
              onClick={() => setShowArchived(true)}
              className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-muted/50"
            >
              <span className="flex size-8 items-center justify-center rounded-full bg-primary-soft text-primary">
                <Archive className="size-4" />
              </span>
              <span className="flex-1 text-sm font-medium">Archived</span>
              <span
                className={cn(
                  'text-xs',
                  archivedUnread ? 'font-semibold text-primary' : 'text-muted-foreground',
                )}
              >
                {archivedUnread ? `${archivedUnread} unread` : archived.length}
              </span>
              <ChevronRight className="size-4 text-muted-foreground" />
            </button>
          </li>
        ) : null}
        {shown.map((c) => {
          const fresh = c.unread > 0 || c.markedUnread;
          return (
            <li key={c.id} className="group relative">
              <button
                type="button"
                onClick={() => onOpen(c.id)}
                className={cn(
                  'flex w-full items-start gap-3 px-3 py-3 text-left hover:bg-muted/50',
                  c.id === activeId && 'bg-primary-soft/40',
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className={cn('truncate text-sm', fresh ? 'font-semibold' : 'font-medium')}>
                        {c.patient.name}
                      </span>
                      <PatientId no={c.patient.patientNo} className="text-xs" />
                    </span>
                    <span
                      className={cn(
                        'shrink-0 text-xs',
                        fresh ? 'font-medium text-primary' : 'text-muted-foreground',
                      )}
                    >
                      {formatDate(c.lastMessageAt)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pr-6">
                    <span
                      className={cn('truncate text-xs', fresh ? 'text-foreground' : 'text-muted-foreground')}
                    >
                      {lastMessagePreview(c.lastMessage, c.lastMessageMine)}
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {c.pinned ? (
                        <Pin className="size-3.5 text-muted-foreground" aria-label="Pinned" />
                      ) : null}
                      {c.unread ? (
                        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground">
                          {c.unread > 99 ? '99+' : c.unread}
                        </span>
                      ) : c.markedUnread ? (
                        <span className="size-3 rounded-full bg-primary" aria-label="Marked unread" />
                      ) : null}
                    </span>
                  </div>
                </div>
              </button>
              <div className="absolute right-2 bottom-2.5">
                <ChatMenu conversation={c} />
              </div>
            </li>
          );
        })}
        {shown.length === 0 ? (
          <li className="px-3 py-6 text-center text-sm text-muted-foreground">
            {showArchived ? 'No archived chats' : 'No conversations'}
          </li>
        ) : null}
      </ul>
    </div>
  );
}

function VoiceMessage({
  message,
  conversationId,
  mine,
}: {
  message: ChatMessage;
  conversationId: string;
  mine: boolean;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      setUrl((await chatFileUrl(conversationId, message.id)).url);
    } catch (error) {
      toastError(error);
    } finally {
      setLoading(false);
    }
  };

  if (url) {
    return <audio controls autoPlay src={url} className="h-10 w-64 max-w-full" aria-label="Voice message" />;
  }
  return (
    <button
      type="button"
      onClick={() => void load()}
      disabled={loading}
      className={cn(
        'flex items-center gap-2 rounded-lg px-2 py-1.5 text-left',
        mine ? 'bg-primary-foreground/15' : 'bg-muted',
      )}
    >
      {loading ? <Loader2 className="size-4 shrink-0 animate-spin" /> : <Play className="size-4 shrink-0" />}
      <Mic className="size-4 shrink-0" />
      <span>Voice message</span>
    </button>
  );
}

type Quoted = NonNullable<ChatMessage['replyTo']>;

const DELETED_TEXT = 'This message was deleted';

function lastMessagePreview(text: string | null, mine: boolean) {
  if (!text) return '';
  if (!mine) return text;
  return text === DELETED_TEXT ? 'You deleted this message' : `You: ${text}`;
}

const quoteText = (m: Pick<Quoted, 'body' | 'file' | 'deleted'>) =>
  m.deleted
    ? DELETED_TEXT
    : m.body?.trim() || (m.file?.type.startsWith('audio/') ? 'Voice message' : (m.file?.name ?? 'Message'));

const deletable = (m: ChatMessage) => m.sender === 'doctor' && !m.deleted && m.kind !== 'meeting';

const hoverAction =
  'rounded-full p-1.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:bg-muted focus-visible:opacity-100';

function DeletedBubble({ message }: { message: ChatMessage }) {
  const mine = message.sender === 'doctor';
  return (
    <div className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'flex max-w-[80%] items-center gap-1.5 rounded-2xl px-3 py-2 text-sm italic shadow-xs',
          mine
            ? 'rounded-br-sm bg-primary text-primary-foreground/80'
            : 'rounded-bl-sm border bg-card text-muted-foreground',
        )}
      >
        <Ban className="size-3.5 shrink-0" />
        <span>{mine ? 'You deleted this message' : DELETED_TEXT}</span>
        <span className="ml-1 self-end text-[11px] not-italic opacity-75">{time(message.createdAt)}</span>
      </div>
    </div>
  );
}

function Quote({ message, mine }: { message: Quoted; mine: boolean }) {
  return (
    <div
      className={cn(
        'rounded-md border-l-4 px-2 py-1 text-xs',
        mine ? 'border-primary-foreground/70 bg-primary-foreground/15' : 'border-primary bg-muted',
      )}
    >
      <div className="font-semibold">{message.sender === 'doctor' ? 'You' : 'Patient'}</div>
      <div
        className={cn(
          'line-clamp-2',
          mine ? 'text-primary-foreground/80' : 'text-muted-foreground',
          message.deleted && 'italic',
        )}
      >
        {quoteText(message)}
      </div>
    </div>
  );
}

function Bubble({
  message,
  conversationId,
  onReply,
  onDelete,
}: {
  message: ChatMessage;
  conversationId: string;
  onReply: (message: ChatMessage) => void;
  onDelete: (message: ChatMessage) => void;
}) {
  const mine = message.sender === 'doctor';
  const Icon = message.file?.type.startsWith('image/') ? FileImage : FileText;
  if (message.deleted) return <DeletedBubble message={message} />;
  return (
    <div className={cn('group flex items-center gap-1', mine ? 'justify-end' : 'justify-start')}>
      {mine ? (
        <>
          {deletable(message) ? (
            <button
              type="button"
              aria-label="Delete for everyone"
              title="Delete for everyone"
              onClick={() => onDelete(message)}
              className={cn(hoverAction, 'hover:text-destructive')}
            >
              <Trash2 className="size-4" />
            </button>
          ) : null}
          <button
            type="button"
            aria-label="Reply"
            title="Reply"
            onClick={() => onReply(message)}
            className={hoverAction}
          >
            <Reply className="size-4" />
          </button>
        </>
      ) : null}
      <div
        onDoubleClick={() => onReply(message)}
        className={cn(
          'max-w-[80%] min-w-0 space-y-1.5 rounded-2xl px-3 py-2 text-sm shadow-xs',
          mine ? 'rounded-br-sm bg-primary text-primary-foreground' : 'rounded-bl-sm border bg-card',
        )}
      >
        {message.fromAdmin ? (
          <div className="flex items-center gap-1 text-[11px] font-semibold text-primary-foreground/80">
            <ShieldCheck className="size-3" />
            Super Admin
          </div>
        ) : null}
        {message.replyTo ? <Quote message={message.replyTo} mine={mine} /> : null}
        {message.file?.type.startsWith('audio/') ? (
          <VoiceMessage message={message} conversationId={conversationId} mine={mine} />
        ) : message.file ? (
          <button
            type="button"
            onClick={() => void openSignedUrl(() => chatFileUrl(conversationId, message.id))}
            className={cn(
              'flex w-full min-w-0 items-center gap-2 rounded-lg px-2 py-1.5 text-left',
              mine ? 'bg-primary-foreground/15' : 'bg-muted',
            )}
          >
            <Icon className="size-4 shrink-0" />
            <span className="min-w-0 truncate underline-offset-2 hover:underline">{message.file.name}</span>
          </button>
        ) : null}
        {message.body ? <p className="[overflow-wrap:anywhere] whitespace-pre-wrap">{message.body}</p> : null}
        <div
          className={cn(
            'text-right text-[11px]',
            mine ? 'text-primary-foreground/75' : 'text-muted-foreground',
          )}
        >
          {time(message.createdAt)}
        </div>
      </div>
      {mine ? null : (
        <button
          type="button"
          aria-label="Reply"
          title="Reply"
          onClick={() => onReply(message)}
          className={hoverAction}
        >
          <Reply className="size-4" />
        </button>
      )}
    </div>
  );
}

function Thread({ conversation }: { conversation: ChatConversation }) {
  const dispatch = useAppDispatch();
  const thread = useThread(conversation.id);
  const [sendReply, send] = useSendDoctorChatReplyMutation();
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [toDelete, setToDelete] = useState<ChatMessage | null>(null);
  const [deleteMessage] = useDeleteDoctorChatMessageMutation();
  const composer = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const voice = useVoiceRecorder();
  const canRecord = voiceSupported();
  const pages = thread.data?.pages ?? [];
  const messages = [...pages].reverse().flatMap((p) => p.items);
  const lastId = messages.at(-1)?.id;

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' });
  }, [lastId]);

  const newestPage = thread.data?.pages[0];
  useEffect(() => {
    if (!newestPage) return;
    dispatch(baseApi.util.invalidateTags([{ type: 'doctor-chats', id: 'list' }, 'sidebar-badges']));
  }, [newestPage, dispatch]);

  const submit = () => {
    if (send.isLoading || (!text.trim() && !file)) return;
    sendReply({ conversationId: conversation.id, body: text, file, replyToId: replyTo?.id ?? null })
      .unwrap()
      .then(() => {
        setText('');
        setFile(null);
        setReplyTo(null);
      })
      .catch(toastError);
  };

  const startVoice = () => {
    voice.start().catch((error: unknown) => {
      const denied = error instanceof DOMException && error.name === 'NotAllowedError';
      toast.error(
        denied
          ? 'Allow the microphone for this site to record a voice note.'
          : error instanceof Error
            ? error.message
            : 'The microphone could not be opened.',
      );
    });
  };

  const sendVoice = useCallback(async () => {
    const recorded = await voice.stop();
    if (!recorded) return;
    if (recorded.file.size > MAX_BYTES) {
      toast.error('The voice note is larger than 10 MB.');
      return;
    }
    sendReply({
      conversationId: conversation.id,
      body: '',
      file: recorded.file,
      durationMs: recorded.durationMs,
      replyToId: replyTo?.id ?? null,
    })
      .unwrap()
      .then(() => setReplyTo(null))
      .catch(toastError);
  }, [voice, sendReply, conversation.id, replyTo]);

  useEffect(() => {
    if (voice.recording && voice.seconds >= MAX_VOICE_SECONDS) void sendVoice();
  }, [voice.recording, voice.seconds, sendVoice]);

  let lastDay = '';
  return (
    <div className="flex min-h-0 flex-col">
      <Link
        to={`/patients/${conversation.patient.id}?tab=records`}
        title="Open this patient's medical records"
        className="group flex items-center justify-between gap-3 border-b px-4 py-3 transition-colors hover:bg-muted/50"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="truncate font-semibold group-hover:text-primary">
              {conversation.patient.name}
            </span>
            <PatientId no={conversation.patient.patientNo} className="text-xs" />
          </div>
          <div className="text-xs text-muted-foreground">
            {conversation.patient.phone} · Tap for medical records
          </div>
        </div>
        <FolderHeart className="size-4 shrink-0 text-muted-foreground group-hover:text-primary" />
      </Link>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto bg-muted/30 p-4">
        {thread.hasNextPage ? (
          <div className="text-center">
            <Button
              variant="ghost"
              size="sm"
              disabled={thread.isFetchingNextPage}
              onClick={() => void thread.fetchNextPage()}
            >
              {thread.isFetchingNextPage ? <Loader2 className="animate-spin" /> : null}
              Load earlier messages
            </Button>
          </div>
        ) : null}
        {thread.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-10 w-1/2" />
            <Skeleton className="ml-auto h-10 w-1/2" />
          </div>
        ) : (
          messages.map((m) => {
            const day = formatDate(m.createdAt);
            const divider = day !== lastDay;
            lastDay = day;
            return (
              <div key={m.id} className="space-y-2">
                {divider ? (
                  <div className="text-center">
                    <span className="rounded-full bg-card px-2.5 py-0.5 text-[11px] text-muted-foreground shadow-xs">
                      {day}
                    </span>
                  </div>
                ) : null}
                <Bubble
                  message={m}
                  conversationId={conversation.id}
                  onReply={(value) => {
                    setReplyTo(value);
                    composer.current?.focus();
                  }}
                  onDelete={setToDelete}
                />
              </div>
            );
          })
        )}
        <div ref={bottom} />
      </div>
      <div className="space-y-2 border-t p-3">
        {replyTo ? (
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <Quote
                message={{
                  id: replyTo.id,
                  sender: replyTo.sender,
                  body: replyTo.body,
                  file: replyTo.file,
                  deleted: replyTo.deleted,
                }}
                mine={false}
              />
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="size-7"
              aria-label="Cancel the reply"
              onClick={() => setReplyTo(null)}
            >
              <X />
            </Button>
          </div>
        ) : null}
        {file ? (
          <div className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-1.5 text-sm">
            <Paperclip className="size-4 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate">{file.name}</span>
            <Button
              variant="ghost"
              size="icon"
              className="size-7"
              aria-label="Remove file"
              onClick={() => setFile(null)}
            >
              <X />
            </Button>
          </div>
        ) : null}
        {voice.recording ? (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" aria-label="Discard voice note" onClick={voice.cancel}>
              <X />
            </Button>
            <div className="flex h-10 flex-1 items-center gap-2 rounded-md border bg-destructive/5 px-3 text-sm">
              <span className="size-2.5 animate-pulse rounded-full bg-destructive" />
              <span className="font-medium">Recording</span>
              <span className="text-muted-foreground tabular-nums">{clock(voice.seconds)}</span>
              <span className="ml-auto text-xs text-muted-foreground">Up to {clock(MAX_VOICE_SECONDS)}</span>
            </div>
            <Button aria-label="Send voice note" onClick={() => void sendVoice()}>
              <Send />
              Send
            </Button>
          </div>
        ) : (
          <div className="flex items-end gap-2">
            <input
              ref={fileInput}
              type="file"
              accept={ACCEPT}
              className="hidden"
              onChange={(e) => {
                const picked = e.target.files?.[0] ?? null;
                e.target.value = '';
                if (!picked) return;
                if (picked.size > MAX_BYTES) {
                  toast.error('The file is larger than 10 MB.');
                  return;
                }
                setFile(picked);
              }}
            />
            <Button
              variant="outline"
              size="icon"
              aria-label="Attach a PDF or photo"
              onClick={() => fileInput.current?.click()}
            >
              <Paperclip />
            </Button>
            <Textarea
              ref={composer}
              rows={1}
              value={text}
              maxLength={4000}
              placeholder="Write a reply…"
              className="max-h-40 min-h-10 flex-1 resize-none"
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  submit();
                }
              }}
            />
            {canRecord && !text.trim() && !file ? (
              <Button
                variant="outline"
                size="icon"
                aria-label="Record a voice note"
                disabled={send.isLoading}
                onClick={startVoice}
              >
                {send.isLoading ? <Loader2 className="animate-spin" /> : <Mic />}
              </Button>
            ) : (
              <Button aria-label="Send" disabled={send.isLoading || (!text.trim() && !file)} onClick={submit}>
                {send.isLoading ? <Loader2 className="animate-spin" /> : <Send />}
              </Button>
            )}
          </div>
        )}
        <p className="text-[11px] text-muted-foreground">
          Enter sends, Shift + Enter adds a line. Tap the mic for a voice note. The patient gets a
          notification on the app.
        </p>
      </div>
      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(open) => {
          if (!open) setToDelete(null);
        }}
        title="Delete message?"
        description={`It will be deleted for you and ${conversation.patient.name}. They will see "${DELETED_TEXT}".`}
        confirmLabel="Delete for everyone"
        destructive
        onConfirm={async () => {
          if (!toDelete) return;
          await deleteMessage({ conversationId: conversation.id, messageId: toDelete.id })
            .unwrap()
            .then((deleted) => {
              if (replyTo?.id === deleted.id) setReplyTo(null);
            })
            .catch(toastError);
        }}
      />
    </div>
  );
}

export function MessagesPage() {
  const { me } = useAuth();
  const conversations = useConversations();
  const [activeId, setActiveId] = useState<string | null>(null);
  const items = conversations.data ?? [];
  const active = items.find((c) => c.id === activeId) ?? null;

  if (me?.role !== 'doctor') {
    return (
      <EmptyState
        icon={MessagesSquare}
        title="For doctors only"
        description="Patients message the doctors who saw them. Only the doctor can read and reply."
      />
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Patient Messages"
        description="Messages from your patients in the mobile app. Only you can read and reply."
      />
      <div className="grid h-[calc(100vh-14rem)] min-h-[28rem] overflow-hidden rounded-xl border bg-card shadow-xs lg:grid-cols-[20rem_minmax(0,1fr)]">
        {conversations.isLoading ? (
          <div className="space-y-2 p-3">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : (
          <ConversationList items={items} activeId={activeId} onOpen={setActiveId} />
        )}
        {active ? (
          <Thread key={active.id} conversation={active} />
        ) : (
          <div className="hidden items-center justify-center p-6 text-center text-sm text-muted-foreground lg:flex">
            {items.length ? 'Choose a patient to read and reply.' : 'No messages from patients yet.'}
          </div>
        )}
      </div>
    </div>
  );
}
