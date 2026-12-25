import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { AccessToken, RoomServiceClient, WebhookReceiver } from 'livekit-server-sdk';
import { randomUUID } from 'node:crypto';
import { DataSource, LessThan, Repository } from 'typeorm';
import { RedisService } from '@libs/common';
import { ChatService } from '../chat/chat.service';
import { ConversationType } from '../chat/conversation.entities';
import { RealtimeEmitterService } from '../gateway/realtime-emitter.service';
import {
  Call,
  CallEvent,
  CallParticipant,
  CallParticipantStatus,
  CallStatus,
  CallType,
} from './call.entities';

const MAX_GROUP_PARTICIPANTS = 8;
const RING_TIMEOUT_MS = 45 * 1000;
const TOKEN_TTL = '5m';

@Injectable()
export class CallsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CallsService.name);
  private sweepTimer: NodeJS.Timeout | null = null;
  private sweeping = false;

  constructor(
    @InjectRepository(Call) private readonly callRepo: Repository<Call>,
    @InjectRepository(CallParticipant)
    private readonly participantRepo: Repository<CallParticipant>,
    @InjectRepository(CallEvent)
    private readonly eventRepo: Repository<CallEvent>,
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
    private readonly chatService: ChatService,
    private readonly emitter: RealtimeEmitterService,
    @Optional() private readonly redisService?: RedisService
  ) {}

  onModuleInit(): void {
    this.sweepTimer = setInterval(() => {
      void this.sweepMissedCalls();
    }, 15_000);
  }

  onModuleDestroy(): void {
    if (this.sweepTimer) {
      clearInterval(this.sweepTimer);
      this.sweepTimer = null;
    }
  }

  async sweepMissedCalls(): Promise<number> {
    if (this.sweeping) return 0;
    this.sweeping = true;
    try {
      if (this.redisService) {
        const locked = await this.redisService
          .acquireLock('lock:calls:sweep', 12)
          .catch(() => true);
        if (!locked) return 0;
      }
      const cutoff = new Date(Date.now() - RING_TIMEOUT_MS);
      const stale = await this.callRepo.find({
        where: {
          status: CallStatus.RINGING,
          startedAt: LessThan(cutoff),
        },
        take: 25,
      });
      for (const call of stale) {
        call.status = CallStatus.MISSED;
        call.endedAt = new Date();
        call.durationSeconds = 0;
        await this.callRepo.save(call);
        await this.eventRepo.save(
          this.eventRepo.create({
            callId: call.id,
            eventType: 'call_missed',
            payload: { reason: 'ring_timeout' },
          })
        );
        const memberIds = await this.chatService.getActiveMemberIds(
          call.conversationId
        );
        for (const memberId of memberIds) {
          this.emitter.emitToUser(memberId, 'call:ended', {
            callId: call.id,
            reason: 'missed',
            durationSeconds: 0,
          });
        }
      }
      return stale.length;
    } catch (error) {
      this.logger.warn(
        `Missed call sweep skipped: ${error instanceof Error ? error.message : 'unknown'}`
      );
      return 0;
    } finally {
      this.sweeping = false;
    }
  }

  private getLiveKitConfig() {
    const url =
      this.configService.get<string>('LIVEKIT_URL') ?? 'ws://localhost:7880';
    const apiKey = this.configService.get<string>('LIVEKIT_API_KEY') ?? '';
    const apiSecret =
      this.configService.get<string>('LIVEKIT_API_SECRET') ?? '';
    if (!apiKey || !apiSecret) {
      throw new ServiceUnavailableException(
        'LiveKit credentials are not configured on the server'
      );
    }
    return { url, apiKey, apiSecret };
  }

  async mintParticipantToken(roomName: string, userId: string) {
    const { url, apiKey, apiSecret } = this.getLiveKitConfig();
    const at = new AccessToken(apiKey, apiSecret, {
      identity: userId,
      ttl: TOKEN_TTL,
    });
    at.addGrant({
      roomJoin: true,
      room: roomName,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });
    const token = await at.toJwt();
    return { token, url, roomName };
  }

  private async getCallerProfile(userId: string) {
    try {
      const rows = await this.dataSource.query(
        `SELECT "display_name" AS "displayName", "avatar_url" AS "avatarUrl"
         FROM "social"."user_profiles" WHERE "user_id" = $1 LIMIT 1`,
        [userId]
      );
      return {
        userId,
        displayName: rows[0]?.displayName ?? 'Thành viên',
        avatarUrl: rows[0]?.avatarUrl ?? null,
      };
    } catch {
      return { userId, displayName: 'Thành viên', avatarUrl: null };
    }
  }

  async startCall(input: {
    conversationId: string;
    callerId: string;
    callType: CallType;
  }) {
    if (this.redisService) {
      const allowed = await this.redisService
        .checkRateLimit(`rl:call:${input.callerId}`, 3, 30)
        .catch(() => true);
      if (!allowed) {
        throw new HttpException(
          'Bạn thao tác gọi quá nhanh, vui lòng thử lại sau ít giây.',
          HttpStatus.TOO_MANY_REQUESTS
        );
      }
    }
    const memberIds = await this.chatService.getActiveMemberIds(
      input.conversationId
    );
    if (!memberIds.includes(input.callerId)) {
      throw new ForbiddenException('Not a member of this conversation');
    }

    const otherIds = memberIds.filter((id) => id !== input.callerId);
    if (otherIds.length === 1) {
      if (await this.chatService.isBlockedBetween(input.callerId, otherIds[0])) {
        throw new ForbiddenException('Cannot call due to block relationship');
      }
    }

    const roomName = `call_${randomUUID().replace(/-/g, '')}`;
    const call = await this.callRepo.save(
      this.callRepo.create({
        conversationId: input.conversationId,
        callerId: input.callerId,
        roomName,
        callType:
          input.callType === CallType.AUDIO ? CallType.AUDIO : CallType.VIDEO,
        status: CallStatus.RINGING,
        startedAt: new Date(),
      })
    );

    await this.participantRepo.save(
      this.participantRepo.create({
        callId: call.id,
        userId: input.callerId,
        status: CallParticipantStatus.JOINED,
        joinedAt: new Date(),
      })
    );

    await this.eventRepo.save(
      this.eventRepo.create({
        callId: call.id,
        eventType: 'call_started',
        payload: { callerId: input.callerId, callType: call.callType },
      })
    );

    const caller = await this.getCallerProfile(input.callerId);
    const expiresAt = new Date(Date.now() + RING_TIMEOUT_MS).toISOString();
    for (const calleeId of otherIds) {
      this.emitter.emitToUser(calleeId, 'call:incoming', {
        callId: call.id,
        conversationId: call.conversationId,
        callType: call.callType,
        caller,
        expiresAt,
      });
    }

    return {
      id: call.id,
      roomName: call.roomName,
      status: call.status,
    };
  }

  private async ensureActiveCallAccess(callId: string, userId: string) {
    const call = await this.callRepo.findOne({ where: { id: callId } });
    if (!call) throw new NotFoundException('Call not found');
    if (
      call.status !== CallStatus.RINGING &&
      call.status !== CallStatus.ACTIVE
    ) {
      throw new BadRequestException(`Call is already ${call.status}`);
    }
    const isMember = await this.chatService.isMember(
      call.conversationId,
      userId
    );
    if (!isMember) {
      throw new ForbiddenException('Not authorized to join this call');
    }
    const joinedCount = await this.participantRepo.count({
      where: { callId: call.id, status: CallParticipantStatus.JOINED },
    });
    const existing = await this.participantRepo.findOne({
      where: { callId: call.id, userId },
    });
    if (
      existing?.status !== CallParticipantStatus.JOINED &&
      joinedCount >= MAX_GROUP_PARTICIPANTS
    ) {
      throw new ForbiddenException('Call participant limit reached');
    }
    return { call, existing };
  }

  async acceptCall(input: { callId: string; userId: string }) {
    const { call, existing } = await this.ensureActiveCallAccess(
      input.callId,
      input.userId
    );

    if (call.status === CallStatus.RINGING) {
      call.status = CallStatus.ACTIVE;
      await this.callRepo.save(call);
    }

    if (existing) {
      existing.status = CallParticipantStatus.JOINED;
      existing.joinedAt = new Date();
      existing.leftAt = null;
      await this.participantRepo.save(existing);
    } else {
      await this.participantRepo.save(
        this.participantRepo.create({
          callId: call.id,
          userId: input.userId,
          status: CallParticipantStatus.JOINED,
          joinedAt: new Date(),
        })
      );
    }

    const tokenPayload = await this.mintParticipantToken(
      call.roomName,
      input.userId
    );
    this.emitter.emitToUser(call.callerId, 'call:accepted', {
      callId: call.id,
      acceptedBy: input.userId,
      roomName: call.roomName,
    });
    return tokenPayload;
  }

  async rejectCall(input: { callId: string; userId: string }) {
    const call = await this.callRepo.findOne({ where: { id: input.callId } });
    if (!call) throw new NotFoundException('Call not found');
    const isMember = await this.chatService.isMember(
      call.conversationId,
      input.userId
    );
    if (!isMember) throw new ForbiddenException('Not a member of this call');

    const convRows = await this.dataSource.query(
      `SELECT "type" FROM "realtime"."conversations" WHERE "id" = $1 LIMIT 1`,
      [call.conversationId]
    );
    const isDirect = convRows[0]?.type === ConversationType.DIRECT;

    await this.participantRepo.upsert(
      {
        callId: call.id,
        userId: input.userId,
        status: CallParticipantStatus.REJECTED,
      },
      ['callId', 'userId']
    );

    if (isDirect && call.status === CallStatus.RINGING) {
      call.status = CallStatus.REJECTED;
      call.endedAt = new Date();
      await this.callRepo.save(call);
    }

    this.emitter.emitToUser(call.callerId, 'call:rejected', {
      callId: call.id,
      rejectedBy: input.userId,
    });
    return { status: call.status };
  }

  async leaveCall(input: { callId: string; userId: string }) {
    const call = await this.callRepo.findOne({ where: { id: input.callId } });
    if (!call) throw new NotFoundException('Call not found');

    const participant = await this.participantRepo.findOne({
      where: { callId: call.id, userId: input.userId },
    });
    if (participant) {
      participant.status = CallParticipantStatus.LEFT;
      participant.leftAt = new Date();
      await this.participantRepo.save(participant);
    }

    const remaining = await this.participantRepo.count({
      where: { callId: call.id, status: CallParticipantStatus.JOINED },
    });
    if (remaining === 0 && call.status !== CallStatus.ENDED) {
      return this.finalizeCall(call, 'empty_room');
    }
    return { status: call.status };
  }

  async endCall(input: { callId: string; userId: string }) {
    const call = await this.callRepo.findOne({ where: { id: input.callId } });
    if (!call) throw new NotFoundException('Call not found');
    const isMember = await this.chatService.isMember(
      call.conversationId,
      input.userId
    );
    if (!isMember) throw new ForbiddenException('Not authorized to end call');
    return this.finalizeCall(call, 'ended_by_participant');
  }

  private async finalizeCall(call: Call, reason: string) {
    const endedAt = new Date();
    const durationSeconds = Math.max(
      0,
      Math.round((endedAt.getTime() - call.startedAt.getTime()) / 1000)
    );
    call.status = CallStatus.ENDED;
    call.endedAt = endedAt;
    call.durationSeconds = durationSeconds;
    await this.callRepo.save(call);

    await this.eventRepo.save(
      this.eventRepo.create({
        callId: call.id,
        eventType: 'call_ended',
        payload: { reason, durationSeconds },
      })
    );

    const memberIds = await this.chatService.getActiveMemberIds(
      call.conversationId
    );
    for (const memberId of memberIds) {
      this.emitter.emitToUser(memberId, 'call:ended', {
        callId: call.id,
        reason,
        durationSeconds,
      });
    }
    this.emitter.emitToConversation(call.conversationId, 'call:ended', {
      callId: call.id,
      reason,
      durationSeconds,
    });
    if (reason !== 'room_finished') {
      try {
        const { url, apiKey, apiSecret } = this.getLiveKitConfig();
        const httpUrl = url
          .replace(/^ws:\/\//i, 'http://')
          .replace(/^wss:\/\//i, 'https://');
        const roomService = new RoomServiceClient(httpUrl, apiKey, apiSecret);
        void roomService.deleteRoom(call.roomName).catch(() => undefined);
      } catch {
        // ignore LiveKit room cleanup failure when LiveKit is unavailable
      }
    }
    return { status: CallStatus.ENDED, durationSeconds };
  }

  async getToken(input: { callId: string; userId: string }) {
    const { call } = await this.ensureActiveCallAccess(
      input.callId,
      input.userId
    );
    return this.mintParticipantToken(call.roomName, input.userId);
  }

  async getHistory(userId: string) {
    const rows = await this.dataSource.query(
      `
      SELECT c."id",
             c."conversation_id" AS "conversationId",
             c."call_type" AS "callType",
             c."status",
             c."duration_seconds" AS "durationSeconds",
             c."started_at" AS "startedAt",
             COALESCE(conv."title", p."display_name", 'Cuộc trò chuyện') AS "peerName"
      FROM "realtime"."calls" c
      INNER JOIN "realtime"."conversation_members" cm
        ON cm."conversation_id" = c."conversation_id"
       AND cm."user_id" = $1
       AND cm."left_at" IS NULL
      LEFT JOIN "realtime"."conversations" conv ON conv."id" = c."conversation_id"
      LEFT JOIN LATERAL (
        SELECT pr."display_name", pr."username"
        FROM "realtime"."conversation_members" pm
        INNER JOIN "social"."user_profiles" pr ON pr."user_id" = pm."user_id"
        WHERE pm."conversation_id" = c."conversation_id"
          AND pm."user_id" <> $1
        ORDER BY pm."joined_at" ASC
        LIMIT 1
      ) p ON conv."type" = 'DIRECT'
      ORDER BY c."started_at" DESC
      LIMIT 50
      `,
      [userId]
    );
    return rows.map((r: Record<string, unknown>) => ({
      id: String(r.id),
      conversationId: String(r.conversationId),
      callType: String(r.callType) as 'AUDIO' | 'VIDEO',
      status: String(r.status),
      peerName: String(r.peerName ?? 'Cuộc trò chuyện'),
      durationSeconds: Number(r.durationSeconds ?? 0),
      startedAt:
        r.startedAt instanceof Date
          ? r.startedAt.toISOString()
          : String(r.startedAt),
    }));
  }

  async handleWebhook(input: { rawBody: string; authHeader: string }) {
    const { apiKey, apiSecret } = this.getLiveKitConfig();
    const receiver = new WebhookReceiver(apiKey, apiSecret);
    let event;
    try {
      event = await receiver.receive(input.rawBody, input.authHeader);
    } catch (error) {
      this.logger.warn(
        `Invalid LiveKit webhook signature: ${
          error instanceof Error ? error.message : 'unknown'
        }`
      );
      throw new UnauthorizedException('Invalid LiveKit webhook signature');
    }

    const roomName = event.room?.name;
    if (!roomName) return { ok: true };

    const call = await this.callRepo.findOne({ where: { roomName } });
    if (!call) return { ok: true };

    await this.eventRepo.save(
      this.eventRepo.create({
        callId: call.id,
        eventType: event.event,
        payload: {
          identity: event.participant?.identity ?? null,
          roomName,
        },
      })
    );

    if (event.event === 'participant_joined' && event.participant?.identity) {
      await this.participantRepo.upsert(
        {
          callId: call.id,
          userId: event.participant.identity,
          status: CallParticipantStatus.JOINED,
          joinedAt: new Date(),
        },
        ['callId', 'userId']
      );
    } else if (
      event.event === 'participant_left' &&
      event.participant?.identity
    ) {
      await this.leaveCall({
        callId: call.id,
        userId: event.participant.identity,
      });
    } else if (
      event.event === 'room_finished' &&
      call.status !== CallStatus.ENDED
    ) {
      await this.finalizeCall(call, 'room_finished');
    }

    return { ok: true };
  }
}
