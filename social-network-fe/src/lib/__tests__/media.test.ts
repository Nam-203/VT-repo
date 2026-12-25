import { describe, expect, it } from 'vitest';
import { toVideoStreamUrl } from '../media';

describe('toVideoStreamUrl', () => {
  const ownerId = '11111111-1111-4111-8111-111111111111';
  const stem = '22222222-2222-4222-8222-222222222222';

  it('rewrites local video files to extension-less stream URLs', () => {
    expect(toVideoStreamUrl(`/api/v1/media/files/reel/${ownerId}/${stem}.mp4`)).toBe(
      `/api/v1/media/stream/reel/${ownerId}/${stem}`
    );
  });

  it('preserves signed query params for private chat videos', () => {
    const signed = `/api/v1/media/files/message/${ownerId}/${stem}.mov?exp=1999999999&sig=abc123`;
    expect(toVideoStreamUrl(signed)).toBe(
      `/api/v1/media/stream/message/${ownerId}/${stem}?exp=1999999999&sig=abc123`
    );
  });

  it('leaves non-matching URLs untouched', () => {
    expect(toVideoStreamUrl('https://cdn.example.com/video.mp4?foo=bar')).toBe(
      'https://cdn.example.com/video.mp4?foo=bar'
    );
  });
});
