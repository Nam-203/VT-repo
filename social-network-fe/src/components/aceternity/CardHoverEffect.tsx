'use client';

import * as React from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { cn } from '@/lib/cn';

export interface HoverCardItem {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  badge?: string;
  href?: string;
}

interface CardHoverEffectProps {
  items: HoverCardItem[];
  className?: string;
  layoutId?: string;
}

/**
 * Aceternity Hover Card Grid with shared layoutId spring highlight.
 */
export function CardHoverEffect({
  items,
  className,
  layoutId = 'sn-hover-card-bg',
}: CardHoverEffectProps) {
  const [hoveredIndex, setHoveredIndex] = React.useState<number | null>(null);

  return (
    <div className={cn('grid gap-4 sm:grid-cols-2 lg:grid-cols-4', className)}>
      {items.map((item, idx) => {
        const inner = (
          <div
            className="group relative h-full p-1.5"
            onMouseEnter={() => setHoveredIndex(idx)}
            onMouseLeave={() => setHoveredIndex(null)}
          >
            <AnimatePresence>
              {hoveredIndex === idx && (
                <motion.span
                  layoutId={layoutId}
                  className="absolute inset-0 rounded-[calc(var(--radius-lg)+4px)] bg-[var(--accent-primary-soft)]"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1, transition: { duration: 0.16 } }}
                  exit={{ opacity: 0, transition: { duration: 0.16, delay: 0.08 } }}
                />
              )}
            </AnimatePresence>
            <div className="relative z-10 flex h-full flex-col rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)] transition-colors duration-200 group-hover:border-[var(--accent-primary)]/40">
              <div className="flex items-start justify-between gap-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--bg-surface-muted)]">
                  {item.icon}
                </span>
                {item.badge && (
                  <span className="rounded-full bg-[var(--accent-primary-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-primary)]">
                    {item.badge}
                  </span>
                )}
              </div>
              <h3 className="mt-4 text-sm font-semibold text-[var(--text-primary)]">
                {item.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                {item.description}
              </p>
            </div>
          </div>
        );

        if (item.href) {
          return (
            <Link key={item.id} href={item.href} className="block h-full focus-visible:outline-none">
              {inner}
            </Link>
          );
        }

        return (
          <div key={item.id} className="h-full">
            {inner}
          </div>
        );
      })}
    </div>
  );
}
