'use client';

import { useFormStatus } from 'react-dom';
import { Loader2 } from 'lucide-react';

export default function SubmitButton({
  children,
  pendingText,
  className = 'btn-primary',
  name,
  value,
}: {
  children: React.ReactNode;
  pendingText?: string;
  className?: string;
  name?: string;
  value?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button className={className} disabled={pending} name={name} value={value}>
      {pending ? (
        <>
          <Loader2 size={16} className="animate-spin" /> {pendingText ?? 'Please wait…'}
        </>
      ) : (
        children
      )}
    </button>
  );
}
