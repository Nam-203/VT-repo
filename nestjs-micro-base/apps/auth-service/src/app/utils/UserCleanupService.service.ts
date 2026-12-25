import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { User } from '@libs/common';

@Injectable()
export class UserCleanupService {
  private readonly logger = new Logger(UserCleanupService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async handleUserCleanup() {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const inactiveUsers = await this.userRepo.find({
      where: {
        status: false,
        createdAt: LessThan(thirtyDaysAgo),
      },
    });

    if (inactiveUsers.length > 0) {
      await this.userRepo.delete(inactiveUsers);
      this.logger.warn(`Đã xóa ${inactiveUsers.length} tài khoản chưa active quá 30 ngày`);
    } else {
      this.logger.log('Không có tài khoản cần xóa');
    }
  }
}
