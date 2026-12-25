import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { diskStorage } from 'multer';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { mkdir, open, rename, stat, unlink } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { firstValueFrom } from 'rxjs';
import { ClientService, CurrentUser, OptionalUser, Public } from '@libs/common';
import { MEDIA_PATTERNS } from '@libs/contracts';
import type { AuthenticatedUser } from '../passportjs/jwt.types';
import { streamMediaFile, verifyMediaSignature } from './media-stream.util';

const UPLOAD_ROOT = resolve(process.cwd(), 'public', 'uploads');
const UPLOAD_TMP_DIR = resolve(UPLOAD_ROOT, '.tmp');
const ALLOWED_PURPOSES = new Set(['post', 'avatar', 'cover', 'reel', 'message']);
const SAFE_FILENAME_REGEX = /^[0-9a-f-]{36}\.(jpg|jpeg|png|webp|gif|mp4|webm|mov)$/i;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'video/mp4': '.mp4',
  'video/x-m4v': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
};

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
};

const DISALLOWED_EXTENSIONS = new Set([
  '.html',
  '.htm',
  '.svg',
  '.js',
  '.mjs',
  '.cjs',
  '.ts',
  '.exe',
  '.sh',
  '.bat',
  '.cmd',
  '.ps1',
  '.php',
  '.dll',
]);

async function readMagicHeader(filePath: string): Promise<Buffer> {
  const fh = await open(filePath, 'r');
  try {
    const buffer = Buffer.alloc(16);
    const { bytesRead } = await fh.read(buffer, 0, 16, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await fh.close();
  }
}

function matchesMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 4) return false;
  switch (mimeType) {
    case 'image/png':
      return (
        buf.length >= 8 &&
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47
      );
    case 'image/jpeg':
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    case 'image/gif':
      return buf.subarray(0, 4).toString('ascii') === 'GIF8';
    case 'image/webp':
      return (
        buf.length >= 12 &&
        buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buf.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    case 'video/mp4':
    case 'video/quicktime':
      return buf.length >= 8 && buf.subarray(4, 8).toString('ascii') === 'ftyp';
    case 'video/webm':
      return (
        buf[0] === 0x1a &&
        buf[1] === 0x45 &&
        buf[2] === 0xdf &&
        buf[3] === 0xa3
      );
    default:
      return false;
  }
}

function resolveSafeMime(rawMime: string | undefined, originalName: string): string {
  const ext = extname(originalName || '').toLowerCase();
  if (DISALLOWED_EXTENSIONS.has(ext)) {
    throw new BadRequestException(`Disallowed file extension: ${ext}`);
  }
  const normalizedMime = (rawMime ?? '').trim().toLowerCase();
  if (normalizedMime === 'video/x-m4v') return 'video/mp4';
  if (normalizedMime === 'image/jpg') return 'image/jpeg';
  if (MIME_TO_EXT[normalizedMime]) {
    return normalizedMime;
  }
  if (!normalizedMime || normalizedMime === 'application/octet-stream') {
    const extKey = ext.replace(/^\./, '');
    const inferred = EXT_TO_MIME[extKey];
    if (inferred) return inferred;
  }
  throw new BadRequestException(`Unsupported media MIME type: ${normalizedMime || 'empty'}`);
}

mkdirSync(UPLOAD_TMP_DIR, { recursive: true });

@Controller('media')
@ApiTags('media')
@ApiBearerAuth()
export class MediaController {
  constructor(private readonly clientService: ClientService) {}

