import { describe, expect, it } from 'vitest';
import { uploadModeFor } from './mode.js';

describe('uploadModeFor', () => {
  it('maps the supabase driver to signed uploads', () => {
    expect(uploadModeFor('supabase')).toBe('signed');
  });

  it('maps local and unknown drivers to multipart', () => {
    expect(uploadModeFor('local')).toBe('multipart');
    expect(uploadModeFor('s3')).toBe('multipart');
  });
});
