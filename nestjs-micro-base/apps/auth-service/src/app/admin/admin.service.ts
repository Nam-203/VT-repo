import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  AccountStatus,
  AuditLogService,
  RedisService,
  RefreshToken,
  Role,
  User,
} from '@libs/common';
import { AuthSessionService } from '../auth/services/auth-session.service';

export interface AdminActorContext {
  actorId: string;
  actorRole: string;
  ipAddress?: string;
  userAgent?: string;
  correlationId?: string;
}

export interface AdminUserActionPayload extends AdminActorContext {
  userId: string;
  reason: string;
  until?: string;
}

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    @InjectRepository(Role) private readonly roleRepo: Repository<Role>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokenRepo: Repository<RefreshToken>,
    private readonly sessionService: AuthSessionService,
    private readonly auditLogService: AuditLogService,
    @Optional() private readonly redisService?: RedisService
  ) {}

  async getOverview() {
    const [
      totalUsers,
      activeUsers,
      suspendedUsers,
      bannedUsers,
      activeSessions,
    ] = await Promise.all([
      this.userRepo.count(),
      this.userRepo.count({ where: { accountStatus: AccountStatus.ACTIVE } }),
      this.userRepo.count({ where: { accountStatus: AccountStatus.SUSPENDED } }),
      this.userRepo.count({ where: { accountStatus: AccountStatus.BANNED } }),
      this.refreshTokenRepo.count({ where: { revoked: false } }),
    ]);

    return {
      totalUsers,
      activeUsers,
      suspendedUsers,
      bannedUsers,
      activeSessions,
    };
  }

  async listUsers(query: {
    q?: string;
    status?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(query.page ?? 1));
    const limit = Math.min(100, Math.max(1, Number(query.limit ?? 20)));
    const qb = this.userRepo
      .createQueryBuilder('u')
      .leftJoinAndSelect('u.roles', 'roles')
      .orderBy('u.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (query.q?.trim()) {
      qb.andWhere('(u.email ILIKE :q OR u.name ILIKE :q)', {
        q: `%${query.q.trim()}%`,
      });
    }
    if (query.status && query.status !== 'ALL') {
      qb.andWhere('u.accountStatus = :status', { status: query.status });
    }

    const [rows, totalItems] = await qb.getManyAndCount();
    return {
      items: rows.map((u) => ({
        id: u.id,
        email: u.email,
        name: u.name,
        status: u.status,
        accountStatus: u.accountStatus,
        suspendedUntil: u.suspendedUntil ?? null,
        statusReason: u.statusReason ?? null,
        roles: (u.roles ?? []).map((r) => ({
          id: r.id,
          name: r.name,
          isAdmin: r.isAdmin,
        })),
        createdAt: u.createdAt.toISOString(),
      })),
      pagination: {
        totalItems,
        itemsPerPage: limit,
        totalPages: Math.max(1, Math.ceil(totalItems / limit)),
        currentPage: page,
      },
    };
  }

  async getUserDetail(userId: string) {
    const user = await this.userRepo.findOne({
      where: { id: userId },
      relations: ['roles', 'roles.permissions'],
    });
    if (!user) throw new NotFoundException('User not found');
    const sessions = await this.sessionService.listActiveSessions(userId);
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      status: user.status,
      accountStatus: user.accountStatus,
      suspendedUntil: user.suspendedUntil ?? null,
      statusReason: user.statusReason ?? null,
      roles: user.roles ?? [],
      sessions,
      createdAt: user.createdAt.toISOString(),
    };
  }

  async suspendUser(payload: AdminUserActionPayload) {
    const user = await this.userRepo.findOne({ where: { id: payload.userId } });
    if (!user) throw new NotFoundException('User not found');
    const before = { accountStatus: user.accountStatus, status: user.status };
    const suspendedUntil = payload.until ? new Date(payload.until) : null;

    await this.userRepo.update(user.id, {
      status: false,
      accountStatus: AccountStatus.SUSPENDED,
      suspendedUntil,
      statusReason: payload.reason,
    });
    await this.sessionService.revokeAllUserSessions(user.id);
    await this.redisService
      ?.invalidateUserPermissionsCache(user.id)
      .catch(() => undefined);
    await this.auditLogService.record({
      actorId: payload.actorId,
      actorRole: payload.actorRole,
      action: 'USER_SUSPENDED',
      targetType: 'USER',
      targetId: user.id,
      reason: payload.reason,
      before,
      after: {
        accountStatus: AccountStatus.SUSPENDED,
        status: false,
        suspendedUntil: suspendedUntil?.toISOString() ?? null,
      },
      ipAddress: payload.ipAddress ?? null,
      userAgent: payload.userAgent ?? null,
      correlationId: payload.correlationId ?? null,
    });
    return { status: 'success', message: 'User suspended and sessions revoked' };
  }

  async banUser(payload: AdminUserActionPayload) {
    const user = await this.userRepo.findOne({ where: { id: payload.userId } });
    if (!user) throw new NotFoundException('User not found');
    const before = { accountStatus: user.accountStatus, status: user.status };

    await this.userRepo.update(user.id, {
      status: false,
      accountStatus: AccountStatus.BANNED,
      suspendedUntil: null,
      statusReason: payload.reason,
    });
    await this.sessionService.revokeAllUserSessions(user.id);
    await this.redisService
      ?.invalidateUserPermissionsCache(user.id)
      .catch(() => undefined);
    await this.auditLogService.record({
      actorId: payload.actorId,
      actorRole: payload.actorRole,
      action: 'USER_BANNED',
      targetType: 'USER',
      targetId: user.id,
      reason: payload.reason,
      before,
      after: { accountStatus: AccountStatus.BANNED, status: false },
      ipAddress: payload.ipAddress ?? null,
      userAgent: payload.userAgent ?? null,
      correlationId: payload.correlationId ?? null,
    });
    return { status: 'success', message: 'User banned and sessions revoked' };
  }

  async restoreUser(payload: AdminUserActionPayload) {
    const user = await this.userRepo.findOne({ where: { id: payload.userId } });
    if (!user) throw new NotFoundException('User not found');
    const before = { accountStatus: user.accountStatus, status: user.status };

    await this.userRepo.update(user.id, {
      status: true,
      accountStatus: AccountStatus.ACTIVE,
      suspendedUntil: null,
      statusReason: null,
    });
    await this.redisService
      ?.invalidateUserPermissionsCache(user.id)
      .catch(() => undefined);
    await this.auditLogService.record({
      actorId: payload.actorId,
      actorRole: payload.actorRole,
      action: 'USER_RESTORED',
      targetType: 'USER',
      targetId: user.id,
      reason: payload.reason,
      before,
      after: { accountStatus: AccountStatus.ACTIVE, status: true },
      ipAddress: payload.ipAddress ?? null,
      userAgent: payload.userAgent ?? null,
      correlationId: payload.correlationId ?? null,
    });
    return { status: 'success', message: 'User restored' };
  }

  async revokeUserSessions(payload: AdminUserActionPayload) {
    const user = await this.userRepo.findOne({ where: { id: payload.userId } });
    if (!user) throw new NotFoundException('User not found');
    await this.sessionService.revokeAllUserSessions(user.id);
    await this.auditLogService.record({
      actorId: payload.actorId,
      actorRole: payload.actorRole,
      action: 'USER_SESSIONS_REVOKED',
      targetType: 'USER',
      targetId: user.id,
      reason: payload.reason,
      ipAddress: payload.ipAddress ?? null,
      userAgent: payload.userAgent ?? null,
      correlationId: payload.correlationId ?? null,
    });
    return { status: 'success', message: 'All user sessions revoked' };
  }

  async listRoles() {
    return this.roleRepo.find({ relations: ['permissions'] });
  }

  async listAuditLogs(query: {
    actorId?: string;
    targetType?: string;
    targetId?: string;
    action?: string;
    page?: number;
    limit?: number;
  }) {
    return this.auditLogService.list(query);
  }
}
