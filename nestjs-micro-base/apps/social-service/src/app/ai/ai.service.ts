import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RedisService } from '@libs/common';
import { Post } from '../posts/post.entity';
import { SocialGraphService } from '../social-graph/social-graph.service';

export type AiAssistMode =
  | 'rewrite'
  | 'spellcheck'
  | 'translate_vi_en'
  | 'translate_en_vi'
  | 'hashtags'
  | 'summarize';

export interface AiAssistResult {
  mode: AiAssistMode;
  suggestion: string;
  hashtags?: string[];
  provider: 'gemini' | 'local-fallback';
  note: string;
}

const STOP_WORDS = new Set([
  'của', 'và', 'là', 'có', 'một', 'những', 'các', 'cho', 'với', 'trong', 'này',
  'được', 'không', 'rất', 'để', 'từ', 'khi', 'như', 'về', 'hay', 'thì', 'mà',
  'cũng', 'tôi', 'bạn', 'mình', 'hôm', 'nay', 'rồi', 'the', 'and', 'for', 'with',
  'this', 'that', 'from', 'have', 'are', 'was', 'will', 'you', 'your',
]);

@Injectable()
export class AiService {
  constructor(
    private readonly configService: ConfigService,
    @InjectRepository(Post) private readonly postRepo: Repository<Post>,
    private readonly graphService: SocialGraphService,
    @Optional() private readonly redisService?: RedisService
  ) {}

