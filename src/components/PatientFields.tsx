/** Shared patient form fields (register + edit). */
export default function PatientFields({ p }: { p?: { name?: string; phone?: string | null; age?: number | null; gender?: string | null; address?: string | null } }) {
  return (
    <div className="grid gap-4 sm:grid-cols-6">
      <div className="sm:col-span-6">
        <label className="label" htmlFor="name">
          Full name <span className="text-red-500">*</span>
        </label>
        <input id="name" name="name" required defaultValue={p?.name} className="input" placeholder="As on ID card" autoComplete="off" />
      </div>
      <div className="sm:col-span-3">
        <label className="label" htmlFor="phone">
          Mobile number
        </label>
        <input id="phone" name="phone" type="tel" inputMode="tel" defaultValue={p?.phone ?? ''} className="input tabular" placeholder="10-digit mobile" />
      </div>
      <div className="sm:col-span-1">
        <label className="label" htmlFor="age">
          Age
        </label>
        <input id="age" name="age" type="number" inputMode="numeric" min="0" max="120" defaultValue={p?.age ?? ''} className="input tabular" />
      </div>
      <div className="sm:col-span-2">
        <span className="label">Sex</span>
        <div className="grid grid-cols-3 gap-1.5">
          {['Male', 'Female', 'Other'].map((g) => (
            <label key={g} className="cursor-pointer">
              <input type="radio" name="gender" value={g} defaultChecked={p?.gender === g} className="peer sr-only" />
              <span className="flex h-10 items-center justify-center rounded-lg border border-slate-300 text-[13px] font-medium text-slate-600 transition peer-checked:border-brand-500 peer-checked:bg-brand-50 peer-checked:text-brand-800 peer-checked:ring-1 peer-checked:ring-brand-500 peer-focus-visible:ring-4 peer-focus-visible:ring-brand-500/20">
                {g === 'Other' ? 'Other' : g[0]}
                <span className="max-sm:hidden">{g === 'Other' ? '' : g.slice(1)}</span>
              </span>
            </label>
          ))}
        </div>
      </div>
      <div className="sm:col-span-6">
        <label className="label" htmlFor="address">
          Address
        </label>
        <textarea id="address" name="address" rows={2} defaultValue={p?.address ?? ''} className="input" placeholder="Village / town, taluk, district" />
      </div>
    </div>
  );
}
