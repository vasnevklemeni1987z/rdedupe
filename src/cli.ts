import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { dedupe, parseJsonl, summarize, type Bucket, type ResponseRecord } from "./dedupe.ts";

export class HelpRequested extends Error {
  constructor() {
    super("help");
    this.name = "HelpRequested";
  }
}

export interface Options {
  file: string;
  bucket: number;
  threshold: number;
  json: boolean;
}

export const USAGE = [
  "usage: rdedupe <responses.jsonl> [--bucket n] [--threshold x] [--json]",
  "",
  "  --bucket n      shingle window size (default 3)",
  "  --threshold x   similarity cutoff between 0 and 1 (default 0.6)",
  "  --json          print buckets and a summary as JSON",
  "  -h, --help      show this message",
].join("\n");

export function parseArgs(argv: string[]): Options {
  const options: Options = { file: "", bucket: 3, threshold: 0.6, json: false };
  const positional: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "-h" || arg === "--help") {
      throw new HelpRequested();
    }
    if (arg === "--json") {
      options.json = true;
      continue;
    }
    if (arg === "--bucket" || arg === "--threshold") {
      const value = argv[index + 1];
      if (value === undefined) {
        throw new Error(`${arg} needs a value`);
      }
      const parsed = Number(value);
      if (!Number.isFinite(parsed)) {
        throw new Error(`${arg} must be a number`);
      }
      if (arg === "--bucket") {
        options.bucket = Math.max(1, Math.floor(parsed));
      } else {
        options.threshold = Math.min(1, Math.max(0, parsed));
      }
      index += 1;
      continue;
    }
    if (arg.startsWith("-")) {
      throw new Error(`unknown flag ${arg}`);
    }
    positional.push(arg);
  }
  if (positional.length !== 1) {
    throw new Error("expected one JSONL file");
  }
  options.file = positional[0];
  return options;
}

function shorten(text: string, limit = 56): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= limit) {
    return clean;
  }
  return `${clean.slice(0, limit - 3)}...`;
}

export function formatText(buckets: Bucket[]): string {
  const lines: string[] = [];
  buckets.forEach((bucket, index) => {
    const count = 1 + bucket.members.length;
    const best = bucket.members.reduce((top, member) => Math.max(top, member.score), 0);
    const head = `bucket ${index + 1}: ${count} response${count === 1 ? "" : "s"}`;
    lines.push(count === 1 ? head : `${head} (best ${best.toFixed(2)})`);
    lines.push(`  keep ${bucket.representative.id}  "${shorten(bucket.representative.text)}"`);
    for (const member of bucket.members) {
      lines.push(`  drop ${member.record.id}  (${member.score.toFixed(2)})`);
    }
  });
  return lines.join("\n");
}

export function run(argv: string[]): number {
  let options: Options;
  try {
    options = parseArgs(argv);
  } catch (error) {
    if (error instanceof HelpRequested) {
      console.log(USAGE);
      return 0;
    }
    console.error((error as Error).message);
    console.error(USAGE);
    return 1;
  }
  let records: ResponseRecord[];
  try {
    records = parseJsonl(readFileSync(options.file, "utf8"));
  } catch (error) {
    console.error((error as Error).message);
    return 1;
  }
  if (records.length === 0) {
    console.error("no records in input");
    return 2;
  }
  const buckets = dedupe(records, { bucket: options.bucket, threshold: options.threshold });
  const summary = summarize(buckets);
  if (options.json) {
    console.log(JSON.stringify({ summary, buckets }, null, 2));
  } else {
    console.log(formatText(buckets));
    console.log("");
    console.log(`${summary.responses} responses -> ${summary.buckets} buckets (${summary.duplicates} duplicates)`);
  }
  return 0;
}

const entry = process.argv[1];
if (entry !== undefined && import.meta.url === pathToFileURL(entry).href) {
  process.exitCode = run(process.argv.slice(2));
}
