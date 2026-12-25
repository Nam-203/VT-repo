import { BadRequestException, Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { firstValueFrom } from 'rxjs';
import { ClientService, CurrentUser } from '@libs/common';
import { AI_PATTERNS } from '@libs/contracts';

const ALLOWED_MODES = new Set([
  'rewrite',
  'spellcheck',
  'translate_vi_en',
  'translate_en_vi',
  'hashtags',
  'summarize',
]);

@Controller('ai')
@ApiTags('ai')
@ApiBearerAuth()
export class AiController {
  constructor(private readonly clientService: ClientService) {}

  @Post('assist')
  @ApiOperation({
    summary:
      'Request AI writing/summarization suggestion (read-only, never auto-posts)',
  })
  assist(
    @CurrentUser('userId') userId: string,
    @Body()
    body: {
      mode: string;
      text?: string;
      postId?: string;
    }
  ) {
    if (!body?.mode || !ALLOWED_MODES.has(body.mode)) {
      throw new BadRequestException('Invalid AI assist mode');
    }
    return firstValueFrom(
      this.clientService.socialClient.send(AI_PATTERNS.ASSIST, {
        userId,
        mode: body.mode,
        text: body.text,
        postId: body.postId,
      })
    );
  }
}
