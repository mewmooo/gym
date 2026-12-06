/** Returns the index of the bracket that closes the one at `start`, or -1. */
function matchBalanced(text: string, start: number): number {
  const open = text[start];
  const close = open === '{' ? '}' : ']';
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === open) depth += 1;
    else if (ch === close) {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/** Removes trailing commas before } or ], ignoring commas inside strings. */
function stripTrailingCommas(text: string): string {
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      out += ch;
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }
    if (ch === ',') {
      let j = i + 1;
      while (j < text.length && /\s/.test(text[j])) j += 1;
      if (text[j] === '}' || text[j] === ']') continue; // drop the comma
    }
    out += ch;
  }
  return out;
}

function parseObjectOrArray(text: string): unknown {
  if (!text) return undefined;
  const first = text.trimStart()[0];
  if (first !== '{' && first !== '[') return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * Best-effort closure of a truncated JSON body: finish an open string and
 * append the brackets that were never closed. Lets us salvage a program when
 * an upstream proxy cuts the stream mid-flight.
 */
function repairTruncated(text: string): string {
  let out = '';
  const stack: string[] = [];
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    out += ch;
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === '{' || ch === '[') stack.push(ch);
    else if (ch === '}' || ch === ']') stack.pop();
  }
  if (inString) out += '"';
  out = stripTrailingCommas(out).replace(/,\s*$/, '');
  for (let k = stack.length - 1; k >= 0; k -= 1) out += stack[k] === '{' ? '}' : ']';
  return out;
}

/**
 * Models sometimes wrap JSON in prose/fences or emit reasoning that contains
 * braces. Pull out the largest valid object/array instead of trusting the
 * first `{` and the last `}`.
 */
export function extractJson(text: string): string {
  const sources: string[] = [];
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) sources.push(fenced[1]);
  sources.push(text);

  const candidates: string[] = [];
  for (const source of sources) {
    const trimmed = source.trim();
    if (parseObjectOrArray(trimmed) !== undefined) candidates.push(trimmed);

    for (let i = 0; i < trimmed.length; i++) {
      const ch = trimmed[i];
      if (ch !== '{' && ch !== '[') continue;
      const end = matchBalanced(trimmed, i);
      const tail = trimmed.slice(i);
      if (end > i) {
        const slice = trimmed.slice(i, end + 1);
        if (parseObjectOrArray(slice) !== undefined) {
          candidates.push(slice);
          continue;
        }
      }
      const repaired = stripTrailingCommas(tail);
      if (parseObjectOrArray(repaired) !== undefined) {
        candidates.push(repaired);
        continue;
      }
      if (end === -1) {
        const salvaged = repairTruncated(tail);
        if (parseObjectOrArray(salvaged) !== undefined) candidates.push(salvaged);
      }
    }
  }

  if (candidates.length === 0) return text.trim();
  return candidates.reduce((best, current) => (current.length > best.length ? current : best));
}
