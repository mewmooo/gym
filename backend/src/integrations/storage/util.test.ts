import { describe, expect, it } from 'vitest';
import { toDataUrl } from './util.js';

describe('toDataUrl', () => {
  it('base64-encodes the buffer with the given MIME type', () => {
    expect(toDataUrl(Buffer.from('hi'), 'image/jpeg')).toBe('data:image/jpeg;base64,aGk=');
  });
});
