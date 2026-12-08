import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { ErrorState } from '@/components/shared/error-state';
import { TextareaField, TextField } from '@/components/shared/form-fields';
import { PageHeader } from '@/components/shared/page-header';
import { Panel } from '@/components/shared/panel';
import { DetailSkeleton } from '@/components/shared/skeletons';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { applyServerErrors } from '@/lib/api/errors';
import { optionalText, requiredText } from '@/lib/validation';
import {
  useGetAppVersionQuery,
  useGetKnownVersionsQuery,
  useSaveAppVersionMutation,
} from '@redux/features/app-version';

const VERSION_LIST = 'dsm-app-versions';

const versionField = requiredText(20, 'Version').regex(/^\d+\.\d+\.\d+$/, 'Use a version like 1.0.2');

const schema = z.object({
  minSupportedVersion: versionField,
  androidUrl: requiredText(500, 'Android link').url('Enter a full URL'),
  iosUrl: optionalText(500),
  message: optionalText(500),
});

type Values = z.input<typeof schema>;

export function AppVersionPage() {
  const settings = useGetAppVersionQuery();
  const known = useGetKnownVersionsQuery();
  const versions = known.data ?? [];
  const highest = versions[0]?.version;
  const form = useForm<Values, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    values: {
      minSupportedVersion: settings.data?.minSupportedVersion ?? '',
      androidUrl: settings.data?.androidUrl ?? 'https://play.google.com/store/apps/details?id=com.dsmclinic.app',
      iosUrl: settings.data?.iosUrl ?? null,
      message: settings.data?.message ?? null,
    },
  });
  const [save, saveState] = useSaveAppVersionMutation();

  const submit = (body: z.output<typeof schema>) => {
    void save(body)
      .unwrap()
      .then(() => toast.success('App version settings saved'))
      .catch((error) => applyServerErrors(form, error));
  };

  return (
    <>
      <PageHeader
        title="App version"
        description="The apps detect new store releases automatically. Set the minimum version here only to force an update for a critical release."
      />
      {settings.isLoading ? (
        <DetailSkeleton />
      ) : settings.error ? (
        <ErrorState error={settings.error} onRetry={() => void settings.refetch()} />
      ) : (
        <Form {...form}>
          <form onSubmit={form.handleSubmit(submit)} noValidate className="max-w-3xl">
            <Panel
              title="Update settings"
              description="A new store release shows an optional prompt automatically. Apps older than the minimum below are forced to update."
              footer={
                <Button type="submit" disabled={saveState.isLoading || !form.formState.isDirty}>
                  {saveState.isLoading ? <Loader2 className="animate-spin" /> : null}
                  Save changes
                </Button>
              }
            >
              <div className="space-y-5">
                <datalist id={VERSION_LIST}>
                  {versions.map((v) => (
                    <option key={v.version} value={v.version} label={`${v.hits} in use`} />
                  ))}
                </datalist>
                <TextField
                  control={form.control}
                  name="minSupportedVersion"
                  label="Minimum supported version (force update)"
                  placeholder="1.0.0"
                  list={VERSION_LIST}
                  description={
                    highest
                      ? `Apps older than this are forced to update. Highest version in use: ${highest}.`
                      : 'Apps older than this are forced to update. Leave at your oldest acceptable version.'
                  }
                  required
                />
                <TextField
                  control={form.control}
                  name="androidUrl"
                  label="Android store link"
                  placeholder="https://play.google.com/store/apps/details?id=com.dsmclinic.app"
                  required
                />
                <TextField
                  control={form.control}
                  name="iosUrl"
                  label="iOS store link"
                  placeholder="https://apps.apple.com/app/id000000000"
                />
                <TextareaField
                  control={form.control}
                  name="message"
                  label="Message (optional)"
                  rows={2}
                  placeholder="Shown in the update popup instead of the default text."
                />
              </div>
            </Panel>
          </form>
        </Form>
      )}
    </>
  );
}
