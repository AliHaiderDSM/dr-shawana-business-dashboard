import { ListChecks, Loader2, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { Panel } from '@/components/shared/panel';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  useAssignAppointmentTagMutation,
  useListAppointmentTagsQuery,
  useRemoveAppointmentFromTagMutation,
  type AppointmentTag,
} from '@redux/features/appointment-tags';
import { TAG_SUGGESTIONS } from '@/features/appointment-tags/suggestions';
import { toastError } from '@/lib/api/errors';
import { useAuth } from '@/lib/auth/auth-context';

function ColorDot({ color, className }: { color: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={className ?? 'inline-block size-3 shrink-0 rounded-full'}
      style={{ backgroundColor: color }}
    />
  );
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function ChooseListModal({
  appointmentId,
  tags,
  open,
  onOpenChange,
}: {
  appointmentId: string;
  tags: AppointmentTag[];
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const [assign, assigning] = useAssignAppointmentTagMutation();
  const [unlink, unlinking] = useRemoveAppointmentFromTagMutation();
  const [name, setName] = useState('');
  const busy = assigning.isLoading || unlinking.isLoading;
  const suggestions = TAG_SUGGESTIONS.filter((s) => !tags.some((t) => sameName(t.name, s.name)));

  const toggle = (tag: AppointmentTag) => {
    const run = tag.hasAppointment
      ? unlink({ id: tag.id, appointmentId }).unwrap()
      : assign({ appointmentId, tagId: tag.id }).unwrap();
    run.catch(toastError);
  };

  const addByName = (value: string, color?: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    assign({ appointmentId, name: trimmed, ...(color ? { color } : {}) })
      .unwrap()
      .then(() => setName(''))
      .catch(toastError);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-center">Choose list</DialogTitle>
        </DialogHeader>

        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            addByName(name);
          }}
        >
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Create a new list"
            maxLength={100}
          />
          <Button type="submit" variant="outline" disabled={!name.trim() || busy}>
            {assigning.isLoading ? <Loader2 className="animate-spin" /> : <Plus />}
            Create
          </Button>
        </form>

        {tags.length > 0 ? (
          <ul className="divide-y">
            {tags.map((tag) => (
              <li key={tag.id}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => toggle(tag)}
                  className="flex w-full items-center gap-3 py-2.5 text-left disabled:opacity-60"
                >
                  <ColorDot color={tag.color} />
                  <span className="flex-1 truncate text-sm">{tag.name}</span>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {tag.appointmentCount}
                  </span>
                  <Checkbox checked={Boolean(tag.hasAppointment)} className="pointer-events-none" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        {suggestions.length > 0 ? (
          <div>
            <div className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Suggestions
            </div>
            <ul className="divide-y">
              {suggestions.map((s) => (
                <li key={s.name}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => addByName(s.name, s.color)}
                    className="flex w-full items-center gap-3 py-2.5 text-left disabled:opacity-60"
                  >
                    <ColorDot color={s.color} />
                    <span className="flex-1 truncate text-sm">{s.name}</span>
                    <Checkbox checked={false} className="pointer-events-none" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <DialogFooter>
          <Button type="button" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function TagsPanel({ appointmentId }: { appointmentId: string }) {
  const { can } = useAuth();
  const canEdit = can('appointmentTags.create');
  const canRemove = can('appointmentTags.update');
  const tags = useListAppointmentTagsQuery({ appointmentId });
  const [unlink, unlinking] = useRemoveAppointmentFromTagMutation();
  const [choosing, setChoosing] = useState(false);

  const list = tags.data ?? [];
  const mine = list.filter((t) => t.hasAppointment);

  return (
    <Panel
      title="Tags"
      description="Group this appointment under a list. Pick an existing list or a suggestion, or create a new one."
      actions={
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link to="/appointment-tags">All tags</Link>
          </Button>
          {canEdit ? (
            <Button size="sm" onClick={() => setChoosing(true)}>
              <ListChecks />
              Choose list
            </Button>
          ) : null}
        </div>
      }
    >
      {mine.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Not in any list yet.{canEdit ? ' Tap “Choose list” to add it.' : ''}
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {mine.map((tag) => (
            <span
              key={tag.id}
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm"
            >
              <ColorDot color={tag.color} />
              {tag.name}
              {canRemove ? (
                <button
                  type="button"
                  aria-label={`Remove from ${tag.name}`}
                  disabled={unlinking.isLoading}
                  onClick={() =>
                    unlink({ id: tag.id, appointmentId })
                      .unwrap()
                      .then(() => toast.success(`Removed from “${tag.name}”`))
                      .catch(toastError)
                  }
                  className="rounded-full p-0.5 hover:bg-muted"
                >
                  <X className="size-3.5" />
                </button>
              ) : null}
            </span>
          ))}
        </div>
      )}

      {canEdit ? (
        <ChooseListModal
          appointmentId={appointmentId}
          tags={list}
          open={choosing}
          onOpenChange={setChoosing}
        />
      ) : null}
    </Panel>
  );
}
