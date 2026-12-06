import { ApiError } from '../../lib/errors.js';
import { ALLOWED_IMAGE_MIME, MAX_IMAGE_BYTES } from './constants.js';

export function validateImageMeta(contentType: string, size: number): void {
  if (!ALLOWED_IMAGE_MIME.has(contentType)) {
    throw ApiError.validation('Format gambar harus JPEG, PNG, WEBP, atau HEIC');
  }
  if (size > MAX_IMAGE_BYTES) {
    throw ApiError.validation('Ukuran gambar maksimal 8MB');
  }
}

export function validateImage(file: Express.Multer.File): void {
  if (!file) throw ApiError.validation('File gambar wajib diunggah');
  validateImageMeta(file.mimetype, file.size);
}
