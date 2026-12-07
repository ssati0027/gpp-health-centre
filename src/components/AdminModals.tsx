'use client';

import { Plus, Pencil, KeyRound, Save, UserPlus } from 'lucide-react';
import { Modal } from './client-ui';
import SubmitButton from './SubmitButton';

const LABEL: Record<string, string> = { clinic: 'Clinic', pharmacy: 'Pharmacy', scan: 'Scan Centre' };

function ServiceFields({ s, dept, defaultPct }: { s?: any; dept: string; defaultPct: number }) {
  return (
    <div className="space-y-4">
      <input type="hidden" name="department" value={dept} />
      {s && <input type="hidden" name="id" value={s.id} />}
      <div>
        <label className="label" htmlFor="svc-name">
          Service or item name
        </label>
        <input id="svc-name" name="name" required defaultValue={s?.name} className="input" placeholder="e.g. Dressing - large" />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label" htmlFor="svc-price">
            Price
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">₹</span>
            <input id="svc-price" name="price" type="number" min="0" step="any" defaultValue={s ? Number(s.price) : ''} className="input pl-7 tabular" />
          </div>
          <p className="hint">Can be changed on each bill.</p>
        </div>
        <div>
          <label className="label" htmlFor="svc-pct">
            Clinic share
          </label>
          <div className="relative">
            <input
              id="svc-pct"
              name="pct"
              type="number"
              min="0"
              max="100"
              step="0.01"
              defaultValue={s?.clinic_share_pct ?? ''}
              placeholder={String(defaultPct)}
              className="input pr-8 tabular"
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">%</span>
          </div>
          <p className="hint">Leave empty to use the {LABEL[dept]} default ({defaultPct}%).</p>
        </div>
      </div>
      {s && (
        <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-3.5 py-3">
          <span>
            <span className="block text-sm font-medium text-slate-800">Available for billing</span>
            <span className="block text-xs text-slate-500">Turn off to hide it from new bills. Old bills are not affected.</span>
          </span>
          <input type="checkbox" name="active" defaultChecked={s.active} className="peer sr-only" />
          <span className="relative h-6 w-11 shrink-0 rounded-full bg-slate-300 transition after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:bg-brand-600 peer-checked:after:translate-x-5" />
        </label>
      )}
    </div>
  );
}

export function AddServiceButton({ dept, defaultPct, action }: { dept: string; defaultPct: number; action: (fd: FormData) => void }) {
  return (
    <Modal
      title={`Add ${LABEL[dept]} service`}
      trigger={(open) => (
        <button type="button" onClick={open} className="btn-primary">
          <Plus size={16} /> Add service
        </button>
      )}
    >
      {(close) => (
        <form action={action}>
          <ServiceFields dept={dept} defaultPct={defaultPct} />
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" onClick={close} className="btn-ghost">
              Cancel
            </button>
            <SubmitButton pendingText="Adding…">
              <Plus size={16} /> Add service
            </SubmitButton>
          </div>
        </form>
      )}
    </Modal>
  );
}

export function EditServiceButton({ s, defaultPct, action }: { s: any; defaultPct: number; action: (fd: FormData) => void }) {
  return (
    <Modal
      title="Edit service"
      trigger={(open) => (
        <button type="button" onClick={open} className="btn-ghost btn-sm">
          <Pencil size={13} /> Edit
        </button>
      )}
    >
      {(close) => (
        <form action={action}>
          <ServiceFields s={s} dept={s.department} defaultPct={defaultPct} />
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" onClick={close} className="btn-ghost">
              Cancel
            </button>
            <SubmitButton pendingText="Saving…">
              <Save size={16} /> Save
            </SubmitButton>
          </div>
        </form>
      )}
    </Modal>
  );
}

