import {
  ArrowLeft,
  ArrowLeftRight,
  Ban,
  ClipboardList,
  Clock,
  FileImage,
  FileText,
  FolderUp,
  Loader2,
  MessagesSquare,
  Mic,
  Paperclip,
  Play,
  Reply,
  Search,
  Send,
  ShieldCheck,
  Stethoscope,
  Tags,
  UserRound,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { openSignedUrl } from '@/components/shared/attachment-list';
import { Combobox } from '@/components/shared/combobox';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { PageHeader } from '@/components/shared/page-header';
import { PatientId } from '@/components/shared/patient-id';
import { StatCard } from '@/components/shared/stat-card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { toastError } from '@/lib/api/errors';
import { useAuth } from '@/lib/auth/auth-context';
import { formatCount, formatDate, formatDateTime, initials } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  adminChatFileUrl,
  useGetAdminChatOverviewQuery,
  useGetAdminChatsInfiniteQuery,
  useGetAdminChatThreadInfiniteQuery,
  useSendAdminChatReplyMutation,
  type AdminChatConversation,
  type AdminChatOverview,
  type ChatMessage,
} from '@redux/features/chat';
import { MAX_VOICE_SECONDS, useVoiceRecorder, voiceSupported } from './use-voice-recorder';

function useDebounced<T>(value: T, delay = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

function time(value: string) {
  return new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function listTime(value: string) {
  const date = new Date(value);
  return date.toDateString() === new Date().toDateString() ? time(value) : formatDate(value, 'dd MMM');
}

function Avatar({ name, tone = 'patient' }: { name: string; tone?: 'patient' | 'doctor' }) {
  return (
    <span
      className={cn(
        'flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold',
        tone === 'doctor' ? 'bg-primary text-primary-foreground' : 'bg-primary-soft text-primary',
      )}
    >
      {initials(name)}
    </span>
  );
}

function ChatRow({
  chat,
  active,
  onOpen,
}: {
  chat: AdminChatConversation;
  active: boolean;
  onOpen: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className={cn(
          'flex w-full items-start gap-3 border-l-2 px-3 py-3 text-left transition-colors hover:bg-muted/50',
          active ? 'border-l-primary bg-primary-soft/40' : 'border-l-transparent',
        )}
      >
        <Avatar name={chat.patient.name} />
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="truncate text-sm font-semibold">{chat.patient.name}</span>
              <PatientId no={chat.patient.patientNo} className="text-xs" />
            </span>
            <span
              className={cn(
                'shrink-0 text-xs tabular-nums',
                chat.awaitingReply ? 'font-medium text-warning' : 'text-muted-foreground',
              )}
            >
              {listTime(chat.lastMessageAt)}
            </span>
          </div>
          <div className="flex items-center gap-1 truncate text-xs text-muted-foreground">
            <Stethoscope className="size-3 shrink-0" />
            <span className="truncate">
              {chat.doctor.name}
              {chat.doctor.branchName ? ` · ${chat.doctor.branchName}` : ''}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-xs text-muted-foreground">
              {chat.lastSender === 'doctor' ? <span className="font-medium">Doctor: </span> : null}
              {chat.lastMessage ?? ''}
            </span>
            {chat.awaitingReply ? (
              <span className="shrink-0 rounded-full bg-warning-soft px-2 py-0.5 text-[10px] font-semibold text-warning-soft-foreground">
                Awaiting reply
              </span>
            ) : null}
          </div>
        </div>
      </button>
    </li>
  );
}

type ListView = 'all' | 'tags';

const VIEWS: { value: ListView; label: string }[] = [
  { value: 'all', label: 'All chats' },
  { value: 'tags', label: 'Tags' },
];

function TagPicker({
  tags,
  selected,
  onSelect,
  loading,
}: {
  tags: AdminChatOverview['tags'];
  selected: string | null;
  onSelect: (key: string | null) => void;
  loading: boolean;
}) {
  if (loading) return <Skeleton className="h-16 w-full" />;
  if (tags.length === 0)
    return <p className="py-2 text-xs text-muted-foreground">No tagged patient has a chat yet.</p>;
  return (
    <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
      {tags.map((t) => {
        const active = t.key === selected;
        return (
          <button
            key={t.key}
            type="button"
            onClick={() => onSelect(active ? null : t.key)}
            className={cn(
              'flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors',
              active ? 'border-primary bg-primary-soft text-primary' : 'bg-card hover:bg-muted',
            )}
          >
            <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: t.color }} />
            {t.name}
            <span className="text-muted-foreground tabular-nums">{formatCount(t.conversations)}</span>
          </button>
        );
      })}
    </div>
  );
}

