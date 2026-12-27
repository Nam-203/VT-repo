'use client';

import * as React from 'react';
import { motion } from 'motion/react';
import { cn } from '@/lib/cn';

export interface TabOption<T extends string> {
  id: T;
  label: string;
  badge?: number;
}

export function Tabs<T extends string>({
  options,
  value,
  onChange,
  layoutId = 'sn-tabs-indicator',
  className,
}: {
  options: TabOption<T>[];
  value: T;
  onChange: (next: T) => void;
  layoutId?: string;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn(
        'no-scrollbar flex items-center gap-1 overflow-x-auto rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/75 p-1',
        className
      )}
    >
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            className={cn(
              'relative inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap',
              active
                ? 'font-semibold text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                className="absolute inset-0 rounded-full bg-[var(--bg-surface)] shadow-[var(--shadow-xs)]"
              />
            )}
            <span className="relative z-10">{opt.label}</span>
            {typeof opt.badge === 'number' && opt.badge > 0 && (
              <span className="relative z-10 rounded-full bg-[var(--accent-primary)] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                {opt.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
