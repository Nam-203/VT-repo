import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Ip,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { firstValueFrom } from 'rxjs';
import { Request } from 'express';
import { ClientService, CurrentUser } from '@libs/common';
import { ADMIN_PATTERNS, MODERATION_PATTERNS, SOCIAL_PATTERNS } from '@libs/contracts';
import { AdminGuard } from '../guards/admin.guard';
import type { AuthenticatedUser } from '../passportjs/jwt.types';

function actorContext(user: AuthenticatedUser, ip: string, req: Request) {
  return {
    actorId: user.userId,
    actorRole: user.role ?? 'ADMIN',
    ipAddress: ip,
    userAgent: req.headers['user-agent'] ?? 'unknown',
    correlationId: String(req.headers['x-correlation-id'] ?? ''),
  };
}

@Controller('admin')
@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(AdminGuard)
export class AdminController {
  constructor(private readonly clientService: ClientService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Admin dashboard overview metrics' })
  getOverview() {
    return firstValueFrom(
      this.clientService.authClient.send(ADMIN_PATTERNS.OVERVIEW, {})
    );
  }

  @Get('users')
  @ApiOperation({ summary: 'List users with search and status filter' })
  listUsers(
    @Query('q') q?: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string
  ) {
    return firstValueFrom(
      this.clientService.authClient.send(ADMIN_PATTERNS.USERS_LIST, {
        q,
        status,
        page: page ? Number(page) : 1,
        limit: limit ? Number(limit) : 20,
      })
    );
  }

  @Get('users/:id')
  @ApiOperation({ summary: 'Get user detail with roles and active sessions' })
  getUserDetail(@Param('id', ParseUUIDPipe) id: string) {
    return firstValueFrom(
      this.clientService.authClient.send(ADMIN_PATTERNS.USERS_GET, {
        userId: id,
      })
    );
  }

  @Post('users/:id/suspend')
  @ApiOperation({ summary: 'Suspend user and revoke all sessions (0s Redis)' })
  suspendUser(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { reason: string; until?: string },
    @CurrentUser() actor: AuthenticatedUser,
    @Ip() ip: string,
    @Req() req: Request
  ) {
    if (!body?.reason?.trim()) throw new BadRequestException('Reason is required');
    return firstValueFrom(
      this.clientService.authClient.send(ADMIN_PATTERNS.USERS_SUSPEND, {
        userId: id,
        reason: body.reason.trim(),
        until: body.until,
        ...actorContext(actor, ip, req),
      })
    );
  }

  @Post('users/:id/ban')
  @ApiOperation({ summary: 'Ban user permanently and revoke all sessions' })
  banUser(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { reason: string },
    @CurrentUser() actor: AuthenticatedUser,
    @Ip() ip: string,
    @Req() req: Request
  ) {
    if (!body?.reason?.trim()) throw new BadRequestException('Reason is required');
    return firstValueFrom(
      this.clientService.authClient.send(ADMIN_PATTERNS.USERS_BAN, {
        userId: id,
        reason: body.reason.trim(),
        ...actorContext(actor, ip, req),
      })
    );
  }

  @Post('users/:id/restore')
  @ApiOperation({ summary: 'Restore suspended or banned user to ACTIVE' })
  restoreUser(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { reason: string },
    @CurrentUser() actor: AuthenticatedUser,
    @Ip() ip: string,
    @Req() req: Request
  ) {
    if (!body?.reason?.trim()) throw new BadRequestException('Reason is required');
    return firstValueFrom(
      this.clientService.authClient.send(ADMIN_PATTERNS.USERS_RESTORE, {
        userId: id,
        reason: body.reason.trim(),
        ...actorContext(actor, ip, req),
      })
    );
  }

  @Post('users/:id/revoke-sessions')
  @ApiOperation({ summary: 'Revoke all sessions for target user' })
  revokeSessions(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { reason?: string },
    @CurrentUser() actor: AuthenticatedUser,
    @Ip() ip: string,
    @Req() req: Request
  ) {
    return firstValueFrom(
      this.clientService.authClient.send(ADMIN_PATTERNS.USERS_REVOKE_SESSIONS, {
        userId: id,
        reason: body?.reason?.trim() || 'Admin forced session revocation',
        ...actorContext(actor, ip, req),
      })
    );
  }

  @Get('roles')
  @ApiOperation({ summary: 'List all RBAC roles and permissions' })
  listRoles() {
    return firstValueFrom(
      this.clientService.authClient.send(ADMIN_PATTERNS.ROLES_LIST, {})
    );
  }

  @Get('settings')
  @ApiOperation({ summary: 'Get all runtime system_settings' })
  getSettings() {
    return firstValueFrom(
      this.clientService.socialClient.send(SOCIAL_PATTERNS.SETTINGS_GET_ALL, {})
    );
  }

  @Patch('settings')
  @ApiOperation({ summary: 'Update runtime system_settings with Audit Log' })
  updateSettings(
    @Body() updates: Record<string, unknown>,
    @CurrentUser() actor: AuthenticatedUser,
    @Ip() ip: string,
    @Req() req: Request
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(SOCIAL_PATTERNS.SETTINGS_UPDATE, {
        updates,
        ...actorContext(actor, ip, req),
      })
    );
  }

