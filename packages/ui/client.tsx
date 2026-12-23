'use client';
import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react';
import { Button } from './index';

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'primary',
  pending = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  pending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    if (!open) return;
    const dialog = ref.current;
    if (!dialog) return;
    opener.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!dialog.open) dialog.showModal();
    cancelRef.current?.focus();
    return () => {
      if (dialog.open) dialog.close();
      opener.current?.focus();
      opener.current = null;
    };
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={ref}
      className="panel ui-dialog"
      aria-labelledby={titleId}
      aria-describedby={descId}
      onCancel={(e) => {
        e.preventDefault();
        if (!pending) onCancel();
      }}
      onClick={(e) => {
        if (e.target === ref.current && !pending) onCancel();
      }}
    >
      <div className="stack">
        <h2 id={titleId}>{title}</h2>
        <div id={descId} className="ui-dialog-body">
          {description}
        </div>
        <div className="ui-dialog-actions">
          <Button
            ref={cancelRef}
            type="button"
            variant="secondary"
            disabled={pending}
            onClick={onCancel}
            className="ui-dialog-cancel"
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={tone === 'danger' ? 'danger' : 'primary'}
            loading={pending}
            disabled={pending}
            onClick={onConfirm}
          >
            {pending ? 'Working…' : confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}

export function Drawer({
  open,
  title,
  onClose,
  side = 'bottom',
  closeLabel = 'Close',
  returnFocusRef,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  side?: 'bottom' | 'right' | 'left';
  closeLabel?: string;
  returnFocusRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const dialog = ref.current;
    if (!dialog) return;
    opener.current =
      document.activeElement instanceof HTMLElement && document.activeElement !== document.body
        ? document.activeElement
        : (returnFocusRef?.current ?? null);
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      opener.current?.focus();
      opener.current = null;
    };
  }, [open, returnFocusRef]);

  if (!open) return null;

  return (
    <dialog
      ref={ref}
      className={['panel', 'ui-drawer', 'ui-drawer-' + side].join(' ')}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="between ui-drawer-header">
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="outline" aria-label={closeLabel} onClick={onClose}>
          {closeLabel}
        </button>
      </div>
      <div className="ui-drawer-body">{children}</div>
    </dialog>
  );
}
