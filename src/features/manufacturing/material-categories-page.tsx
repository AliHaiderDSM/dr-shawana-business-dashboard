import { EntryByCell } from './entry-by-cell';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import { FolderTree, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { DataTable } from '@/components/shared/data-table';
import { TextField } from '@/components/shared/form-fields';
import { FormSheet } from '@/components/shared/form-sheet';
import { PageHeader } from '@/components/shared/page-header';
import { RowActions } from '@/components/shared/row-actions';
import { serialColumn } from '@/components/shared/serial-column';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { useListState } from '@/hooks/use-list-state';
import { applyServerErrors, toastError } from '@/lib/api/errors';
import { useAuth } from '@/lib/auth/auth-context';
import { requiredText } from '@/lib/validation';
import { materialCategoriesApi, type MaterialCategory } from '@redux/features/manufacturing';

const schema = z.object({ name: requiredText(100, 'Name') });
type Values = z.input<typeof schema>;

function CategorySheet({
  category,
  open,
  onOpenChange,
}: {
  category: MaterialCategory | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [save, saveState] = materialCategoriesApi.useSave();
  const form = useForm<Values, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    values: { name: category?.name ?? '' },
  });

  const submit = form.handleSubmit(
    (body) =>
      void save({ id: category?.id, body })
        .unwrap()
        .then(() => {
          toast.success(category ? 'Category updated' : 'Category created');
          onOpenChange(false);
        })
        .catch((error) => applyServerErrors(form, error)),
  );

  return (
    <Form {...form}>
      <FormSheet
        open={open}
        onOpenChange={onOpenChange}
        title={category ? 'Edit material category' : 'New material category'}
        onSubmit={submit}
        submitting={saveState.isLoading}
        submitLabel={category ? 'Save changes' : 'Create category'}
      >
        <TextField control={form.control} name="name" label="Name" placeholder="Oils" required />
      </FormSheet>
    </Form>
  );
}

export function MaterialCategoriesPage() {
  const { can } = useAuth();
  const list = useListState({ defaultSort: '-createdAt' });
  const query = materialCategoriesApi.useList(list.query);
  const [remove] = materialCategoriesApi.useRemove();
  const [editing, setEditing] = useState<MaterialCategory | null>(null);
  const [open, setOpen] = useState(false);
  const [removing, setRemoving] = useState<MaterialCategory | null>(null);

  const openSheet = (category: MaterialCategory | null) => {
    setEditing(category);
    setOpen(true);
  };

  const columns: ColumnDef<MaterialCategory, unknown>[] = [
    serialColumn<MaterialCategory>({
      page: list.page,
      pageSize: list.pageSize,
      total: query.data?.meta?.total,
      newestFirst: true,
    }),
    {
      id: 'name',
      header: 'Category Name',
      accessorKey: 'name',
      meta: { sortKey: 'name', hideable: false },
      cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
    },
    {
      id: 'entryBy',
      header: 'Entry By',
      accessorFn: (r) => `${r.createdAt} ${r.createdByName ?? ''}`,
      meta: { sortKey: 'createdAt' },
      cell: ({ row }) => <EntryByCell at={row.original.createdAt} name={row.original.createdByName} />,
    },
    {
      id: 'actions',
      header: 'Action',
      meta: { align: 'right', hideable: false },
      cell: ({ row }) => (
        <RowActions
          actions={[
            {
              label: 'Edit',
              icon: Pencil,
              hidden: !can('materialCategories.update'),
              onSelect: () => openSheet(row.original),
            },
            {
              label: 'Delete',
              icon: Trash2,
              destructive: true,
              hidden: !can('materialCategories.delete'),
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
        title="Material categories"
        description="Groups for raw materials."
        actions={
          can('materialCategories.create') ? (
            <Button onClick={() => openSheet(null)}>
              <Plus />
              New category
            </Button>
          ) : null
        }
      />
      <DataTable
        columns={columns}
        data={query.data?.data}
        meta={query.data?.meta}
        list={list}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        searchPlaceholder="Search categories"
        exportFileName="material-categories"
        onRowClick={can('materialCategories.update') ? openSheet : undefined}
        emptyTitle="No material categories yet"
        emptyAction={
          can('materialCategories.create') ? (
            <Button size="sm" onClick={() => openSheet(null)}>
              <FolderTree />
              Add category
            </Button>
          ) : null
        }
      />
      <CategorySheet category={editing} open={open} onOpenChange={setOpen} />
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Delete ${removing?.name ?? 'category'}?`}
        description="This is refused while materials still use the category."
        confirmLabel="Delete"
        destructive
        onConfirm={() =>
          removing
            ? remove(removing.id)
                .unwrap()
                .then(() => toast.success('Category deleted'))
                .catch(toastError)
            : undefined
        }
      />
    </>
  );
}
