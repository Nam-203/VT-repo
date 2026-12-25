import { BadRequestException, Controller } from '@nestjs/common';
import { AppService } from './app.service';
import { MessagePattern, Payload } from '@nestjs/microservices';
import {
  CheckExitUserDto,
  DeleteUserDto,
  GetUserByIdsDto,
  MESSAGEPATTERN,
  QueryUserDto,
  UpdateUserDto,
  User,
} from '@libs/common';
import { In, Repository, UpdateResult } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    @InjectRepository(User) private readonly userRepository: Repository<User>
  ) {}

  @MessagePattern(MESSAGEPATTERN.USER.GET_ALL_USER)
  async getUsers(@Payload() query: QueryUserDto) {
    console.log(query);
    const users = await this.appService.getUsers(query);
    return users;
  }
  @MessagePattern(MESSAGEPATTERN.USER.GET_DETAIL_USER)
  async getUserById(@Payload() ids: GetUserByIdsDto) {
    const user = await this.appService.getUserById(ids);
    return user;
  }
  @MessagePattern(MESSAGEPATTERN.USER.UPDATE_USER)
  async updateUser(
    @Payload()
    payload: {
      id: string;
      updateUserDto: UpdateUserDto;
      avatar: string;
    }
  ): Promise<UpdateResult> {
    const { id, updateUserDto, avatar } = payload;
    console.log(id, updateUserDto, avatar);
    const user = await this.userRepository.findOne({
      where: { id },
    });
    if (!user) {
      throw new BadRequestException('User not found');
    }
    const result = await this.appService.updateUser(
      id,
      updateUserDto,
      avatar
    );
    console.log(result);
    if (!result) {
      throw new BadRequestException('Failed to update user');
    }
    return result;
  }
  @MessagePattern(MESSAGEPATTERN.USER.DELETE_USER)
  async deleteUser(@Payload() dto: DeleteUserDto) {
    const users = await this.userRepository.find({
      where: { id: In(dto.ids) },
    });
    if (!users.length) throw new BadRequestException('User not found');
    return await this.appService.deleteUser(dto);
  }
  @MessagePattern(MESSAGEPATTERN.AUTH.GET_ALL_DEVICES)
  async getAllDevices(@Payload() id: string) {
    if (!id) throw new BadRequestException('Id is required');
    return await this.appService.getAllDevices(id);
  }
  @MessagePattern(MESSAGEPATTERN.PERMISSION.GET_PERMISSION_BY_ID)
  async getPermissionByUserId(@Payload() id: string) {
    if (!id) throw new BadRequestException('Id is required');
    return await this.appService.getPermissionByUserId(id);
  }
  @MessagePattern(MESSAGEPATTERN.USER.CHECK_EXIT_USER)
  async checkExistUser(@Payload() dto: CheckExitUserDto) {
    return this.appService.checkExistUser(dto);
  }
}
