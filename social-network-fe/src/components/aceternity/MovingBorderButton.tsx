'use client';

import * as React from 'react';
import { motion } from 'motion/react';
import { cn } from '@/lib/cn';

interface MovingBorderButtonProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Aceternity-inspired animated gradient border CTA wrapper.
 */
export function MovingBorderButton({ children, className }: MovingBorderButtonProps) {
  return (
    <div className={cn('relative inline-flex overflow-hidden rounded-[var(--radius-lg)] p-[1.5px]', className)}>
      <motion.span
        aria-hidden="true"
        className="absolute inset-[-120%]"
        style={{
          background:
            'conic-gradient(from 0deg, transparent 0%, #2563EB 20%, #0D9488 38%, transparent 55%)',
        }}
        animate={{ rotate: 360 }}
        transition={{ repeat: Infinity, duration: 4.5, ease: 'linear' }}
      />
      <span className="relative z-10 inline-flex items-center justify-center gap-2 rounded-[calc(var(--radius-lg)-1.5px)] bg-[var(--text-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--text-inverse)] transition-opacity hover:opacity-95">
        {children}
      </span>
    </div>
  );
}
