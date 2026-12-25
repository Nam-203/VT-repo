import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { firstValueFrom } from 'rxjs';
import { ClientService, CurrentUser } from '@libs/common';
import { CREATOR_PATTERNS } from '@libs/contracts';

@Controller('creator')
@ApiTags('creator')
@ApiBearerAuth()
export class CreatorController {
  constructor(private readonly clientService: ClientService) {}

  @Get('drafts')
  @ApiOperation({ summary: 'List drafts and scheduled posts for current author' })
  listDrafts(@CurrentUser('userId') authorId: string) {
    return firstValueFrom(
      this.clientService.socialClient.send(CREATOR_PATTERNS.DRAFTS_LIST, {
        authorId,
      })
    );
  }

  @Post('drafts')
  @ApiOperation({ summary: 'Create or update a draft / scheduled post' })
  saveDraft(
    @CurrentUser('userId') authorId: string,
    @Body()
    body: {
      id?: string;
      content: string;
      contentWarning?: string | null;
      mediaIds?: string[];
      pollOptions?: string[];
      scheduledAt?: string | null;
    }
  ) {
    if (!body?.content?.trim() && !(body?.mediaIds?.length)) {
      throw new BadRequestException('Draft content or media is required');
    }
    return firstValueFrom(
      this.clientService.socialClient.send(CREATOR_PATTERNS.DRAFTS_SAVE, {
        authorId,
        ...body,
      })
    );
  }

  @Delete('drafts/:id')
  deleteDraft(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('userId') authorId: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(CREATOR_PATTERNS.DRAFTS_DELETE, {
        id,
        authorId,
      })
    );
  }

  @Post('drafts/:id/publish')
  publishDraft(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('userId') authorId: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(CREATOR_PATTERNS.DRAFTS_PUBLISH, {
        id,
        authorId,
      })
    );
  }

  @Get('analytics')
  @ApiOperation({ summary: 'Get real engagement analytics for current author' })
  getAnalytics(@CurrentUser('userId') authorId: string) {
    return firstValueFrom(
      this.clientService.socialClient.send(CREATOR_PATTERNS.ANALYTICS, {
        authorId,
      })
    );
  }
}
