'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@shree/ui';
import { ConfirmDialog } from '@shree/ui/client';

const destructivePattern = /^(remove|delete|clear|cancel|reject|suspend|withdraw|archive)\b/i;

export function Form({
  label,
  run,
  children,
  success,
  confirm,
  destructive,
  disabled = false,
  secondary = false,
}: {
  label: string;
  run: (data: FormData) => Promise<unknown>;
  children?: React.ReactNode;
  success?: string;
  confirm?: string;
  destructive?: boolean;
  disabled?: boolean;
  secondary?: boolean;
}) {
  const [pending, start] = useTransition();
  const [notice, setNotice] = useState({ error: false, text: '' });
  const [pendingData, setPendingData] = useState<FormData | null>(null);
  const router = useRouter();

  function execute(data: FormData) {
    setNotice({ error: false, text: '' });
    start(async () => {
      try {
        await run(data);
        setNotice({ error: false, text: success ?? '' });
        router.refresh();
      } catch (err) {
        setNotice({ error: true, text: err instanceof Error ? err.message : 'Update failed.' });
      } finally {
        setPendingData(null);
      }
    });
  }

  return (
    <>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (pending || disabled) return;
          const data = new FormData(e.currentTarget);
          if (confirm) {
            setPendingData(data);
            return;
          }
          execute(data);
        }}
      >
        {children}
        <Button
          disabled={disabled || pending}
          loading={pending}
          variant={secondary ? 'secondary' : 'primary'}
        >
          {pending ? 'Working…' : label}
        </Button>
        {notice.text && (
          <p className={notice.error ? 'error' : 'success'} role={notice.error ? 'alert' : 'status'}>
            {notice.text}
          </p>
        )}
      </form>
      {confirm && (
        <ConfirmDialog
          open={pendingData !== null}
          title={label}
          description={confirm}
          confirmLabel={label}
          tone={destructive ?? destructivePattern.test(label) ? 'danger' : 'primary'}
          pending={pending}
          onCancel={() => {
            if (!pending) setPendingData(null);
          }}
          onConfirm={() => {
            if (pendingData && !pending) execute(pendingData);
          }}
        />
      )}
    </>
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
