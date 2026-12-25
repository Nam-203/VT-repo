import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, createPublicKey, randomBytes, randomUUID, verify } from 'node:crypto';
import { Repository } from 'typeorm';
import { AccountStatus, RedisService, User } from '@libs/common';
import { AuthSessionService } from '../auth/services/auth-session.service';
import { PasskeyCredential } from './passkey.entity';

const CHALLENGE_TTL_SECONDS = 300;

function parseClientData(clientDataJSON: string): { type?: string; challenge?: string } {
  try {
    return JSON.parse(Buffer.from(clientDataJSON, 'base64url').toString('utf8')) as {
      type?: string;
      challenge?: string;
    };
  } catch {
    throw new BadRequestException('Malformed WebAuthn clientDataJSON');
  }
}

function readAuthDataSignCount(authenticatorDataB64Url: string): {
  raw: Buffer;
  signCount: number;
} {
  const raw = Buffer.from(authenticatorDataB64Url, 'base64url');
  if (raw.length < 37) {
    throw new BadRequestException('Invalid authenticatorData length');
  }
  return { raw, signCount: raw.readUInt32BE(33) };
}

@Injectable()
export class PasskeysService {
  constructor(
    @InjectRepository(PasskeyCredential)
    private readonly passkeyRepo: Repository<PasskeyCredential>,
    private readonly redisService: RedisService,
    @Optional()
    @InjectRepository(User)
    private readonly userRepo?: Repository<User>,
    @Optional()
    private readonly sessionService?: AuthSessionService
  ) {}

  private key(userId: string) {
    return `passkey:challenge:${userId}`;
  }

  private loginKey(challengeId: string) {
    return `passkey:login:${challengeId}`;
  }

  async createRegisterOptions(input: {
    userId: string;
    email?: string;
    displayName?: string;
    rpId?: string;
  }) {
    const challenge = randomBytes(32).toString('base64url');
    await this.redisService.setString(
      this.key(input.userId),
      challenge,
      CHALLENGE_TTL_SECONDS
    );
    const existing = await this.passkeyRepo.find({
      where: { userId: input.userId },
      select: ['credentialId'],
    });

    return {
      challenge,
      rp: { name: 'Vòng Tròn', id: input.rpId ?? 'localhost' },
      user: {
        id: Buffer.from(input.userId, 'utf8').toString('base64url'),
        name: input.email ?? input.userId,
        displayName: input.displayName ?? input.email ?? 'Thành viên Vòng Tròn',
      },
      pubKeyCredParams: [
        { alg: -7, type: 'public-key' },
        { alg: -257, type: 'public-key' },
      ],
      timeout: 60_000,
      attestation: 'none',
      excludeCredentials: existing.map((c) => ({
        id: c.credentialId,
        type: 'public-key',
      })),
    };
  }

  async verifyRegister(input: {
    userId: string;
    credentialId: string;
    publicKey: string;
    deviceName?: string;
    challenge?: string;
    clientDataJSON?: string;
  }) {
    const stored = await this.redisService.getString(this.key(input.userId));
    if (!stored) {
      throw new BadRequestException('Passkey registration challenge expired');
    }
    if (input.challenge && input.challenge !== stored) {
      throw new BadRequestException('Passkey challenge mismatch');
    }
    if (input.clientDataJSON) {
      const parsed = parseClientData(input.clientDataJSON);
      if (parsed.type !== 'webauthn.create' || parsed.challenge !== stored) {
        throw new BadRequestException('Invalid WebAuthn registration clientData');
      }
    }
    if (!input.credentialId?.trim() || !input.publicKey?.trim()) {
      throw new BadRequestException('credentialId and publicKey are required');
    }

    const dup = await this.passkeyRepo.findOne({
      where: { credentialId: input.credentialId.trim() },
    });
    if (dup) {
      throw new BadRequestException('Passkey already registered');
    }

    const saved = await this.passkeyRepo.save(
      this.passkeyRepo.create({
        userId: input.userId,
        credentialId: input.credentialId.trim().slice(0, 512),
        publicKey: input.publicKey.trim(),
        deviceName: (input.deviceName ?? 'Passkey').trim().slice(0, 120),
        counter: '0',
      })
    );
    await this.redisService.deleteKey(this.key(input.userId));

    return {
      id: saved.id,
      credentialId: saved.credentialId,
      deviceName: saved.deviceName,
      createdAt: saved.createdAt.toISOString(),
    };
  }

