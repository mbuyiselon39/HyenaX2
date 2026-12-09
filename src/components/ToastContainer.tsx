import React from 'react';
import { useApp } from '../context/AppContext.tsx';
import { X, Info, CheckCircle2, AlertTriangle, AlertCircle } from 'lucide-react';

export const ToastContainer: React.FC = () => {
  const { toasts, removeToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-[72px] lg:bottom-6 left-3 right-3 sm:left-auto sm:right-6 z-50 flex flex-col gap-2.5 sm:max-w-sm sm:w-full pointer-events-none">
      {toasts.map(t => {
        let accentColor = 'text-[var(--primary)]';
        let borderColor = 'border-[var(--border)]';
        let Icon = Info;

        if (t.type === 'success') {
          accentColor = 'text-[var(--success)]';
          borderColor = 'border-[var(--success)]/40';
          Icon = CheckCircle2;
        } else if (t.type === 'warning') {
          accentColor = 'text-[var(--warning)]';
          borderColor = 'border-[var(--warning)]/40';
          Icon = AlertTriangle;
        } else if (t.type === 'error') {
          accentColor = 'text-[var(--danger)]';
          borderColor = 'border-[var(--danger)]/40';
          Icon = AlertCircle;
        }

        return (
          <div
            key={t.id}
            className={`pointer-events-auto card flex items-start gap-3 p-3.5 animate-in slide-in-from-bottom-2 ${borderColor}`}
          >
            <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${accentColor}`} />
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="font-semibold text-xs text-[var(--text)]">{t.title}</div>
              <div className="text-xs leading-relaxed text-[var(--text-muted)]">{t.message}</div>
              <div className="text-[11px] font-num text-[var(--text-muted)] mt-1">{t.time}</div>
            </div>
            <button
              onClick={() => removeToast(t.id)}
              aria-label="Dismiss notification"
              className="text-[var(--text-muted)] hover:text-[var(--text)] shrink-0 min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-1 cursor-pointer rounded-[var(--radius-sm)]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
