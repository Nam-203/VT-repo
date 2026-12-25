import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, Matches } from "class-validator";

export class UpdateUserDto {
    @ApiProperty({ example: 'John Doe', required: false })
    @IsOptional()
    @IsString() 
    name?: string;

    @ApiProperty({ example: 'john.doe@example.com', required: false })
    @IsOptional()
    @IsString()
    email?: string;

    @ApiProperty({ example: '0123456789', required: false })
    @IsOptional()
    @IsString()
    @Matches(/^\d{10}$/)    
    phone?: string;

    @ApiProperty({ example: '123 Main St', required: false })
    @IsOptional()
    @IsString()
    address?: string;
}
