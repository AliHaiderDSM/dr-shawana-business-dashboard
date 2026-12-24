import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { ListState } from '@/hooks/use-list-state';
import { cn } from '@/lib/utils';
import { Combobox } from './combobox';
import { DateRangePicker } from './date-range-picker';
import type { Option } from './form-fields';

const ALL = '__all__';

interface FilterSelectProps {
  list: ListState;
  name: string;
  allLabel: string;
  options: readonly Option[];
  className?: string;
}

export function FilterSelect({ list, name, allLabel, options, className }: FilterSelectProps) {
  return (
    <Select
      value={list.filters[name] ?? ALL}
      onValueChange={(value) => list.setFilter(name, value === ALL ? undefined : value)}
    >
      <SelectTrigger size="sm" className={cn('h-9 w-40', className)} aria-label={allLabel}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{allLabel}</SelectItem>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function FilterCombobox({
  list,
  name,
  allLabel,
  options,
  className,
  contentClassName,
}: FilterSelectProps & { contentClassName?: string }) {
  return (
    <Combobox
      value={list.filters[name] ?? null}
      onChange={(value) => list.setFilter(name, value ?? undefined)}
      options={[...options]}
      placeholder={allLabel}
      clearable
      className={cn('h-9 w-40', className)}
      contentClassName={contentClassName}
      aria-label={allLabel}
    />
  );
}

export function DateRangeFilter({
  list,
  placeholder,
  fromKey = 'from',
  toKey = 'to',
  presets,
}: {
  list: ListState;
  placeholder?: string;
  fromKey?: string;
  toKey?: string;
  presets?: boolean;
}) {
  return (
    <DateRangePicker
      from={list.filters[fromKey]}
      to={list.filters[toKey]}
      placeholder={placeholder}
      presets={presets}
      onChange={({ from, to }) => list.setFilters({ [fromKey]: from, [toKey]: to ?? from })}
    />
  );
}

export function enumOptions<T extends string>(values: readonly T[], labels?: Partial<Record<T, string>>) {
  return values.map((value) => ({
    value,
    label: labels?.[value] ?? value.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()),
  }));
}