export function DefaultShareButton({ code, pct, action }: { code: string; pct: number; action: (fd: FormData) => void }) {
  return (
    <Modal
      title={`${LABEL[code]} default share`}
      description="Used for every new daily entry from this section."
      trigger={(open) => (
        <button type="button" onClick={open} className="btn-ghost btn-sm">
          <Pencil size={13} /> Change
        </button>
      )}
    >
      {(close) => (
        <form action={action}>
          <input type="hidden" name="code" value={code} />
          <label className="label" htmlFor="dpct">
            Clinic share
          </label>
          <div className="relative">
            <input id="dpct" name="pct" type="number" min="0" max="100" step="0.01" defaultValue={pct} className="input pr-8 tabular" />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">%</span>
          </div>
          <p className="hint">
            The clinic’s share of the {LABEL[code].toLowerCase()}’s daily income. They collect the full amount and owe the clinic this %. Days already entered keep their old % unless you re-apply it.
          </p>
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" onClick={close} className="btn-ghost">
              Cancel
            </button>
            <SubmitButton pendingText="Saving…">
              <Save size={16} /> Save
            </SubmitButton>
          </div>
        </form>
      )}
    </Modal>
  );
}

const ROLES = [
  { k: 'pharmacy', l: 'Pharmacy', d: 'Enters pharmacy daily income' },
  { k: 'scan', l: 'Scan Centre', d: 'Enters scan centre daily income' },
  { k: 'staff', l: 'Clinic staff', d: 'Enters clinic daily income' },
  { k: 'admin', l: 'Doctor (Admin)', d: 'Everything, including settlements' },
];

