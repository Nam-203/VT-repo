'use client';

import { motion } from 'motion/react';
import { cn } from '@/lib/cn';

interface TextGenerateEffectProps {
  words: string;
  className?: string;
}

/**
 * Aceternity-inspired staggered word reveal using motion/react.
 */
export function TextGenerateEffect({ words, className }: TextGenerateEffectProps) {
  const parts = words.trim().split(/\s+/);

  return (
    <h1 className={cn('text-3xl font-bold leading-tight tracking-tight sm:text-5xl', className)}>
      {parts.map((word, index) => (
        <motion.span
          key={`${word}-${index}`}
          initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{
            duration: 0.35,
            delay: Math.min(index * 0.04, 0.55),
            ease: [0.2, 0, 0, 1],
          }}
          className="inline-block mr-[0.26em]"
        >
          {word}
        </motion.span>
      ))}
    </h1>
  );
}