function ChatList({
  activeId,
  onOpen,
  className,
}: {
  activeId: string | null;
  onOpen: (chat: AdminChatConversation) => void;
  className?: string;
}) {
  const overview = useGetAdminChatOverviewQuery();
  const [search, setSearch] = useState('');
  const [doctorId, setDoctorId] = useState<string | null>(null);
  const [view, setView] = useState<ListView>('all');
  const [tag, setTag] = useState<string | null>(null);
  const term = useDebounced(search.trim());
  const waitingForTag = view === 'tags' && !tag;
  const chats = useGetAdminChatsInfiniteQuery(
    {
      status: 'all',
      ...(term ? { search: term } : {}),
      ...(doctorId ? { doctorId } : {}),
      ...(view === 'tags' && tag ? { tag } : {}),
    },
    { skip: waitingForTag },
  );
  const pages = chats.data?.pages ?? [];
  const items = waitingForTag ? [] : pages.flatMap((p) => p.items);
  const total = pages[0]?.total ?? 0;
  const tags = overview.data?.tags ?? [];
  const doctorOptions = (overview.data?.doctors ?? []).map((d) => ({
    value: d.id,
    label: d.name,
    hint: [d.branchName, `${formatCount(d.conversations)} chats`].filter(Boolean).join(' · '),
  }));

  return (
    <div className={cn('min-h-0 flex-col border-b lg:border-r lg:border-b-0', className)}>
      <div className="space-y-2.5 border-b p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Patient, phone, #number or doctor"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Combobox
          value={doctorId}
          onChange={(value) => setDoctorId(value)}
          options={doctorOptions}
          loading={overview.isLoading}
          placeholder="All doctors"
          searchPlaceholder="Search doctor…"
          emptyText="No doctor has chats"
          clearable
          aria-label="Filter by doctor"
        />
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
          {VIEWS.map((v) => (
            <button
              key={v.value}
              type="button"
              onClick={() => setView(v.value)}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors',
                view === v.value
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {v.value === 'tags' ? <Tags className="size-3.5" /> : <MessagesSquare className="size-3.5" />}
              {v.label}
              {v.value === 'tags' && tags.length ? (
                <span className="text-muted-foreground tabular-nums">{tags.length}</span>
              ) : null}
            </button>
          ))}
        </div>
        {view === 'tags' ? (
          <TagPicker tags={tags} selected={tag} onSelect={setTag} loading={overview.isLoading} />
        ) : null}
        {waitingForTag ? null : (
          <div className="text-xs text-muted-foreground">
            {chats.isLoading ? 'Loading chats…' : `${formatCount(total)} ${total === 1 ? 'chat' : 'chats'}`}
          </div>
        )}
      </div>
      {waitingForTag ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
          <Tags className="size-6 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Choose a tag to see the chats of its patients.</p>
        </div>
      ) : chats.isError ? (
        <div className="p-3">
          <ErrorState error={chats.error} onRetry={() => void chats.refetch()} />
        </div>
      ) : chats.isLoading ? (
        <div className="space-y-3 p-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="size-10 rounded-full" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3.5 w-2/3" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <ul className="min-h-0 flex-1 divide-y overflow-y-auto">
          {items.map((chat) => (
            <ChatRow key={chat.id} chat={chat} active={chat.id === activeId} onOpen={() => onOpen(chat)} />
          ))}
          {items.length === 0 ? (
            <li className="px-3 py-10 text-center text-sm text-muted-foreground">
              {term || doctorId || tag ? 'No chat matches these filters' : 'No patient chats yet'}
            </li>
          ) : null}
          {chats.hasNextPage ? (
            <li className="p-2 text-center">
              <Button
                variant="ghost"
                size="sm"
                disabled={chats.isFetchingNextPage}
                onClick={() => void chats.fetchNextPage()}
              >
                {chats.isFetchingNextPage ? <Loader2 className="animate-spin" /> : null}
                Load more chats
              </Button>
            </li>
          ) : null}
        </ul>
      )}
    </div>
  );
}

