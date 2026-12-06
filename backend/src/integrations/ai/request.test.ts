import { describe, expect, it } from 'vitest';
import { buildChatBody, createSseAccumulator, resolveContent } from './request.js';

describe('createSseAccumulator', () => {
  it('accumulates delta content split across chunks', () => {
    const acc = createSseAccumulator();
    acc.push('data: {"choices":[{"delta":{"content":"Hel"}}]}\n');
    acc.push('data: {"choices":[{"delta":{"content":"lo"}}]}\n');
    acc.push('data: [DONE]\n');
    expect(acc.result().content).toBe('Hello');
    expect(acc.result().done).toBe(true);
  });

  it('handles a line split mid-JSON across chunks', () => {
    const acc = createSseAccumulator();
    acc.push('data: {"choices":[{"delta":{"cont');
    expect(acc.result().content).toBe('');
    acc.push('ent":"Hi"}}]}\n');
    expect(acc.result().content).toBe('Hi');
  });

  it('captures reasoning_content separately', () => {
    const acc = createSseAccumulator();
    acc.push('data: {"choices":[{"delta":{"reasoning_content":"think"}}]}\n');
    acc.push('data: {"choices":[{"delta":{"content":"{\\"a\\":1}"}}]}\n');
    expect(acc.result().reasoningContent).toBe('think');
    expect(acc.result().content).toBe('{"a":1}');
  });

  it('ignores comments, blank lines and malformed JSON', () => {
    const acc = createSseAccumulator();
    acc.push(': keep-alive\n\n');
    acc.push('data: {not json}\n');
    acc.push('data: {"choices":[{"delta":{"content":"ok"}}]}\n');
    expect(acc.result().content).toBe('ok');
  });

  it('captures model and usage from the final chunk', () => {
    const acc = createSseAccumulator();
    acc.push('data: {"model":"x/y","choices":[{"delta":{"content":"a"}}],"usage":{"prompt_tokens":3,"completion_tokens":4,"total_tokens":7}}\n');
    const r = acc.result();
    expect(r.model).toBe('x/y');
    expect(r.usage?.totalTokens).toBe(7);
  });

  it('supports proxies that send a full message instead of a delta', () => {
    const acc = createSseAccumulator();
    acc.push('data: {"choices":[{"message":{"content":"full"}}]}\n');
    expect(acc.result().content).toBe('full');
  });

  it('handles CRLF line endings', () => {
    const acc = createSseAccumulator();
    acc.push('data: {"choices":[{"delta":{"content":"a"}}]}\r\n');
    acc.push('data: {"choices":[{"delta":{"content":"b"}}]}\r\n');
    expect(acc.result().content).toBe('ab');
  });
});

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

  it('streams so long generations keep the connection alive', () => {
    expect(buildChatBody({ ...base, maxTokens: 100 }).stream).toBe(true);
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

  it('forwards reasoning_effort only when provided', () => {
    expect(buildChatBody(base).reasoning_effort).toBeUndefined();
    expect(buildChatBody({ ...base, reasoningEffort: 'low' }).reasoning_effort).toBe('low');
    expect(buildChatBody({ ...base, reasoningEffort: 'none' }).reasoning_effort).toBe('none');
  });
});
