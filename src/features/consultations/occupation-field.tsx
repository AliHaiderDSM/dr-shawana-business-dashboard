import { Plus } from 'lucide-react';
import { useState } from 'react';
import type { Control } from 'react-hook-form';
import { Combobox } from '@/components/shared/combobox';
import { Button } from '@/components/ui/button';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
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
  const typed = tidy(search);
  const all = list.data ?? [];
  const shown = typed ? all.filter((o) => o.name.toLowerCase().includes(typed.toLowerCase())) : all;
  const exact = all.some((o) => o.name.toLowerCase() === typed.toLowerCase());
  return (
    <FormField
      control={control}
      name={field.key}
      render={({ field: f }) => {
        const value = typeof f.value === 'string' && f.value ? f.value : null;
        const options = shown.map((o) => ({ value: o.name, label: o.name }));
        if (value && !all.some((o) => o.name === value)) options.unshift({ value, label: value });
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
                footer={
                  typed.length >= 2 && !exact
                    ? (close) => (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="w-full justify-start"
                          disabled={adding.isLoading}
                          onClick={() =>
                            add(typed)
                              .unwrap()
                              .then((o) => {
                                f.onChange(o.name);
                                setSearch('');
                                close();
                              })
                              .catch(toastError)
                          }
                        >
                          <Plus />
                          Add “{typed}” for every branch
                        </Button>
                      )
                    : undefined
                }
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}