function VoiceMessage({ conversationId, message }: { conversationId: string; message: ChatMessage }) {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  if (url)
    return <audio controls autoPlay src={url} className="h-10 w-64 max-w-full" aria-label="Voice message" />;
  return (
    <button
      type="button"
      disabled={loading}
      onClick={() => {
        setLoading(true);
        adminChatFileUrl(conversationId, message.id)
          .then((signed) => setUrl(signed.url))
          .catch(toastError)
          .finally(() => setLoading(false));
      }}
      className="flex items-center gap-2 rounded-lg bg-muted px-2 py-1.5 text-left text-foreground"
    >
      {loading ? <Loader2 className="size-4 shrink-0 animate-spin" /> : <Play className="size-4 shrink-0" />}
      <Mic className="size-4 shrink-0" />
      <span>Voice message</span>
    </button>
  );
}

function MeetingCard({ meeting }: { meeting: NonNullable<ChatMessage['meeting']> }) {
  const cancelled = meeting.status === 'cancelled';
  return (
    <div className="flex items-center gap-2 rounded-lg bg-muted px-2.5 py-2 text-foreground">
      <Video className="size-4 shrink-0 text-primary" />
      <div className="min-w-0">
        <div className="text-xs font-semibold">Video consultation</div>
        <div className={cn('text-xs text-muted-foreground', cancelled && 'line-through')}>
          {formatDateTime(meeting.startsAt)}
        </div>
      </div>
      {cancelled ? (
        <span className="ml-auto rounded-full bg-destructive-soft px-2 py-0.5 text-[10px] font-semibold text-destructive-soft-foreground">
          Cancelled
        </span>
      ) : null}
    </div>
  );
}

function authorKey(message: ChatMessage) {
  if (message.mine) return 'me';
  if (message.fromAdmin) return 'admin';
  return message.sender;
}

function Bubble({
  conversationId,
  message,
  showName,
  doctorName,
  patientName,
  onReply,
}: {
  conversationId: string;
  message: ChatMessage;
  showName: boolean;
  doctorName: string;
  patientName: string;
  onReply: (message: ChatMessage) => void;
}) {
  const fromDoctor = message.sender === 'doctor';
  const FileIcon = message.file?.type.startsWith('image/') ? FileImage : FileText;
  const author = message.mine
    ? 'You'
    : message.fromAdmin
      ? 'Super Admin'
      : fromDoctor
        ? doctorName
        : patientName;
  const replyButton = message.deleted ? null : (
    <button
      type="button"
      aria-label="Reply"
      title="Reply"
      onClick={() => onReply(message)}
      className="rounded-full p-1.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:bg-muted focus-visible:opacity-100"
    >
      <Reply className="size-4" />
    </button>
  );
  return (
    <div className={cn('group flex flex-col', fromDoctor ? 'items-end' : 'items-start')}>
      {showName ? (
        <span className="mb-1 flex items-center gap-1 px-1 text-[11px] font-medium text-muted-foreground">
          {message.fromAdmin ? <ShieldCheck className="size-3 text-primary" /> : null}
          {author}
          {message.fromAdmin ? <span className="font-normal">· as {doctorName}</span> : null}
        </span>
      ) : null}
      <div className={cn('flex max-w-full items-center gap-1', fromDoctor ? 'flex-row' : 'flex-row-reverse')}>
        {replyButton}
        <div
          onDoubleClick={() => (message.deleted ? undefined : onReply(message))}
          className={cn(
            'max-w-[min(78%,36rem)] space-y-1.5 rounded-2xl px-3 py-2 text-sm shadow-xs',
            fromDoctor ? 'rounded-tr-sm bg-primary text-primary-foreground' : 'rounded-tl-sm border bg-card',
            message.deleted && 'italic opacity-80',
          )}
        >
          {message.deleted ? (
            <span className="flex items-center gap-1.5">
              <Ban className="size-3.5 shrink-0" />
              This message was deleted
            </span>
          ) : (
            <>
              {message.replyTo ? (
                <div
                  className={cn(
                    'rounded-md border-l-4 px-2 py-1 text-xs',
                    fromDoctor
                      ? 'border-primary-foreground/70 bg-primary-foreground/15'
                      : 'border-primary bg-muted',
                  )}
                >
                  <div className="font-semibold">
                    {message.replyTo.sender === 'doctor' ? doctorName : patientName}
                  </div>
                  <div className="line-clamp-2 opacity-80">
                    {message.replyTo.deleted
                      ? 'This message was deleted'
                      : message.replyTo.body ||
                        (message.replyTo.file?.type.startsWith('audio/')
                          ? 'Voice message'
                          : (message.replyTo.file?.name ?? 'Message'))}
                  </div>
                </div>
              ) : null}
              {message.kind === 'meeting' && message.meeting ? (
                <MeetingCard meeting={message.meeting} />
              ) : null}
              {message.kind === 'record_upload' ? (
                <div className="flex items-center gap-1.5 text-xs font-medium opacity-90">
                  <FolderUp className="size-3.5" />
                  Uploaded medical records
                </div>
              ) : null}
              {message.planId ? (
                <div className="flex items-center gap-1.5 text-xs font-medium opacity-90">
                  <ClipboardList className="size-3.5" />
                  Plan of treatment
                </div>
              ) : null}
              {message.file?.type.startsWith('audio/') ? (
                <VoiceMessage conversationId={conversationId} message={message} />
              ) : message.file ? (
                <button
                  type="button"
                  onClick={() => void openSignedUrl(() => adminChatFileUrl(conversationId, message.id))}
                  className={cn(
                    'flex items-center gap-2 rounded-lg px-2 py-1.5 text-left',
                    fromDoctor ? 'bg-primary-foreground/15' : 'bg-muted',
                  )}
                >
                  <FileIcon className="size-4 shrink-0" />
                  <span className="truncate underline-offset-2 hover:underline">{message.file.name}</span>
                </button>
              ) : null}
              {message.body ? <p className="break-words whitespace-pre-wrap">{message.body}</p> : null}
            </>
          )}
          <div
            className={cn(
              'text-right text-[11px] not-italic',
              fromDoctor ? 'text-primary-foreground/75' : 'text-muted-foreground',
            )}
          >
            {time(message.createdAt)}
          </div>
        </div>
      </div>
    </div>
  );
}

