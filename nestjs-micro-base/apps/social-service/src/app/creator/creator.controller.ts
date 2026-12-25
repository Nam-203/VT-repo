import { Controller, UseFilters } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { CREATOR_PATTERNS } from '@libs/contracts';
import { AllRpcExceptionsFilter } from '@libs/common';
import { CreatorService } from './creator.service';

@Controller()
@UseFilters(AllRpcExceptionsFilter)
export class CreatorController {
  constructor(private readonly creatorService: CreatorService) {}

  @MessagePattern(CREATOR_PATTERNS.DRAFTS_LIST)
  listDrafts(@Payload() p: { authorId: string }) {
    return this.creatorService.listDrafts(p.authorId);
  }

  @MessagePattern(CREATOR_PATTERNS.DRAFTS_SAVE)
  saveDraft(
    @Payload()
    p: {
      authorId: string;
      id?: string;
      content: string;
      contentWarning?: string | null;
      mediaIds?: string[];
      pollOptions?: string[];
      scheduledAt?: string | null;
    }
  ) {
    return this.creatorService.saveDraft(p);
  }

  @MessagePattern(CREATOR_PATTERNS.DRAFTS_DELETE)
  deleteDraft(@Payload() p: { id: string; authorId: string }) {
    return this.creatorService.deleteDraft(p.id, p.authorId);
  }

  @MessagePattern(CREATOR_PATTERNS.DRAFTS_PUBLISH)
  publishDraft(@Payload() p: { id: string; authorId: string }) {
    return this.creatorService.publishDraft(p.id, p.authorId);
  }

  @MessagePattern(CREATOR_PATTERNS.PUBLISH_DUE)
  publishDue() {
    return this.creatorService.publishDueScheduledDrafts();
  }

  @MessagePattern(CREATOR_PATTERNS.ANALYTICS)
  analytics(@Payload() p: { authorId: string }) {
    return this.creatorService.getAnalytics(p.authorId);
  }
}
