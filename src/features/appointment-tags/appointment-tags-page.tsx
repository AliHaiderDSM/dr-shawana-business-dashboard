import { Check, Loader2, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  useCreateAppointmentTagMutation,
  useListAppointmentTagsQuery,
  useRemoveAppointmentTagMutation,
  useUpdateAppointmentTagMutation,
  type AppointmentTag,
} from '@redux/features/appointment-tags';
import { toastError } from '@/lib/api/errors';
import { useAuth } from '@/lib/auth/auth-context';

const TAG_COLORS = [
  '#2563eb',
  '#16a34a',
  '#db2777',
  '#9333ea',
  '#ea580c',
  '#0d9488',
  '#ca8a04',
  '#dc2626',
  '#0891b2',
  '#4f46e5',
  '#65a30d',
  '#7c3aed',
  '#f59e0b',
  '#ec4899',
  '#14b8a6',
  '#64748b',
];

function NewTagDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [create, creating] = useCreateAppointmentTagMutation();
  const [name, setName] = useState('');
  const submit = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    create({ name: trimmed })
      .unwrap()
      .then(() => {
        toast.success('Tag created');
        setName('');
        onOpenChange(false);
      })
      .catch(toastError);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New tag</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <Input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Tag name"
            maxLength={100}
          />
          <DialogFooter className="mt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!name.trim() || creating.isLoading}>
              {creating.isLoading ? <Loader2 className="animate-spin" /> : <Plus />}
              Create
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ColorSwatches({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {TAG_COLORS.map((c) => {
        const on = c.toLowerCase() === value.toLowerCase();
        return (
          <button
            key={c}
            type="button"
            aria-label={`Colour ${c}`}
            aria-pressed={on}
            onClick={() => onChange(c)}
            className="flex size-7 items-center justify-center rounded-full ring-offset-2 ring-offset-background transition-[box-shadow] data-[on=true]:ring-2 data-[on=true]:ring-ring"
            data-on={on}
            style={{ backgroundColor: c }}
          >
            {on ? <Check className="size-4 text-white" /> : null}
          </button>
        );
      })}
    </div>
  );
}

function EditTagDialog({ tag, onClose }: { tag: AppointmentTag; onClose: () => void }) {
  const [update, updating] = useUpdateAppointmentTagMutation();
  const [name, setName] = useState(tag.name);
  const [color, setColor] = useState(tag.color);

  const submit = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    update({ id: tag.id, name: trimmed, color })
      .unwrap()
      .then(() => {
        toast.success('Tag updated');
        onClose();
      })
      .catch(toastError);
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit tag</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <Input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Tag name"
            maxLength={100}
          />
          <ColorSwatches value={color} onChange={setColor} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!name.trim() || updating.isLoading}>
              {updating.isLoading ? <Loader2 className="animate-spin" /> : null}
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AppointmentTagsPage() {
  const { can } = useAuth();
  const tags = useListAppointmentTagsQuery();
  const [remove] = useRemoveAppointmentTagMutation();
  const [creating, setCreating] = useState(false);
  const [toDelete, setToDelete] = useState<AppointmentTag | null>(null);
  const [toEdit, setToEdit] = useState<AppointmentTag | null>(null);
  const canEdit = can('appointmentTags.update');

  const list = tags.data ?? [];

  return (
    <>
      <PageHeader
        title="Appointment Tags"
        description="Group patients under tags. Doctors and branch admins add a patient to a tag from the consultation page."
        actions={
          can('appointmentTags.create') ? (
            <Button onClick={() => setCreating(true)}>
              <Plus />
              New tag
            </Button>
          ) : null
        }
      />

      {tags.isError ? (
        <ErrorState error={tags.error} onRetry={() => void tags.refetch()} />
      ) : tags.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : list.length === 0 ? (
        <div className="rounded-xl border bg-card shadow-xs">
          <EmptyState
            icon={Tags}
            title="No tags yet"
            description="Create a tag, then add patients to it from the consultation page."
          />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((tag) => (
            <div
              key={tag.id}
              className="group relative rounded-xl border bg-card p-5 shadow-xs transition-colors hover:border-primary"
            >
              <Link to={`/appointment-tags/${tag.id}`} className="block">
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden
                    className="inline-block size-3 shrink-0 rounded-full"
                    style={{ backgroundColor: tag.color }}
                  />
                  <span className="truncate font-medium">{tag.name}</span>
                </div>
                <div className="mt-2 text-sm text-muted-foreground tabular-nums">
                  {tag.patientCount} patient{tag.patientCount === 1 ? '' : 's'}
                </div>
              </Link>
              <div className="absolute right-3 top-3 flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                {canEdit ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Edit ${tag.name}`}
                    onClick={() => setToEdit(tag)}
                  >
                    <Pencil />
                  </Button>
                ) : null}
                {can('appointmentTags.delete') ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete ${tag.name}`}
                    onClick={() => setToDelete(tag)}
                  >
                    <Trash2 className="text-destructive" />
                  </Button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}

      <NewTagDialog open={creating} onOpenChange={setCreating} />
      {toEdit ? <EditTagDialog key={toEdit.id} tag={toEdit} onClose={() => setToEdit(null)} /> : null}
      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={`Delete “${toDelete?.name ?? ''}”?`}
        description="The tag and all its patient links will be removed. The patients themselves are not affected."
        confirmLabel="Delete tag"
        destructive
        onConfirm={() => {
          if (!toDelete) return;
          const name = toDelete.name;
          remove(toDelete.id)
            .unwrap()
            .then(() => toast.success(`Deleted “${name}”`))
            .catch(toastError);
          setToDelete(null);
        }}
      />
    </>
  );
}
