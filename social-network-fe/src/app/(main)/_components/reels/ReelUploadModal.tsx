'use client';

import * as React from 'react';
import { Button, Modal } from '@/components/ui';

interface ReelUploadModalProps {
  open: boolean;
  onClose: () => void;
  uploading: boolean;
  progress: number;
  onUpload: (file: File, caption: string, durationSeconds: number) => Promise<boolean>;
}

export function ReelUploadModal({
  open,
  onClose,
  uploading,
  progress,
  onUpload,
}: ReelUploadModalProps) {
  const [file, setFile] = React.useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [duration, setDuration] = React.useState(0);
  const [caption, setCaption] = React.useState('');

  React.useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0] ?? null;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(picked);
    setPreviewUrl(picked ? URL.createObjectURL(picked) : null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || uploading) return;
    const ok = await onUpload(file, caption, duration);
    if (ok) {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setFile(null);
      setPreviewUrl(null);
      setCaption('');
      setDuration(0);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Đăng video Reels (9:16)"
      description="Hỗ trợ MP4/MOV/WebM, dung lượng tối đa 150MB."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label className="block text-sm font-medium">Chọn file video</label>
          <input
            type="file"
            accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v"
            onChange={handleFileChange}
            className="block w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs file:mr-3 file:rounded-full file:border-0 file:bg-[var(--accent-primary-soft)] file:px-3 file:py-1 file:text-xs file:font-semibold file:text-[var(--accent-primary)]"
          />
        </div>

        {previewUrl && (
          <video
            src={previewUrl}
            controls
            muted
            playsInline
            onLoadedMetadata={(e) => setDuration(Math.round(e.currentTarget.duration || 0))}
            className="mx-auto max-h-64 rounded-2xl bg-black"
          />
        )}

        <div className="space-y-1.5">
          <label className="block text-sm font-medium">Mô tả & #hashtag</label>
          <textarea
            rows={3}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Viết vài dòng về video của bạn #reels #vietnam"
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
          />
        </div>

        {uploading && (
          <div className="space-y-1">
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface-muted)]">
              <div
                className="h-full rounded-full bg-[var(--accent-primary)] transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-xs text-[var(--text-muted)]">Đang tải lên... {progress}%</p>
          </div>
        )}

        <div className="flex justify-end gap-2">
          <Button variant="outline" type="button" onClick={onClose} disabled={uploading}>
            Hủy
          </Button>
          <Button variant="primary" type="submit" disabled={!file} loading={uploading}>
            {uploading ? `${progress}%` : 'Đăng Reels'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
