import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, Repository } from 'typeorm';
import { ChatService } from '../chat/chat.service';
import { RealtimeEmitterService } from '../gateway/realtime-emitter.service';
import {
  Call,
  CallEvent,
  CallParticipant,
  CallStatus,
  CallType,
} from './call.entities';
import { CallsService } from './calls.service';

describe('CallsService', () => {
  const createService = () => {
    const callRepo = {
      create: jest.fn((v) => ({ id: 'call-1', ...v })),
      save: jest.fn(async (v) => v),
      findOne: jest.fn(),
    } as unknown as Repository<Call>;
    const participantRepo = {
      create: jest.fn((v) => v),
      save: jest.fn(async (v) => v),
      findOne: jest.fn().mockResolvedValue(null),
      count: jest.fn().mockResolvedValue(1),
      upsert: jest.fn(),
    } as unknown as Repository<CallParticipant>;
    const eventRepo = {
      create: jest.fn((v) => v),
      save: jest.fn(async (v) => v),
    } as unknown as Repository<CallEvent>;
    const dataSource = {
      query: jest.fn().mockResolvedValue([]),
    } as unknown as DataSource;
    const configService = {
      get: jest.fn((k: string) => {
        if (k === 'LIVEKIT_URL') return 'ws://localhost:7880';
        if (k === 'LIVEKIT_API_KEY') return 'devkey';
        if (k === 'LIVEKIT_API_SECRET') return 'secret-long-enough-for-livekit-jwt-signing-1234';
        return undefined;
      }),
    } as unknown as ConfigService;
    const chatService = {
      getActiveMemberIds: jest.fn().mockResolvedValue(['u1', 'u2']),
      isBlockedBetween: jest.fn().mockResolvedValue(false),
      isMember: jest.fn().mockResolvedValue(true),
    } as unknown as ChatService;
    const emitter = {
      emitToUser: jest.fn(),
      emitToConversation: jest.fn(),
    } as unknown as RealtimeEmitterService;

    return {
      service: new CallsService(
        callRepo,
        participantRepo,
        eventRepo,
        dataSource,
        configService,
        chatService,
        emitter
      ),
      callRepo,
      participantRepo,
      chatService,
      emitter,
    };
  };

  it('starts a call and emits call:incoming to other conversation members', async () => {
    const { service, emitter } = createService();
    const res = await service.startCall({
      conversationId: 'conv-1',
      callerId: 'u1',
      callType: CallType.VIDEO,
    });
    expect(res.status).toBe(CallStatus.RINGING);
    expect(res.roomName).toMatch(/^call_/);
    expect(emitter.emitToUser).toHaveBeenCalledWith(
      'u2',
      'call:incoming',
      expect.objectContaining({ conversationId: 'conv-1', callType: 'VIDEO' })
    );
  });

  it('mints short-lived LiveKit token on acceptCall and transitions to ACTIVE', async () => {
    const { service, callRepo, emitter } = createService();
    (callRepo.findOne as jest.Mock).mockResolvedValue({
      id: 'call-1',
      conversationId: 'conv-1',
      callerId: 'u1',
      roomName: 'call_room1',
      status: CallStatus.RINGING,
      startedAt: new Date(),
    });
    const res = await service.acceptCall({ callId: 'call-1', userId: 'u2' });
    expect(res.roomName).toBe('call_room1');
    expect(res.url).toBe('ws://localhost:7880');
    expect(typeof res.token).toBe('string');
    expect(res.token.split('.')).toHaveLength(3);
    expect(emitter.emitToUser).toHaveBeenCalledWith(
      'u1',
      'call:accepted',
      expect.objectContaining({ callId: 'call-1', acceptedBy: 'u2' })
    );
  });

  it('rejects token minting for ended calls', async () => {
    const { service, callRepo } = createService();
    (callRepo.findOne as jest.Mock).mockResolvedValue({
      id: 'call-1',
      conversationId: 'conv-1',
      status: CallStatus.ENDED,
    });
    await expect(
      service.getToken({ callId: 'call-1', userId: 'u2' })
    ).rejects.toThrow(BadRequestException);
  });

  it('forbids joining a call when participant cap is reached', async () => {
    const { service, callRepo, participantRepo } = createService();
    (callRepo.findOne as jest.Mock).mockResolvedValue({
      id: 'call-1',
      conversationId: 'conv-1',
      status: CallStatus.ACTIVE,
    });
    (participantRepo.count as jest.Mock).mockResolvedValue(8);
    await expect(
      service.getToken({ callId: 'call-1', userId: 'u9' })
    ).rejects.toThrow(ForbiddenException);
  });
});