export function CreateUserButton({ action }: { action: (fd: FormData) => void }) {
  return (
    <Modal
      title="Create a login"
      description="Share the email and password with the person. They can only see their own section."
      trigger={(open) => (
        <button type="button" onClick={open} className="btn-primary">
          <UserPlus size={16} /> Create login
        </button>
      )}
    >
      {(close) => (
        <form action={action} className="space-y-4">
          <div>
            <label className="label" htmlFor="u-name">
              Name
            </label>
            <input id="u-name" name="full_name" required className="input" placeholder="e.g. Pharmacy counter" />
          </div>
          <div>
            <span className="label">Access</span>
            <div className="grid gap-2 sm:grid-cols-2">
              {ROLES.map((r, i) => (
                <label key={r.k} className="cursor-pointer">
                  <input type="radio" name="role" value={r.k} defaultChecked={i === 0} className="peer sr-only" />
                  <span className="block rounded-lg border border-slate-200 px-3 py-2.5 transition peer-checked:border-brand-500 peer-checked:bg-brand-50 peer-checked:ring-1 peer-checked:ring-brand-500">
                    <span className="block text-sm font-medium text-slate-900">{r.l}</span>
                    <span className="block text-xs text-slate-500">{r.d}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className="label" htmlFor="u-email">
              Email (used to sign in)
            </label>
            <input id="u-email" name="email" type="email" required className="input" autoComplete="off" />
          </div>
          <div>
            <label className="label" htmlFor="u-pass">
              Password
            </label>
            <input id="u-pass" name="password" type="text" minLength={8} required className="input font-mono" autoComplete="new-password" />
            <p className="hint">At least 8 characters.</p>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={close} className="btn-ghost">
              Cancel
            </button>
            <SubmitButton pendingText="Creating…">
              <UserPlus size={16} /> Create login
            </SubmitButton>
          </div>
        </form>
      )}
    </Modal>
  );
}

export function ResetPasswordButton({ id, name, action }: { id: string; name: string; action: (fd: FormData) => void }) {
  return (
    <Modal
      title={`Set a new password for ${name}`}
      trigger={(open) => (
        <button type="button" onClick={open} className="btn-ghost btn-sm">
          <KeyRound size={13} /> Password
        </button>
      )}
    >
      {(close) => (
        <form action={action}>
          <input type="hidden" name="id" value={id} />
          <label className="label" htmlFor="np">
            New password
          </label>
          <input id="np" name="password" type="text" minLength={8} required className="input font-mono" autoComplete="new-password" />
          <p className="hint">At least 8 characters. They will use it the next time they sign in.</p>
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" onClick={close} className="btn-ghost">
              Cancel
            </button>
            <SubmitButton pendingText="Saving…">Set password</SubmitButton>
          </div>
        </form>
      )}
    </Modal>
  );
}

const PMODES = [
  { k: 'cash', l: 'Cash' },
  { k: 'upi', l: 'UPI' },
  { k: 'bank', l: 'Bank transfer' },
  { k: 'cheque', l: 'Cheque' },
];

export function RecordPaymentButton({
  dept,
  outstanding,
  action,
  back = '/settlements',
  className = 'btn-primary btn-sm',
  label = 'Record payment',
}: {
  dept: 'pharmacy' | 'scan';
  outstanding: number;
  action: (fd: FormData) => void;
  back?: string;
  className?: string;
  label?: string;
}) {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const due = Math.max(0, Math.round(outstanding * 100) / 100);
  return (
    <Modal
      title={`Payment received from ${LABEL[dept]}`}
      description={`Record the clinic share the ${LABEL[dept].toLowerCase()} has handed over. Outstanding now: ₹${due.toLocaleString('en-IN')}.`}
      trigger={(open) => (
        <button type="button" onClick={open} className={className}>
          <Plus size={15} /> {label}
        </button>
      )}
    >
      {(close) => (
        <form action={action} className="space-y-4">
          <input type="hidden" name="department" value={dept} />
          <input type="hidden" name="back" value={back} />
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label" htmlFor="pp-amt">
                Amount received
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">₹</span>
                <input id="pp-amt" name="amount" type="number" min="0.01" step="0.01" required defaultValue={due || ''} className="input pl-7 tabular" />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="pp-date">
                Date
              </label>
              <input id="pp-date" name="paid_on" type="date" defaultValue={today} max={today} className="input" />
            </div>
          </div>
          <div>
            <span className="label">Mode</span>
            <div className="grid grid-cols-4 gap-1.5">
              {PMODES.map((m, i) => (
                <label key={m.k} className="cursor-pointer">
                  <input type="radio" name="mode" value={m.k} defaultChecked={i === 0} className="peer sr-only" />
                  <span className="flex h-10 items-center justify-center rounded-lg border border-slate-300 px-1 text-center text-xs font-medium text-slate-600 transition peer-checked:border-brand-500 peer-checked:bg-brand-50 peer-checked:text-brand-800 peer-checked:ring-1 peer-checked:ring-brand-500">
                    {m.l}
                  </span>
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className="label" htmlFor="pp-ref">
              Reference <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input id="pp-ref" name="reference" className="input" placeholder="UPI ref / cheque no. / note" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={close} className="btn-ghost">
              Cancel
            </button>
            <SubmitButton pendingText="Saving…">
              <Save size={16} /> Save payment
            </SubmitButton>
          </div>
        </form>
      )}
    </Modal>
  );
}

export function ReapplyShareButton({ code, pct, action }: { code: 'pharmacy' | 'scan'; pct: number; action: (fd: FormData) => void }) {
  const monthStart = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(0, 8) + '01';
  return (
    <Modal
      title={`Apply ${pct}% to past ${LABEL[code]} days`}
      description="Use this if the % was set late or entered wrongly. Days from the chosen date are recalculated."
      trigger={(open) => (
        <button type="button" onClick={open} className="btn-subtle btn-sm">
          Apply to past days
        </button>
      )}
    >
      {(close) => (
        <form action={action}>
          <input type="hidden" name="code" value={code} />
          <label className="label" htmlFor="ra-from">
            Recalculate from
          </label>
          <input id="ra-from" name="from" type="date" defaultValue={monthStart} required className="input" />
          <p className="hint">
            Every {LABEL[code]} day from this date onwards will use {pct}%. Their balance on the Settlements page changes to match.
          </p>
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" onClick={close} className="btn-ghost">
              Cancel
            </button>
            <SubmitButton pendingText="Updating…">Apply {pct}%</SubmitButton>
          </div>
        </form>
      )}
    </Modal>
  );
}
