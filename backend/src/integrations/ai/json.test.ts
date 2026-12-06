import { describe, expect, it } from 'vitest';
import { extractJson } from './json.js';

describe('extractJson', () => {
  it('returns a bare JSON object unchanged', () => {
    const raw = '{"a":1}';
    expect(JSON.parse(extractJson(raw))).toEqual({ a: 1 });
  });

  it('unwraps a fenced code block', () => {
    expect(JSON.parse(extractJson('```json\n{"a":2}\n```'))).toEqual({ a: 2 });
  });

  it('finds JSON surrounded by prose', () => {
    expect(JSON.parse(extractJson('Here is the plan:\n{"a":3}\nHope it helps!'))).toEqual({ a: 3 });
  });

  it('prefers the real object over braces mentioned in reasoning', () => {
    const raw = 'I will follow {the schema} and output:\n{"programName":"X","days":[]}';
    expect(JSON.parse(extractJson(raw))).toEqual({ programName: 'X', days: [] });
  });

  it('picks the largest valid JSON candidate', () => {
    const raw = '{"note":"small"} then the real one {"programName":"P","days":[{"dayNumber":1}]}';
    expect(JSON.parse(extractJson(raw)).programName).toBe('P');
  });

  it('repairs trailing commas', () => {
    expect(JSON.parse(extractJson('{"a":1,"b":[1,2,],}'))).toEqual({ a: 1, b: [1, 2] });
  });

  it('handles JSON arrays', () => {
    expect(JSON.parse(extractJson('result: [{"a":1},{"a":2}] done'))).toEqual([{ a: 1 }, { a: 2 }]);
  });

  it('does not treat commas or braces inside strings as structure', () => {
    const raw = '{"text":"a,} b","n":1}';
    expect(JSON.parse(extractJson(raw))).toEqual({ text: 'a,} b', n: 1 });
  });

  it('returns trimmed input when nothing parses', () => {
    expect(extractJson('  not json  ')).toBe('not json');
  });

  it('salvages truncated JSON by closing open brackets', () => {
    expect(JSON.parse(extractJson('{"a":1,"b":[2,3'))).toEqual({ a: 1, b: [2, 3] });
  });

  it('closes an unterminated string in truncated JSON', () => {
    expect(JSON.parse(extractJson('{"a":"hey'))).toEqual({ a: 'hey' });
  });

  it('drops a dangling trailing comma in truncated JSON', () => {
    expect(JSON.parse(extractJson('{"a":1,'))).toEqual({ a: 1 });
  });
});
