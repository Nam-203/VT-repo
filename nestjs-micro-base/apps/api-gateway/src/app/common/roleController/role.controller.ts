import {
  ClientService,
  CreateRoleDto,
  MESSAGEPATTERN,
  UpdateRoleDto,
} from '@libs/common';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { firstValueFrom } from 'rxjs';

@Controller('roles')
@ApiTags('Roles')
@ApiBearerAuth()
@ApiResponse({ status: 400, description: 'Bad Request' })
@ApiResponse({ status: 401, description: 'Unauthorized' })
@ApiResponse({ status: 403, description: 'Forbidden' })
@ApiResponse({ status: 500, description: 'Internal Server Error' })
export class RoleController {
  constructor(private readonly clientService: ClientService) {}

  @Get()
  @ApiOperation({ summary: 'Get all roles' })
  @ApiResponse({ status: 200, description: 'Roles retrieved successfully' })
  async getRoles(): Promise<unknown> {
    return firstValueFrom(
      this.clientService.authClient.send(MESSAGEPATTERN.ROLE.GET_ALL_ROLES, {})
    );
  }

  @Post()
  @ApiOperation({ summary: 'Create a new role' })
  @ApiResponse({ status: 201, description: 'Role created successfully' })
  async createRole(@Body() createRoleDto: CreateRoleDto): Promise<unknown> {
    const { name } = createRoleDto;
    if (!name) {
      throw new BadRequestException('Role name is required');
    }
    return firstValueFrom(
      this.clientService.authClient.send(
        MESSAGEPATTERN.ROLE.CREATE_ROLE,
        createRoleDto
      )
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a role by ID' })
  @ApiResponse({ status: 200, description: 'Role retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Role not found' })
  async getRoleById(@Param('id', ParseUUIDPipe) id: string): Promise<unknown> {
    return firstValueFrom(
      this.clientService.authClient.send(MESSAGEPATTERN.ROLE.GET_ROLE_BY_ID, id)
    );
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a role' })
  @ApiResponse({ status: 200, description: 'Role updated successfully' })
  @ApiResponse({ status: 404, description: 'Role not found' })
  async updateRole(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateRoleDto: UpdateRoleDto
  ): Promise<unknown> {
    const { name } = updateRoleDto;
    if (!name && updateRoleDto.isAdmin === undefined) {
      throw new BadRequestException('At least one field is required');
    }
    return firstValueFrom(
      this.clientService.authClient.send(MESSAGEPATTERN.ROLE.UPDATE_ROLE, {
        id,
        updateRoleDto,
      })
    );
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a role' })
  @ApiResponse({ status: 200, description: 'Role deleted successfully' })
  @ApiResponse({ status: 404, description: 'Role not found' })
  async deleteRole(@Param('id', ParseUUIDPipe) id: string): Promise<unknown> {
    return firstValueFrom(
      this.clientService.authClient.send(MESSAGEPATTERN.ROLE.DELETE_ROLE, id)
    );
  }
}
