import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { firstValueFrom } from 'rxjs';
import { ClientService, OptionalUser, Public } from '@libs/common';
import { SEARCH_PATTERNS } from '@libs/contracts';
import type { AuthenticatedUser } from '../passportjs/jwt.types';

@Controller()
@ApiTags('search')
export class SearchController {
  constructor(private readonly clientService: ClientService) {}

  @Public()
  @Get('search')
  @ApiOperation({ summary: 'Vietnamese unaccent + pg_trgm search across users, posts, hashtags' })
  search(
    @Query('q') q = '',
    @Query('type') type?: 'all' | 'users' | 'posts' | 'hashtags',
    @Query('limit') limit?: string,
    @OptionalUser() user?: AuthenticatedUser
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(SEARCH_PATTERNS.SEARCH, {
        q,
        type: type ?? 'all',
        viewerId: user?.userId ?? null,
        limit: limit ? Number(limit) : 20,
      })
    );
  }

  @Public()
  @Get('trending')
  @ApiOperation({ summary: 'Trending hashtags and hot posts' })
  trending(
    @Query('limit') limit?: string,
    @Query('windowHours') windowHours?: string,
    @OptionalUser() user?: AuthenticatedUser
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(SEARCH_PATTERNS.TRENDING, {
        limit: limit ? Number(limit) : 10,
        windowHours: windowHours ? Number(windowHours) : 48,
        viewerId: user?.userId ?? null,
      })
    );
  }

  @Public()
  @Get('explore')
  @ApiOperation({ summary: 'Explore feed combining trending, posts, and suggested users' })
  explore(
    @Query('limit') limit?: string,
    @OptionalUser() user?: AuthenticatedUser
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(SEARCH_PATTERNS.EXPLORE, {
        viewerId: user?.userId ?? null,
        limit: limit ? Number(limit) : 15,
      })
    );
  }
}
