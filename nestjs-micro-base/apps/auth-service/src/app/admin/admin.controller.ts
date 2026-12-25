import { Controller, UseFilters } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { ADMIN_PATTERNS } from '@libs/contracts';
import { AllRpcExceptionsFilter } from '@libs/common';
import { AdminService, AdminUserActionPayload } from './admin.service';

@Controller()
@UseFilters(AllRpcExceptionsFilter)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @MessagePattern(ADMIN_PATTERNS.OVERVIEW)
  getOverview() {
    return this.adminService.getOverview();
  }

  @MessagePattern(ADMIN_PATTERNS.USERS_LIST)
  listUsers(
    @Payload() query: { q?: string; status?: string; page?: number; limit?: number }
  ) {
    return this.adminService.listUsers(query ?? {});
  }

  @MessagePattern(ADMIN_PATTERNS.USERS_GET)
  getUserDetail(@Payload() payload: { userId: string }) {
    return this.adminService.getUserDetail(payload.userId);
  }

  @MessagePattern(ADMIN_PATTERNS.USERS_SUSPEND)
  suspendUser(@Payload() payload: AdminUserActionPayload) {
    return this.adminService.suspendUser(payload);
  }

  @MessagePattern(ADMIN_PATTERNS.USERS_BAN)
  banUser(@Payload() payload: AdminUserActionPayload) {
    return this.adminService.banUser(payload);
  }

  @MessagePattern(ADMIN_PATTERNS.USERS_RESTORE)
  restoreUser(@Payload() payload: AdminUserActionPayload) {
    return this.adminService.restoreUser(payload);
  }

  @MessagePattern(ADMIN_PATTERNS.USERS_REVOKE_SESSIONS)
  revokeUserSessions(@Payload() payload: AdminUserActionPayload) {
    return this.adminService.revokeUserSessions(payload);
  }

  @MessagePattern(ADMIN_PATTERNS.ROLES_LIST)
  listRoles() {
    return this.adminService.listRoles();
  }

  @MessagePattern(ADMIN_PATTERNS.AUDIT_LOGS_LIST)
  listAuditLogs(
    @Payload()
    query: {
      actorId?: string;
      targetType?: string;
      targetId?: string;
      action?: string;
      page?: number;
      limit?: number;
    }
  ) {
    return this.adminService.listAuditLogs(query ?? {});
  }
}
