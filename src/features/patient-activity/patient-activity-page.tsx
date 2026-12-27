import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Combobox } from '@/components/shared/combobox';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { Panel } from '@/components/shared/panel';
import { usePatientActivity, usePatientActivitySearch } from '@redux/features/patient-activity';
import {
  PatientActivityDetails,
  type ActivityCategory,
} from '@/features/prescriptions/patient-activity-details';

export function PatientActivityPage() {
  const [params, setParams] = useSearchParams();
  const patientId = params.get('patientId') ?? '';
  const category = (params.get('category') as ActivityCategory | null) ?? null;
  const [search, setSearch] = useState('');
  const results = usePatientActivitySearch(search);
  const activity = usePatientActivity(patientId || null, category ?? undefined);
  const patient = activity.data?.patient;

  const setParam = (key: string, value: string | null) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );

  const choose = (value: string | null) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set('patientId', value);
        else next.delete('patientId');
        next.delete('category');
        return next;
      },
      { replace: true },
    );
  };

  return (
    <>
      <PageHeader
        title="Patient activity"
        description="Look up any patient by ID, phone or name to see their appointments and sales across every branch, and filter visits by the category the doctor set at the start of the consultation."
        actions={
          <Combobox
            className="w-full sm:w-96"
            value={patientId || null}
            onChange={(value) => choose(value)}
            selectedLabel={patient ? `${patient.name} · ${patient.phone}` : null}
            onSearchChange={setSearch}
            loading={results.isFetching && !results.data}
            clearable
            placeholder="Find a patient by ID, phone or name"
            searchPlaceholder="Patient ID, phone or name"
            options={(results.data ?? []).map((p) => ({
              value: p.id,
              label: `${p.name} · #${p.patientNo}`,
              hint: p.phone,
            }))}
          />
        }
      />

      {!patientId ? (
        <Panel>
          <EmptyState
            title="Pick a patient"
            description="Search by name or phone above to see every appointment and sale recorded for that patient, in any branch."
          />
        </Panel>
      ) : (
        <PatientActivityDetails
          patientId={patientId}
          category={category}
          onCategoryChange={(next) => setParam('category', next)}
        />
      )}
    </>
  );
}
