import { Check, Loader2, Plus, Tag, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { EmptyState } from '@/components/shared/empty-state';
import { Panel } from '@/components/shared/panel';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  useAssignAppointmentTagMutation,
  useListAppointmentTagsQuery,
  useRemoveAppointmentFromTagMutation,
  type AppointmentTag,
} from '@redux/features/appointment-tags';
import { toastError } from '@/lib/api/errors';
import { useAuth } from '@/lib/auth/auth-context';
import { cn } from '@/lib/utils';

export function TagsPanel({ appointmentId }: { appointmentId: string }) {
  const { can } = useAuth();
  const canEdit = can('appointmentTags.create');
  const canRemove = can('appointmentTags.update');
  const tags = useListAppointmentTagsQuery({ appointmentId });
  const [assign, assigning] = useAssignAppointmentTagMutation();
  const [unlink, unlinking] = useRemoveAppointmentFromTagMutation();
  const [name, setName] = useState('');

  const list = tags.data ?? [];
  const mine = list.filter((t) => t.hasAppointment);
  const busy = assigning.isLoading || unlinking.isLoading;

  const addByName = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    assign({ appointmentId, name: trimmed })
      .unwrap()
      .then(() => {
        setName('');
        toast.success(`Added to “${trimmed}”`);
      })
      .catch(toastError);
  };

  const toggle = (tag: AppointmentTag) => {
    if (tag.hasAppointment) {
      if (!canRemove) return;
      unlink({ id: tag.id, appointmentId })
        .unwrap()
        .then(() => toast.success(`Removed from “${tag.name}”`))
        .catch(toastError);
      return;
    }
    assign({ appointmentId, tagId: tag.id })
      .unwrap()
      .then(() => toast.success(`Added to “${tag.name}”`))
      .catch(toastError);
  };

  return (
    <div className="space-y-6">
      <Panel
        title="Tags"
        description="Group this appointment under a tag. Add it to an existing tag or type a new name."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="/appointment-tags">All tags</Link>
          </Button>
        }
      >
        {canEdit ? (
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              addByName(name);
            }}
          >
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="New or existing tag name"
              maxLength={100}
              className="max-w-xs"
            />
            <Button type="submit" disabled={!name.trim() || busy}>
              {assigning.isLoading ? <Loader2 className="animate-spin" /> : <Plus />}
              Add
            </Button>
          </form>
        ) : null}

        <div className="mt-4">
          <div className="mb-2 text-sm font-medium">This appointment's tags</div>
          {mine.length === 0 ? (
            <p className="text-sm text-muted-foreground">Not in any tag yet.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {mine.map((tag) => (
                <span
                  key={tag.id}
                  className="inline-flex items-center gap-1.5 rounded-full border bg-primary-soft px-3 py-1 text-sm text-primary-soft-foreground"
                >
                  <Tag className="size-3.5" />
                  {tag.name}
                  {canRemove ? (
                    <button
                      type="button"
                      aria-label={`Remove from ${tag.name}`}
                      disabled={busy}
                      onClick={() => toggle(tag)}
                      className="rounded-full p-0.5 hover:bg-background/60"
                    >
                      <X className="size-3.5" />
                    </button>
                  ) : null}
                </span>
              ))}
            </div>
          )}
        </div>
      </Panel>

      <Panel
        title="All tags in this branch"
        description="Tap a tag to add or remove this appointment. The number is how many appointments the tag holds."
      >
        {tags.isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : list.length === 0 ? (
          <EmptyState icon={Tag} title="No tags yet" description="Add this appointment to a tag above." />
        ) : (
          <div className="flex flex-wrap gap-2">
            {list.map((tag) => (
              <button
                key={tag.id}
                type="button"
                disabled={busy || (tag.hasAppointment ? !canRemove : !canEdit)}
                onClick={() => toggle(tag)}
                className={cn(
                  'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors',
                  tag.hasAppointment
                    ? 'bg-primary-soft text-primary-soft-foreground'
                    : 'hover:bg-muted',
                )}
              >
                {tag.hasAppointment ? <Check className="size-3.5" /> : <Tag className="size-3.5" />}
                <span>{tag.name}</span>
                <span className="tabular-nums text-muted-foreground">{tag.appointmentCount}</span>
              </button>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
