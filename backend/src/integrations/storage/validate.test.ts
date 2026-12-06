import { describe, expect, it } from 'vitest';
import { MAX_IMAGE_BYTES } from './constants.js';
import { validateImageMeta } from './validate.js';

describe('validateImageMeta', () => {
  it('accepts an image at the 8MB boundary', () => {
    expect(() => validateImageMeta('image/jpeg', MAX_IMAGE_BYTES)).not.toThrow();
  });

  it('rejects one byte over the 8MB boundary', () => {
    expect(() => validateImageMeta('image/jpeg', MAX_IMAGE_BYTES + 1)).toThrow(/8MB/);
  });

  it('rejects a non-image MIME type', () => {
    expect(() => validateImageMeta('application/pdf', 1024)).toThrow(/JPEG, PNG, WEBP, atau HEIC/);
  });

  it('accepts every allowed image type', () => {
    for (const mime of ['image/jpeg', 'image/png', 'image/webp', 'image/heic']) {
      expect(() => validateImageMeta(mime, 1024)).not.toThrow();
    }
  });
});
