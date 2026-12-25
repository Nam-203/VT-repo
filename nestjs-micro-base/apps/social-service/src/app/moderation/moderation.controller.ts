import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { MODERATION_PATTERNS } from '@libs/contracts';
import {
  AppealStatus,
  ReportStatus,
  ReportTargetType,
} from './moderation.entities';
import { ModerationService } from './moderation.service';

@Controller()
export class ModerationController {
  constructor(private readonly moderationService: ModerationService) {}

  @MessagePattern(MODERATION_PATTERNS.CREATE_REPORT)
  createReport(
    @Payload()
    p: {
      reporterId: string;
      targetType: ReportTargetType;
      targetId: string;
      reasonCode: string;
      description?: string;
    }
  ) {
    return this.moderationService.createReport(p);
  }

  @MessagePattern(MODERATION_PATTERNS.LIST_REPORTS)
  listReports(@Payload() p: { status?: ReportStatus; limit?: number }) {
    return this.moderationService.listReports(p ?? {});
  }

  @MessagePattern(MODERATION_PATTERNS.RESOLVE_REPORT)
  resolveReport(
    @Payload()
    p: {
      reportId: string;
      resolution: 'RESOLVED' | 'DISMISSED';
      note: string;
      actorId: string;
      actorRole: string;
      ipAddress?: string;
      userAgent?: string;
    }
  ) {
    return this.moderationService.resolveReport(p);
  }

  @MessagePattern(MODERATION_PATTERNS.CREATE_APPEAL)
  createAppeal(
    @Payload()
    p: { reportId: string; appellantId: string; reason: string }
  ) {
    return this.moderationService.createAppeal(p);
  }

  @MessagePattern(MODERATION_PATTERNS.LIST_APPEALS)
  listAppeals(@Payload() p: { status?: AppealStatus; limit?: number }) {
    return this.moderationService.listAppeals(p ?? {});
  }

  @MessagePattern(MODERATION_PATTERNS.RESOLVE_APPEAL)
  resolveAppeal(
    @Payload()
    p: {
      appealId: string;
      status: 'APPROVED' | 'REJECTED';
      note: string;
      actorId: string;
      actorRole: string;
      ipAddress?: string;
      userAgent?: string;
    }
  ) {
    return this.moderationService.resolveAppeal(p);
  }
}
