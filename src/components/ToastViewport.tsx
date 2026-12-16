import { createPortal } from 'react-dom';
import { CircleAlert, CircleCheck, Info } from 'lucide-react';
import { useAppStore } from '../state/AppStore';

export function ToastViewport() {
  const { toast } = useAppStore();
  if (!toast) return null;
  const Icon = toast.tone === 'success' ? CircleCheck : toast.tone === 'error' ? CircleAlert : Info;
  return createPortal(
    <div className="toast-viewport" role="status" aria-live="polite">
      <div key={toast.id} className={`toast toast--${toast.tone}`}>
        <Icon size={17} aria-hidden="true" />
        <span>{toast.message}</span>
      </div>
    </div>,
    document.body,
  );
}
