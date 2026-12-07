'use client';

import { Modal } from './client-ui';
import SubmitButton from './SubmitButton';

/** A button that opens a confirm dialog, then submits a server action with hidden fields. */
export default function ConfirmAction({
  action,
  fields,
  label,
  icon,
  title,
  text,
  confirmLabel,
  danger,
  className = 'btn-ghost',
}: {
  action: (fd: FormData) => void;
  fields: Record<string, string>;
  label: string;
  icon?: React.ReactNode;
  title: string;
  text: string;
  confirmLabel: string;
  danger?: boolean;
  className?: string;
}) {
  return (
    <Modal
      title={title}
      trigger={(open) => (
        <button type="button" onClick={open} className={className}>
          {icon}
          {label}
        </button>
      )}
    >
      {(close) => (
        <form action={action}>
          {Object.entries(fields).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          <p className="text-sm text-slate-600">{text}</p>
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" onClick={close} className="btn-ghost">
              Keep it
            </button>
            <SubmitButton className={danger ? 'btn bg-red-600 text-white hover:bg-red-700' : 'btn-primary'} pendingText="Working…">
              {confirmLabel}
            </SubmitButton>
          </div>
        </form>
      )}
    </Modal>
  );
}
