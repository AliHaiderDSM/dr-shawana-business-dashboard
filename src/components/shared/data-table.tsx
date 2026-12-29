import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type VisibilityState,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ChevronsUpDown, Download, Search, Settings2, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { PageNumbers } from '@/components/shared/page-numbers';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { ListState } from '@/hooks/use-list-state';
import type { PageMeta } from '@/lib/api/types';
import { formatCount } from '@/lib/format';
import { cn } from '@/lib/utils';
import { downloadXlsx, type CellValue } from '@/lib/xlsx';
import { EmptyState } from './empty-state';
import { ErrorState } from './error-state';

export interface ColumnMeta {
  sortKey?: string;
  align?: 'left' | 'right' | 'center';
  className?: string;
  exportValue?: (row: unknown) => string | number | null | undefined;
  hideable?: boolean;
  exportOnly?: boolean;
}

const isExportOnly = (meta: unknown) => Boolean((meta as ColumnMeta | undefined)?.exportOnly);

interface DataTableProps<T> {
  columns: ColumnDef<T, unknown>[];
  data: T[] | undefined;
  meta?: PageMeta;
  list?: ListState;
  isLoading?: boolean;
  isFetching?: boolean;
  error?: unknown;
  onRetry?: () => void;
  searchPlaceholder?: string;
  toolbar?: ReactNode;
  quickFilters?: ReactNode;
  actions?: ReactNode;
  emptyTitle?: ReactNode;
  emptyDescription?: ReactNode;
  emptyAction?: ReactNode;
  exportFileName?: string;
  onExport?: () => void;
  exportRows?: (row: T, own: Record<string, CellValue>) => Record<string, CellValue>[];
  columnsMenu?: boolean;
  onRowClick?: (row: T) => void;
  getRowId?: (row: T) => string;
  rowClassName?: (row: T) => string | undefined;
  footer?: ReactNode;
  totalsRow?: Partial<Record<string, ReactNode>>;
  dense?: boolean;
  clientPagination?: boolean;
  pageSizes?: number[];
  pinnedRow?: (row: T) => boolean;
  searchable?: boolean;
  inlineToolbar?: boolean;
}

const PAGE_SIZES = [10, 20, 50, 100];

function exportCell(value: unknown): CellValue {
  if (value === null || value === undefined) return null;
  return typeof value === 'number' ? value : String(value);
}

