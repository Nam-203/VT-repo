import {
  ClientService,
  MESSAGEPATTERN,
  multerConfig,
  UpdateUserDto,
  QueryUserDto,
  Public,
  CheckExitUserDto,
  CheckOwnership,
  OwnershipGuard,
  GetUserByIdsDto,
  DeleteUserDto,
} from '@libs/common';
import {
  Controller,
  Get,
  Param,
  Post,
  Patch,
  Body,
  Delete,
  UseInterceptors,
  UploadedFile,
  Query,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { firstValueFrom } from 'rxjs';
import { FileInterceptor } from '@nestjs/platform-express';

@Controller('user')
@ApiTags('users')
@ApiBearerAuth()
@ApiResponse({ status: 400, description: 'Bad Request' })
@ApiResponse({ status: 401, description: 'Unauthorized' })
@ApiResponse({ status: 403, description: 'Forbidden' })
@ApiResponse({ status: 500, description: 'Internal Server Error' })
export class UserController {
  constructor(private readonly clientService: ClientService) {}

  @Get('users')
  @ApiOperation({ summary: 'Get users list' })
  @ApiResponse({ status: 200, description: 'Users retrieved successfully' })
  async getUsers(@Query() query: QueryUserDto): Promise<unknown> {
    return firstValueFrom(
      this.clientService.authClient.send(
        MESSAGEPATTERN.USER.GET_ALL_USER,
        query
      )
    );
  }

  @Public()
  @Post(['check-exit-user', 'check-exist-user'])
  @ApiOperation({ summary: 'Check if user exists' })
  @ApiResponse({ status: 200, description: 'Existence status retrieved' })
  async checkExitUser(
    @Body() checkExitUserDto: CheckExitUserDto
  ): Promise<unknown> {
    return firstValueFrom(
      this.clientService.authClient.send(
        MESSAGEPATTERN.USER.CHECK_EXIT_USER,
        checkExitUserDto
      )
    );
  }

  @Post('get-users-by-ids')
  @ApiOperation({ summary: 'Get users by IDs' })
  @ApiResponse({ status: 200, description: 'Users retrieved successfully' })
  @ApiResponse({ status: 404, description: 'User not found' })
  async getUserById(@Body() idsDto: GetUserByIdsDto): Promise<unknown> {
    return firstValueFrom(
      this.clientService.authClient.send(
        MESSAGEPATTERN.USER.GET_DETAIL_USER,
        idsDto
      )
    );
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update user information' })
  @ApiResponse({ status: 200, description: 'User updated successfully' })
  @ApiResponse({ status: 404, description: 'User not found' })
  @UseGuards(OwnershipGuard)
  @CheckOwnership({ source: 'params', key: 'id' })
  @UseInterceptors(FileInterceptor('avatar', multerConfig))
  async updateUser(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateUserDto: UpdateUserDto,
    @UploadedFile() file?: Express.Multer.File
  ): Promise<unknown> {
    const avatar = file ? `${file.destination}/${file.filename}` : undefined;
    return firstValueFrom(
      this.clientService.authClient.send(MESSAGEPATTERN.USER.UPDATE_USER, {
        id,
        updateUserDto,
        avatar,
      })
    );
  }

  @Delete()
  @ApiOperation({ summary: 'Delete user' })
  @ApiResponse({ status: 200, description: 'User deleted successfully' })
  @ApiResponse({ status: 404, description: 'User not found' })
  @UseGuards(OwnershipGuard)
  @CheckOwnership({ source: 'body', key: 'ids' })
  async deleteUser(@Body() idsDto: DeleteUserDto): Promise<unknown> {
    return firstValueFrom(
      this.clientService.authClient.send(
        MESSAGEPATTERN.USER.DELETE_USER,
        idsDto
      )
    );
  }

  @Get('device/:id')
  @ApiOperation({ summary: 'Get devices list' })
  @ApiResponse({ status: 200, description: 'Devices retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Device not found' })
  @UseGuards(OwnershipGuard)
  @CheckOwnership({ source: 'params', key: 'id' })
  async getDevices(@Param('id', ParseUUIDPipe) id: string): Promise<unknown> {
    return firstValueFrom(
      this.clientService.authClient.send(
        MESSAGEPATTERN.AUTH.GET_ALL_DEVICES,
        id
      )
    );
  }
}
