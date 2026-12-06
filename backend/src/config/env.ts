import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.string().default('development'),
  PORT: z.coerce.number().default(4000),
  FRONTEND_URL: z.string().default('http://localhost:5173'),
  DATABASE_URL: z.string(),
  JWT_SECRET: z.string().min(16),
  JWT_ACCESS_TTL: z.coerce.number().default(900),
  JWT_REFRESH_TTL: z.coerce.number().default(2592000),
  COOKIE_SECURE: z.string().default('false').transform((v) => v === 'true'),
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(''),
  AI_GATEWAY_URL: z.string().default('http://localhost:20128/v1'),
  AI_API_KEY: z.string().optional().default(''),
  AI_MODEL_TEXT: z.string().default('deep_seek'),
  AI_MODEL_VISION: z.string().default('deep_seek'),
  AI_TIMEOUT_MS: z.coerce.number().default(50000), // stays under the 60s serverless limit
  AI_MAX_TOKENS: z.coerce.number().default(100000), // high cap so long answers are never truncated
  STORAGE_DRIVER: z.string().default('local'),
  STORAGE_LOCAL_DIR: z.string().default('./uploads'),
  SUPABASE_URL: z.string().optional().default(''),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(''),
  SUPABASE_STORAGE_BUCKET: z.string().default('fitquest'),
  APP_TIMEZONE: z.string().default('Asia/Jakarta'),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('❌ Invalid environment configuration:');
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

export const isAiConfigured = () => env.AI_API_KEY.trim().length > 0;
export const isGoogleConfigured = () =>
  env.GOOGLE_CLIENT_ID.trim().length > 0 && env.GOOGLE_CLIENT_SECRET.trim().length > 0;
