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
  max_tokens: number;
  /** The gateway defaults some models to SSE; force a single JSON response. */
  stream: false;
  response_format?: { type: 'json_object' };
}

export function buildChatBody(input: {
  messages: ChatMessage[];
  model: string;
  maxTokens: number;
  temperature: number;
  jsonMode?: boolean;
}): ChatRequestBody {
  return {
    model: input.model,
    messages: input.messages,
    temperature: input.temperature,
    max_tokens: input.maxTokens,
    stream: false,
    ...(input.jsonMode ? { response_format: { type: 'json_object' as const } } : {}),
  };
}
