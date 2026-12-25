'use client';

import { motion } from 'motion/react';
import { cn } from '@/lib/cn';

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  className?: string;
}

export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  className,
}: SwitchProps) {
  const toggle = (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-transparent p-0.5 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer',
        checked ? 'bg-[var(--accent-primary)]' : 'bg-[var(--border-strong)]'
      )}
    >
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 520, damping: 34 }}
        className={cn(
          'pointer-events-none block h-5 w-5 rounded-full bg-white shadow-sm',
          checked ? 'ml-auto' : 'ml-0'
        )}
      />
    </button>
  );

  if (!label && !description) {
    return toggle;
  }

  return (
    <div
      className={cn(
        'flex items-center justify-between gap-4',
        disabled && 'opacity-60',
        className
      )}
    >
      <div className="min-w-0">
        {label && (
          <p className="text-sm font-semibold text-[var(--text-primary)]">{label}</p>
        )}
        {description && (
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{description}</p>
        )}
      </div>
      {toggle}
    </div>
  );
}
