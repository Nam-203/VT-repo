'use client';

import * as React from 'react';
import { Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui';
import { socialService, type AiAssistMode, type AiAssistResponse } from '@/services/social.service';
import { useToast } from '@/hooks/useToast';
import { ApiError } from '@/lib/http/api-error';

const AI_ACTIONS: Array<{ mode: AiAssistMode; label: string }> = [
  { mode: 'rewrite', label: 'Viết mượt hơn' },
  { mode: 'spellcheck', label: 'Sửa chính tả' },
  { mode: 'hashtags', label: 'Gợi ý #hashtag' },
  { mode: 'translate_vi_en', label: 'Dịch VI → EN' },
  { mode: 'translate_en_vi', label: 'Dịch EN → VI' },
];

interface ComposerAiPanelProps {
  draft: string;
  onApply: (mode: AiAssistMode, suggestion: string) => void;
  onClose: () => void;
}

export function ComposerAiPanel({ draft, onApply, onClose }: ComposerAiPanelProps) {
  const toast = useToast();
  const [loading, setLoading] = React.useState(false);
  const [result, setResult] = React.useState<AiAssistResponse | null>(null);

  const runAssist = async (mode: AiAssistMode) => {
    if (!draft.trim()) {
      toast.info('Hãy nhập nội dung trước để trợ lý AI hỗ trợ');
      return;
    }
    setLoading(true);
    try {
      const res = await socialService.aiAssist({ mode, text: draft });
      if (res.data) setResult(res.data);
    } catch (err) {
      toast.error(
        'Chưa thể gọi trợ lý AI',
        err instanceof ApiError ? err.message : 'Vui lòng đăng nhập và thử lại.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-2.5 rounded-xl border border-[var(--accent-primary)]/25 bg-[var(--accent-primary-soft)]/50 p-3">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary)]">
          <Sparkles className="h-3.5 w-3.5" /> Trợ lý AI (chỉ gợi ý, không tự đăng)
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng trợ lý AI"
          className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {AI_ACTIONS.map((a) => (
          <button
            key={a.mode}
            type="button"
            disabled={loading}
            onClick={() => void runAssist(a.mode)}
            className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium hover:border-[var(--accent-primary)] disabled:opacity-50 cursor-pointer"
          >
            {a.label}
          </button>
        ))}
      </div>
      {loading && <p className="text-xs text-[var(--text-muted)]">Đang phân tích nội dung...</p>}
      {result && !loading && (
        <div className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-xs">
          <p className="whitespace-pre-wrap text-[var(--text-primary)]">{result.suggestion}</p>
          <p className="text-[11px] text-[var(--text-muted)]">{result.note}</p>
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" type="button" onClick={() => setResult(null)}>
              Bỏ qua
            </Button>
            <Button
              size="sm"
              variant="primary"
              type="button"
              onClick={() => {
                onApply(result.mode, result.suggestion);
                setResult(null);
              }}
            >
              Áp dụng
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
