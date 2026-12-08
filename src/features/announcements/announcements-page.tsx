import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import { Megaphone, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { DataTable } from '@/components/shared/data-table';
import { ImageUpload } from '@/components/shared/file-upload';
import { FieldRow, SelectField, SwitchField, TextareaField, TextField } from '@/components/shared/form-fields';
import { FormSheet } from '@/components/shared/form-sheet';
import { PageHeader } from '@/components/shared/page-header';
import { RowActions } from '@/components/shared/row-actions';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { applyServerErrors, toastError } from '@/lib/api/errors';
import { useAuth } from '@/lib/auth/auth-context';
import { formatDate } from '@/lib/format';
import { optionalText, requiredText } from '@/lib/validation';
import {
  useListAnnouncementsQuery,
  useRemoveAnnouncementMutation,
  useSaveAnnouncementMutation,
  useUploadAnnouncementImageMutation,
  type Announcement,
} from '@redux/features/announcements';

const AUDIENCE_OPTIONS = [
  { value: 'both', label: 'Both apps' },
  { value: 'patient', label: 'Patient app' },
  { value: 'doctor', label: 'Doctor app' },
];

const AUDIENCE_LABELS: Record<Announcement['audience'], string> = {
  both: 'Both apps',
  patient: 'Patient app',
  doctor: 'Doctor app',
};

const schema = z
  .object({
    title: requiredText(200, 'Title'),
    body: requiredText(2000, 'Message'),
    audience: z.enum(['patient', 'doctor', 'both']),
    ctaLabel: optionalText(100),
    ctaUrl: optionalText(2000),
    sortOrder: z.coerce.number().int().min(0).max(9999),
    showCount: z.coerce.number().int().min(1).max(20),
    isActive: z.boolean(),
  })
  .refine((v) => !v.ctaUrl || /^https?:\/\//i.test(v.ctaUrl), {
    path: ['ctaUrl'],
    message: 'Enter a full URL starting with http:// or https://',
  });

type Values = z.input<typeof schema>;

function AnnouncementSheet({
  open,
  onOpenChange,
  announcement,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  announcement: Announcement | null;
}) {
  const [save, saveState] = useSaveAnnouncementMutation();
  const [upload, uploadState] = useUploadAnnouncementImageMutation();
  const [pendingImage, setPendingImage] = useState<File | null>(null);

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    values: {
      title: announcement?.title ?? '',
      body: announcement?.body ?? '',
      audience: announcement?.audience ?? 'both',
      ctaLabel: announcement?.ctaLabel ?? '',
      ctaUrl: announcement?.ctaUrl ?? '',
      sortOrder: announcement?.sortOrder ?? 0,
      showCount: announcement?.showCount ?? 1,
      isActive: announcement?.isActive ?? true,
    },
  });

  const submit = form.handleSubmit((values) => {
    const body = {
      title: values.title,
      body: values.body,
      audience: values.audience,
      ctaLabel: values.ctaLabel || null,
      ctaUrl: values.ctaUrl || null,
      sortOrder: Number(values.sortOrder),
      showCount: Number(values.showCount),
      isActive: values.isActive,
    };
    void save({ id: announcement?.id, body })
      .unwrap()
      .then(async ({ data }) => {
        if (!announcement && pendingImage)
          await upload({ id: data.id, file: pendingImage }).unwrap().catch(toastError);
        toast.success(announcement ? 'Announcement updated' : 'Announcement created');
        setPendingImage(null);
        onOpenChange(false);
      })
      .catch((error) => applyServerErrors(form, error));
  });

  return (
    <Form {...form}>
      <FormSheet
        open={open}
        onOpenChange={onOpenChange}
        title={announcement ? 'Edit announcement' : 'New announcement'}
        description="Shown as a popup in the patient and doctor apps until the person dismisses it."
        onSubmit={submit}
        submitting={saveState.isLoading || uploadState.isLoading}
        submitLabel={announcement ? 'Save changes' : 'Create announcement'}
      >
        <TextField
          control={form.control}
          name="title"
          label="Title"
          placeholder="New medicine available"
          required
        />
        <TextareaField
          control={form.control}
          name="body"
          label="Message"
          placeholder="Write the announcement text patients or doctors will read."
          rows={4}
          required
        />
        <SelectField
          control={form.control}
          name="audience"
          label="Show in"
          options={AUDIENCE_OPTIONS}
          required
        />
        <FieldRow>
          <TextField
            control={form.control}
            name="ctaLabel"
            label="Button text"
            placeholder="Learn more"
          />
          <TextField
            control={form.control}
            name="ctaUrl"
            label="Button link (optional)"
            placeholder="Leave empty to just close the popup"
          />
        </FieldRow>
        <FieldRow>
          <TextField control={form.control} name="sortOrder" label="Priority" placeholder="0" />
          <TextField
            control={form.control}
            name="showCount"
            label="Show times"
            placeholder="1"
          />
        </FieldRow>
        <SwitchField
          control={form.control}
          name="isActive"
          label="Active"
          description="Turn off to hide without deleting."
        />
        {announcement ? (
          <ImageUpload
            value={announcement.imageUrl}
            onUpload={(file) => upload({ id: announcement.id, file }).unwrap()}
          />
        ) : (
          <ImageUpload value={null} onUpload={async (file) => setPendingImage(file)} />
        )}
      </FormSheet>
    </Form>
  );
}

