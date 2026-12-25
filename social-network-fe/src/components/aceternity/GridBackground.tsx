import * as React from 'react';
import { cn } from '@/lib/cn';

interface GridBackgroundProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Clean Aceternity-style subtle grid background with radial fade mask.
 */
export function GridBackground({ children, className }: GridBackgroundProps) {
  return (
    <div className={cn('relative overflow-x-clip', className)}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-20"
        style={{
          backgroundImage:
            'linear-gradient(to right, var(--border-subtle) 1px, transparent 1px), linear-gradient(to bottom, var(--border-subtle) 1px, transparent 1px)',
          backgroundSize: '44px 44px',
          maskImage: 'radial-gradient(ellipse 75% 65% at 50% 25%, #000 35%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 75% 65% at 50% 25%, #000 35%, transparent 100%)',
        }}
      />
      {children}
    </div>
  );
}
