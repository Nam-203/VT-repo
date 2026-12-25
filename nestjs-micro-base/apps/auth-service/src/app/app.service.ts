import {
  Permission,
  QueryUserDto,
  RefreshToken,
  UpdateUserDto,
  User,
  CheckExitUserDto,
  GetUserByIdsDto,
  DeleteUserDto,
} from '@libs/common';
import { BloomFilterService } from './utils/BlootFilter.service';
import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Repository,
  UpdateResult,
  DeleteResult,
  FindOneOptions,
  In,
  MoreThan,
} from 'typeorm';

@Injectable()
export class AppService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokenRepository: Repository<RefreshToken>,
    private readonly bloomFilterService: BloomFilterService
  ) {}
  async getUsers(query: QueryUserDto) {
    const { search, sort, order, page, limit } = query;
    console.log(query);
    const qb = this.userRepository
      .createQueryBuilder('u')
      .leftJoinAndSelect('u.roles', 'r')
      .leftJoinAndSelect('r.permissions', 'p')
      .select([
        'u.id',
        'u.name',
        'u.email',
        'u.createdAt',
        'r.id',
        'r.name',
        'p.id',
        'p.name',
      ]);
    console.log(qb);

    if (search) {
      qb.andWhere('(u.name LIKE :search OR u.email LIKE :search)', {
        search: `%${search}%`,
      });
    }
    const currentPage = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(limit) || 10));
    qb.orderBy(`u.${sort}`, order.toUpperCase() as 'ASC' | 'DESC');
    qb.skip((page - 1) * limit).take(limit);
    const [data, total] = await qb.getManyAndCount();

    return {
      data,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / pageSize),
        hasNextPage: currentPage * pageSize < total,
      },
    };
  }

  async findbyEmail(email: string): Promise<User | null> {
    return await this.userRepository.findOne({
      where: { email },
      relations: ['roles'],
    });
  }
  async getUserById(
    idsDto: GetUserByIdsDto
  ): Promise<Omit<User, 'password'>[]> {
    const { ids } = idsDto;
    const users = await this.userRepository.find({
      where: {
        id: In(ids),
      },
      relations: ['roles', 'roles.permissions'],
    });

    if (!users.length) {
      throw new BadRequestException('Users not found');
    }
    return users.map(({ ...user }) => user);
  }
  async getPermissionByUserId(id: string): Promise<Permission[]> {
    const user = await this.userRepository.findOne({
      where: { id },
      relations: ['roles', 'roles.permissions'],
    });
    if (!user) throw new BadRequestException('User not found');
    const permissions = user.roles.flatMap((role) => role.permissions);
    return permissions;
  }

  async updateUser(
    id: string,
    updateUserDto: UpdateUserDto,
    avatar?: string
  ): Promise<UpdateResult | null> {
    if (avatar) {
      await this.userRepository.update(id, { ...updateUserDto, avatar });
    }
    const updateUser = await this.userRepository.update(id, {
      ...updateUserDto,
    });
    return updateUser;
  }
  async deleteUser(idsDto: DeleteUserDto): Promise<DeleteResult | null> {
    const deleteUser = await this.userRepository.delete({ id: In(idsDto.ids) });
    return deleteUser;
  }
  async getAllDevices(id: string): Promise<RefreshToken[]> {
    return this.refreshTokenRepository.find({
      where: {
        userId: id,
        revoked: false,
        expiresAt: MoreThan(new Date()),
      },
      select: {
        id: true,
        familyId: true,
        ipAddress: true,
        userAgent: true,
        revoked: true,
        expiresAt: true,
        createdAt: true,
        updatedAt: true,
      },
      order: { updatedAt: 'DESC' },
    });
  }
  async findOneUser(options: FindOneOptions<User>): Promise<User | null> {
    return this.userRepository.findOne(options);
  }

  /**
   * Check whether an email or username is already taken.
   *
   * Uses the Bloom Filter as a first gate:
   *  - If bloom says "no" → return `{ emailExists: false, usernameExists: false }` immediately.
   *  - If bloom says "maybe" → confirm with a targeted DB query.
   */
  async checkExistUser(
    dto: CheckExitUserDto
  ): Promise<{ emailExists: boolean; usernameExists: boolean }> {
    const emailExists = await this.resolveEmailExistence(dto.email);
    const usernameExists = await this.resolveUsernameExistence(dto.username);
    return { emailExists, usernameExists };
  }

  private async resolveEmailExistence(
    email: string | undefined
  ): Promise<boolean> {
    if (!email) return false;
    if (!this.bloomFilterService.isEmailProbablyTaken(email)) return false;
    const count = await this.userRepository.count({ where: { email } });
    return count > 0;
  }

  private async resolveUsernameExistence(
    username: string | undefined
  ): Promise<boolean> {
    if (!username) return false;
    if (!this.bloomFilterService.isUsernameProbablyTaken(username))
      return false;
    const count = await this.userRepository.count({
      where: { name: username },
    });
    return count > 0;
  }
}
