export function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenize(input: string): string[] {
  const normalized = normalizeText(input);
  if (normalized.length === 0) {
    return [];
  }
  return normalized.split(" ");
}

export function shingles(tokens: string[], size: number): Set<string> {
  const width = Math.max(1, Math.floor(size));
  const out = new Set<string>();
  if (tokens.length === 0) {
    return out;
  }
  if (tokens.length <= width) {
    out.add(tokens.join(" "));
    return out;
  }
  for (let index = 0; index + width <= tokens.length; index += 1) {
    out.add(tokens.slice(index, index + width).join(" "));
  }
  return out;
}

export function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) {
    return 1;
  }
  let shared = 0;
  for (const item of a) {
    if (b.has(item)) {
      shared += 1;
    }
  }
  const union = a.size + b.size - shared;
  return union === 0 ? 0 : shared / union;
}
