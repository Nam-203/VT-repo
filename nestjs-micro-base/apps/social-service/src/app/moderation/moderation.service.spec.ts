import { BadRequestException } from '@nestjs/common';
import { AppealStatus, ReportStatus } from './moderation.entities';
import { ModerationService } from './moderation.service';

describe('ModerationService.resolveAppeal', () => {
  const reportRepo = {
    findOne: jest.fn(),
    save: jest.fn(async (r) => r),
    create: jest.fn((d) => d),
    find: jest.fn().mockResolvedValue([]),
  };
  const appealRepo = {
    findOne: jest.fn(),
    save: jest.fn(async (a) => a),
    create: jest.fn((d) => d),
    find: jest.fn().mockResolvedValue([]),
  };
  const auditLogService = {
    record: jest.fn().mockResolvedValue(undefined),
  };

  let service: ModerationService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ModerationService(
      reportRepo as never,
      appealRepo as never,
      auditLogService as never
    );
  });

  it('approves an appeal, dismisses the linked report, and writes an audit log', async () => {
    const appeal = {
      id: 'appeal-1',
      reportId: 'report-1',
      appellantId: 'user-1',
      reason: 'Không vi phạm',
      status: AppealStatus.PENDING,
      reviewedBy: null,
      reviewNote: null,
      createdAt: new Date('2026-12-24T00:00:00.000Z'),
    };
    const report = {
      id: 'report-1',
      status: ReportStatus.RESOLVED,
      resolvedBy: 'admin-0',
      resolvedAt: null,
      resolutionNote: 'Old note',
    };
    appealRepo.findOne.mockResolvedValueOnce(appeal);
    reportRepo.findOne.mockResolvedValueOnce(report);

    const res = await service.resolveAppeal({
      appealId: 'appeal-1',
      status: 'APPROVED',
      note: 'Đã xác minh lại',
      actorId: 'admin-1',
      actorRole: 'ADMIN',
      ipAddress: '127.0.0.1',
      userAgent: 'jest',
    });

    expect(res.status).toBe(AppealStatus.APPROVED);
    expect(res.reviewedBy).toBe('admin-1');
    expect(report.status).toBe(ReportStatus.DISMISSED);
    expect(report.resolutionNote).toBe('[Appeal approved] Đã xác minh lại');
    expect(reportRepo.save).toHaveBeenCalledWith(report);
    expect(auditLogService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'APPEAL_APPROVED',
        targetType: 'APPEAL',
        targetId: 'appeal-1',
        actorId: 'admin-1',
      })
    );
  });

  it('rejects an appeal without altering the linked report and writes an audit log', async () => {
    const appeal = {
      id: 'appeal-2',
      reportId: 'report-2',
      appellantId: 'user-2',
      reason: 'Xin xem lại',
      status: AppealStatus.PENDING,
      reviewedBy: null,
      reviewNote: null,
      createdAt: new Date('2026-12-24T00:00:00.000Z'),
    };
    appealRepo.findOne.mockResolvedValueOnce(appeal);

    const res = await service.resolveAppeal({
      appealId: 'appeal-2',
      status: 'REJECTED',
      note: 'Vẫn vi phạm nội quy',
      actorId: 'admin-1',
      actorRole: 'ADMIN',
    });

    expect(res.status).toBe(AppealStatus.REJECTED);
    expect(reportRepo.findOne).not.toHaveBeenCalled();
    expect(reportRepo.save).not.toHaveBeenCalled();
    expect(auditLogService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'APPEAL_REJECTED',
        targetType: 'APPEAL',
        targetId: 'appeal-2',
      })
    );
  });

  it('throws BadRequestException for an invalid appeal status', async () => {
    await expect(
      service.resolveAppeal({
        appealId: 'appeal-3',
        status: 'INVALID' as never,
        note: '',
        actorId: 'admin-1',
        actorRole: 'ADMIN',
      })
    ).rejects.toThrow(BadRequestException);
  });
});
