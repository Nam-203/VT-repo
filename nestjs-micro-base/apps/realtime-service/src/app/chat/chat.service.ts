import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { InjectRepository } from '@nestjs/typeorm';
import { Model, Types } from 'mongoose';
import { DataSource, IsNull, Repository } from 'typeorm';
import { RedisService, signMessageMediaUrl } from '@libs/common';
import {
  Conversation,
  ConversationMember,
  ConversationRole,
  ConversationType,
} from './conversation.entities';
import { ChatMessage, ChatMessageDocument } from './chat-message.schema';

const MAX_GROUP_MEMBERS = 50;
const RECALL_WINDOW_MS = 60 * 60 * 1000;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function serializeMessage(
  doc: ChatMessageDocument,
  viewerId?: string | null
) {
  return {
    id: String(doc._id),
    clientMessageId: doc.clientMessageId,
    senderId: doc.senderId,
    content: doc.recalledAt ? '' : doc.content,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
    editedAt: doc.editedAt?.toISOString(),
    recalledAt: doc.recalledAt?.toISOString(),
    replyTo: doc.replyToSnapshot
      ? {
          id: doc.replyToSnapshot.id,
          content: doc.replyToSnapshot.content,
          senderName: doc.replyToSnapshot.senderName,
        }
      : null,
    reactions: (doc.reactions ?? [])
      .filter((r) => r.userIds?.length > 0)
      .map((r) => ({
        emoji: r.emoji,
        count: r.userIds.length,
        reacted: viewerId ? r.userIds.includes(viewerId) : false,
      })),
    status: doc.recalledAt ? ('deleted' as const) : ('sent' as const),
    attachments: doc.recalledAt
      ? []
      : (doc.attachments ?? []).map((a) => ({
          ...a,
          url: signMessageMediaUrl(a.url, 3600),
        })),
  };
}

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    @InjectRepository(Conversation)
    private readonly convRepo: Repository<Conversation>,
    @InjectRepository(ConversationMember)
    private readonly memberRepo: Repository<ConversationMember>,
    @InjectModel(ChatMessage.name)
    private readonly msgModel: Model<ChatMessageDocument>,
    private readonly dataSource: DataSource,
    @Optional() private readonly redisService?: RedisService
  ) {}

  async isMember(conversationId: string, userId: string): Promise<boolean> {
    const found = await this.memberRepo.findOne({
      where: { conversationId, userId, leftAt: IsNull() },
      select: ['id'],
    });
    return Boolean(found);
  }

  async getActiveMemberIds(conversationId: string): Promise<string[]> {
    const rows = await this.memberRepo.find({
      where: { conversationId, leftAt: IsNull() },
      select: ['userId'],
    });
    return rows.map((r) => r.userId);
  }

  async isBlockedBetween(userA: string, userB: string): Promise<boolean> {
    if (!userA || !userB || userA === userB) return false;
    if (typeof this.redisService?.isBlockedBetweenCached === 'function') {
      const cachedHit = await this.redisService.isBlockedBetweenCached(userA, userB);
      if (cachedHit) return true;
    }
    try {
      const rows = await this.dataSource.query(
        `
        SELECT "blocker_id" AS "blockerId", "blocked_id" AS "blockedId"
        FROM "social"."user_blocks"
        WHERE ("blocker_id" = $1 AND "blocked_id" = $2)
           OR ("blocker_id" = $2 AND "blocked_id" = $1)
        LIMIT 1
        `,
        [userA, userB]
      );
      if (rows.length > 0) {
        const hit = rows[0] as { blockerId?: string; blockedId?: string };
        if (hit.blockerId && hit.blockedId) {
          await this.redisService
            ?.addBlockedUser?.(hit.blockerId, hit.blockedId)
            .catch(() => undefined);
        }
        return true;
      }
      return false;
    } catch (error) {
      this.logger.warn(
        `Block check failed (failing closed): ${
          error instanceof Error ? error.message : 'unknown'
        }`
      );
      return true;
    }
  }

  async listConversations(userId: string) {
    const memberships = await this.memberRepo.find({
      where: { userId, leftAt: IsNull() },
      relations: ['conversation'],
    });
    if (memberships.length === 0) return [];

    const convIds = memberships.map((m) => m.conversationId);
    const allMembers = await this.dataSource.query(
      `
      SELECT cm."conversation_id" AS "conversationId",
             cm."user_id" AS "userId",
             p."display_name" AS "displayName",
             p."username",
             p."avatar_url" AS "avatarUrl"
      FROM "realtime"."conversation_members" cm
      LEFT JOIN "social"."user_profiles" p ON p."user_id" = cm."user_id"
      WHERE cm."conversation_id" = ANY($1::uuid[])
        AND cm."left_at" IS NULL
      `,
      [convIds]
    );

    const membersByConv = new Map<
      string,
      Array<{
        userId: string;
        displayName?: string;
        username?: string;
        avatarUrl?: string | null;
      }>
    >();
    for (const row of allMembers) {
      const list = membersByConv.get(row.conversationId) ?? [];
      list.push(row);
      membersByConv.set(row.conversationId, list);
    }

    const sorted = memberships.sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      const tA = a.conversation.lastMessageAt?.getTime() ?? a.conversation.createdAt.getTime();
      const tB = b.conversation.lastMessageAt?.getTime() ?? b.conversation.createdAt.getTime();
      return tB - tA;
    });

    const directPeerIds = sorted
      .filter((m) => m.conversation.type === ConversationType.DIRECT)
      .map((m) => (membersByConv.get(m.conversationId) ?? []).find((p) => p.userId !== userId)?.userId)
      .filter((id): id is string => Boolean(id));

    let presenceMap: Record<string, { isOnline: boolean; lastSeenAt: string | null }> = {};
    if (this.redisService && directPeerIds.length > 0) {
      try {
        presenceMap = await this.redisService.getPresenceBatch(directPeerIds);
      } catch {
        // keep defaults if Redis is momentarily unavailable
      }
    }

    return sorted.map((m) => {
      const peers = (membersByConv.get(m.conversationId) ?? []).filter(
        (p) => p.userId !== userId
      );
      const peer = m.conversation.type === ConversationType.DIRECT ? peers[0] : undefined;
      const presence = peer?.userId ? presenceMap[peer.userId] : undefined;
      return {
        id: m.conversation.id,
        type: m.conversation.type,
        title:
          m.conversation.title ??
          peer?.displayName ??
          peer?.username ??
          'Cuộc trò chuyện',
        peerUserId: peer?.userId,
        peerAvatarUrl: peer?.avatarUrl ?? null,
        peerIsOnline: Boolean(presence?.isOnline),
        peerLastSeenAt: presence?.lastSeenAt ?? null,
        lastMessagePreview: m.conversation.lastMessagePreview ?? undefined,
        lastMessageAt: m.conversation.lastMessageAt?.toISOString(),
        unreadCount: m.unreadCount,
        isPinned: m.isPinned,
        isMuted: m.isMuted,
        isArchived: m.isArchived,
      };
    });
  }

  async createConversation(input: {
    creatorId: string;
    type: ConversationType;
    title?: string;
    participantUsernames?: string[];
    participantIds?: string[];
  }) {
    const resolvedIds = new Set<string>(input.participantIds ?? []);
    const usernames = (input.participantUsernames ?? [])
      .map((u) => u.replace(/^@/, '').trim().toLowerCase())
      .filter(Boolean);

    if (usernames.length > 0) {
      const profiles = await this.dataSource.query(
        `
        SELECT "user_id" AS "userId", "username"
        FROM "social"."user_profiles"
        WHERE lower("username") = ANY($1::text[])
        `,
        [usernames]
      );
      for (const row of profiles) {
        resolvedIds.add(String(row.userId));
      }
    }

    resolvedIds.delete(input.creatorId);
    const otherIds = Array.from(resolvedIds);
    if (otherIds.length === 0) {
      throw new BadRequestException('At least one valid participant is required');
    }

    const totalCount = otherIds.length + 1;
    if (totalCount > MAX_GROUP_MEMBERS) {
      throw new BadRequestException(
        `Conversation cannot exceed ${MAX_GROUP_MEMBERS} members`
      );
    }

    const convType =
      input.type === ConversationType.GROUP || otherIds.length > 1
        ? ConversationType.GROUP
        : ConversationType.DIRECT;

    if (convType === ConversationType.DIRECT) {
      const peerId = otherIds[0];
      if (await this.isBlockedBetween(input.creatorId, peerId)) {
        throw new ForbiddenException('Cannot message due to block relationship');
      }
      const existing = await this.dataSource.query(
        `
        SELECT c."id"
        FROM "realtime"."conversations" c
        INNER JOIN "realtime"."conversation_members" m1
          ON m1."conversation_id" = c."id" AND m1."user_id" = $1
        INNER JOIN "realtime"."conversation_members" m2
          ON m2."conversation_id" = c."id" AND m2."user_id" = $2
        WHERE c."type" = 'DIRECT'
        LIMIT 1
        `,
        [input.creatorId, peerId]
      );
      if (existing.length > 0) {
        await this.dataSource.query(
          `
          UPDATE "realtime"."conversation_members"
          SET "left_at" = NULL
          WHERE "conversation_id" = $1 AND "user_id" IN ($2, $3) AND "left_at" IS NOT NULL
          `,
          [existing[0].id, input.creatorId, peerId]
        );
        const list = await this.listConversations(input.creatorId);
        const found = list.find((c) => c.id === existing[0].id);
        if (found) return found;
      }
    }

    const created = await this.dataSource.transaction(async (manager) => {
      const conv = await manager.save(
        Conversation,
        manager.create(Conversation, {
          type: convType,
          title: convType === ConversationType.GROUP ? input.title?.trim() || null : null,
          creatorId: input.creatorId,
        })
      );
      const members = [
        manager.create(ConversationMember, {
          conversationId: conv.id,
          userId: input.creatorId,
          role: ConversationRole.OWNER,
        }),
        ...otherIds.map((uid) =>
          manager.create(ConversationMember, {
            conversationId: conv.id,
            userId: uid,
            role: ConversationRole.MEMBER,
          })
        ),
      ];
      await manager.save(ConversationMember, members);
      return conv;
    });

    const list = await this.listConversations(input.creatorId);
    return (
      list.find((c) => c.id === created.id) ?? {
        id: created.id,
        type: created.type,
        title: created.title ?? 'Cuộc trò chuyện',
        unreadCount: 0,
      }
    );
  }

  async updatePreferences(input: {
    conversationId: string;
    userId: string;
    isPinned?: boolean;
    isMuted?: boolean;
    isArchived?: boolean;
  }) {
    const member = await this.memberRepo.findOne({
      where: {
        conversationId: input.conversationId,
        userId: input.userId,
        leftAt: IsNull(),
      },
    });
    if (!member) {
      throw new ForbiddenException('Not a member of this conversation');
    }
    if (typeof input.isPinned === 'boolean') member.isPinned = input.isPinned;
    if (typeof input.isMuted === 'boolean') member.isMuted = input.isMuted;
    if (typeof input.isArchived === 'boolean')
      member.isArchived = input.isArchived;
    await this.memberRepo.save(member);
    return {
      conversationId: member.conversationId,
      isPinned: member.isPinned,
      isMuted: member.isMuted,
      isArchived: member.isArchived,
    };
  }

  async deleteConversation(input: { conversationId: string; userId: string }) {
    const member = await this.memberRepo.findOne({
      where: {
        conversationId: input.conversationId,
        userId: input.userId,
        leftAt: IsNull(),
      },
    });
    if (!member) {
      throw new ForbiddenException('Not a member of this conversation');
    }
    member.leftAt = new Date();
    member.unreadCount = 0;
    await this.memberRepo.save(member);
    await this.msgModel.updateMany(
      {
        conversationId: input.conversationId,
        hiddenForUserIds: { $ne: input.userId },
      },
      { $addToSet: { hiddenForUserIds: input.userId } }
    );
    return { status: 'DELETED', conversationId: input.conversationId };
  }

  async listMessages(input: {
    conversationId: string;
    userId: string;
    q?: string;
    afterId?: string;
    limit?: number;
  }) {
    if (!(await this.isMember(input.conversationId, input.userId))) {
      throw new ForbiddenException('Not a member of this conversation');
    }
    const limit = Math.min(100, Math.max(1, Number(input.limit) || 50));
    const filter: Record<string, unknown> = {
      conversationId: input.conversationId,
      hiddenForUserIds: { $ne: input.userId },
    };
    if (input.q?.trim()) {
      filter.content = { $regex: escapeRegex(input.q.trim()), $options: 'i' };
      filter.recalledAt = null;
    }
    if (input.afterId && Types.ObjectId.isValid(input.afterId)) {
      filter._id = { $gt: new Types.ObjectId(input.afterId) };
    }

    const docs = await this.msgModel
      .find(filter)
      .sort({ _id: input.afterId ? 1 : -1 })
      .limit(limit)
      .exec();

    const ordered = input.afterId ? docs : docs.reverse();
    return ordered.map((d) => serializeMessage(d, input.userId));
  }

  async sendMessage(input: {
    conversationId: string;
    senderId: string;
    clientMessageId: string;
    type?: 'TEXT' | 'MEDIA' | 'SYSTEM';
    content?: string;
    attachmentMediaIds?: string[];
    attachments?: Array<{ url: string; type?: 'IMAGE' | 'VIDEO' | 'FILE'; mimeType?: string }>;
    replyToMessageId?: string;
  }) {
    let memberIds = await this.getActiveMemberIds(input.conversationId);
    if (!memberIds.includes(input.senderId)) {
      throw new ForbiddenException('Not a member of this conversation');
    }

    const conv = await this.convRepo.findOne({
      where: { id: input.conversationId },
    });
    if (!conv) throw new NotFoundException('Conversation not found');

    if (conv.type === ConversationType.DIRECT) {
      const peerId = memberIds.find((id) => id !== input.senderId);
      if (peerId && (await this.isBlockedBetween(input.senderId, peerId))) {
        throw new ForbiddenException('Message blocked by privacy settings');
      }
      await this.dataSource.query(
        `
        UPDATE "realtime"."conversation_members"
        SET "left_at" = NULL
        WHERE "conversation_id" = $1 AND "user_id" <> $2 AND "left_at" IS NOT NULL
        `,
        [input.conversationId, input.senderId]
      );
      memberIds = await this.getActiveMemberIds(input.conversationId);
    }

    // Idempotency check before insert
    const existing = await this.msgModel
      .findOne({
        conversationId: input.conversationId,
        clientMessageId: input.clientMessageId,
      })
      .exec();
    if (existing) {
      return {
        message: serializeMessage(existing, input.senderId),
        memberIds,
        duplicate: true,
      };
    }

    let replySnapshot = null;
    if (
      input.replyToMessageId &&
      Types.ObjectId.isValid(input.replyToMessageId)
    ) {
      const target = await this.msgModel
        .findOne({
          _id: input.replyToMessageId,
          conversationId: input.conversationId,
        })
        .exec();
      if (target) {
        replySnapshot = {
          id: String(target._id),
          content: target.recalledAt ? '' : target.content.slice(0, 120),
        };
      }
    }

    const content = (input.content ?? '').trim();
    const safeAttachments = (input.attachments ?? [])
      .filter((a) => a && typeof a.url === 'string' && (a.url.startsWith('/api/v1/media/') || a.url.startsWith('http')))
      .slice(0, 6)
      .map((a) => ({
        url: a.url,
        type: a.type ?? ('IMAGE' as const),
        mimeType: a.mimeType,
      }));
    if (!content && !(input.attachmentMediaIds?.length) && safeAttachments.length === 0) {
      throw new BadRequestException('Message content cannot be empty');
    }

    // Persist-before-deliver in MongoDB
    const created = await this.msgModel.create({
      conversationId: input.conversationId,
      senderId: input.senderId,
      clientMessageId: input.clientMessageId,
      type: input.type ?? (safeAttachments.length > 0 ? 'MEDIA' : 'TEXT'),
      content,
      attachmentMediaIds: input.attachmentMediaIds ?? [],
      attachments: safeAttachments,
      replyToMessageId: input.replyToMessageId ?? null,
      replyToSnapshot: replySnapshot,
    });

    const preview = content
      ? content.slice(0, 120)
      : safeAttachments[0]?.type === 'VIDEO'
        ? '[Video]'
        : '[Hình ảnh]';
    const now = created.createdAt ?? new Date();
    await this.convRepo.update(
      { id: input.conversationId },
      { lastMessagePreview: preview, lastMessageAt: now }
    );
    await this.dataSource.query(
      `
      UPDATE "realtime"."conversation_members"
      SET "unread_count" = "unread_count" + 1
      WHERE "conversation_id" = $1
        AND "user_id" <> $2
        AND "left_at" IS NULL
      `,
      [input.conversationId, input.senderId]
    );

    let senderName = 'Thành viên';
    let memberStates: Array<{ userId: string; unreadCount: number; isMuted: boolean }> =
      memberIds.map((userId) => ({ userId, unreadCount: 0, isMuted: false }));
    try {
      const [senderRows, stateRows] = await Promise.all([
        this.dataSource.query(
          `SELECT "display_name" AS "displayName", "username"
           FROM "social"."user_profiles" WHERE "user_id" = $1 LIMIT 1`,
          [input.senderId]
        ),
        this.dataSource.query(
          `SELECT "user_id" AS "userId", "unread_count" AS "unreadCount", "is_muted" AS "isMuted"
           FROM "realtime"."conversation_members"
           WHERE "conversation_id" = $1 AND "left_at" IS NULL`,
          [input.conversationId]
        ),
      ]);
      if (senderRows?.[0]) {
        senderName = String(
          senderRows[0].displayName ?? senderRows[0].username ?? 'Thành viên'
        );
      }
      if (Array.isArray(stateRows) && stateRows.length > 0) {
        memberStates = stateRows.map(
          (r: { userId: string; unreadCount?: number | string; isMuted?: boolean }) => ({
            userId: String(r.userId),
            unreadCount: Number(r.unreadCount ?? 0),
            isMuted: Boolean(r.isMuted),
          })
        );
      }
    } catch {
      // fall back to basic memberIds if profile/state lookup fails
    }

    return {
      message: serializeMessage(created, input.senderId),
      memberIds,
      memberStates,
      senderName,
      lastMessagePreview: preview,
      lastMessageAt: now.toISOString(),
      duplicate: false,
    };
  }

  async editMessage(input: {
    messageId: string;
    userId: string;
    content: string;
  }) {
    if (!Types.ObjectId.isValid(input.messageId)) {
      throw new BadRequestException('Invalid messageId');
    }
    const doc = await this.msgModel.findById(input.messageId).exec();
    if (!doc) throw new NotFoundException('Message not found');
    if (doc.senderId !== input.userId) {
      throw new ForbiddenException('You can only edit your own messages');
    }
    if (doc.recalledAt) {
      throw new BadRequestException('Cannot edit a recalled message');
    }
    const trimmed = (input.content ?? '').trim();
    if (!trimmed) throw new BadRequestException('Message content required');
    doc.content = trimmed;
    doc.editedAt = new Date();
    await doc.save();
    return {
      conversationId: doc.conversationId,
      messageId: String(doc._id),
      content: doc.content,
      editedAt: doc.editedAt.toISOString(),
    };
  }

  async deleteMessage(input: {
    messageId: string;
    userId: string;
    mode?: 'for-me' | 'recall';
  }) {
    if (!Types.ObjectId.isValid(input.messageId)) {
      throw new BadRequestException('Invalid messageId');
    }
    const doc = await this.msgModel.findById(input.messageId).exec();
    if (!doc) throw new NotFoundException('Message not found');
    if (!(await this.isMember(doc.conversationId, input.userId))) {
      throw new ForbiddenException('Not a member of this conversation');
    }

    const mode = input.mode ?? 'recall';
    if (mode === 'for-me') {
      if (!doc.hiddenForUserIds.includes(input.userId)) {
        doc.hiddenForUserIds.push(input.userId);
        await doc.save();
      }
      return { conversationId: doc.conversationId, messageId: String(doc._id), mode };
    }

    if (doc.senderId !== input.userId) {
      throw new ForbiddenException('Only sender can recall a message');
    }
    const createdMs = (doc.createdAt ?? new Date()).getTime();
    if (Date.now() - createdMs > RECALL_WINDOW_MS) {
      throw new BadRequestException('Recall window has expired');
    }
    doc.content = '';
    doc.recalledAt = new Date();
    await doc.save();
    return {
      conversationId: doc.conversationId,
      messageId: String(doc._id),
      mode,
      recalledAt: doc.recalledAt.toISOString(),
    };
  }

  async reactMessage(input: {
    messageId: string;
    userId: string;
    emoji: string;
    action?: 'ADD' | 'REMOVE';
  }) {
    if (!Types.ObjectId.isValid(input.messageId)) {
      throw new BadRequestException('Invalid messageId');
    }
    const doc = await this.msgModel.findById(input.messageId).exec();
    if (!doc) throw new NotFoundException('Message not found');
    if (!(await this.isMember(doc.conversationId, input.userId))) {
      throw new ForbiddenException('Not a member of this conversation');
    }

    const emoji = (input.emoji ?? '').trim().slice(0, 16);
    if (!emoji) throw new BadRequestException('Emoji required');

    let entry = doc.reactions.find((r) => r.emoji === emoji);
    const hasReacted = entry?.userIds.includes(input.userId) ?? false;
    const shouldAdd = input.action ? input.action === 'ADD' : !hasReacted;

    if (shouldAdd) {
      if (!entry) {
        entry = { emoji, userIds: [input.userId] };
        doc.reactions.push(entry);
      } else if (!hasReacted) {
        entry.userIds.push(input.userId);
      }
    } else if (entry) {
      entry.userIds = entry.userIds.filter((id) => id !== input.userId);
    }

    doc.markModified('reactions');
    await doc.save();
    return {
      conversationId: doc.conversationId,
      messageId: String(doc._id),
      reactions: doc.reactions
        .filter((r) => r.userIds.length > 0)
        .map((r) => ({ emoji: r.emoji, count: r.userIds.length })),
    };
  }

  async markRead(input: {
    conversationId?: string;
    messageId: string;
    userId: string;
  }) {
    let conversationId = input.conversationId;
    if (!conversationId && Types.ObjectId.isValid(input.messageId)) {
      const doc = await this.msgModel
        .findById(input.messageId)
        .select('conversationId')
        .exec();
      conversationId = doc?.conversationId;
    }
    if (!conversationId) {
      throw new NotFoundException('Conversation not found for message');
    }

    const member = await this.memberRepo.findOne({
      where: { conversationId, userId: input.userId, leftAt: IsNull() },
    });
    if (!member) {
      throw new ForbiddenException('Not a member of this conversation');
    }

    member.lastReadMessageId = input.messageId;
    member.unreadCount = 0;
    await this.memberRepo.save(member);

    return {
      conversationId,
      userId: input.userId,
      lastReadMessageId: input.messageId,
      readAt: new Date().toISOString(),
    };
  }
}
