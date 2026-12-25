import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLogService } from '@libs/common';
import {
  AppealStatus,
  ModerationAppeal,
  ModerationReport,
  ReportStatus,
  ReportTargetType,
} from './moderation.entities';

@Injectable()
export class ModerationService {
  constructor(
    @InjectRepository(ModerationReport)
    private readonly reportRepo: Repository<ModerationReport>,
    @InjectRepository(ModerationAppeal)
    private readonly appealRepo: Repository<ModerationAppeal>,
    private readonly auditLogService: AuditLogService
  ) {}

  private serializeReport(r: ModerationReport) {
    return {
      id: r.id,
      reporterId: r.reporterId,
      targetType: r.targetType,
      targetId: r.targetId,
      reasonCode: r.reasonCode,
      description: r.description,
      status: r.status,
      resolvedBy: r.resolvedBy,
      resolutionNote: r.resolutionNote,
      resolvedAt: r.resolvedAt?.toISOString() ?? null,
      createdAt: r.createdAt.toISOString(),
    };
  }

  async createReport(input: {
    reporterId: string;
    targetType: ReportTargetType;
    targetId: string;
    reasonCode: string;
    description?: string;
  }) {
    if (!Object.values(ReportTargetType).includes(input.targetType)) {
      throw new BadRequestException('Invalid targetType');
    }
    const targetId = (input.targetId ?? '').trim();
    const reasonCode = (input.reasonCode ?? '').trim().toUpperCase();
    if (!targetId || !reasonCode) {
      throw new BadRequestException('targetId and reasonCode are required');
    }

    const dup = await this.reportRepo.findOne({
      where: {
        reporterId: input.reporterId,
        targetType: input.targetType,
        targetId,
        status: ReportStatus.OPEN,
      },
    });
    if (dup) {
      throw new ConflictException(
        'You already have an open report for this item'
      );
    }

    const saved = await this.reportRepo.save(
      this.reportRepo.create({
        reporterId: input.reporterId,
        targetType: input.targetType,
        targetId,
        reasonCode,
        description: (input.description ?? '').trim().slice(0, 1000),
        status: ReportStatus.OPEN,
      })
    );
    return this.serializeReport(saved);
  }

  async listReports(input: { status?: ReportStatus; limit?: number }) {
    const limit = Math.min(100, Math.max(1, Number(input.limit) || 50));
    const status =
      input.status && Object.values(ReportStatus).includes(input.status)
        ? input.status
        : ReportStatus.OPEN;

    const rows = await this.reportRepo.find({
      where: { status },
      order: { createdAt: 'DESC' },
      take: limit,
    });
    return rows.map((r) => this.serializeReport(r));
  }

  async resolveReport(input: {
    reportId: string;
    resolution: 'RESOLVED' | 'DISMISSED';
    note: string;
    actorId: string;
    actorRole: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    if (
      input.resolution !== ReportStatus.RESOLVED &&
      input.resolution !== ReportStatus.DISMISSED
    ) {
      throw new BadRequestException(
        'resolution must be RESOLVED or DISMISSED'
      );
    }
    const report = await this.reportRepo.findOne({
      where: { id: input.reportId },
    });
    if (!report) throw new NotFoundException('Report not found');

    const before = this.serializeReport(report);
    report.status = input.resolution as ReportStatus;
    report.resolvedBy = input.actorId;
    report.resolutionNote = (input.note ?? '').trim().slice(0, 1000);
    report.resolvedAt = new Date();
    const saved = await this.reportRepo.save(report);
    const after = this.serializeReport(saved);

    await this.auditLogService.record({
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: `REPORT_${input.resolution}`,
      targetType: 'REPORT',
      targetId: report.id,
      reason: report.resolutionNote,
      before,
      after,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
    });

    return after;
  }

  async createAppeal(input: {
    reportId: string;
    appellantId: string;
    reason: string;
  }) {
    const reason = (input.reason ?? '').trim();
    if (!reason) throw new BadRequestException('Appeal reason is required');

    const report = await this.reportRepo.findOne({
      where: { id: input.reportId },
    });
    if (!report) throw new NotFoundException('Report not found');

    const saved = await this.appealRepo.save(
      this.appealRepo.create({
        reportId: input.reportId,
        appellantId: input.appellantId,
        reason: reason.slice(0, 1000),
        status: AppealStatus.PENDING,
      })
    );
    return {
      id: saved.id,
      reportId: saved.reportId,
      appellantId: saved.appellantId,
      reason: saved.reason,
      status: saved.status,
      createdAt: saved.createdAt.toISOString(),
    };
  }

  async listAppeals(input: { status?: AppealStatus; limit?: number }) {
    const limit = Math.min(100, Math.max(1, Number(input.limit) || 50));
    const where =
      input.status && Object.values(AppealStatus).includes(input.status)
        ? { status: input.status }
        : {};
    const rows = await this.appealRepo.find({
      where,
      order: { createdAt: 'DESC' },
      take: limit,
    });
    return rows.map((a) => this.serializeAppeal(a));
  }

  private serializeAppeal(a: ModerationAppeal) {
    return {
      id: a.id,
      reportId: a.reportId,
      appellantId: a.appellantId,
      reason: a.reason,
      status: a.status,
      reviewedBy: a.reviewedBy,
      reviewNote: a.reviewNote,
      createdAt: a.createdAt.toISOString(),
    };
  }

  async resolveAppeal(input: {
    appealId: string;
    status: 'APPROVED' | 'REJECTED';
    note: string;
    actorId: string;
    actorRole: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    if (
      input.status !== AppealStatus.APPROVED &&
      input.status !== AppealStatus.REJECTED
    ) {
      throw new BadRequestException('status must be APPROVED or REJECTED');
    }
    const appeal = await this.appealRepo.findOne({
      where: { id: input.appealId },
    });
    if (!appeal) throw new NotFoundException('Appeal not found');

    const before = this.serializeAppeal(appeal);
    appeal.status = input.status as AppealStatus;
    appeal.reviewedBy = input.actorId;
    appeal.reviewNote = (input.note ?? '').trim().slice(0, 1000);
    const saved = await this.appealRepo.save(appeal);
    const after = this.serializeAppeal(saved);

    if (input.status === AppealStatus.APPROVED) {
      const report = await this.reportRepo.findOne({
        where: { id: appeal.reportId },
      });
      if (report) {
        report.status = ReportStatus.DISMISSED;
        report.resolvedBy = input.actorId;
        report.resolvedAt = new Date();
        report.resolutionNote = `[Appeal approved] ${appeal.reviewNote || 'Appeal granted'}`.slice(
          0,
          1000
        );
        await this.reportRepo.save(report);
      }
    }

    await this.auditLogService.record({
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: `APPEAL_${input.status}`,
      targetType: 'APPEAL',
      targetId: appeal.id,
      reason: appeal.reviewNote ?? '',
      before,
      after,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
    });

    return after;
  }
}
