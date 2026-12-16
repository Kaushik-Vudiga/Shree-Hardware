'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@shree/ui';
export function Form({
  label,
  run,
  children,
  success,
  confirm,
  disabled = false,
  secondary = false,
}: {
  label: string;
  run: (data: FormData) => Promise<unknown>;
  children?: React.ReactNode;
  success?: string;
  confirm?: string;
  disabled?: boolean;
  secondary?: boolean;
}) {
  const [pending, start] = useTransition();
  const [notice, setNotice] = useState({ error: false, text: '' });
  const router = useRouter();
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (pending || disabled || (confirm && !window.confirm(confirm))) return;
        const data = new FormData(e.currentTarget);
        setNotice({ error: false, text: '' });
        start(async () => {
          try {
            await run(data);
            setNotice({ error: false, text: success ?? '' });
            router.refresh();
          } catch (err) {
            setNotice({ error: true, text: err instanceof Error ? err.message : 'Update failed.' });
          }
        });
      }}
    >
      {children}
      <Button disabled={disabled || pending} className={secondary ? 'secondary' : ''}>
        {pending ? 'Working…' : label}
      </Button>
      {notice.text && (
        <p className={notice.error ? 'error' : 'success'} role={notice.error ? 'alert' : 'status'}>
          {notice.text}
        </p>
      )}
    </form>
  );
}
export function Field({
  label,
  ...props
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label>
      {label}
      <input required {...props} />
    </label>
  );
}
export const value = (f: FormData, key: string) => String(f.get(key) ?? '');
