import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';

export type ToastTone = 'success' | 'info' | 'warning' | 'error';

export interface ToastItem {
  id: string;
  tone: ToastTone;
  message: string;
}

interface ToastLayerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastLayer({ toasts, onDismiss }: ToastLayerProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="toast-layer" aria-live="polite" aria-atomic="true">
      {toasts.map((toast) => {
        const Icon =
          toast.tone === 'success'
            ? CheckCircle2
            : toast.tone === 'info'
              ? Info
              : AlertTriangle;
        return (
          <div key={toast.id} className={`toast-item toast-${toast.tone}`} role="status">
            <Icon size={16} strokeWidth={1.6} aria-hidden="true" />
            <span>{toast.message}</span>
            <button
              type="button"
              className="icon-btn"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
