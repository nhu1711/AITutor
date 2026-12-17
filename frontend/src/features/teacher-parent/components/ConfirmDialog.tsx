import { useEffect, useId, useRef, type ReactNode } from "react";

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/** In-page confirmation (replaces window.confirm), e.g. BR-19 similar work or rejecting a recommendation. */
export function ConfirmDialog({ open, title, children, confirmLabel, cancelLabel = "Hủy", tone = "default",
  busy = false, onConfirm, onCancel }: ConfirmDialogProps) {
  const id = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    cancelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && !busy) onCancel(); };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); previous?.focus?.(); };
  }, [open, busy, onCancel]);

  if (!open) return null;
  return (
    <div className="tp-dialog-backdrop" onClick={() => !busy && onCancel()}>
      <div role="alertdialog" aria-modal="true" aria-labelledby={`${id}-title`} aria-describedby={`${id}-body`}
        className="tp-dialog" onClick={(event) => event.stopPropagation()}>
        <h2 id={`${id}-title`}>{title}</h2>
        <div id={`${id}-body`} className="tp-dialog-body">{children}</div>
        <div className="tp-dialog-actions">
          <button ref={cancelRef} type="button" className="tp-btn is-ghost" disabled={busy} onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className={`tp-btn ${tone === "danger" ? "is-danger" : "is-primary"}`}
            disabled={busy} onClick={onConfirm}>
            {busy ? "Đang xử lý…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
