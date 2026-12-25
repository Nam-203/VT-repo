import { clampPageLimit, decodeCursor, encodeCursor } from './pagination';

describe('pagination utilities', () => {
  it('round-trips a valid cursor payload', () => {
    const input = {
      createdAt: '2026-12-21T14:00:00.000Z',
      id: '550e8400-e29b-41d4-a716-446655440000',
    };
    const encoded = encodeCursor(input);
    expect(decodeCursor(encoded)).toEqual(input);
  });

  it('returns null for malformed cursors', () => {
    expect(decodeCursor(null)).toBeNull();
    expect(decodeCursor('')).toBeNull();
    expect(decodeCursor('not-valid-base64!!!')).toBeNull();
  });

  it('clamps page limit within safe bounds', () => {
    expect(clampPageLimit(undefined)).toBe(20);
    expect(clampPageLimit(0)).toBe(20);
    expect(clampPageLimit(15)).toBe(15);
    expect(clampPageLimit(500)).toBe(50);
  });
});