  async assist(input: {
    userId: string;
    mode: AiAssistMode;
    text?: string;
    postId?: string;
  }): Promise<AiAssistResult> {
    if (this.redisService) {
      const allowed = await this.redisService
        .checkRateLimit(`rl:ai:${input.userId}`, 10, 60)
        .catch(() => true);
      if (!allowed) {
        throw new HttpException(
          'Bạn đã vượt giới hạn 10 lượt AI/phút, vui lòng đợi một lát.',
          HttpStatus.TOO_MANY_REQUESTS
        );
      }
    }
    let sourceText = (input.text ?? '').trim();

    if (input.mode === 'summarize' && input.postId) {
      const post = await this.postRepo.findOne({ where: { id: input.postId } });
      if (!post) throw new BadRequestException('Post not found');
      if (await this.graphService.checkBlockedBetween(input.userId, post.authorId)) {
        throw new ForbiddenException('Cannot summarize this post');
      }
      const replies = await this.postRepo.find({
        where: { parentPostId: input.postId },
        order: { createdAt: 'ASC' },
        take: 15,
      });
      sourceText = [
        `Bài viết gốc: ${post.content}`,
        ...replies.map((r, i) => `Phản hồi ${i + 1}: ${r.content}`),
      ].join('\n');
    }

    if (!sourceText) {
      throw new BadRequestException('Vui lòng nhập nội dung để trợ lý AI hỗ trợ.');
    }

    const clipped = sourceText.slice(0, 4000);
    const apiKey = this.configService.get<string>('GEMINI_API_KEY')?.trim();

    if (apiKey) {
      try {
        const model =
          this.configService.get<string>('GEMINI_MODEL')?.trim() ||
          'gemini-2.0-flash';
        const prompt = this.buildPrompt(input.mode, clipped);
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: prompt }] }],
              generationConfig: { temperature: 0.4, maxOutputTokens: 450 },
            }),
            signal: AbortSignal.timeout(10_000),
          }
        );
        if (res.ok) {
          const data = (await res.json()) as {
            candidates?: Array<{
              content?: { parts?: Array<{ text?: string }> };
            }>;
          };
          const output =
            data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';
          if (output) {
            const hashtags =
              input.mode === 'hashtags' ? this.extractHashtags(output) : undefined;
            return {
              mode: input.mode,
              suggestion: output,
              hashtags,
              provider: 'gemini',
              note: 'Gợi ý từ AI — chỉ áp dụng khi bạn bấm chọn.',
            };
          }
        }
      } catch {
        // gracefully fall back to deterministic local helper
      }
    }

    return this.runLocalFallback(input.mode, clipped);
  }

  private buildPrompt(mode: AiAssistMode, text: string): string {
    const instructions: Record<AiAssistMode, string> = {
      rewrite:
        'Viết lại nội dung mạng xã hội sau cho tự nhiên, súc tích, cuốn hút bằng tiếng Việt. Chỉ trả về nội dung đã viết lại:',
      spellcheck:
        'Sửa lỗi chính tả, dấu câu tiếng Việt nhưng giữ nguyên ý nghĩa và giọng văn. Chỉ trả về văn bản đã sửa:',
      translate_vi_en:
        'Dịch tự nhiên đoạn văn tiếng Việt sau sang tiếng Anh. Chỉ trả về bản dịch:',
      translate_en_vi:
        'Dịch tự nhiên đoạn văn tiếng Anh sau sang tiếng Việt. Chỉ trả về bản dịch:',
      hashtags:
        'Đề xuất 4 đến 6 hashtag tiếng Việt/Anh phù hợp nhất cho bài viết sau, phân cách bằng dấu cách (bắt đầu bằng #). Chỉ trả về hashtag:',
      summarize:
        'Tóm tắt ngắn gọn nội dung chính và các ý phản hồi nổi bật trong 2-3 gạch đầu dòng tiếng Việt:',
    };
    return `${instructions[mode]}\n\n${text}`;
  }

  private extractHashtags(raw: string): string[] {
    return Array.from(
      new Set(
        Array.from(raw.matchAll(/#([a-zA-Z0-9_\u00C0-\u1EF9]{2,40})/g)).map(
          (m) => `#${m[1]}`
        )
      )
    ).slice(0, 8);
  }

  private runLocalFallback(mode: AiAssistMode, text: string): AiAssistResult {
    const normalized = text
      .replace(/\s+/g, ' ')
      .replace(/\s+([,.!?;:])/g, '$1')
      .replace(/([,.!?;:])([^\s\d])/g, '$1 $2')
      .trim();
    const capitalized =
      normalized.charAt(0).toUpperCase() + normalized.slice(1);

    if (mode === 'spellcheck') {
      const fixed = /[.!?]$/.test(capitalized) ? capitalized : `${capitalized}.`;
      return {
        mode,
        suggestion: fixed,
        provider: 'local-fallback',
        note: 'Đã chuẩn hóa khoảng trắng và dấu câu (chế độ cục bộ).',
      };
    }

    if (mode === 'rewrite') {
      const rewritten = /[.!?]$/.test(capitalized)
        ? capitalized
        : `${capitalized}!`;
      return {
        mode,
        suggestion: `${rewritten}\n\nBạn nghĩ sao về chủ đề này?`,
        provider: 'local-fallback',
        note: 'Bản gợi ý cục bộ — thêm GEMINI_API_KEY để viết lại nâng cao.',
      };
    }

    if (mode === 'hashtags') {
      const words = normalized
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
      const freq = new Map<string, number>();
      for (const w of words) {
        freq.set(w, (freq.get(w) ?? 0) + 1);
      }
      const tags = Array.from(freq.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([w]) => `#${w.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '')}`)
        .filter((t) => t.length >= 3);
      const finalTags = Array.from(new Set([...tags, '#VongTron', '#VietNam'])).slice(0, 5);
      return {
        mode,
        suggestion: finalTags.join(' '),
        hashtags: finalTags,
        provider: 'local-fallback',
        note: 'Hashtag trích xuất từ từ khóa nổi bật (chế độ cục bộ).',
      };
    }

    if (mode === 'summarize') {
      const lines = text
        .split(/\n+/)
        .map((l) => l.trim())
        .filter(Boolean);
      const bullets = lines.slice(0, 3).map((l) => `• ${l.slice(0, 120)}${l.length > 120 ? '…' : ''}`);
      return {
        mode,
        suggestion: bullets.join('\n'),
        provider: 'local-fallback',
        note: `Tóm tắt nhanh ${lines.length} ý (chế độ cục bộ).`,
      };
    }

    return {
      mode,
      suggestion: capitalized,
      provider: 'local-fallback',
      note: 'Để dịch thuật tự động VI↔EN, hãy cấu hình GEMINI_API_KEY trong backend.',
    };
  }
}