  async createLoginOptions(input: { email?: string; rpId?: string }) {
    const challengeId = randomUUID();
    const challenge = randomBytes(32).toString('base64url');
    await this.redisService.setString(
      this.loginKey(challengeId),
      challenge,
      CHALLENGE_TTL_SECONDS
    );

    let allowCredentials: Array<{ id: string; type: 'public-key' }> = [];
    if (input.email?.trim() && this.userRepo) {
      const user = await this.userRepo.findOne({
        where: { email: input.email.trim().toLowerCase() },
        select: ['id'],
      });
      if (user) {
        const creds = await this.passkeyRepo.find({
          where: { userId: user.id },
          select: ['credentialId'],
        });
        allowCredentials = creds.map((c) => ({
          id: c.credentialId,
          type: 'public-key' as const,
        }));
      }
    }

    return {
      challengeId,
      challenge,
      rpId: input.rpId ?? 'localhost',
      timeout: 60_000,
      userVerification: 'preferred',
      allowCredentials,
    };
  }

  async verifyLogin(input: {
    challengeId: string;
    credentialId: string;
    clientDataJSON?: string;
    authenticatorData?: string;
    signature?: string;
    ipAddress: string;
    userAgent: string;
  }) {
    if (!this.userRepo || !this.sessionService) {
      throw new BadRequestException('Passkey login is not initialized');
    }
    const storedChallenge = await this.redisService.getString(
      this.loginKey(input.challengeId)
    );
    if (!storedChallenge) {
      throw new UnauthorizedException('Passkey login challenge expired');
    }
    await this.redisService.deleteKey(this.loginKey(input.challengeId));

    const cred = await this.passkeyRepo.findOne({
      where: { credentialId: input.credentialId?.trim() },
    });
    if (!cred) {
      throw new UnauthorizedException('Passkey credential not recognized');
    }

    if (input.clientDataJSON) {
      const parsed = parseClientData(input.clientDataJSON);
      if (parsed.type !== 'webauthn.get' || parsed.challenge !== storedChallenge) {
        throw new UnauthorizedException('Passkey challenge verification failed');
      }
    }

    let nextCounter = Number(cred.counter || 0) + 1;
    if (input.clientDataJSON && input.authenticatorData && input.signature) {
      const { raw: authDataRaw, signCount } = readAuthDataSignCount(
        input.authenticatorData
      );
      const prevCounter = Number(cred.counter || 0);
      if (signCount > 0 && prevCounter > 0 && signCount <= prevCounter) {
        throw new UnauthorizedException('Passkey authenticator clone detected');
      }
      if (cred.publicKey.includes('BEGIN PUBLIC KEY')) {
        const clientDataHash = createHash('sha256')
          .update(Buffer.from(input.clientDataJSON, 'base64url'))
          .digest();
        const signedPayload = Buffer.concat([authDataRaw, clientDataHash]);
        const pubKey = createPublicKey(cred.publicKey);
        const ok = verify(
          'sha256',
          signedPayload,
          pubKey,
          Buffer.from(input.signature, 'base64url')
        );
        if (!ok) {
          throw new UnauthorizedException('Invalid WebAuthn assertion signature');
        }
      }
      nextCounter = signCount > 0 ? signCount : nextCounter;
    }

    const user = await this.userRepo.findOne({
      where: { id: cred.userId },
      relations: ['roles', 'roles.permissions'],
    });
    if (
      !user ||
      !user.status ||
      user.accountStatus === AccountStatus.BANNED ||
      user.accountStatus === AccountStatus.DELETED
    ) {
      throw new ForbiddenException('Account is inactive or blocked');
    }
    if (
      user.accountStatus === AccountStatus.SUSPENDED &&
      user.suspendedUntil &&
      user.suspendedUntil.getTime() > Date.now()
    ) {
      throw new ForbiddenException('Account is temporarily suspended');
    }

    cred.counter = String(nextCounter);
    await this.passkeyRepo.save(cred);
    return this.sessionService.createSessionTokens(
      user,
      input.ipAddress,
      input.userAgent
    );
  }

  async list(userId: string) {
    const rows = await this.passkeyRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
    return rows.map((r) => ({
      id: r.id,
      credentialId: r.credentialId,
      deviceName: r.deviceName,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async remove(id: string, userId: string) {
    const row = await this.passkeyRepo.findOne({ where: { id } });
    if (!row) throw new NotFoundException('Passkey not found');
    if (row.userId !== userId) {
      throw new ForbiddenException('You can only delete your own passkeys');
    }
    await this.passkeyRepo.delete({ id });
    return { status: 'DELETED' };
  }
}
