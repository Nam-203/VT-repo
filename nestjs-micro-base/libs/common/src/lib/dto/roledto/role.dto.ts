import {
  IsNotEmpty,
  IsBoolean,
  IsOptional,
  IsString,
  ArrayNotEmpty,
  IsArray,
  IsInt,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateRoleDto {
  @ApiProperty({ example: 'admin' })
  @IsNotEmpty()
  @IsString()
  name!: string;

  @ApiProperty({ example: true, required: false })
  @IsBoolean()
  @IsOptional()
  isAdmin?: boolean = false;
}

export class UpdateRole {
  @ApiProperty({ example: 'manager' })
  @IsNotEmpty()
  @IsString()
  name!: string;

  @ApiProperty({ example: false, required: false })
  @IsBoolean()
  @IsOptional()
  isAdmin?: boolean = false;

  @ApiProperty({ example: [1, 2, 3], required: false })
  @IsArray()
  @ArrayNotEmpty()
  @IsInt({ each: true })
  @IsOptional()
  permissions?: number[];
}
