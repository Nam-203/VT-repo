import { ApiProperty } from '@nestjs/swagger';

/**
 * Pagination metadata returned alongside paginated list responses.
 */
export class PaginationMetaResponse {
  @ApiProperty({ example: 42 })
  readonly total!: number;

  @ApiProperty({ example: 1 })
  readonly page!: number;

  @ApiProperty({ example: 10 })
  readonly limit!: number;

  @ApiProperty({ example: 5 })
  readonly totalPages!: number;

  @ApiProperty({ example: true })
  readonly hasNextPage!: boolean;
}

