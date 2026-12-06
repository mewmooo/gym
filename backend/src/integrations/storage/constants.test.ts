import { describe, expect, it } from 'vitest';
import { imageExtension, mimeFromKey } from './constants.js';

describe('mimeFromKey', () => {
  it('derives the MIME type from the stored key extension', () => {
    expect(mimeFromKey('food-scans/u/1.png')).toBe('image/png');
    expect(mimeFromKey('food-scans/u/1.webp')).toBe('image/webp');
    expect(mimeFromKey('food-scans/u/1.jpeg')).toBe('image/jpeg');
    expect(mimeFromKey('food-scans/u/1.heic')).toBe('image/heic');
  });

  it('falls back to image/jpeg for unknown extensions', () => {
    expect(mimeFromKey('food-scans/u/1.bin')).toBe('image/jpeg');
  });
});

describe('imageExtension', () => {
  it('keeps allowed extensions and defaults to jpg', () => {
    expect(imageExtension('photo.PNG')).toBe('png');
    expect(imageExtension('photo.unknown')).toBe('jpg');
  });
});
