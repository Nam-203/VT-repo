import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { SEARCH_PATTERNS } from '@libs/contracts';
import { SearchInput, SearchService } from './search.service';

@Controller()
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @MessagePattern(SEARCH_PATTERNS.SEARCH)
  search(@Payload() payload: SearchInput) {
    return this.searchService.search(payload);
  }

  @MessagePattern(SEARCH_PATTERNS.TRENDING)
  trending(
    @Payload()
    payload: {
      limit?: number;
      windowHours?: number;
      viewerId?: string | null;
    }
  ) {
    return this.searchService.getTrending(payload ?? {});
  }

  @MessagePattern(SEARCH_PATTERNS.EXPLORE)
  explore(@Payload() payload: { viewerId?: string | null; limit?: number }) {
    return this.searchService.getExplore(payload ?? {});
  }
}
