import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty } from "class-validator";

    export class CreatePermissionDto {
        @ApiProperty({ example: 'create_user' })
        @IsNotEmpty()
        name!:   string;
    }

    export class UpdatePermissionDto {
        @ApiProperty({ example: 'update_user' })
        @IsNotEmpty()
        name!:   string;
    }   