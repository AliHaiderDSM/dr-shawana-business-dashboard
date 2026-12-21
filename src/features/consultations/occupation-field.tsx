import { Plus } from 'lucide-react';
import { useState } from 'react';
import type { Control } from 'react-hook-form';
import { Combobox } from '@/components/shared/combobox';
import { Button } from '@/components/ui/button';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { toastError } from '@/lib/api/errors';
import { useAddOccupationMutation, useListOccupationsQuery } from '@redux/features/occupations';
import type { FieldDef, FormValues } from './clinical-fields';

const tidy = (value: string) => value.trim().replace(/\s+/g, ' ');

export function OccupationField({
  control,
  field,
  disabled,
}: {
  control: Control<FormValues>;
  field: Extract<FieldDef, { kind: 'occupation' }>;
  disabled?: boolean;
}) {
  const list = useListOccupationsQuery();
  const [add, adding] = useAddOccupationMutation();
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<string | null>(null);
  const typed = tidy(search);
  const all = list.data ?? [];
  const shown = typed ? all.filter((o) => o.name.toLowerCase().includes(typed.toLowerCase())) : all;
  const known = (name: string) => all.find((o) => o.name.toLowerCase() === name.toLowerCase());
  return (
    <FormField
      control={control}
      name={field.key}
      render={({ field: f }) => {
        const value = typeof f.value === 'string' && f.value ? f.value : null;
        const options = shown.map((o) => ({ value: o.name, label: o.name }));
        if (value && !all.some((o) => o.name === value)) options.unshift({ value, label: value });
        const save = (name: string, close: () => void) => {
          const finish = (saved: string) => {
            f.onChange(saved);
            setSearch('');
            setDraft(null);
            close();
          };
          const existing = known(name);
          if (existing) return finish(existing.name);
          add(name)
            .unwrap()
            .then((o) => finish(o.name))
            .catch(toastError);
        };
        return (
          <FormItem>
            <FormLabel>
              {field.label}
              {field.required ? <span className="text-destructive">*</span> : null}
            </FormLabel>
            <FormControl>
              <Combobox
                value={value}
                onChange={(next) => f.onChange(next ?? '')}
                options={options}
                placeholder="Select an occupation"
                searchPlaceholder="Search or type a new one…"
                emptyText="Not on the list yet."
                loading={list.isLoading}
                onSearchChange={setSearch}
                disabled={disabled}
                clearable
                aria-label={field.label}
                footer={(close) => {
                  if (typed.length >= 2 && !known(typed))
                    return (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="w-full justify-start"
                        disabled={adding.isLoading}
                        onClick={() => save(typed, close)}
                      >
                        <Plus />
                        Add “{typed}” for every branch
                      </Button>
                    );
                  if (draft === null)
                    return (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="w-full justify-start"
                        onClick={() => setDraft('')}
                      >
                        <Plus />
                        Add new occupation
                      </Button>
                    );
                  const name = tidy(draft);
                  return (
                    <div className="flex items-center gap-1">
                      <Input
                        autoFocus
                        value={draft}
                        placeholder="New occupation"
                        className="h-8"
                        aria-label="New occupation"
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={(e) => {
                          e.stopPropagation();
                          if (e.key === 'Escape') setDraft(null);
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            if (name.length >= 2) save(name, close);
                          }
                        }}
                      />
                      <Button
                        type="button"
                        size="sm"
                        disabled={name.length < 2 || adding.isLoading}
                        onClick={() => save(name, close)}
                      >
                        Add
                      </Button>
                    </div>
                  );
                }}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}
