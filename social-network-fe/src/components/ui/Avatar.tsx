import * as React from 'react';
import Image from 'next/image';
import { cn } from '@/lib/cn';

export interface AvatarProps {
  src?: string | null;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const sizeMap = {
  xs: { cls: 'h-6 w-6 text-[10px]', px: 24 },
  sm: { cls: 'h-8 w-8 text-xs', px: 32 },
  md: { cls: 'h-10 w-10 text-sm', px: 40 },
  lg: { cls: 'h-14 w-14 text-base', px: 56 },
  xl: { cls: 'h-20 w-20 text-xl', px: 80 },
} as const;

export function Avatar({ src, name, size = 'md', className }: AvatarProps) {
  const initials = (name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const dims = sizeMap[size];

  if (src) {
    return (
      <Image
        src={src}
        alt={name}
        width={dims.px}
        height={dims.px}
        className={cn(
          'shrink-0 rounded-full object-cover border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]',
          dims.cls,
          className
        )}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-[var(--accent-primary-soft)] font-semibold text-[var(--accent-primary)] select-none',
        dims.cls,
        className
      )}
    >
      {initials || '?'}
    </span>
  );
}
