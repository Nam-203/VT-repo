import { BadRequestException, Controller } from '@nestjs/common';
import { PermissionService } from './permission.service';
import { MESSAGEPATTERN } from '@libs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
@Controller('permission')
export class PermissionController {
        constructor(private readonly PermissionService: PermissionService) { }
        @MessagePattern(MESSAGEPATTERN.PERMISSION.GET_ALL_PERMISSIONS)
        async getAllPermissions() {
                console.log('getAllPermissions');
                const permissions = await this.PermissionService.findAll();
                console.log(permissions);
                return permissions;
        }
        @MessagePattern(MESSAGEPATTERN.PERMISSION.GET_PERMISSION_BY_ID)
        async getPermissionById(@Payload() id: string) {
                if (!id) {
                        throw new BadRequestException('Id not found');
                }
                return await this.PermissionService.getPermissionById(id);
        }

}
