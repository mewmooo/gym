import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { imageExtension } from './constants.js';
import { validateImage } from './validate.js';

export { toDataUrl } from './util.js';

export async function storeImage(file: Express.Multer.File, userId: string) {
  validateImage(file);

  const dir = path.resolve(env.STORAGE_LOCAL_DIR, 'food-scans', userId);
  await fs.mkdir(dir, { recursive: true });

  const key = `${crypto.randomUUID()}.${imageExtension(file.originalname)}`;
  await fs.writeFile(path.join(dir, key), file.buffer);

  return {
    key: `food-scans/${userId}/${key}`,
    url: `/uploads/food-scans/${userId}/${key}`,
    buffer: file.buffer,
    mimetype: file.mimetype,
  };
}

export async function readImage(key: string): Promise<Buffer> {
  const absolute = path.resolve(env.STORAGE_LOCAL_DIR, key);
  return fs.readFile(absolute);
}
