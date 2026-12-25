import { ForbiddenException } from '@nestjs/common';
import { verifyMediaSignature } from '@libs/common';
import { Model } from 'mongoose';
import { DataSource, Repository } from 'typeorm';
import { ChatMessageDocument } from './chat-message.schema';
import {
  Conversation,
  ConversationMember,
  ConversationType,
} from './conversation.entities';
import { ChatService, serializeMessage } from './chat.service';

describe('ChatService', () => {
  const createService = () => {
    const convRepo = {
      findOne: jest.fn(),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
    } as unknown as Repository<Conversation>;

    const memberRepo = {
      findOne: jest.fn(),
      find: jest.fn(),
      save: jest.fn(async (v) => v),
    } as unknown as Repository<ConversationMember>;

    const msgModel = {
      findOne: jest.fn(),
      create: jest.fn(),
      find: jest.fn(),
      findById: jest.fn(),
    } as unknown as Model<ChatMessageDocument>;

    const dataSource = {
      query: jest.fn().mockResolvedValue([]),
      transaction: jest.fn(),
    } as unknown as DataSource;

    return {
      service: new ChatService(convRepo, memberRepo, msgModel, dataSource),
      convRepo,
      memberRepo,
      msgModel,
      dataSource,
    };
  };

  it('rejects listMessages for non-members', async () => {
    const { service, memberRepo } = createService();
    (memberRepo.findOne as jest.Mock).mockResolvedValue(null);
    await expect(
      service.listMessages({ conversationId: 'conv-1', userId: 'outsider' })
    ).rejects.toThrow(ForbiddenException);
  });

  it('persists message before updating conversation summary and returns memberIds', async () => {
    const { service, convRepo, memberRepo, msgModel, dataSource } =
      createService();
    (memberRepo.find as jest.Mock).mockResolvedValue([
      { userId: 'u1' },
      { userId: 'u2' },
    ]);
    (convRepo.findOne as jest.Mock).mockResolvedValue({
      id: 'conv-1',
      type: ConversationType.DIRECT,
    });
    (msgModel.findOne as jest.Mock).mockReturnValue({
      exec: jest.fn().mockResolvedValue(null),
    });
    (msgModel.create as jest.Mock).mockResolvedValue({
      _id: '507f1f77bcf86cd799439011',
      conversationId: 'conv-1',
      senderId: 'u1',
      clientMessageId: 'cid-1',
      content: 'Xin chào',
      reactions: [],
      createdAt: new Date('2026-12-22T00:00:00.000Z'),
    });

    const result = await service.sendMessage({
      conversationId: 'conv-1',
      senderId: 'u1',
      clientMessageId: 'cid-1',
      content: 'Xin chào',
    });

    expect(msgModel.create).toHaveBeenCalledTimes(1);
    expect(convRepo.update).toHaveBeenCalledTimes(1);
    expect(dataSource.query).toHaveBeenCalled();
    expect(result.duplicate).toBe(false);
    expect(result.memberIds).toEqual(['u1', 'u2']);
    expect(result.message.content).toBe('Xin chào');
  });

  it('returns existing message without re-inserting on duplicate clientMessageId', async () => {
    const { service, convRepo, memberRepo, msgModel } = createService();
    (memberRepo.find as jest.Mock).mockResolvedValue([
      { userId: 'u1' },
      { userId: 'u2' },
    ]);
    (convRepo.findOne as jest.Mock).mockResolvedValue({
      id: 'conv-1',
      type: ConversationType.GROUP,
    });
    (msgModel.findOne as jest.Mock).mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        _id: '507f1f77bcf86cd799439011',
        conversationId: 'conv-1',
        senderId: 'u1',
        clientMessageId: 'cid-dup',
        content: 'Idempotent',
        reactions: [],
        createdAt: new Date('2026-12-22T00:00:00.000Z'),
      }),
    });

    const res = await service.sendMessage({
      conversationId: 'conv-1',
      senderId: 'u1',
      clientMessageId: 'cid-dup',
      content: 'Idempotent',
    });
    expect(res.duplicate).toBe(true);
    expect(msgModel.create).not.toHaveBeenCalled();
  });

  it('signs private chat media attachment URLs in serializeMessage', () => {
    const ownerId = '11111111-1111-4111-8111-111111111111';
    const stem = '22222222-2222-4222-8222-222222222222';
    const serialized = serializeMessage(
      {
        _id: '507f1f77bcf86cd799439011',
        clientMessageId: 'cid-media',
        senderId: ownerId,
        content: '',
        reactions: [],
        attachments: [
          {
            url: `/api/v1/media/files/message/${ownerId}/${stem}.jpg`,
            type: 'IMAGE',
          },
        ],
        createdAt: new Date('2026-12-24T00:00:00.000Z'),
      } as unknown as ChatMessageDocument,
      ownerId
    );
    const signedUrl = serialized.attachments[0].url;
    expect(signedUrl).toContain('?exp=');
    expect(signedUrl).toContain('&sig=');
    const parsed = new URL(signedUrl, 'http://localhost');
    expect(
      verifyMediaSignature(
        `message/${ownerId}/${stem}`,
        parsed.searchParams.get('exp') ?? undefined,
        parsed.searchParams.get('sig') ?? undefined
      )
    ).toBe(true);
  });

  it('short-circuits isBlockedBetween from Redis cache without querying Postgres', async () => {
    const convRepo = {} as unknown as Repository<Conversation>;
    const memberRepo = {} as unknown as Repository<ConversationMember>;
    const msgModel = {} as unknown as Model<ChatMessageDocument>;
    const dataSource = { query: jest.fn() } as unknown as DataSource;
    const redisService = {
      isBlockedBetweenCached: jest.fn().mockResolvedValue(true),
      addBlockedUser: jest.fn(),
    };
    const service = new ChatService(
      convRepo,
      memberRepo,
      msgModel,
      dataSource,
      redisService as never
    );

    const blocked = await service.isBlockedBetween('u1', 'u2');
    expect(blocked).toBe(true);
    expect(dataSource.query).not.toHaveBeenCalled();
  });
});
