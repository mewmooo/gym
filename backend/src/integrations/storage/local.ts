import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { ApiError } from '../../lib/errors.js';

const MAX_BYTES = 8 * 1024 * 1024; // 8MB
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic']);

export function validateImage(file: Express.Multer.File) {
  if (!file) throw ApiError.validation('File gambar wajib diunggah');
  if (file.size > MAX_BYTES) throw ApiError.validation('Ukuran gambar maksimal 8MB');
  if (!ALLOWED_MIME.has(file.mimetype)) {
    throw ApiError.validation('Format gambar harus JPEG, PNG, WEBP, atau HEIC');
  }
}

/**
 * Local-disk driver by default. Swap the body for an S3 client when
 * STORAGE_DRIVER=s3 — the public interface stays the same.
 */
export async function storeImage(file: Express.Multer.File, userId: string) {
  validateImage(file);

  if (env.STORAGE_DRIVER === 's3') {
    throw new ApiError('STORAGE_ERROR', 'S3 storage driver belum dikonfigurasi');
  }

  const dir = path.resolve(env.STORAGE_LOCAL_DIR, 'food-scans', userId);
  await fs.mkdir(dir, { recursive: true });

  const ext = file.originalname.split('.').pop()?.toLowerCase() ?? 'jpg';
  const key = `${crypto.randomUUID()}.${ext}`;
  await fs.writeFile(path.join(dir, key), file.buffer);

  return {
    key: `food-scans/${userId}/${key}`,
    url: `/uploads/food-scans/${userId}/${key}`,
    buffer: file.buffer,
    mimetype: file.mimetype,
  };
}

export function toDataUrl(buffer: Buffer, mimetype: string) {
  return `data:${mimetype};base64,${buffer.toString('base64')}`;
}
