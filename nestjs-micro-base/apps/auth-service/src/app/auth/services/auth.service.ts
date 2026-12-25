import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as crypto from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import {
  AccountStatus,
  CreateUserDto,
  EmailService,
  ETokenType,
  EUserRole,
  KafkaService,
  KafkaTopic,
  OTP,
  RedisService,
  Role,
  TokenService,
  TResult,
  User,
} from '@libs/common';
import { BloomFilterService } from '../../utils/BlootFilter.service';
import {
  ATTEMPT_SCOPE,
  DUMMY_PASSWORD_HASH,
  OTP_TTL_SECONDS,
} from '../common/auth.constants';
import { TokenPair, TwoFactorChallengeResult } from '../common/auth.types';
import { AuthVerificationService } from './auth-verification.service';
import { AuthSessionService } from './auth-session.service';
import { AuthTwoFactorService } from './auth-two-factor.service';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly userRepository: Repository<User>,
    private readonly tokenService: TokenService,
    private readonly emailService: EmailService,
    private readonly redisService: RedisService,
    private readonly dataSource: DataSource,
    private readonly bloomFilterService: BloomFilterService,
    private readonly kafkaService: KafkaService,
    private readonly verificationService: AuthVerificationService,
    private readonly sessionService: AuthSessionService,
    private readonly twoFactorService: AuthTwoFactorService
  ) {}

  /**
   * Validates email/phone and password with constant-time comparison to avoid
   * user enumeration.
   */
  async validateLoginCredentials(
    identifier: string,
    password: string
  ): Promise<User> {
    const user = await this.userRepository.findOne({
      where: [{ email: identifier }, { phone: identifier }],
      relations: ['roles', 'roles.permissions'],
    });
    const hashToCompare: string = user?.password ?? DUMMY_PASSWORD_HASH;
    const { valid: isPasswordValid, needsRehash } =
      await this.tokenService.verifyPassword(password, hashToCompare);
    if (!user || !isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (
      user.accountStatus === AccountStatus.SUSPENDED &&
      user.suspendedUntil &&
      user.suspendedUntil <= new Date()
    ) {
      user.accountStatus = AccountStatus.ACTIVE;
      user.status = true;
      user.suspendedUntil = null;
      user.statusReason = null;
      await this.userRepository.update(user.id, {
        accountStatus: AccountStatus.ACTIVE,
        status: true,
        suspendedUntil: null,
        statusReason: null,
      });
    }

    if (user.accountStatus === AccountStatus.BANNED) {
      throw new UnauthorizedException(
        'Your account has been permanently banned.'
      );
    }
    if (user.accountStatus === AccountStatus.SUSPENDED) {
      throw new UnauthorizedException(
        'Your account is temporarily suspended. Please contact support.'
      );
    }
    if (user.accountStatus === AccountStatus.DELETED) {
      throw new UnauthorizedException('This account has been deleted.');
    }
    if (!user.status) {
      throw new UnauthorizedException(
        'Account is not activated or has been suspended. Please verify your email or contact support.'
      );
    }

    if (needsRehash) {
      const upgradedHash = await this.tokenService.generateHashPassword(password);
      user.password = upgradedHash;
      await this.userRepository.update(user.id, { password: upgradedHash });
    }

    return user;
  }

  /**
   * Registers a new user inside a database transaction and sends an activation OTP.
   */
  async registerUser(dto: CreateUserDto): Promise<TResult> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      const memberRole = await queryRunner.manager.findOneOrFail(Role, {
        where: { name: EUserRole.Member },
        relations: ['permissions'],
      });
      const hashedPassword = await this.tokenService.generateHashPassword(
        dto.password
      );
      const newUser = queryRunner.manager.create(User, {
        ...dto,
        phone: dto.phone ?? '',
        address: dto.address ?? '',
        password: hashedPassword,
        status: false,
        accountStatus: AccountStatus.PENDING_VERIFY,
        roles: [memberRole],
      });
      await queryRunner.manager.save(User, newUser);
      this.bloomFilterService.registerEmail(newUser.email);
      this.bloomFilterService.registerUsername(newUser.name);
      const { otp, hashedOtp } =
        await this.verificationService.generateOtpWithHash();
      await this.redisService.setRedisVerifyData({
        token: '',
        userId: newUser.id.toString(),
        tokenType: ETokenType.active_account,
        hashedOtp,
        expiresIn: OTP_TTL_SECONDS,
      });
      await this.verificationService.resetVerificationAttempts(
        ATTEMPT_SCOPE.activeAccount,
        newUser.id.toString()
      );
      await this.emailService.SendEMail(
        newUser.email,
        'OTP for verification',
        OTP(newUser.name, otp)
      );
      await queryRunner.commitTransaction();
      return {
        status: 'success',
        message: 'OTP sent successfully',
        data: { email: newUser.email },
      };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw new BadRequestException(
        error instanceof Error ? error.message : 'Registration failed'
      );
    } finally {
      await queryRunner.release();
    }
  }

  /** Issues tokens or returns a 2FA login challenge when 2FA is enabled. */
  async loginUser(
    user: User,
    ipAddress: string,
    userAgent: string
  ): Promise<TokenPair | TwoFactorChallengeResult> {
    if (user.isTwoFactorEnabled) {
      return this.twoFactorService.createTwoFactorLoginChallenge(user);
    }
    return this.sessionService.createSessionTokens(user, ipAddress, userAgent);
  }

  /** Creates or logs in a verified OAuth user (e.g. Google OAuth 2.0) and issues session tokens. */
  async oauthLogin(input: {
    email: string;
    name?: string;
    avatar?: string;
    ipAddress: string;
    userAgent: string;
  }): Promise<TokenPair> {
    const email = (input.email ?? '').trim().toLowerCase();
    if (!email) {
      throw new BadRequestException('OAuth email is required');
    }

    let user = await this.userRepository.findOne({
      where: { email },
      relations: ['roles', 'roles.permissions'],
    });

    if (user) {
      if (
        user.accountStatus === AccountStatus.DELETED ||
        user.accountStatus === AccountStatus.BANNED
      ) {
        throw new ForbiddenException('Account is banned or deleted');
      }
      if (
        user.accountStatus === AccountStatus.SUSPENDED &&
        user.suspendedUntil &&
        user.suspendedUntil.getTime() > Date.now()
      ) {
        throw new ForbiddenException('Account is temporarily suspended');
      }
      if (!user.status || user.accountStatus === AccountStatus.PENDING_VERIFY) {
        await this.userRepository.update(user.id, {
          status: true,
          accountStatus: AccountStatus.ACTIVE,
          suspendedUntil: null,
        });
        user.status = true;
        user.accountStatus = AccountStatus.ACTIVE;
      }
    } else {
      const randomPassword = crypto.randomBytes(32).toString('hex');
      const hashedPassword = await this.tokenService.generateHashPassword(randomPassword);
      user = await this.dataSource.transaction(async (manager) => {
        const memberRole = await manager.findOneOrFail(Role, {
          where: { name: EUserRole.Member },
          relations: ['permissions'],
        });
        const created = manager.create(User, {
          email,
          name: (input.name?.trim() || email.split('@')[0]).slice(0, 80),
          avatar: input.avatar ?? '',
          phone: '',
          address: '',
          password: hashedPassword,
          status: true,
          accountStatus: AccountStatus.ACTIVE,
          roles: [memberRole],
        });
        return manager.save(User, created);
      });
      this.bloomFilterService.registerEmail(user.email);
      this.bloomFilterService.registerUsername(user.name);
      this.kafkaService.emit(KafkaTopic.USER_ACTIVATED, {
        userId: user.id.toString(),
        email: user.email,
        name: user.name,
        roles: user.roles?.map((role) => role.name) ?? [],
        registeredAt: new Date().toISOString(),
      });
    }

    return this.sessionService.createSessionTokens(
      user,
      input.ipAddress,
      input.userAgent
    );
  }

  async verifyAccountActivationOtp(
    otp: string,
    email: string
  ): Promise<TResult> {
    const user = await this.userRepository.findOne({
      where: { email },
      relations: ['roles'],
    });
    if (!user) throw new BadRequestException('User not found');
    const userId: string = user.id.toString();
    const invalidateActivationOtp = () =>
      this.redisService.deleteRedisVerifyData(
        userId,
        ETokenType.active_account
      );
    await this.verificationService.recordVerificationAttempt(
      ATTEMPT_SCOPE.activeAccount,
      userId,
      invalidateActivationOtp
    );
    const otpData = await this.redisService.getRedisVerifyData(
      userId,
      ETokenType.active_account
    );
    if (!otpData) throw new BadRequestException('OTP expired or not found');
    const { valid: isOtpValid } = await this.tokenService.verifyPassword(
      otp,
      otpData.hashedOtp
    );
    if (!isOtpValid) {
      if (
        await this.verificationService.hasExceededMaxAttempts(
          ATTEMPT_SCOPE.activeAccount,
          userId
        )
      ) {
        await invalidateActivationOtp();
      }
      throw new BadRequestException('OTP is incorrect');
    }
    await this.userRepository.update(user.id, {
      status: true,
      accountStatus: AccountStatus.ACTIVE,
    });
    await invalidateActivationOtp();
    await this.verificationService.resetVerificationAttempts(
      ATTEMPT_SCOPE.activeAccount,
      userId
    );
    this.kafkaService.emit(KafkaTopic.USER_ACTIVATED, {
      userId: user.id.toString(),
      email: user.email,
      name: user.name,
      roles: user.roles?.map((role) => role.name) ?? [],
      registeredAt: new Date().toISOString(),
    });
    return { status: 'success', message: 'OTP verified successfully' };
  }

  async resendAccountActivationOtp(email: string): Promise<TResult> {
    const user = await this.userRepository.findOne({ where: { email } });
    if (!user) throw new BadRequestException('User not found');
    const { otp, hashedOtp } =
      await this.verificationService.generateOtpWithHash();
    await this.redisService.setRedisVerifyData({
      token: '',
      userId: user.id.toString(),
      tokenType: ETokenType.active_account,
      hashedOtp,
      expiresIn: OTP_TTL_SECONDS,
    });
    await this.verificationService.resetVerificationAttempts(
      ATTEMPT_SCOPE.activeAccount,
      user.id.toString()
    );
    await this.emailService.SendEMail(
      user.email,
      'OTP for verification',
      OTP(user.name, otp)
    );
    return { status: 'success', message: 'OTP resent successfully' };
  }
}
