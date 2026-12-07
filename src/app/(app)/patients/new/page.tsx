import { createPatient } from '@/app/actions';
import { UserPlus, Save, ReceiptIndianRupee } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import SubmitButton from '@/components/SubmitButton';
import { getSession } from '@/lib/auth';

export default async function NewPatient({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  await getSession();
  return (
    <div className="max-w-xl space-y-4">
      <PageHeader icon={UserPlus} title="New patient" subtitle="Patient ID is created automatically" />
      <form action={createPatient} className="card space-y-4">
        {error && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</p>}
        <div>
          <label className="label">Full name *</label>
          <input name="name" required className="input" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Phone</label>
            <input name="phone" type="tel" inputMode="tel" className="input" />
          </div>
          <div>
            <label className="label">Age</label>
            <input name="age" type="number" inputMode="numeric" min="0" max="120" className="input" />
          </div>
        </div>
        <div>
          <label className="label">Gender</label>
          <select name="gender" className="input">
            <option value="">Select</option>
            <option>Male</option>
            <option>Female</option>
            <option>Other</option>
          </select>
        </div>
        <div>
          <label className="label">Address</label>
          <textarea name="address" rows={2} className="input" />
        </div>
        <div className="flex flex-col gap-2 md:flex-row">
          <SubmitButton pendingText="Saving…"><Save size={16} /> Save patient</SubmitButton>
          <SubmitButton name="next" value="bill" className="btn-ghost" pendingText="Saving…">
            <ReceiptIndianRupee size={16} /> Save and create bill
          </SubmitButton>
        </div>
      </form>
    </div>
  );
}
