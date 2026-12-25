import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { firstValueFrom } from 'rxjs';
import { ClientService, CurrentUser } from '@libs/common';
import { POST_PATTERNS } from '@libs/contracts';

@Controller('bookmarks')
@ApiTags('bookmarks')
@ApiBearerAuth()
export class BookmarksController {
  constructor(private readonly clientService: ClientService) {}

  @Get()
  @ApiOperation({ summary: 'List bookmarked posts and reels for authenticated user' })
  list(
    @CurrentUser('userId') userId: string,
    @Query('type') type?: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(POST_PATTERNS.BOOKMARKS_LIST, {
        userId,
        type: type ?? 'all',
      })
    );
  }
}
