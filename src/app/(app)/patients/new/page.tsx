import { createPatient } from '@/app/actions';
import { getSession } from '@/lib/auth';

export default async function NewPatient({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  await getSession();
  return (
    <div className="max-w-xl space-y-4">
      <h1 className="text-xl font-bold md:text-2xl">New patient</h1>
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
          <button className="btn-primary">Save patient</button>
          <button name="next" value="bill" className="btn-ghost">
            Save and create bill
          </button>
        </div>
      </form>
    </div>
  );
}
