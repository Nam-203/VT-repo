import {
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ClientService, MESSAGEPATTERN } from '@libs/common';
import { firstValueFrom } from 'rxjs';

@Controller('permissions')
@ApiTags('Permissions')
@ApiBearerAuth()
@ApiResponse({ status: 400, description: 'Bad Request' })
@ApiResponse({ status: 401, description: 'Unauthorized' })
@ApiResponse({ status: 403, description: 'Forbidden' })
@ApiResponse({ status: 500, description: 'Internal Server Error' })
export class PermissionController {
  constructor(private readonly clientService: ClientService) {}

  @Get()
  @ApiOperation({ summary: 'Get all permissions' })
  @ApiResponse({ status: 200, description: 'Permissions retrieved successfully' })
  async getAllPermissions(): Promise<unknown> {
    return firstValueFrom(
      this.clientService.authClient.send(
        MESSAGEPATTERN.PERMISSION.GET_ALL_PERMISSIONS,
        {}
      )
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get permission by ID' })
  @ApiResponse({ status: 200, description: 'Permission retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Permission not found' })
  async getPermissionById(
    @Param('id', ParseUUIDPipe) id: string
  ): Promise<unknown> {
    return firstValueFrom(
      this.clientService.authClient.send(
        MESSAGEPATTERN.PERMISSION.GET_PERMISSION_BY_ID,
        id
      )
    );
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a permission' })
  @ApiResponse({ status: 200, description: 'Permission deleted successfully' })
  @ApiResponse({ status: 404, description: 'Permission not found' })
  async deletePermission(
    @Param('id', ParseUUIDPipe) id: string
  ): Promise<unknown> {
    return firstValueFrom(
      this.clientService.authClient.send(
        MESSAGEPATTERN.PERMISSION.DELETE_PERMISSION,
        id
      )
    );
  }
}
