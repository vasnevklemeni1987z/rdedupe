import { jaccard, shingles, tokenize } from "./normalize.ts";

export interface ResponseRecord {
  id: string;
  text: string;
}

export interface BucketMember {
  record: ResponseRecord;
  score: number;
}

export interface Bucket {
  representative: ResponseRecord;
  members: BucketMember[];
}

export interface DedupeOptions {
  bucket: number;
  threshold: number;
}

export interface DedupeSummary {
  responses: number;
  buckets: number;
  duplicates: number;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

export function parseJsonl(raw: string): ResponseRecord[] {
  const records: ResponseRecord[] = [];
  const seen = new Set<string>();
  const lines = raw.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (line.length === 0) {
      continue;
    }
    let entry: unknown;
    try {
      entry = JSON.parse(line);
    } catch {
      throw new Error(`line ${index + 1}: not valid JSON`);
    }
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
      throw new Error(`line ${index + 1}: expected a JSON object`);
    }
    const source = entry as Record<string, unknown>;
    const id = source["id"];
    const text = source["text"] ?? source["response"];
    if (typeof id !== "string" || id.length === 0) {
      throw new Error(`line ${index + 1}: missing string id`);
    }
    if (typeof text !== "string") {
      throw new Error(`line ${index + 1}: missing string text`);
    }
    if (seen.has(id)) {
      throw new Error(`line ${index + 1}: duplicate id ${id}`);
    }
    seen.add(id);
    records.push({ id, text });
  }
  return records;
}

export function dedupe(records: ResponseRecord[], options: DedupeOptions): Bucket[] {
  const width = Math.max(1, Math.floor(options.bucket));
  const threshold = Math.min(1, Math.max(0, options.threshold));
  const buckets: Bucket[] = [];
  const signatures: Set<string>[] = [];
  for (const record of records) {
    const signature = shingles(tokenize(record.text), width);
    let matchIndex = -1;
    let matchScore = 0;
    for (let index = 0; index < signatures.length; index += 1) {
      const score = jaccard(signature, signatures[index]);
      if (score > matchScore) {
        matchScore = score;
        matchIndex = index;
      }
    }
    if (matchIndex >= 0 && matchScore >= threshold) {
      buckets[matchIndex].members.push({ record, score: round(matchScore) });
    } else {
      buckets.push({ representative: record, members: [] });
      signatures.push(signature);
    }
  }
  return buckets;
}

export function summarize(buckets: Bucket[]): DedupeSummary {
  let responses = 0;
  let duplicates = 0;
  for (const bucket of buckets) {
    responses += 1 + bucket.members.length;
    duplicates += bucket.members.length;
  }
  return { responses, buckets: buckets.length, duplicates };
}
