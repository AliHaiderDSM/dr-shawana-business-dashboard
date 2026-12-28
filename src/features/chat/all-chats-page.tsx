import {
  ArrowLeft,
  ArrowLeftRight,
  Ban,
  ClipboardList,
  Clock,
  Eye,
  FileImage,
  FileText,
  FolderUp,
  Loader2,
  Lock,
  MessagesSquare,
  Mic,
  Play,
  Search,
  Stethoscope,
  UserRound,
  Users,
  Video,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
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
import { toastError } from '@/lib/api/errors';
import { useAuth } from '@/lib/auth/auth-context';
import { formatCount, formatDate, formatDateTime, initials } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  adminChatFileUrl,
  useGetAdminChatOverviewQuery,
  useGetAdminChatsInfiniteQuery,
  useGetAdminChatThreadInfiniteQuery,
  type AdminChatConversation,
  type AdminChatListArg,
  type ChatMessage,
} from '@redux/features/chat';

type Status = AdminChatListArg['status'];

const STATUSES: { value: Status; label: string }[] = [
  { value: 'all', label: 'All chats' },
  { value: 'awaiting_reply', label: 'Awaiting reply' },
];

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
  const [status, setStatus] = useState<Status>('all');
  const term = useDebounced(search.trim());
  const chats = useGetAdminChatsInfiniteQuery({
    status,
    ...(term ? { search: term } : {}),
    ...(doctorId ? { doctorId } : {}),
  });
  const pages = chats.data?.pages ?? [];
  const items = pages.flatMap((p) => p.items);
  const total = pages[0]?.total ?? 0;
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
          {STATUSES.map((s) => (
            <button
              key={s.value}
              type="button"
              onClick={() => setStatus(s.value)}
              className={cn(
                'rounded-md px-2 py-1.5 text-xs font-medium transition-colors',
                status === s.value
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
        <div className="text-xs text-muted-foreground">
          {chats.isLoading ? 'Loading chats…' : `${formatCount(total)} ${total === 1 ? 'chat' : 'chats'}`}
        </div>
      </div>
      {chats.isError ? (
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
              {term || doctorId || status !== 'all'
                ? 'No chat matches these filters'
                : 'No patient chats yet'}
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

function Bubble({
  conversationId,
  message,
  showName,
  doctorName,
  patientName,
}: {
  conversationId: string;
  message: ChatMessage;
  showName: boolean;
  doctorName: string;
  patientName: string;
}) {
  const fromDoctor = message.sender === 'doctor';
  const FileIcon = message.file?.type.startsWith('image/') ? FileImage : FileText;
  return (
    <div className={cn('flex flex-col', fromDoctor ? 'items-end' : 'items-start')}>
      {showName ? (
        <span className="mb-1 px-1 text-[11px] font-medium text-muted-foreground">
          {fromDoctor ? doctorName : patientName}
        </span>
      ) : null}
      <div
        className={cn(
          'max-w-[78%] space-y-1.5 rounded-2xl px-3 py-2 text-sm shadow-xs',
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
            {message.kind === 'meeting' && message.meeting ? <MeetingCard meeting={message.meeting} /> : null}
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
          <span className="hidden items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground md:flex">
            <Eye className="size-3.5" />
            Read only
          </span>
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
            const showName = divider || m.sender !== lastSender;
            lastDay = day;
            lastSender = m.sender;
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
                />
              </div>
            );
          })
        )}
        <div ref={bottom} />
      </div>
      <div className="flex items-center gap-2 border-t px-4 py-3 text-xs text-muted-foreground">
        <Lock className="size-3.5 shrink-0" />
        You are viewing this chat as Super Admin. Only {chat.doctor.name} can reply, from their Patient
        Messages. Opening a chat is recorded in the audit log.
      </div>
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
        description="Every conversation between patients and their doctors in the mobile app, across all branches. Read only."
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
