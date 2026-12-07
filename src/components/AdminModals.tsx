'use client';

import { useActionState, useState } from 'react';
import { Plus, Pencil, KeyRound, Save, UserPlus, Wand2, Copy, Check, MessageCircle, AlertCircle, ShieldCheck } from 'lucide-react';
import { Modal } from './client-ui';
import SubmitButton from './SubmitButton';
import type { CredState } from '@/app/actions';

type CredAction = (prev: CredState, fd: FormData) => Promise<CredState>;

/** Readable random password, e.g. "kx7m-p4tq-9hwe" (no 0/o/1/l to avoid mix-ups). */
function makePassword() {
  const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
  const a = new Uint32Array(12);
  crypto.getRandomValues(a);
  const s = Array.from(a, (n) => chars[n % chars.length]).join('');
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`;
}

function PasswordField({ id }: { id: string }) {
  const [v, setV] = useState('');
  return (
    <div>
      <label className="label" htmlFor={id}>
        Password
      </label>
      <div className="flex gap-2">
        <input id={id} name="password" type="text" minLength={8} required value={v} onChange={(e) => setV(e.target.value)} className="input font-mono" autoComplete="new-password" spellCheck={false} />
        <button type="button" onClick={() => setV(makePassword())} className="btn-ghost shrink-0">
          <Wand2 size={15} /> Generate
        </button>
      </div>
      <p className="hint">At least 8 characters. You will see it once more after saving, to copy or send on WhatsApp.</p>
    </div>
  );
}

/** Shown once after creating a login or setting a password. Nothing here is stored. */
function Credentials({ c, close }: { c: NonNullable<NonNullable<CredState>['done']>; close: () => void }) {
  const [copied, setCopied] = useState(false);
  const site = typeof window !== 'undefined' ? window.location.origin : '';
  const text = `GPP Health Centre login\n${site}\n\nEmail: ${c.email}\nPassword: ${c.password}\n\nPlease change your password after signing in (menu > My account).`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
        <Check size={17} className="mt-px shrink-0" />
        {c.isNew ? `Login created for ${c.name}.` : `New password set for ${c.name}.`}
      </div>
      <dl className="divide-y divide-slate-100 rounded-lg border border-slate-200 text-sm">
        {c.email && (
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
            <dt className="text-slate-500">Email</dt>
            <dd className="truncate font-medium text-slate-900">{c.email}</dd>
          </div>
        )}
        <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
          <dt className="text-slate-500">Password</dt>
          <dd className="font-mono text-[15px] font-semibold tracking-wide text-slate-900">{c.password}</dd>
        </div>
      </dl>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={copy} className="btn-ghost">
          {copied ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />} {copied ? 'Copied' : 'Copy details'}
        </button>
        <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" className="btn-ghost text-[#128c4b]">
          <MessageCircle size={15} /> Send on WhatsApp
        </a>
      </div>
      <p className="flex items-start gap-2 text-xs text-slate-500">
        <ShieldCheck size={14} className="mt-px shrink-0 text-slate-400" />
        This is the only time the password is shown. It is not stored anywhere readable, so share it now.
      </p>
      <div className="flex justify-end">
        <button type="button" onClick={close} className="btn-primary">
          Done
        </button>
      </div>
    </div>
  );
}

function FormError({ msg }: { msg?: string }) {
  if (!msg) return null;
  return (
    <div className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
      <AlertCircle size={16} className="mt-px shrink-0" /> {msg}
    </div>
  );
}

const LABEL: Record<string, string> = { clinic: 'Clinic', pharmacy: 'Pharmacy', scan: 'Scan Centre' };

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

function CreateUserForm({ action, close }: { action: CredAction; close: () => void }) {
  const [state, run] = useActionState(action, null);
  if (state?.done) return <Credentials c={state.done} close={close} />;
  return (
    <form action={run} className="space-y-4">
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
      <PasswordField id="u-pass" />
      <FormError msg={state?.error} />
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={close} className="btn-ghost">
          Cancel
        </button>
        <SubmitButton pendingText="Creating…">
          <UserPlus size={16} /> Create login
        </SubmitButton>
      </div>
    </form>
  );
}

export function CreateUserButton({ action }: { action: CredAction }) {
  return (
    <Modal
      title="Create a login"
      description="They will only see their own section."
      trigger={(open) => (
        <button type="button" onClick={open} className="btn-primary">
          <UserPlus size={16} /> Create login
        </button>
      )}
    >
      {(close) => <CreateUserForm action={action} close={close} />}
    </Modal>
  );
}

function ResetForm({ id, name, email, action, close }: { id: string; name: string; email: string; action: CredAction; close: () => void }) {
  const [state, run] = useActionState(action, null);
  if (state?.done) return <Credentials c={state.done} close={close} />;
  return (
    <form action={run} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="name" value={name} />
      <input type="hidden" name="email" value={email} />
      <PasswordField id="np" />
      <FormError msg={state?.error} />
      <div className="flex justify-end gap-2">
        <button type="button" onClick={close} className="btn-ghost">
          Cancel
        </button>
        <SubmitButton pendingText="Saving…">Set password</SubmitButton>
      </div>
    </form>
  );
}

export function ResetPasswordButton({ id, name, email, action }: { id: string; name: string; email: string; action: CredAction }) {
  return (
    <Modal
      title={`New password for ${name}`}
      description="Use this when someone forgets their password. Their old one stops working."
      trigger={(open) => (
        <button type="button" onClick={open} className="btn-ghost btn-sm">
          <KeyRound size={13} /> Password
        </button>
      )}
    >
      {(close) => <ResetForm id={id} name={name} email={email} action={action} close={close} />}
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

export function PartnerStatementButton({
  dept,
  earned,
  received,
  outstanding,
  periodLabel,
  periodEarned,
  periodShare,
}: {
  dept: 'pharmacy' | 'scan';
  earned: number;
  received: number;
  outstanding: number;
  periodLabel: string;
  periodEarned: number;
  periodShare: number;
}) {
  const [copied, setCopied] = useState(false);
  const inr0 = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
  const due = Math.max(0, Math.round(outstanding));
  const statusLine =
    due > 0
      ? `*Balance due to clinic:* ${inr0(due)}`
      : outstanding < -0.5
        ? `*Advance paid:* ${inr0(-outstanding)}`
        : `*Status:* All settled`;
  const text = [
    `*GPP Health Centre — ${LABEL[dept]} Statement*`,
    `Period (${periodLabel}): Collected ${inr0(periodEarned)} · Clinic share ${inr0(periodShare)}`,
    '',
    `All-time clinic share: ${inr0(earned)}`,
    `Received so far: ${inr0(received)}`,
    statusLine,
  ].join('\n');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <Modal
      title={`${LABEL[dept]} statement`}
      description="Share or copy the settlement balance."
      trigger={(open) => (
        <button type="button" onClick={open} className="btn-ghost btn-sm" title="Share statement on WhatsApp">
          <MessageCircle size={14} /> Share
        </button>
      )}
    >
      {(close) => (
        <div className="space-y-4">
          <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm">
            <div className="flex justify-between px-3.5 py-2.5">
              <dt className="text-slate-500">Period ({periodLabel})</dt>
              <dd className="font-medium tabular text-slate-900">
                {inr0(periodEarned)} <span className="text-xs text-slate-400">· share {inr0(periodShare)}</span>
              </dd>
            </div>
            <div className="flex justify-between px-3.5 py-2.5">
              <dt className="text-slate-500">All-time clinic share</dt>
              <dd className="font-medium tabular text-slate-900">{inr0(earned)}</dd>
            </div>
            <div className="flex justify-between px-3.5 py-2.5">
              <dt className="text-slate-500">Total received</dt>
              <dd className="font-medium tabular text-slate-900">{inr0(received)}</dd>
            </div>
            <div className="flex justify-between bg-slate-50 px-3.5 py-2.5 font-semibold">
              <dt className="text-slate-700">{outstanding < -0.5 ? 'Advance' : 'Still owed'}</dt>
              <dd className={`tabular ${due > 0 ? 'text-amber-600' : 'text-emerald-700'}`}>
                {due > 0 ? inr0(due) : outstanding < -0.5 ? inr0(-outstanding) : 'Settled'}
              </dd>
            </div>
          </dl>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={copy} className="btn-ghost">
              {copied ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />} {copied ? 'Copied' : 'Copy text'}
            </button>
            <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" className="btn-ghost text-[#128c4b]">
              <MessageCircle size={15} /> Send on WhatsApp
            </a>
          </div>
          <div className="flex justify-end">
            <button type="button" onClick={close} className="btn-primary">
              Done
            </button>
          </div>
        </div>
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

export function ScanTypeButton({
  t,
  defaultPct,
  action,
}: {
  t?: { id: string; name: string; clinic_share_pct: number | null };
  defaultPct: number;
  action: (fd: FormData) => void;
}) {
  return (
    <Modal
      title={t ? `Edit ${t.name}` : 'Add a scan type'}
      description="Used by the scan centre in Daily income."
      trigger={(open) =>
        t ? (
          <button type="button" onClick={open} className="btn-ghost btn-sm">
            <Pencil size={13} /> Edit
          </button>
        ) : (
          <button type="button" onClick={open} className="btn-primary btn-sm">
            <Plus size={14} /> Add scan type
          </button>
        )
      }
    >
      {(close) => (
        <form action={action} className="space-y-4">
          {t && <input type="hidden" name="id" value={t.id} />}
          <div>
            <label className="label" htmlFor="st-name">
              Name
            </label>
            <input id="st-name" name="name" required defaultValue={t?.name} className="input" placeholder="e.g. CT Scan, Doppler, TMT" />
          </div>
          <div>
            <label className="label" htmlFor="st-pct">
              Clinic share for this scan
            </label>
            <div className="relative">
              <input
                id="st-pct"
                name="pct"
                type="number"
                min="0"
                max="100"
                step="0.01"
                defaultValue={t?.clinic_share_pct ?? ''}
                placeholder={`${defaultPct} (scan centre default)`}
                className="input pr-8 tabular"
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">%</span>
            </div>
            <p className="hint">Leave blank to use the scan centre’s {defaultPct}%. Days already entered keep the % they were saved with.</p>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={close} className="btn-ghost">
              Cancel
            </button>
            <SubmitButton pendingText="Saving…">
              <Save size={16} /> {t ? 'Save' : 'Add'}
            </SubmitButton>
          </div>
        </form>
      )}
    </Modal>
  );
}
