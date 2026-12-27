import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell } from '../icons';
import { SPRING_SNAPPY } from '../motion/springs';

export interface ToastMessage {
  id: number;
  text: string;
  kind?: 'default' | 'reminder';
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastSnackbarProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export const ToastSnackbar: React.FC<ToastSnackbarProps> = ({ toast, onDismiss }) => {
  return (
    <div className="toast-region" aria-live="polite">
      <AnimatePresence>
        {toast ? (
          <motion.div
            key={toast.id}
            className="toast-snackbar"
            role={toast.kind === 'reminder' ? 'alert' : 'status'}
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={SPRING_SNAPPY}
          >
            {toast.kind === 'reminder' ? (
              <Bell size={15} aria-hidden="true" style={{ flexShrink: 0, color: 'var(--accent-ink)' }} />
            ) : null}
            <span>{toast.text}</span>
            {toast.actionLabel && toast.onAction ? (
              <button
                type="button"
                className="toast-action"
                onClick={() => {
                  toast.onAction?.();
                  onDismiss();
                }}
              >
                {toast.actionLabel}
              </button>
            ) : null}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
};