export function AnnouncementsPage() {
  const { can } = useAuth();
  const query = useListAnnouncementsQuery();
  const [remove] = useRemoveAnnouncementMutation();
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [open, setOpen] = useState(false);
  const [removing, setRemoving] = useState<Announcement | null>(null);

  const openSheet = (announcement: Announcement | null) => {
    setEditing(announcement);
    setOpen(true);
  };

  const columns: ColumnDef<Announcement, unknown>[] = [
    {
      id: 'title',
      header: 'Title',
      accessorKey: 'title',
      meta: { hideable: false },
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          {row.original.imageUrl ? (
            <img src={row.original.imageUrl} alt="" className="size-10 rounded-md object-cover" />
          ) : (
            <span className="flex size-10 items-center justify-center rounded-md bg-muted text-muted-foreground">
              <Megaphone className="size-4" />
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate font-medium">{row.original.title}</p>
            <p className="truncate text-sm text-muted-foreground">{row.original.body}</p>
          </div>
        </div>
      ),
    },
    {
      id: 'audience',
      header: 'Shown in',
      cell: ({ row }) => AUDIENCE_LABELS[row.original.audience],
    },
    {
      id: 'isActive',
      header: 'Status',
      cell: ({ row }) => (
        <StatusBadge tone={row.original.isActive ? 'success' : 'neutral'}>
          {row.original.isActive ? 'Active' : 'Hidden'}
        </StatusBadge>
      ),
    },
    {
      id: 'sortOrder',
      header: 'Priority',
      meta: { align: 'right', className: 'tabular-nums' },
      cell: ({ row }) => row.original.sortOrder,
    },
    {
      id: 'createdAt',
      header: 'Created',
      cell: ({ row }) => (
        <span className="text-muted-foreground">{formatDate(row.original.createdAt)}</span>
      ),
    },
    {
      id: 'actions',
      header: '',
      meta: { align: 'right', hideable: false },
      cell: ({ row }) => (
        <RowActions
          actions={[
            {
              label: 'Edit',
              icon: Pencil,
              hidden: !can('announcements.update'),
              onSelect: () => openSheet(row.original),
            },
            {
              label: 'Delete',
              icon: Trash2,
              destructive: true,
              hidden: !can('announcements.delete'),
              onSelect: () => setRemoving(row.original),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Announcements"
        description="Marketing popups shown in the patient and doctor apps."
        actions={
          can('announcements.create') ? (
            <Button onClick={() => openSheet(null)}>
              <Plus />
              New announcement
            </Button>
          ) : null
        }
      />
      <DataTable
        columns={columns}
        data={query.data}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        searchable={false}
        exportFileName="announcements"
        emptyTitle="No announcements yet"
        emptyDescription="Create a popup to show in the patient or doctor app."
        emptyAction={
          can('announcements.create') ? (
            <Button size="sm" onClick={() => openSheet(null)}>
              <Megaphone />
              Create announcement
            </Button>
          ) : null
        }
      />
      <AnnouncementSheet open={open} onOpenChange={setOpen} announcement={editing} />
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Delete ${removing?.title ?? 'announcement'}?`}
        description="It will stop showing in the apps."
        confirmLabel="Delete"
        destructive
        onConfirm={() =>
          removing
            ? remove(removing.id)
                .unwrap()
                .then(() => toast.success('Announcement deleted'))
                .catch(toastError)
            : undefined
        }
      />
    </>
  );
}
