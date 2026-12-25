import { Inject, Injectable } from '@nestjs/common';
import { Redis } from 'ioredis';
import { ETokenType } from '../enum/token.enum';

const DEFAULT_ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
const PRESENCE_SOCKET_TTL_SECONDS = 90;
const LAST_SEEN_TTL_SECONDS = 30 * 24 * 3600;

@Injectable()
export class RedisService {
  constructor(@Inject('REDIS_CLIENT') private readonly redisClient: Redis) {}
  async setRedisVerifyData({
    token,
    userId,
    tokenType,
    hashedOtp,
    expiresIn,
  }: {
    token: string;
    userId: string;
    tokenType: ETokenType;
    hashedOtp: string;
    expiresIn: number;
  }): Promise<void> {
    const redisKey = `${tokenType}:${userId}`;
    const redisValue = JSON.stringify({ token, hashedOtp });
    await this.redisClient.set(redisKey, redisValue, 'EX', expiresIn);
  }

  async getRedisVerifyData(
    userId: string,
    tokenType: ETokenType
  ): Promise<{ token: string; hashedOtp: string } | null> {
    const redisKey = `${tokenType}:${userId}`;
    const redisValue = await this.redisClient.get(redisKey);
    if (!redisValue) return null;
    return JSON.parse(redisValue);
  }

  async deleteRedisVerifyData(
    userId: string,
    tokenType: ETokenType
  ): Promise<void> {
    await this.redisClient.del(`${tokenType}:${userId}`);
  }

  /**
   * Atomically increments a counter and sets its TTL on first increment.
   * @returns the counter value after incrementing.
   */
  async incrementCounter(key: string, ttlSeconds: number): Promise<number> {
    const count: number = await this.redisClient.incr(key);
    if (count === 1) await this.redisClient.expire(key, ttlSeconds);
    return count;
  }

  /** Reads a counter, returning 0 when it does not exist. */
  async getCounter(key: string): Promise<number> {
    const value: string | null = await this.redisClient.get(key);
    return value ? Number(value) : 0;
  }

  /** Stores a string value with optional TTL in seconds. */
  async setString(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (ttlSeconds && ttlSeconds > 0) {
      await this.redisClient.set(key, value, 'EX', ttlSeconds);
    } else {
      await this.redisClient.set(key, value);
    }
  }

  /** Reads a string value by key. */
  async getString(key: string): Promise<string | null> {
    return this.redisClient.get(key);
  }

  /** Deletes an arbitrary key. */
  async deleteKey(key: string): Promise<void> {
    await this.redisClient.del(key);
  }

  /** Marks a single device session family as revoked until existing access tokens expire. */
  async markFamilyRevoked(
    familyId: string,
    ttlSeconds: number = DEFAULT_ACCESS_TOKEN_TTL_SECONDS
  ): Promise<void> {
    await this.redisClient.set(
      `revoked:family:${familyId}`,
      '1',
      'EX',
      ttlSeconds
    );
  }

  /** Marks all sessions of a user issued before now as revoked. */
  async markUserSessionsRevoked(
    userId: string,
    ttlSeconds: number = DEFAULT_ACCESS_TOKEN_TTL_SECONDS
  ): Promise<void> {
    await this.redisClient.set(
      `revoked:user:${userId}`,
      Date.now().toString(),
      'EX',
      ttlSeconds
    );
  }

  /** Checks in a single Redis MGET whether the access token's family or user was revoked. */
  async isAccessTokenRevoked(params: {
    userId: string;
    familyId?: string;
    issuedAtSeconds?: number;
  }): Promise<boolean> {
    const keys = [`revoked:user:${params.userId}`];
    if (params.familyId) {
      keys.push(`revoked:family:${params.familyId}`);
    }
    const [userRevokedAt, familyRevoked] = await this.redisClient.mget(...keys);
    if (familyRevoked) return true;
    if (userRevokedAt && params.issuedAtSeconds) {
      const tokenIssuedAtMs = params.issuedAtSeconds * 1000;
      if (tokenIssuedAtMs < Number(userRevokedAt)) return true;
    }
    return false;
  }

  /** Caches a block relation in Redis set `block:{blockerId}` (1h TTL). */
  async addBlockedUser(blockerId: string, blockedId: string): Promise<void> {
    const key = `block:${blockerId}`;
    await this.redisClient.sadd(key, blockedId);
    await this.redisClient.expire(key, 3600);
  }

  /** Removes a blocked user ID from Redis cache set `block:{blockerId}`. */
  async removeBlockedUser(blockerId: string, blockedId: string): Promise<void> {
    await this.redisClient.srem(`block:${blockerId}`, blockedId);
  }