  @Post('upload')
  @ApiOperation({ summary: 'Upload image or video directly to local public/uploads folder' })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: (_req, _file, cb) => {
          mkdirSync(UPLOAD_TMP_DIR, { recursive: true });
          cb(null, UPLOAD_TMP_DIR);
        },
        filename: (_req, _file, cb) => {
          cb(null, `${randomUUID()}.tmp`);
        },
      }),
      limits: { fileSize: 150 * 1024 * 1024 },
    })
  )
  async uploadLocal(
    @CurrentUser('userId') ownerId: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body('purpose') rawPurpose?: string
  ) {
    if (!file || !file.path) {
      throw new BadRequestException('File is required');
    }

    let currentPath = file.path;
    const cleanup = () => unlink(currentPath).catch(() => undefined);

    try {
      const mimeType = resolveSafeMime(file.mimetype, file.originalname);
      const ext = MIME_TO_EXT[mimeType];
      if (!ext) {
        throw new BadRequestException(`Unsupported media MIME type: ${mimeType}`);
      }

      const magic = await readMagicHeader(currentPath);
      if (!matchesMagicBytes(magic, mimeType)) {
        throw new BadRequestException(
          'File content does not match the declared image/video format'
        );
      }

      const purposeLower = (rawPurpose ?? 'post').trim().toLowerCase();
      const safePurpose = ALLOWED_PURPOSES.has(purposeLower) ? purposeLower : 'post';
      const fileName = `${randomUUID()}${ext}`;
      const targetDir = resolve(UPLOAD_ROOT, safePurpose, ownerId);
      if (!targetDir.startsWith(UPLOAD_ROOT + sep)) {
        throw new BadRequestException('Invalid upload path');
      }

      await mkdir(targetDir, { recursive: true });
      const finalPath = join(targetDir, fileName);
      await rename(currentPath, finalPath);
      currentPath = finalPath;

      const objectKey = `${safePurpose}/${ownerId}/${fileName}`;
      const publicUrl = `/api/v1/media/files/${objectKey}`;

      return await firstValueFrom(
        this.clientService.socialClient.send(MEDIA_PATTERNS.REGISTER_LOCAL, {
          ownerId,
          objectKey,
          fileName: file.originalname || fileName,
          mimeType,
          sizeBytes: file.size,
          purpose: safePurpose.toUpperCase(),
          publicUrl,
        })
      );
    } catch (error) {
      await cleanup();
      throw error;
    }
  }

  @Public()
  @SkipThrottle()
  @Get('stream/:purpose/:ownerId/:stem')
  @ApiOperation({ summary: 'Stream a locally uploaded video without file extension in URL' })
  async streamLocalVideo(
    @Param('purpose') purpose: string,
    @Param('ownerId') ownerId: string,
    @Param('stem') stem: string,
    @Req() req: Request,
    @Res() res: Response,
    @OptionalUser() user?: AuthenticatedUser,
    @Query('exp') exp?: string,
    @Query('sig') sig?: string
  ): Promise<void> {
    const safePurpose = (purpose ?? '').toLowerCase();
    if (
      !ALLOWED_PURPOSES.has(safePurpose) ||
      !UUID_REGEX.test(ownerId) ||
      !UUID_REGEX.test(stem)
    ) {
      throw new NotFoundException('Media file not found');
    }

    const isPrivateChat = safePurpose === 'message';
    if (
      isPrivateChat &&
      user?.userId !== ownerId &&
      !verifyMediaSignature(`${safePurpose}/${ownerId}/${stem}`, exp, sig)
    ) {
      throw user?.userId
        ? new ForbiddenException('Not authorized to access this chat media')
        : new UnauthorizedException('Authentication required for chat media');
    }

    const candidates = ['mp4', 'webm', 'mov'] as const;
    for (const ext of candidates) {
      const filePath = resolve(UPLOAD_ROOT, safePurpose, ownerId, `${stem}.${ext}`);
      if (!filePath.startsWith(UPLOAD_ROOT + sep)) continue;
      const info = await stat(filePath).catch(() => null);
      if (info?.isFile()) {
        streamMediaFile(req, res, filePath, ext, info.size, isPrivateChat);
        return;
      }
    }

    throw new NotFoundException('Media file not found');
  }

  @Public()
  @SkipThrottle()
  @Get('files/:purpose/:ownerId/:filename')
  @ApiOperation({ summary: 'Serve a locally uploaded media file with Range support' })
  async serveLocalFile(
    @Param('purpose') purpose: string,
    @Param('ownerId') ownerId: string,
    @Param('filename') filename: string,
    @Req() req: Request,
    @Res() res: Response,
    @OptionalUser() user?: AuthenticatedUser,
    @Query('exp') exp?: string,
    @Query('sig') sig?: string
  ): Promise<void> {
    const safePurpose = (purpose ?? '').toLowerCase();
    if (
      !ALLOWED_PURPOSES.has(safePurpose) ||
      !UUID_REGEX.test(ownerId) ||
      !SAFE_FILENAME_REGEX.test(filename)
    ) {
      throw new NotFoundException('Media file not found');
    }

    const isPrivateChat = safePurpose === 'message';
    if (isPrivateChat) {
      const stem = filename.replace(/\.[^.]+$/, '');
      if (
        user?.userId !== ownerId &&
        !verifyMediaSignature(`${safePurpose}/${ownerId}/${stem}`, exp, sig)
      ) {
        throw user?.userId
          ? new ForbiddenException('Not authorized to access this chat media')
          : new UnauthorizedException('Authentication required for chat media');
      }
    }

    const filePath = resolve(UPLOAD_ROOT, safePurpose, ownerId, filename);
    if (!filePath.startsWith(UPLOAD_ROOT + sep)) {
      throw new NotFoundException('Media file not found');
    }
    const info = await stat(filePath).catch(() => null);
    if (!info?.isFile()) {
      throw new NotFoundException('Media file not found');
    }

    const ext = filename.split('.').pop()?.toLowerCase() ?? '';
    streamMediaFile(req, res, filePath, ext, info.size, isPrivateChat);
  }

  @Post('upload-url')
  @ApiOperation({ summary: 'Request a presigned MinIO/S3 PUT upload URL' })
  requestUploadUrl(
    @CurrentUser('userId') ownerId: string,
    @Body()
    body: {
      fileName: string;
      mimeType: string;
      sizeBytes: number;
      purpose?: 'POST' | 'AVATAR' | 'COVER' | 'REEL' | 'MESSAGE';
    }
  ) {
    if (!body?.mimeType || !body?.sizeBytes) {
      throw new BadRequestException('mimeType and sizeBytes are required');
    }
    return firstValueFrom(
      this.clientService.socialClient.send(MEDIA_PATTERNS.UPLOAD_URL, {
        ownerId,
        fileName: body.fileName ?? 'upload',
        mimeType: body.mimeType,
        sizeBytes: Number(body.sizeBytes),
        purpose: body.purpose ?? 'POST',
      })
    );
  }

  @Post(':id/confirm')
  @ApiOperation({ summary: 'Confirm uploaded media asset ownership and readiness' })
  confirmUpload(
    @Param('id', ParseUUIDPipe) assetId: string,
    @CurrentUser('userId') ownerId: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(MEDIA_PATTERNS.CONFIRM, {
        assetId,
        ownerId,
      })
    );
  }
}
