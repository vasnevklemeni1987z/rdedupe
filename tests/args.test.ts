import test from "node:test";
import assert from "node:assert/strict";
import { HelpRequested, parseArgs, USAGE } from "../src/cli.ts";

test("the help flag raises HelpRequested", () => {
  assert.throws(() => parseArgs(["-h"]), HelpRequested);
});

test("the bucket size is floored and kept at one or more", () => {
  assert.equal(parseArgs(["f.jsonl", "--bucket", "2.9"]).bucket, 2);
  assert.equal(parseArgs(["f.jsonl", "--bucket", "0"]).bucket, 1);
});

test("a flag without a value is an error", () => {
  assert.throws(() => parseArgs(["f.jsonl", "--bucket"]), /needs a value/);
});

test("a non numeric value is an error", () => {
  assert.throws(() => parseArgs(["f.jsonl", "--threshold", "soon"]), /must be a number/);
});

test("two input files are rejected", () => {
  assert.throws(() => parseArgs(["a.jsonl", "b.jsonl"]), /expected one JSONL file/);
});

test("the usage text names the binary", () => {
  assert.match(USAGE, /rdedupe/);
});
