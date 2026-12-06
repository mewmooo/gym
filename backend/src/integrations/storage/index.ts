import { env } from '../../config/env.js';
import { ApiError } from '../../lib/errors.js';
import * as local from './local.js';
import { uploadModeFor, type ScannerUploadMode } from './mode.js';
import * as supabase from './supabase.js';

export { toDataUrl } from './util.js';
export { mimeFromKey } from './constants.js';
export type { ScannerUploadMode } from './mode.js';

export type StorageMode = 'local' | 'supabase';

export function storageMode(): StorageMode {
  return env.STORAGE_DRIVER === 'supabase' ? 'supabase' : 'local';
}

/** Client-facing contract: signed direct upload or multipart fallback. */
export function scannerUploadMode(): ScannerUploadMode {
  return uploadModeFor(env.STORAGE_DRIVER);
}

export async function storeImage(file: Express.Multer.File, userId: string) {
  return storageMode() === 'supabase' ? supabase.storeImage(file, userId) : local.storeImage(file, userId);
}

export async function readImage(key: string): Promise<Buffer> {
  return storageMode() === 'supabase' ? supabase.readImage(key) : local.readImage(key);
}

export async function createSignedUpload(
  meta: { filename: string; contentType: string; size: number },
  userId: string,
) {
  if (storageMode() !== 'supabase') {
    throw new ApiError('STORAGE_ERROR', 'Signed upload hanya tersedia untuk driver supabase');
  }
  return supabase.createSignedUpload(meta, userId);
}
