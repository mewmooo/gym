import { describe, expect, it } from 'vitest';
import { buildChatBody, resolveContent } from './request.js';

describe('resolveContent', () => {
  it('returns the content when present', () => {
    expect(resolveContent({ content: 'hello' })).toBe('hello');
  });

  it('falls back to reasoning_content when content is empty', () => {
    expect(resolveContent({ content: '   ', reasoning_content: '{"a":1}' })).toBe('{"a":1}');
  });

  it('returns null when both are empty', () => {
    expect(resolveContent({ content: '', reasoning_content: '' })).toBeNull();
  });

  it('returns null for undefined', () => {
    expect(resolveContent(undefined)).toBeNull();
  });
});

describe('buildChatBody', () => {
  const messages = [{ role: 'user' as const, content: 'hi' }];
  const base = { messages, model: 'deep_seek', temperature: 0.7 };

  it('disables streaming so the gateway returns JSON instead of SSE', () => {
    expect(buildChatBody({ ...base, maxTokens: 100 }).stream).toBe(false);
  });

  it('includes max_tokens when a positive limit is given', () => {
    expect(buildChatBody({ ...base, maxTokens: 100 }).max_tokens).toBe(100);
  });

  it('omits max_tokens when none is given so the model decides', () => {
    expect('max_tokens' in buildChatBody(base)).toBe(false);
  });

  it('omits max_tokens when the limit is 0 (disabled)', () => {
    expect('max_tokens' in buildChatBody({ ...base, maxTokens: 0 })).toBe(false);
  });

  it('includes response_format only in JSON mode', () => {
    expect(buildChatBody({ ...base, maxTokens: 100 }).response_format).toBeUndefined();
    expect(buildChatBody({ ...base, maxTokens: 100, jsonMode: true }).response_format).toEqual({ type: 'json_object' });
  });
});
