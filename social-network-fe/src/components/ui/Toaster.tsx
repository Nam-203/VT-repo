'use client';

import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { dismissToast, type ToastVariant } from '@/store/slices/ui.slice';
import { cn } from '@/lib/cn';

const variantStyles: Record<
  ToastVariant,
  { icon: React.ComponentType<{ className?: string }>; cls: string }
> = {
  success: { icon: CheckCircle2, cls: 'border-[var(--success)]/35 text-[var(--success)]' },
  error: { icon: AlertCircle, cls: 'border-[var(--danger)]/35 text-[var(--danger)]' },
  warning: { icon: AlertCircle, cls: 'border-[var(--warning)]/35 text-[var(--warning)]' },
  info: { icon: Info, cls: 'border-[var(--info)]/35 text-[var(--info)]' },
};

export function Toaster() {
  const items = useAppSelector((s) => s.ui.toasts);
  const dispatch = useAppDispatch();

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-20 right-4 z-[80] flex w-[min(92vw,360px)] flex-col gap-2 md:bottom-5"
    >
      <AnimatePresence>
        {items.map((item) => {
          const { icon: Icon, cls } = variantStyles[item.variant];
          return (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              className={cn(
                'pointer-events-auto flex items-start gap-3 rounded-2xl border bg-[var(--bg-surface)] p-3.5 shadow-[var(--shadow-md)]',
                cls
              )}
            >
              <Icon className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="min-w-0 flex-1 text-[var(--text-primary)]">
                <p className="text-sm font-semibold">{item.title}</p>
                {item.description && (
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    {item.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dispatch(dismissToast(item.id))}
                aria-label="Đóng thông báo"
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
