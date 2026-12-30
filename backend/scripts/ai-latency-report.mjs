/** p50/p95 per transport and outcome from `ai turn timing` log lines on stdin.
 * Usage: node scripts/ai-latency-report.mjs < logs.jsonl */
import { pathToFileURL } from 'node:url';

const FIELDS = ['contextMs', 'retrievalMs', 'firstTokenMs', 'totalMs'];

function turnOf(line) {
  try {
    const entry = JSON.parse(line);
    // A log export may carry the app's JSON line as a string in `message`.
    return entry?.aiTurn ?? (typeof entry?.message === 'string' ? turnOf(entry.message) : undefined);
  } catch {
    return undefined;
  }
}

/** Nearest-rank percentile. */
const percentile = (sorted, p) => sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)];

export function summarize(lines) {
  const groups = new Map();
  for (const turn of lines.map(turnOf)) {
    if (!turn) continue;
    const key = `${turn.transport}/${turn.outcome}`;
    groups.set(key, [...(groups.get(key) ?? []), turn]);
  }
  return Object.fromEntries([...groups].map(([key, turns]) => [key, {
    turns: turns.length,
    ...Object.fromEntries(FIELDS.flatMap((field) => {
      const values = turns.map((t) => t[field]).filter(Number.isFinite).sort((a, b) => a - b);
      return values.length ? [[field, { n: values.length, p50: percentile(values, 50), p95: percentile(values, 95) }]] : [];
    })),
  }]));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  console.log(JSON.stringify(summarize(Buffer.concat(chunks).toString('utf8').split('\n')), null, 2));
}