export function DataTable<T>({
  columns,
  data,
  meta,
  list,
  isLoading,
  isFetching,
  error,
  onRetry,
  searchPlaceholder = 'Search…',
  toolbar,
  quickFilters,
  actions,
  emptyTitle = 'Nothing here yet',
  emptyDescription,
  emptyAction,
  exportFileName,
  onExport,
  exportRows,
  columnsMenu,
  onRowClick,
  getRowId,
  rowClassName,
  footer,
  totalsRow,
  dense,
  clientPagination,
  pageSizes = PAGE_SIZES,
  pinnedRow,
  searchable = true,
  inlineToolbar,
}: DataTableProps<T>) {
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});

  const pinned = clientPagination && pinnedRow && data ? data.filter(pinnedRow) : [];
  const pageable = pinned.length && data && pinnedRow ? data.filter((row) => !pinnedRow(row)) : data;
  const clientTotalPages =
    clientPagination && list && pageable ? Math.max(1, Math.ceil(pageable.length / list.pageSize)) : 1;
  const clientMeta =
    clientPagination && list && pageable
      ? {
          page: Math.min(list.page, clientTotalPages),
          pageSize: list.pageSize,
          total: pageable.length,
          totalPages: clientTotalPages,
        }
      : undefined;
  const effectiveMeta = clientMeta ?? meta;
  const pageData =
    clientMeta && pageable
      ? [
          ...pageable.slice(
            (clientMeta.page - 1) * clientMeta.pageSize,
            clientMeta.page * clientMeta.pageSize,
          ),
          ...pinned,
        ]
      : data;

  const table = useReactTable({
    data: pageData ?? [],
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualSorting: true,
    state: {
      columnVisibility: {
        ...columnVisibility,
        ...Object.fromEntries(columns.filter((c) => c.id && isExportOnly(c.meta)).map((c) => [c.id, false])),
      },
    },
    onColumnVisibilityChange: setColumnVisibility,
    getRowId: getRowId ? (row) => getRowId(row) : undefined,
  });

  const hideable = table
    .getAllLeafColumns()
    .filter(
      (c) =>
        (c.columnDef.meta as ColumnMeta | undefined)?.hideable !== false &&
        !isExportOnly(c.columnDef.meta) &&
        c.id !== 'actions',
    );

  function exportExcel() {
    const visible = table
      .getAllLeafColumns()
      .filter(
        (c) => (c.getIsVisible() || isExportOnly(c.columnDef.meta)) && c.id !== 'actions' && c.id !== 'pick',
      );
    const header = visible.map((c) => (typeof c.columnDef.header === 'string' ? c.columnDef.header : c.id));
    const rows = table.getRowModel().rows.flatMap((row) => {
      const own = Object.fromEntries(
        visible.map((c) => {
          const exportValue = (c.columnDef.meta as ColumnMeta | undefined)?.exportValue;
          return [c.id, exportCell(exportValue ? exportValue(row.original) : row.getValue(c.id))];
        }),
      );
      const out = exportRows ? exportRows(row.original, own) : [own];
      return out.map((cells) => visible.map((c) => cells[c.id] ?? null));
    });
    downloadXlsx([header, ...rows], exportFileName ?? 'export');
  }

  function toggleSort(sortKey: string) {
    if (!list) return;
    if (list.sort === sortKey) list.setSort(`-${sortKey}`);
    else if (list.sort === `-${sortKey}`) list.setSort(undefined);
    else list.setSort(sortKey);
  }

  const rows = table.getRowModel().rows;
  const colCount = table.getVisibleLeafColumns().length;
  const from =
    effectiveMeta && effectiveMeta.total > 0 ? (effectiveMeta.page - 1) * effectiveMeta.pageSize + 1 : 0;
  const to = effectiveMeta ? Math.min(effectiveMeta.page * effectiveMeta.pageSize, effectiveMeta.total) : 0;
  const hasFilters = list && (Object.keys(list.filters).length > 0 || list.search);

  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-xs print:overflow-visible print:shadow-none">
      {list || toolbar || quickFilters || actions || exportFileName ? (
        <div className="space-y-3 border-b p-3 print:hidden">
          <div className="flex flex-wrap items-center gap-2">
            {list && searchable ? (
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={list.searchInput}
                  onChange={(e) => list.setSearchInput(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="h-9 pl-9"
                  aria-label="Search"
                />
              </div>
            ) : null}
            {list ? (inlineToolbar ? toolbar : null) : toolbar}
            {hasFilters ? (
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground"
                onClick={() => {
                  list.setSearchInput('');
                  list.resetFilters();
                }}
              >
                <X />
                Reset
              </Button>
            ) : null}
            <div className="ml-auto flex items-center gap-2">
              {actions}
              {exportFileName ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onExport ?? exportExcel}
                  disabled={rows.length === 0}
                >
                  <Download />
                  Export
                </Button>
              ) : null}
              {columnsMenu !== false && hideable.length > 1 ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" aria-label="Choose columns">
                      <Settings2 />
                      <span className="hidden sm:inline">Columns</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuLabel>Visible columns</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {hideable.map((column) => (
                      <DropdownMenuCheckboxItem
                        key={column.id}
                        checked={column.getIsVisible()}
                        onCheckedChange={(value) => column.toggleVisibility(Boolean(value))}
                        onSelect={(e) => e.preventDefault()}
                      >
                        {typeof column.columnDef.header === 'string' ? column.columnDef.header : column.id}
                      </DropdownMenuCheckboxItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : null}
            </div>
          </div>
          {quickFilters ? <div className="-mx-1 overflow-x-auto px-1 pb-0.5">{quickFilters}</div> : null}
          {list && toolbar && !inlineToolbar ? (
            <div className="flex flex-wrap items-center gap-2">{toolbar}</div>
          ) : null}
        </div>
      ) : null}

      <div
        className={cn(
          'relative overflow-x-auto transition-opacity print:overflow-visible',
          isFetching && !isLoading && 'opacity-70',
        )}
      >
        <Table className={cn(dense && 'text-xs')}>
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id} className="bg-muted/50 hover:bg-muted/50">
                {group.headers.map((header) => {
                  const columnMeta = header.column.columnDef.meta as ColumnMeta | undefined;
                  const sortKey = columnMeta?.sortKey;
                  const direction =
                    list && sortKey
                      ? list.sort === sortKey
                        ? 'asc'
                        : list.sort === `-${sortKey}`
                          ? 'desc'
                          : null
                      : null;
                  const content = header.isPlaceholder
                    ? null
                    : header.column.id === 'actions' && header.column.columnDef.header === ''
                      ? 'Actions'
                      : flexRender(header.column.columnDef.header, header.getContext());
                  return (
                    <TableHead
                      key={header.id}
                      className={cn(
                        'h-10 px-3 text-xs font-medium text-muted-foreground first:pl-4 last:pr-4',
                        columnMeta?.align === 'right' && 'text-right',
                        columnMeta?.align === 'center' && 'text-center',
                        columnMeta?.className,
                      )}
                      aria-sort={
                        direction === 'asc' ? 'ascending' : direction === 'desc' ? 'descending' : undefined
                      }
                    >
                      {sortKey && list ? (
                        <button
                          type="button"
                          onClick={() => toggleSort(sortKey)}
                          className={cn(
                            '-mx-1 inline-flex items-center gap-1 rounded px-1 py-0.5 hover:text-foreground',
                            columnMeta?.align === 'right' && 'ml-auto flex-row-reverse',
                          )}
                        >
                          {content}
                          {direction === 'asc' ? (
                            <ArrowUp className="size-3.5" />
                          ) : direction === 'desc' ? (
                            <ArrowDown className="size-3.5" />
                          ) : (
                            <ChevronsUpDown className="size-3.5 opacity-40" />
                          )}
                        </button>
                      ) : (
                        content
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 6 }, (_, i) => (
                <TableRow key={i} className="hover:bg-transparent">
                  {Array.from({ length: colCount || 6 }, (_, j) => (
                    <TableCell key={j} className="py-3.5">
                      <Skeleton className={cn('h-4', j === 0 ? 'w-40' : 'w-20')} />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : error ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={colCount}>
                  <ErrorState error={error} onRetry={onRetry} />
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={colCount}>
                  <EmptyState
                    title={hasFilters ? 'No matching results' : emptyTitle}
                    description={
                      hasFilters ? 'Try a different search or clear the filters.' : emptyDescription
                    }
                    action={hasFilters ? undefined : emptyAction}
                  />
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow
                  key={row.id}
                  onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                  className={cn(onRowClick && 'cursor-pointer', rowClassName?.(row.original))}
                >
                  {row.getVisibleCells().map((cell) => {
                    const columnMeta = cell.column.columnDef.meta as ColumnMeta | undefined;
                    return (
                      <TableCell
                        key={cell.id}
                        className={cn(
                          'px-3 py-3 first:pl-4 last:pr-4',
                          columnMeta?.align === 'right' && 'text-right tabular-nums',
                          columnMeta?.align === 'center' && 'text-center',
                          columnMeta?.className,
                        )}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))
            )}
          </TableBody>
          {totalsRow && rows.length > 0 && !isLoading && !error ? (
            <TableFooter>
              <TableRow className="hover:bg-transparent">
                {table.getVisibleLeafColumns().map((column) => {
                  const columnMeta = column.columnDef.meta as ColumnMeta | undefined;
                  return (
                    <TableCell
                      key={column.id}
                      className={cn(
                        'px-3 py-3 font-semibold first:pl-4 last:pr-4',
                        columnMeta?.align === 'right' && 'text-right tabular-nums',
                        columnMeta?.align === 'center' && 'text-center',
                      )}
                    >
                      {totalsRow[column.id] ?? null}
                    </TableCell>
                  );
                })}
              </TableRow>
            </TableFooter>
          ) : null}
        </Table>
      </div>

      {footer}

      {effectiveMeta && list ? (
        <div className="flex flex-col gap-3 border-t px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between print:hidden">
          <p className="text-muted-foreground tabular-nums">
            {effectiveMeta.total === 0
              ? 'No results'
              : `Showing ${formatCount(from)}–${formatCount(to)} of ${formatCount(effectiveMeta.total)}`}
          </p>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">Rows</span>
              <Select value={String(list.pageSize)} onValueChange={(v) => list.setPageSize(Number(v))}>
                <SelectTrigger size="sm" className="w-20" aria-label="Rows per page">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {pageSizes.map((size) => (
                    <SelectItem key={size} value={String(size)}>
                      {size}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <PageNumbers
              page={effectiveMeta.page}
              totalPages={effectiveMeta.totalPages}
              onChange={list.setPage}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
