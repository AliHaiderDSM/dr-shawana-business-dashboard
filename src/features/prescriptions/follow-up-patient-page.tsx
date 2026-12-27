import { ArrowLeft } from 'lucide-react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth/auth-context';
import { PatientActivityDetails, type ActivityCategory } from './patient-activity-details';

export function FollowUpPatientPage() {
  const { patientId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { isSuperAdmin } = useAuth();
  const category = (params.get('category') as ActivityCategory | null) ?? null;

  const setCategory = (next: ActivityCategory | null) =>
    setParams(
      (current) => {
        const updated = new URLSearchParams(current);
        if (next) updated.set('category', next);
        else updated.delete('category');
        return updated;
      },
      { replace: true },
    );

  const back = () => {
    if (location.key !== 'default') void navigate(-1);
    else void navigate('/follow-ups');
  };

  return (
    <>
      <Button variant="ghost" size="sm" className="mb-3 -ml-2 text-muted-foreground" onClick={back}>
        <ArrowLeft />
        Follow-up Patients
      </Button>
      <PageHeader
        title="Patient activity"
        description={
          isSuperAdmin
            ? 'Appointments and sales of this patient across every branch.'
            : 'Appointments and sales of this patient in this branch.'
        }
      />
      <PatientActivityDetails
        patientId={patientId}
        category={category}
        onCategoryChange={setCategory}
        branch={!isSuperAdmin}
        showCategories={false}
      />
    </>
  );
}
