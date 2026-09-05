# rdedupe

A small TypeScript CLI that groups model responses which say basically the same thing, so you can keep one copy of each answer instead of five. It normalizes the text, slices it into overlapping word windows (shingles), and compares those windows with the Jaccard score.

I built this while learning how dedupe pipelines work, so it stays in a few small files you can read in one sitting.

## Quick start

```sh
node --experimental-strip-types src/cli.ts responses.jsonl --bucket 3
```

A sample `responses.jsonl`:

```json
{"id": "a1", "text": "The build finished in 42 seconds."}
{"id": "a2", "text": "the build finished in 42 seconds"}
{"id": "b1", "text": "Caching cut the build time in half."}
```

Output:

```
bucket 1: 2 responses (best 1.00)
  keep a1  "The build finished in 42 seconds."
  drop a2  (1.00)
bucket 2: 1 response
  keep b1  "Caching cut the build time in half."
```

## Flags

| Flag | Default | What it does |
| --- | --- | --- |
| `--bucket <n>` | `3` | Window size for the shingles. Bigger windows make matching stricter. |
| `--threshold <0..1>` | `0.6` | Minimum similarity before a response joins a bucket. |
| `--json` | off | Print buckets and a summary as JSON. |
| `-h`, `--help` | | Print usage and exit 0. |

Values outside the range are clamped, so `--threshold 4` becomes `1`.

## Exit codes

- `0` the file parsed and at least one bucket came out
- `1` bad flag, unreadable file, or malformed JSONL
- `2` the file had no records

## Tests

```sh
npm test
```

The tests use the built-in `node:test` runner, so there is nothing to install.

## Notes

- Matching only looks at lowercase words, so punctuation and casing never split a bucket.
- The first response in a bucket becomes the representative; later ones are reported as drops.
- Responses shorter than the window are compared as one shingle.