  /**
   * Checks cached Redis block sets in both directions via a single pipeline.
   * Returns true on confirmed block hit; returns false on cache miss or Redis error
   * so callers fall back to Postgres safely.
   */
  async isBlockedBetweenCached(userA: string, userB: string): Promise<boolean> {
    try {
      const pipeline = this.redisClient.pipeline();
      pipeline.sismember(`block:${userA}`, userB);
      pipeline.sismember(`block:${userB}`, userA);
      const results = await pipeline.exec();
      const hitA = Number(results?.[0]?.[1] ?? 0) === 1;
      const hitB = Number(results?.[1]?.[1] ?? 0) === 1;
      return hitA || hitB;
    } catch {
      return false;
    }
  }

  /** Tracks an active Socket.IO connection for a user; returns total active sockets. */
  async addUserSocket(userId: string, socketId: string): Promise<number> {
    const key = `presence:sockets:${userId}`;
    await this.redisClient.sadd(key, socketId);
    await this.redisClient.expire(key, PRESENCE_SOCKET_TTL_SECONDS);
    return this.redisClient.scard(key);
  }

  /** Extends the presence TTL for users with currently connected sockets on this instance. */
  async refreshPresenceSockets(userIds: string[]): Promise<void> {
    const unique = Array.from(new Set(userIds.filter(Boolean)));
    if (unique.length === 0) return;
    const pipeline = this.redisClient.pipeline();
    for (const id of unique) {
      pipeline.expire(`presence:sockets:${id}`, PRESENCE_SOCKET_TTL_SECONDS);
    }
    await pipeline.exec();
  }

  /** Removes a disconnected Socket.IO connection; returns remaining active sockets. */
  async removeUserSocket(userId: string, socketId: string): Promise<number> {
    const key = `presence:sockets:${userId}`;
    await this.redisClient.srem(key, socketId);
    return this.redisClient.scard(key);
  }

  /** Returns whether the user currently has at least one active socket connection. */
  async isUserOnline(userId: string): Promise<boolean> {
    const count = await this.redisClient.scard(`presence:sockets:${userId}`);
    return count > 0;
  }

  /** Stores the user's latest activity timestamp in Redis (30-day TTL). */
  async setUserLastSeen(
    userId: string,
    isoTimestamp: string = new Date().toISOString()
  ): Promise<void> {
    await this.redisClient.set(
      `presence:last_seen:${userId}`,
      isoTimestamp,
      'EX',
      LAST_SEEN_TTL_SECONDS
    );
  }

  /** Fetches online status and lastSeenAt for multiple users in a single Redis pipeline. */
  async getPresenceBatch(
    userIds: string[]
  ): Promise<Record<string, { isOnline: boolean; lastSeenAt: string | null }>> {
    const unique = Array.from(new Set(userIds.filter(Boolean)));
    if (unique.length === 0) return {};
    const pipeline = this.redisClient.pipeline();
    for (const id of unique) {
      pipeline.scard(`presence:sockets:${id}`);
      pipeline.get(`presence:last_seen:${id}`);
    }
    const results = await pipeline.exec();
    const map: Record<string, { isOnline: boolean; lastSeenAt: string | null }> = {};
    for (let i = 0; i < unique.length; i += 1) {
      const count = Number(results?.[i * 2]?.[1] ?? 0);
      const lastSeenRaw = results?.[i * 2 + 1]?.[1];
      map[unique[i]] = {
        isOnline: count > 0,
        lastSeenAt: typeof lastSeenRaw === 'string' && lastSeenRaw ? lastSeenRaw : null,
      };
    }
    return map;
  }

  /** Marks a user as typing in a conversation with short TTL. */
  async setTyping(
    conversationId: string,
    userId: string,
    ttlSeconds = 6
  ): Promise<void> {
    await this.redisClient.set(
      `typing:${conversationId}:${userId}`,
      '1',
      'EX',
      ttlSeconds
    );
  }

  /** Clears a user's typing indicator in a conversation. */
  async clearTyping(conversationId: string, userId: string): Promise<void> {
    await this.redisClient.del(`typing:${conversationId}:${userId}`);
  }

  /** Fixed-window rate limit check; returns true when request is allowed. */
  async checkRateLimit(
    key: string,
    maxRequests: number,
    windowSeconds: number
  ): Promise<boolean> {
    const count = await this.incrementCounter(key, windowSeconds);
    return count <= maxRequests;
  }

  /** Acquires a short-lived distributed lock via SET NX EX. */
  async acquireLock(key: string, ttlSeconds: number): Promise<boolean> {
    const res = await this.redisClient.set(key, '1', 'EX', ttlSeconds, 'NX');
    return res === 'OK';
  }

  /** Invalidates cached RBAC permissions for a single user. */
  async invalidateUserPermissionsCache(userId: string): Promise<void> {
    if (!userId) return;
    await this.redisClient.del(`rbac:perms:${userId}`);
  }

  /** Invalidates cached RBAC permissions for multiple users in one pipeline. */
  async invalidateUsersPermissionsCache(userIds: string[]): Promise<void> {
    const unique = Array.from(new Set(userIds.filter(Boolean)));
    if (unique.length === 0) return;
    const pipeline = this.redisClient.pipeline();
    for (const id of unique) {
      pipeline.del(`rbac:perms:${id}`);
    }
    await pipeline.exec();
  }
}
