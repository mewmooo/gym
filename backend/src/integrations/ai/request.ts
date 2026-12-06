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
  /** The gateway defaults some models to SSE; force a single JSON response. */
  stream: false;
  response_format?: { type: 'json_object' };
}

export function buildChatBody(input: {
  messages: ChatMessage[];
  model: string;
  temperature: number;
  maxTokens?: number;
  jsonMode?: boolean;
}): ChatRequestBody {
  const body: ChatRequestBody = {
    model: input.model,
    messages: input.messages,
    temperature: input.temperature,
    stream: false,
  };
  if (typeof input.maxTokens === 'number' && input.maxTokens > 0) {
    body.max_tokens = input.maxTokens;
  }
  if (input.jsonMode) {
    body.response_format = { type: 'json_object' };
  }
  return body;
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
