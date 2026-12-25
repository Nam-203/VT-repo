import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsOptional } from 'class-validator';

export class UpdateRoleDto {
  @ApiProperty({ example: 'manager', required: false })
  @IsOptional()
  name?: string;

  @ApiProperty({ example: false, required: false })
  @IsOptional()
  isAdmin?: boolean;

  @ApiProperty({ example: ['550e8400-e29b-41d4-a716-446655440000'], required: false })
  @IsArray()
  @IsOptional()
  permissionIds?: string[] | undefined;
}


