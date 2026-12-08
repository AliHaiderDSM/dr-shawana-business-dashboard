import { Loader2, Plus, Tags, Trash2 } from 'lucide-react';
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
  type AppointmentTag,
} from '@redux/features/appointment-tags';
import { toastError } from '@/lib/api/errors';
import { useAuth } from '@/lib/auth/auth-context';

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

export function AppointmentTagsPage() {
  const { can } = useAuth();
  const tags = useListAppointmentTagsQuery();
  const [remove] = useRemoveAppointmentTagMutation();
  const [creating, setCreating] = useState(false);
  const [toDelete, setToDelete] = useState<AppointmentTag | null>(null);

  const list = tags.data ?? [];

  return (
    <>
      <PageHeader
        title="Appointment Tags"
        description="Group appointments under tags. Doctors and branch admins add appointments to a tag from the consultation page."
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
            description="Create a tag, then add appointments to it from the consultation page."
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
                  {tag.appointmentCount} appointment{tag.appointmentCount === 1 ? '' : 's'}
                </div>
              </Link>
              {can('appointmentTags.delete') ? (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete ${tag.name}`}
                  className="absolute right-3 top-3 opacity-0 transition-opacity group-hover:opacity-100"
                  onClick={() => setToDelete(tag)}
                >
                  <Trash2 className="text-destructive" />
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      )}

      <NewTagDialog open={creating} onOpenChange={setCreating} />
      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={`Delete “${toDelete?.name ?? ''}”?`}
        description="The tag and all its appointment links will be removed. The appointments themselves are not affected."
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
