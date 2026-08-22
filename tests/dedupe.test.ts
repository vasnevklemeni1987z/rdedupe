import test from "node:test";
import assert from "node:assert/strict";
import { jaccard, normalizeText, shingles, tokenize } from "../src/normalize.ts";
import { dedupe, parseJsonl, summarize } from "../src/dedupe.ts";
import { formatText, parseArgs } from "../src/cli.ts";

test("normalizeText lowercases and strips punctuation", () => {
  assert.equal(normalizeText("Hello,  World!!"), "hello world");
});

test("tokenize returns an empty list for blank text", () => {
  assert.deepEqual(tokenize("   "), []);
});

test("shingles collapse when the text is shorter than the window", () => {
  assert.deepEqual([...shingles(["a", "b"], 4)], ["a b"]);
});

test("shingles slide across a longer token list", () => {
  assert.deepEqual([...shingles(["a", "b", "c"], 2)], ["a b", "b c"]);
});

test("jaccard scores identical sets as 1", () => {
  assert.equal(jaccard(new Set(["a"]), new Set(["a"])), 1);
});

test("jaccard scores disjoint sets as 0", () => {
  assert.equal(jaccard(new Set(["a"]), new Set(["b"])), 0);
});

test("parseJsonl skips blank lines and reads the response field", () => {
  const raw = '{"id":"a","text":"one"}\n\n{"id":"b","response":"two"}\n';
  const records = parseJsonl(raw);
  assert.equal(records.length, 2);
  assert.equal(records[1].text, "two");
});

test("parseJsonl reports the failing line", () => {
  assert.throws(() => parseJsonl('{"id":"a","text":"one"}\nnope'), /line 2/);
});

test("parseJsonl rejects repeated ids", () => {
  const raw = '{"id":"a","text":"one"}\n{"id":"a","text":"two"}';
  assert.throws(() => parseJsonl(raw), /duplicate id a/);
});

test("dedupe groups responses that share most words", () => {
  const buckets = dedupe(
    [
      { id: "a1", text: "the build finished in 42 seconds" },
      { id: "a2", text: "The build finished in 42 seconds." },
      { id: "b1", text: "caching cut the build time in half" },
    ],
    { bucket: 3, threshold: 0.5 },
  );
  assert.equal(buckets.length, 2);
  assert.equal(buckets[0].representative.id, "a1");
  assert.equal(buckets[0].members[0].record.id, "a2");
});

test("dedupe keeps everything apart at threshold 1", () => {
  const buckets = dedupe(
    [
      { id: "x", text: "alpha beta gamma" },
      { id: "y", text: "delta epsilon zeta" },
    ],
    { bucket: 2, threshold: 1 },
  );
  assert.equal(buckets.length, 2);
  assert.equal(buckets[0].members.length, 0);
});

test("summarize counts duplicates", () => {
  const buckets = dedupe(
    [
      { id: "a1", text: "one two three four" },
      { id: "a2", text: "one two three four" },
      { id: "b1", text: "nine eight seven six" },
    ],
    { bucket: 2, threshold: 0.5 },
  );
  const summary = summarize(buckets);
  assert.equal(summary.responses, 3);
  assert.equal(summary.buckets, 2);
  assert.equal(summary.duplicates, 1);
});

test("parseArgs fills in defaults", () => {
  const options = parseArgs(["responses.jsonl"]);
  assert.equal(options.bucket, 3);
  assert.equal(options.threshold, 0.6);
  assert.equal(options.json, false);
});

test("parseArgs clamps the threshold into range", () => {
  assert.equal(parseArgs(["f.jsonl", "--threshold", "4"]).threshold, 1);
  assert.equal(parseArgs(["f.jsonl", "--threshold", "-2"]).threshold, 0);
});

test("parseArgs rejects unknown flags", () => {
  assert.throws(() => parseArgs(["f.jsonl", "--nope"]), /unknown flag/);
});

test("formatText marks the first response as keep", () => {
  const buckets = dedupe(
    [
      { id: "a1", text: "one two three" },
      { id: "a2", text: "one two three" },
    ],
    { bucket: 2, threshold: 0.5 },
  );
  const text = formatText(buckets);
  assert.match(text, /keep a1/);
  assert.match(text, /drop a2/);
});
