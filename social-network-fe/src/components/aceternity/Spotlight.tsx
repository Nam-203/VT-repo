'use client';

import { cn } from '@/lib/cn';

interface SpotlightProps {
  className?: string;
  fill?: string;
}

/**
 * Aceternity-inspired radial spotlight aura tuned to Modern Editorial Minimal tokens.
 */
export function Spotlight({ className, fill = '#2563EB' }: SpotlightProps) {
  return (
    <svg
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute -top-28 left-1/2 -z-10 h-[560px] w-[1100px] -translate-x-1/2 opacity-20 dark:opacity-30 transition-opacity duration-500',
        className
      )}
      viewBox="0 0 1100 560"
      fill="none"
    >
      <g filter="url(#sn-spotlight-blur)">
        <ellipse cx="440" cy="210" rx="340" ry="150" fill={fill} fillOpacity="0.45" />
        <ellipse cx="720" cy="240" rx="260" ry="130" fill="#0D9488" fillOpacity="0.32" />
      </g>
      <defs>
        <filter
          id="sn-spotlight-blur"
          x="0"
          y="-60"
          width="1100"
          height="580"
          filterUnits="userSpaceOnUse"
          colorInterpolationFilters="sRGB"
        >
          <feGaussianBlur stdDeviation="80" />
        </filter>
      </defs>
    </svg>
  );
}
