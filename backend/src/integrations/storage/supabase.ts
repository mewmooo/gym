import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { ApiError } from '../../lib/errors.js';
import { imageExtension } from './constants.js';
import { validateImage, validateImageMeta } from './validate.js';

let cached: SupabaseClient | null = null;

function client(): SupabaseClient {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new ApiError(
      'STORAGE_ERROR',
      'Supabase Storage belum dikonfigurasi (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)',
    );
  }
  if (!cached) {
    cached = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cached;
}

const bucket = () => env.SUPABASE_STORAGE_BUCKET;

function publicUrl(path: string): string {
  return client().storage.from(bucket()).getPublicUrl(path).data.publicUrl;
}

export async function createSignedUpload(
  meta: { filename: string; contentType: string; size: number },
  userId: string,
) {
  validateImageMeta(meta.contentType, meta.size);

  const path = `food-scans/${userId}/${crypto.randomUUID()}.${imageExtension(meta.filename)}`;
  const { data, error } = await client().storage.from(bucket()).createSignedUploadUrl(path);
  if (error || !data) {
    throw new ApiError('STORAGE_ERROR', 'Gagal membuat URL upload', error?.message);
  }

  return {
    key: path,
    path,
    signedUrl: data.signedUrl,
    token: data.token,
    publicUrl: publicUrl(path),
  };
}

export async function storeImage(file: Express.Multer.File, userId: string) {
  validateImage(file);

  const key = `food-scans/${userId}/${crypto.randomUUID()}.${imageExtension(file.originalname)}`;
  const { error } = await client().storage.from(bucket()).upload(key, file.buffer, { contentType: file.mimetype });
  if (error) {
    throw new ApiError('STORAGE_ERROR', 'Gagal menyimpan gambar', error.message);
  }

  return { key, url: publicUrl(key), buffer: file.buffer, mimetype: file.mimetype };
}

export async function readImage(key: string): Promise<Buffer> {
  const { data, error } = await client().storage.from(bucket()).download(key);
  if (error || !data) {
    throw new ApiError('STORAGE_ERROR', 'Gambar tidak ditemukan di storage', error?.message);
  }
  return Buffer.from(await data.arrayBuffer());
}
