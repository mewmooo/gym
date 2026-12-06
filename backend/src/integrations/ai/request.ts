export type ChatRole = 'system' | 'user' | 'assistant';

export type ChatContent =
  | string
  | Array<{ type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }>;

export interface ChatMessage {
  role: ChatRole;
  content: ChatContent;
}

export interface ChatRequestBody {
  model: string;
  messages: ChatMessage[];
  temperature: number;
  /** Omitted entirely when there is no positive limit, so the model decides. */
  max_tokens?: number;
  /** Request SSE streaming so long generations never idle-timeout upstream. */
  stream: boolean;
  /** Lower reasoning effort keeps latency well inside the serverless limit. */
  reasoning_effort?: 'none' | 'minimal' | 'low' | 'medium' | 'high';
  response_format?: { type: 'json_object' };
}

export function buildChatBody(input: {
  messages: ChatMessage[];
  model: string;
  temperature: number;
  maxTokens?: number;
  jsonMode?: boolean;
  reasoningEffort?: 'none' | 'minimal' | 'low' | 'medium' | 'high';
}): ChatRequestBody {
  const body: ChatRequestBody = {
    model: input.model,
    messages: input.messages,
    temperature: input.temperature,
    stream: true,
  };
  if (typeof input.maxTokens === 'number' && input.maxTokens > 0) {
    body.max_tokens = input.maxTokens;
  }
  if (input.jsonMode) {
    body.response_format = { type: 'json_object' };
  }
  if (input.reasoningEffort) {
    body.reasoning_effort = input.reasoningEffort;
  }
  return body;
}

export interface StreamUsage {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

export interface SseResult {
  content: string;
  reasoningContent: string;
  model?: string;
  usage?: StreamUsage;
  done: boolean;
}

export interface SseAccumulator {
  /** Feed a decoded chunk; complete lines are parsed and partial lines buffered. */
  push(chunk: string): void;
  /** Flush any trailing line that was not newline-terminated. */
  finish(): void;
  result(): SseResult;
}

interface SsePayload {
  model?: string;
  choices?: Array<{
    delta?: { content?: string | null; reasoning_content?: string | null };
    message?: { content?: string | null; reasoning_content?: string | null };
  }>;
  usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
}

/**
 * Parses an OpenAI-compatible SSE stream (`data: {...}` lines, terminated by
 * `data: [DONE]`) and accumulates the text deltas. Robust to chunk boundaries,
 * CRLF, keep-alive comments and malformed events.
 */
export function createSseAccumulator(): SseAccumulator {
  let buffer = '';
  let content = '';
  let reasoningContent = '';
  let model: string | undefined;
  let usage: StreamUsage | undefined;
  let done = false;

  const handleLine = (raw: string): void => {
    const line = raw.replace(/\r$/, '').trim();
    if (!line || line.startsWith(':')) return;
    if (!line.startsWith('data:')) return;
    const payload = line.slice(5).trim();
    if (!payload) return;
    if (payload === '[DONE]') {
      done = true;
      return;
    }
    let parsed: SsePayload;
    try {
      parsed = JSON.parse(payload) as SsePayload;
    } catch {
      return;
    }
    if (typeof parsed.model === 'string') model = parsed.model;
    if (parsed.usage) {
      usage = {
        promptTokens: parsed.usage.prompt_tokens,
        completionTokens: parsed.usage.completion_tokens,
        totalTokens: parsed.usage.total_tokens,
      };
    }
    const choice = parsed.choices?.[0];
    const part = choice?.delta ?? choice?.message;
    if (!part) return;
    if (typeof part.content === 'string') content += part.content;
    if (typeof part.reasoning_content === 'string') reasoningContent += part.reasoning_content;
  };

  return {
    push(chunk: string): void {
      buffer += chunk;
      let idx = buffer.indexOf('\n');
      while (idx >= 0) {
        handleLine(buffer.slice(0, idx));
        buffer = buffer.slice(idx + 1);
        idx = buffer.indexOf('\n');
      }
    },
    finish(): void {
      if (buffer.trim()) handleLine(buffer);
      buffer = '';
    },
    result(): SseResult {
      return { content, reasoningContent, model, usage, done };
    },
  };
}

export interface GatewayMessage {
  content?: string | null;
  reasoning_content?: string | null;
}

/**
 * Some models put the answer in `reasoning_content` and leave `content` empty
 * (or expose it only when streaming). Prefer `content`, fall back to reasoning.
 */
export function resolveContent(message: GatewayMessage | null | undefined): string | null {
  const content = (message?.content ?? '').trim();
  if (content) return message!.content as string;
  const reasoning = (message?.reasoning_content ?? '').trim();
  if (reasoning) return message!.reasoning_content as string;
  return null;
}
