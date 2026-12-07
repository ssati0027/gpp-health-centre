import Link from 'next/link';
import { Save, ReceiptText, IdCard } from 'lucide-react';
import { createPatient } from '@/app/actions';
import { getSession } from '@/lib/auth';
import { PageHeader } from '@/components/ui';
import SubmitButton from '@/components/SubmitButton';
import PatientFields from '@/components/PatientFields';

export const metadata = { title: 'Register patient' };

export default async function NewPatient({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  await getSession();
  const billFirst = next === 'bill';
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader crumbs={[{ label: 'Patients', href: '/patients' }, { label: 'Register' }]} title="Register patient" />
      <form action={createPatient} className="card">
        <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
            <IdCard size={18} />
          </span>
          <div>
            <div className="card-title">Patient details</div>
            <div className="card-sub">A patient ID (like P00042) is created automatically.</div>
          </div>
        </div>
        <div className="p-5">
          <PatientFields />
        </div>
        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-4 sm:flex-row sm:justify-end">
          <Link href="/patients" className="btn-subtle">
            Cancel
          </Link>
          {billFirst ? (
            <SubmitButton name="next" value="bill" pendingText="Saving…">
              <ReceiptText size={16} /> Save and continue to bill
            </SubmitButton>
          ) : (
            <>
              <SubmitButton name="next" value="bill" className="btn-ghost" pendingText="Saving…">
                <ReceiptText size={16} /> Save and bill
              </SubmitButton>
              <SubmitButton pendingText="Saving…">
                <Save size={16} /> Save patient
              </SubmitButton>
            </>
          )}
        </div>
      </form>
    </div>
  );
}
