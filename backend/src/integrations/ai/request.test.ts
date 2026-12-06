import { describe, expect, it } from 'vitest';
import { buildChatBody } from './request.js';

describe('buildChatBody', () => {
  const base = {
    messages: [{ role: 'user' as const, content: 'hi' }],
    model: 'deep_seek',
    maxTokens: 100,
    temperature: 0.7,
  };

  it('disables streaming so the gateway returns JSON instead of SSE', () => {
    expect(buildChatBody(base).stream).toBe(false);
  });

  it('includes response_format only in JSON mode', () => {
    expect(buildChatBody(base).response_format).toBeUndefined();
    expect(buildChatBody({ ...base, jsonMode: true }).response_format).toEqual({ type: 'json_object' });
  });
});