const ACCEPT = 'application/pdf,image/jpeg,image/png,image/webp';
const MAX_BYTES = 10 * 1024 * 1024;

function clock(total: number) {
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function quoteText(message: ChatMessage) {
  return (
    message.body?.trim() ||
    (message.file?.type.startsWith('audio/') ? 'Voice message' : (message.file?.name ?? 'Message'))
  );
}

function Composer({
  chat,
  replyTo,
  onClearReply,
}: {
  chat: AdminChatConversation;
  replyTo: ChatMessage | null;
  onClearReply: () => void;
}) {
  const [sendReply, send] = useSendAdminChatReplyMutation();
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const voice = useVoiceRecorder();
  const canRecord = voiceSupported();

  useEffect(() => {
    if (replyTo) composer.current?.focus();
  }, [replyTo]);

  const submit = () => {
    if (send.isLoading || (!text.trim() && !file)) return;
    sendReply({ conversationId: chat.id, body: text, file, replyToId: replyTo?.id ?? null })
      .unwrap()
      .then(() => {
        setText('');
        setFile(null);
        onClearReply();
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
      conversationId: chat.id,
      body: '',
      file: recorded.file,
      durationMs: recorded.durationMs,
      replyToId: replyTo?.id ?? null,
    })
      .unwrap()
      .then(onClearReply)
      .catch(toastError);
  }, [voice, sendReply, chat.id, replyTo, onClearReply]);

  useEffect(() => {
    if (voice.recording && voice.seconds >= MAX_VOICE_SECONDS) void sendVoice();
  }, [voice.recording, voice.seconds, sendVoice]);

  return (
    <div className="space-y-2 border-t p-3">
      {replyTo ? (
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1 rounded-md border-l-4 border-primary bg-muted px-2 py-1 text-xs">
            <div className="font-semibold">
              {replyTo.mine ? 'You' : replyTo.sender === 'doctor' ? chat.doctor.name : chat.patient.name}
            </div>
            <div className="line-clamp-1 text-muted-foreground">{quoteText(replyTo)}</div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            aria-label="Cancel the reply"
            onClick={onClearReply}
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
            placeholder={`Reply as ${chat.doctor.name}…`}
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
      <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <ShieldCheck className="size-3.5 shrink-0" />
        The patient sees your reply from {chat.doctor.name} and gets a notification. The doctor sees it marked
        Super Admin.
      </p>
    </div>
  );
}

function Thread({ chat, onBack }: { chat: AdminChatConversation; onBack: () => void }) {
  const thread = useGetAdminChatThreadInfiniteQuery(chat.id);
  const bottom = useRef<HTMLDivElement>(null);
  const pages = thread.data?.pages ?? [];
  const messages = [...pages].reverse().flatMap((p) => p.items);
  const lastId = messages.at(-1)?.id;

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' });
  }, [lastId]);

  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);

  let lastDay = '';
  let lastSender = '';
  return (
    <div className="flex min-h-0 flex-col">
      <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3">
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Back to chats" onClick={onBack}>
          <ArrowLeft />
        </Button>
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={chat.patient.name} />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate font-semibold">{chat.patient.name}</span>
              <PatientId no={chat.patient.patientNo} className="text-xs" />
            </div>
            <div className="text-xs text-muted-foreground">{chat.patient.phone}</div>
          </div>
        </div>
        <ArrowLeftRight className="hidden size-4 shrink-0 text-muted-foreground sm:block" />
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={chat.doctor.name} tone="doctor" />
          <div className="min-w-0">
            <div className="truncate font-semibold">{chat.doctor.name}</div>
            <div className="text-xs text-muted-foreground">{chat.doctor.branchName ?? 'Doctor'}</div>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to={`/patients/${chat.patient.id}`}>
              <UserRound />
              Patient profile
            </Link>
          </Button>
        </div>
      </div>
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
        {thread.isError ? (
          <ErrorState error={thread.error} onRetry={() => void thread.refetch()} />
        ) : thread.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-12 w-1/2" />
            <Skeleton className="ml-auto h-12 w-1/2" />
            <Skeleton className="h-12 w-2/5" />
          </div>
        ) : (
          messages.map((m) => {
            const day = formatDate(m.createdAt);
            const divider = day !== lastDay;
            const showName = divider || authorKey(m) !== lastSender;
            lastDay = day;
            lastSender = authorKey(m);
            return (
              <div key={m.id} className="space-y-2">
                {divider ? (
                  <div className="py-1 text-center">
                    <span className="rounded-full bg-card px-2.5 py-0.5 text-[11px] text-muted-foreground shadow-xs">
                      {day}
                    </span>
                  </div>
                ) : null}
                <Bubble
                  conversationId={chat.id}
                  message={m}
                  showName={showName}
                  doctorName={chat.doctor.name}
                  patientName={chat.patient.name}
                  onReply={setReplyTo}
                />
              </div>
            );
          })
        )}
        <div ref={bottom} />
      </div>
      <Composer chat={chat} replyTo={replyTo} onClearReply={() => setReplyTo(null)} />
    </div>
  );
}

