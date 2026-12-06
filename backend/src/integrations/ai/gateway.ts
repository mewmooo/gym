import { env, isAiConfigured } from '../../config/env.js';
import { ApiError } from '../../lib/errors.js';
import { buildChatBody, resolveContent, type ChatContent, type ChatMessage, type ChatRole } from './request.js';

export type { ChatContent, ChatMessage, ChatRole };

export interface AiCallOptions {
  messages: ChatMessage[];
  model?: string;
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
  timeoutMs?: number;
  signal?: AbortSignal;
}

export interface AiResult {
  content: string;
  model: string;
  usage?: { promptTokens?: number; completionTokens?: number; totalTokens?: number };
  latencyMs: number;
}

/**
 * Single entry point for every AI call in the app.
 * Provider details, retries and timeouts live here so domain agents never touch HTTP.
 */
export async function aiChat(opts: AiCallOptions): Promise<AiResult> {
  if (!isAiConfigured()) {
    throw new ApiError(
      'AI_UNAVAILABLE',
      'Layanan AI belum dikonfigurasi. Atur AI_API_KEY di environment backend untuk mengaktifkan fitur AI.',
    );
  }

  const model = opts.model ?? env.AI_MODEL_TEXT;
  const timeoutMs = opts.timeoutMs ?? env.AI_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  opts.signal?.addEventListener('abort', () => controller.abort(), { once: true });

  const startedAt = Date.now();
  try {
    const res = await fetch(`${env.AI_GATEWAY_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.AI_API_KEY}`,
      },
      body: JSON.stringify(
        buildChatBody({
          messages: opts.messages,
          model,
          temperature: opts.temperature ?? 0.6,
          maxTokens: opts.maxTokens ?? env.AI_MAX_TOKENS,
          jsonMode: opts.jsonMode,
        }),
      ),
      signal: controller.signal,
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      console.error('[ai] gateway error', res.status, body.slice(0, 400));
      throw new ApiError('AI_UNAVAILABLE', `Layanan AI mengembalikan status ${res.status}`);
    }

    const json = (await res.json()) as {
      model?: string;
      choices?: Array<{ message?: { content?: string | null; reasoning_content?: string | null } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    };

    const content = resolveContent(json.choices?.[0]?.message);
    if (!content) {
      throw new ApiError('AI_INVALID_OUTPUT', 'Layanan AI mengembalikan respons kosong');
    }

    return {
      content,
      model: json.model ?? model,
      latencyMs: Date.now() - startedAt,
      usage: json.usage
        ? {
            promptTokens: json.usage.prompt_tokens,
            completionTokens: json.usage.completion_tokens,
            totalTokens: json.usage.total_tokens,
          }
        : undefined,
    };
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if ((err as Error).name === 'AbortError') {
      throw new ApiError('AI_UNAVAILABLE', 'Permintaan AI melebihi batas waktu');
    }
    console.error('[ai] request failed', err);
    throw new ApiError('AI_UNAVAILABLE', 'Tidak dapat menghubungi layanan AI');
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Calls the model in JSON mode and validates the parsed shape.
 * Every agent that needs structured output must go through this.
 */
export async function aiJson<T>(opts: AiCallOptions, validator: (value: unknown) => T): Promise<{ data: T; raw: AiResult }> {
  const raw = await aiChat({ ...opts, jsonMode: true });
  let parsed: unknown;
  try {
    parsed = JSON.parse(extractJson(raw.content));
  } catch {
    throw new ApiError('AI_INVALID_OUTPUT', 'Output AI bukan JSON yang valid');
  }
  try {
    return { data: validator(parsed), raw };
  } catch (err) {
    throw new ApiError('AI_INVALID_OUTPUT', 'Struktur output AI tidak sesuai', (err as Error).message);
  }
}

/** Models sometimes wrap JSON in prose or fences; recover the object body. */
function extractJson(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) return fenced[1].trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start >= 0 && end > start) return text.slice(start, end + 1);
  return text.trim();
}

export const aiStatus = () => ({
  configured: isAiConfigured(),
  gateway: env.AI_GATEWAY_URL,
  textModel: env.AI_MODEL_TEXT,
  visionModel: env.AI_MODEL_VISION,
});
