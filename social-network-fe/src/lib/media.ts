const LOCAL_VIDEO_FILE_REGEX =
  /^(\/api\/v1\/media)\/files\/(post|avatar|cover|reel|message)\/([0-9a-f-]{36})\/([0-9a-f-]{36})\.(mp4|m4v|webm|mov)$/i;

/**
 * Rewrites local uploaded video URLs from `/files/.../<uuid>.mp4` to the extension-less
 * chunked `/stream/.../<uuid>` endpoint so Windows download managers (IDM/Cốc Cốc)
 * do not hijack playback and `.mov` plays inline as `video/mp4`.
 */
export function toVideoStreamUrl(url: string): string {
  const qIndex = url.indexOf('?');
  const baseUrl = qIndex === -1 ? url : url.slice(0, qIndex);
  const query = qIndex === -1 ? '' : url.slice(qIndex);
  const match = LOCAL_VIDEO_FILE_REGEX.exec(baseUrl);
  if (!match) return url;
  const [, prefix, purpose, ownerId, stem] = match;
  return `${prefix}/stream/${purpose.toLowerCase()}/${ownerId}/${stem}${query}`;
}
