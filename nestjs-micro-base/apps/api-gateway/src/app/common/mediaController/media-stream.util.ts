import type { Request, Response } from 'express';
import { createReadStream } from 'node:fs';
export { signMediaPath, verifyMediaSignature } from '@libs/common';

export const VIDEO_EXTENSIONS = new Set(['mp4', 'm4v', 'webm', 'mov']);
const VIDEO_CHUNK_BYTES = 2 * 1024 * 1024; // 2 MB max chunk per 206 response

export const SERVE_MIME_BY_EXT: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  webm: 'video/webm',
  // Serve H.264/AAC .mov as video/mp4 so Windows Chrome/Edge plays inline instead of downloading
  mov: 'video/mp4',
};

function pipeFileStream(
  res: Response,
  filePath: string,
  options?: { start: number; end: number }
): void {
  const stream = options
    ? createReadStream(filePath, options)
    : createReadStream(filePath);
  res.on('close', () => {
    if (!stream.destroyed) {
      stream.destroy();
    }
  });
  stream.on('error', () => {
    if (!res.headersSent) {
      res.status(500).end();
    } else {
      res.end();
    }
  });
  stream.pipe(res);
}

/**
 * Streams media inline with strict 2 MB chunked HTTP 206 Range responses for video files
 * so browsers seek smoothly and download managers are less likely to hijack large responses.
 */
export function streamMediaFile(
  req: Request,
  res: Response,
  filePath: string,
  ext: string,
  fileSize: number,
  isPrivate = false
): void {
  const normalizedExt = ext.toLowerCase();
  res.setHeader(
    'Content-Type',
    SERVE_MIME_BY_EXT[normalizedExt] ?? 'application/octet-stream'
  );
  res.setHeader('Content-Disposition', 'inline');
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader(
    'Cache-Control',
    isPrivate ? 'private, max-age=300' : 'public, max-age=31536000, immutable'
  );
  res.removeHeader('X-Download-Options');

  if (!VIDEO_EXTENSIONS.has(normalizedExt)) {
    res.sendFile(filePath);
    return;
  }

  const rangeHeader = req.headers.range;

  if (fileSize === 0) {
    if (rangeHeader) {
      res.setHeader('Content-Range', 'bytes */0');
      res.status(416).end();
      return;
    }
    res.setHeader('Content-Length', '0');
    res.status(200).end();
    return;
  }

  if (!rangeHeader) {
    res.setHeader('Content-Length', String(fileSize));
    if (req.method === 'HEAD') {
      res.status(200).end();
      return;
    }
    res.status(200);
    pipeFileStream(res, filePath);
    return;
  }

  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) {
    res.setHeader('Content-Range', `bytes */${fileSize}`);
    res.status(416).end();
    return;
  }

  const [, rawStart, rawEnd] = match;
  let start: number;
  let requestedEnd: number | undefined;

  if (rawStart === '' && rawEnd !== '') {
    const suffixLength = Number(rawEnd);
    if (!Number.isInteger(suffixLength) || suffixLength <= 0) {
      res.setHeader('Content-Range', `bytes */${fileSize}`);
      res.status(416).end();
      return;
    }
    start = Math.max(0, fileSize - suffixLength);
    requestedEnd = fileSize - 1;
  } else {
    start = rawStart === '' ? 0 : Number(rawStart);
    requestedEnd = rawEnd === '' ? undefined : Number(rawEnd);
  }

  if (
    !Number.isInteger(start) ||
    start < 0 ||
    start >= fileSize ||
    (requestedEnd !== undefined &&
      (!Number.isInteger(requestedEnd) || requestedEnd < start))
  ) {
    res.setHeader('Content-Range', `bytes */${fileSize}`);
    res.status(416).end();
    return;
  }

  const end = Math.min(
    requestedEnd ?? start + VIDEO_CHUNK_BYTES - 1,
    start + VIDEO_CHUNK_BYTES - 1,
    fileSize - 1
  );

  res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
  res.setHeader('Content-Length', String(end - start + 1));

  if (req.method === 'HEAD') {
    res.status(206).end();
    return;
  }

  res.status(206);
  pipeFileStream(res, filePath, { start, end });
}
