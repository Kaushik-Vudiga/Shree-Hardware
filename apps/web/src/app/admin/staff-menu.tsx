'use client';
import { Menu, X } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
export function StaffMenu({ children }: { children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        className="more"
        onClick={() => dialog.current?.showModal()}
      >
        <Menu aria-hidden />
        More
      </button>
      <dialog
        ref={dialog}
        className="panel staff-tools"
        aria-labelledby="tools-title"
        onClick={(event) => {
          if (event.target instanceof Element && event.target.closest('a')) dialog.current?.close();
        }}
      >
        <div className="between">
          <h2 id="tools-title">Admin workspace</h2>
          <button
            type="button"
            className="outline"
            aria-label="Close workspace"
            onClick={() => dialog.current?.close()}
          >
            <X aria-hidden />
          </button>
        </div>
        <div className="tool-links">{children}</div>
      </dialog>
    </>
  );
}
