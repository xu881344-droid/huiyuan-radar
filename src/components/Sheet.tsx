import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export function Sheet({
  open,
  onClose,
  title,
  eyebrow,
  children,
  footer,
  contentClassName = '',
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  eyebrow?: string;
  children: ReactNode;
  footer?: ReactNode;
  contentClassName?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="sheet-layer">
      <button
        type="button"
        className="sheet-backdrop"
        aria-label="关闭弹层"
        onClick={onClose}
        tabIndex={-1}
      />
      <section className="sheet-panel" role="dialog" aria-modal="true" aria-label={title ?? '弹层'}>
        <div className="sheet-grabber" aria-hidden="true" />
        <header className="sheet-header">
          <div>
            {eyebrow && <div className="sheet-eyebrow">{eyebrow}</div>}
            {title && <h2 className="sheet-title">{title}</h2>}
          </div>
          <button type="button" className="icon-btn sheet-close" onClick={onClose} aria-label="关闭">
            <X size={18} />
          </button>
        </header>
        <div className={`sheet-body ${contentClassName}`}>{children}</div>
        {footer && <div className="sheet-footer">{footer}</div>}
      </section>
    </div>,
    document.body,
  );
}
