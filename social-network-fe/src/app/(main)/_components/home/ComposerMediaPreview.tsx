'use client';

import Image from 'next/image';
import { X } from 'lucide-react';
import type { SelectedMediaItem } from '@/hooks/useHomeFeed';

interface ComposerMediaPreviewProps {
  items: SelectedMediaItem[];
  onRemove: (idx: number) => void;
}

export function ComposerMediaPreview({ items, onRemove }: ComposerMediaPreviewProps) {
  if (items.length === 0) return null;
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {items.map((item, idx) => (
        <div
          key={item.previewUrl}
          className="relative aspect-video overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-black/5"
        >
          {item.kind === 'VIDEO' ? (
            <video
              src={item.previewUrl}
              muted
              controls
              playsInline
              className="h-full w-full bg-black object-cover"
            />
          ) : (
            <Image
              src={item.previewUrl}
              alt={`Ảnh đính kèm ${idx + 1}`}
              fill
              unoptimized
              className="object-cover"
            />
          )}
          <button
            type="button"
            onClick={() => onRemove(idx)}
            aria-label={item.kind === 'VIDEO' ? 'Xóa video' : 'Xóa ảnh'}
            className="absolute right-1.5 top-1.5 z-10 inline-flex h-6 w-6 items-center justify-center rounded-full bg-black/65 text-white hover:bg-black cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
