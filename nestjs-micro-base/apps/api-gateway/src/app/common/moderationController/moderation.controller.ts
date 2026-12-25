import { BadRequestException, Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { firstValueFrom } from 'rxjs';
import { ClientService, CurrentUser } from '@libs/common';
import { MODERATION_PATTERNS } from '@libs/contracts';

@Controller()
@ApiTags('moderation')
@ApiBearerAuth()
export class ModerationController {
  constructor(private readonly clientService: ClientService) {}

  @Post('reports')
  @ApiOperation({ summary: 'Report a user, post, message, or community' })
  createReport(
    @CurrentUser('userId') reporterId: string,
    @Body()
    body: {
      targetType: 'USER' | 'POST' | 'MESSAGE' | 'COMMUNITY';
      targetId: string;
      reasonCode: string;
      description?: string;
    }
  ) {
    if (!body?.targetType || !body?.targetId || !body?.reasonCode) {
      throw new BadRequestException(
        'targetType, targetId, and reasonCode are required'
      );
    }
    return firstValueFrom(
      this.clientService.socialClient.send(MODERATION_PATTERNS.CREATE_REPORT, {
        reporterId,
        targetType: body.targetType,
        targetId: body.targetId,
        reasonCode: body.reasonCode,
        description: body.description,
      })
    );
  }

  @Post('appeals')
  @ApiOperation({ summary: 'Submit an appeal against a moderation report' })
  createAppeal(
    @CurrentUser('userId') appellantId: string,
    @Body() body: { reportId: string; reason: string }
  ) {
    if (!body?.reportId || !body?.reason?.trim()) {
      throw new BadRequestException('reportId and reason are required');
    }
    return firstValueFrom(
      this.clientService.socialClient.send(MODERATION_PATTERNS.CREATE_APPEAL, {
        reportId: body.reportId,
        appellantId,
        reason: body.reason,
      })
    );
  }
}
