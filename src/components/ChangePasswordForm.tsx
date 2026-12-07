'use client';

import { useActionState, useRef, useEffect, useState } from 'react';
import { Eye, EyeOff, AlertCircle, CheckCircle2 } from 'lucide-react';
import { changeOwnPassword } from '@/app/actions';
import SubmitButton from './SubmitButton';

export default function ChangePasswordForm() {
  const [state, run] = useActionState(changeOwnPassword, null);
  const [show, setShow] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) form.current?.reset();
  }, [state]);
  const type = show ? 'text' : 'password';
  return (
    <form ref={form} action={run} className="space-y-4">
      <div>
        <label className="label" htmlFor="cur">
          Current password
        </label>
        <input id="cur" name="current" type={type} required className="input" autoComplete="current-password" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="newp">
            New password
          </label>
          <input id="newp" name="password" type={type} minLength={8} required className="input" autoComplete="new-password" />
        </div>
        <div>
          <label className="label" htmlFor="conf">
            Type it again
          </label>
          <input id="conf" name="confirm" type={type} minLength={8} required className="input" autoComplete="new-password" />
        </div>
      </div>
      <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-slate-600">
        <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="sr-only" />
        {show ? <EyeOff size={15} /> : <Eye size={15} />} {show ? 'Hide passwords' : 'Show passwords'}
      </label>
      {state?.error && (
        <div className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle size={16} className="mt-px shrink-0" /> {state.error}
        </div>
      )}
      {state?.ok && (
        <div className="flex items-start gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
          <CheckCircle2 size={16} className="mt-px shrink-0" /> Password changed. Use the new one next time you sign in.
        </div>
      )}
      <div className="flex justify-end">
        <SubmitButton pendingText="Saving…">Change password</SubmitButton>
      </div>
    </form>
  );
}