  @Get('audit-logs')
  @ApiOperation({ summary: 'Query immutable MongoDB admin audit logs' })
  listAuditLogs(
    @Query('action') action?: string,
    @Query('actorId') actorId?: string,
    @Query('targetType') targetType?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string
  ) {
    return firstValueFrom(
      this.clientService.authClient.send(ADMIN_PATTERNS.AUDIT_LOGS_LIST, {
        action,
        actorId,
        targetType,
        page: page ? Number(page) : 1,
        limit: limit ? Number(limit) : 20,
      })
    );
  }

  @Get('reports')
  @ApiOperation({ summary: 'List moderation reports by status' })
  listReports(
    @Query('status') status?: string,
    @Query('limit') limit?: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(MODERATION_PATTERNS.LIST_REPORTS, {
        status: status ?? 'OPEN',
        limit: limit ? Number(limit) : 50,
      })
    );
  }

  @Post('reports/:id/resolve')
  @ApiOperation({ summary: 'Resolve or dismiss a moderation report with Audit Log' })
  resolveReport(
    @Param('id', ParseUUIDPipe) reportId: string,
    @Body() body: { resolution: 'RESOLVED' | 'DISMISSED'; note: string },
    @CurrentUser() actor: AuthenticatedUser,
    @Ip() ip: string,
    @Req() req: Request
  ) {
    if (!body?.resolution) {
      throw new BadRequestException('resolution is required');
    }
    return firstValueFrom(
      this.clientService.socialClient.send(MODERATION_PATTERNS.RESOLVE_REPORT, {
        reportId,
        resolution: body.resolution,
        note: body.note ?? '',
        ...actorContext(actor, ip, req),
      })
    );
  }

  @Get('appeals')
  @ApiOperation({ summary: 'List moderation appeals' })
  listAppeals(
    @Query('status') status?: string,
    @Query('limit') limit?: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(MODERATION_PATTERNS.LIST_APPEALS, {
        status,
        limit: limit ? Number(limit) : 50,
      })
    );
  }

  @Post('appeals/:id/resolve')
  @ApiOperation({ summary: 'Approve or reject a moderation appeal with Audit Log' })
  resolveAppeal(
    @Param('id', ParseUUIDPipe) appealId: string,
    @Body() body: { status: 'APPROVED' | 'REJECTED'; note: string },
    @CurrentUser() actor: AuthenticatedUser,
    @Ip() ip: string,
    @Req() req: Request
  ) {
    if (body?.status !== 'APPROVED' && body?.status !== 'REJECTED') {
      throw new BadRequestException('status must be APPROVED or REJECTED');
    }
    return firstValueFrom(
      this.clientService.socialClient.send(MODERATION_PATTERNS.RESOLVE_APPEAL, {
        appealId,
        status: body.status,
        note: body.note ?? '',
        ...actorContext(actor, ip, req),
      })
    );
  }
}