export function AllChatsPage() {
  const { isSuperAdmin } = useAuth();
  const overview = useGetAdminChatOverviewQuery(undefined, { skip: !isSuperAdmin });
  const [active, setActive] = useState<AdminChatConversation | null>(null);

  if (!isSuperAdmin) {
    return (
      <EmptyState
        icon={MessagesSquare}
        title="For the Super Admin only"
        description="Only the Super Admin can read every patient chat."
      />
    );
  }

  const stats = overview.data;
  return (
    <div className="space-y-4">
      <PageHeader
        title="Patient Chats"
        description="Every conversation between patients and their doctors in the mobile app, across all branches. Your replies reach the patient from their doctor."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={MessagesSquare}
          label="Chats"
          value={stats ? formatCount(stats.conversations) : <Skeleton className="h-7 w-16" />}
        />
        <StatCard
          icon={Users}
          label="Patients"
          value={stats ? formatCount(stats.patients) : <Skeleton className="h-7 w-16" />}
        />
        <StatCard
          icon={Stethoscope}
          label="Doctors"
          value={stats ? formatCount(stats.doctors.length) : <Skeleton className="h-7 w-16" />}
        />
        <StatCard
          icon={Clock}
          label="Awaiting doctor reply"
          value={stats ? formatCount(stats.awaitingReply) : <Skeleton className="h-7 w-16" />}
          hint="The patient sent the last message"
          tone={stats && stats.awaitingReply > 0 ? 'warning' : undefined}
        />
      </div>
      <div className="grid h-[calc(100vh-20rem)] min-h-[32rem] overflow-hidden rounded-xl border bg-card shadow-xs lg:grid-cols-[23rem_minmax(0,1fr)]">
        <ChatList
          activeId={active?.id ?? null}
          onOpen={setActive}
          className={active ? 'hidden lg:flex' : 'flex'}
        />
        {active ? (
          <Thread key={active.id} chat={active} onBack={() => setActive(null)} />
        ) : (
          <div className="hidden flex-col items-center justify-center gap-2 p-6 text-center lg:flex">
            <span className="flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary">
              <MessagesSquare className="size-6" />
            </span>
            <div className="font-medium">Choose a chat</div>
            <p className="max-w-xs text-sm text-muted-foreground">
              Pick a patient on the left to read their conversation with the doctor.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
