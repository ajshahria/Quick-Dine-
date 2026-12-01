// Summarise a usability results CSV (see docs/usability/RESULTS_TEMPLATE.csv).
// Usage: node scripts/usability-summary.mjs ../docs/evidence/usability/results.csv
// Rows whose participant is EXAMPLE are ignored. Free-text answers must not contain commas.
import { readFileSync } from "node:fs";

const [header, ...lines] = readFileSync(process.argv[2], "utf8").trim().split(/\r?\n/);
const keys = header.split(",");
const rows = lines.map(l => Object.fromEntries(l.split(",").map((v, i) => [keys[i], v.trim()])))
  .filter(r => r.participant && r.participant !== "EXAMPLE");
if (rows.some(r => r.consent !== "yes")) throw new Error("Every row needs consent=yes");

const num = v => (v === "" || v === undefined ? null : Number(v));
const median = xs => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const round = (x, d = 1) => Math.round(x * 10 ** d) / 10 ** d;

const tasks = {};
for (const t of ["t1", "t2", "t3", "t4", "t5"]) {
  const attempted = rows.filter(r => num(r[`${t}_outcome`]) !== null);
  if (!attempted.length) continue;
  const times = attempted.filter(r => num(r[`${t}_outcome`]) === 1 && num(r[`${t}_seconds`]) !== null).map(r => num(r[`${t}_seconds`]));
  tasks[t] = {
    n: attempted.length,
    completionRate: round(attempted.reduce((s, r) => s + num(r[`${t}_outcome`]), 0) / attempted.length * 100),
    medianSeconds: times.length ? median(times) : null,
    rangeSeconds: times.length ? [Math.min(...times), Math.max(...times)] : null,
  };
}
const sus = rows.map(r => {
  const answers = Array.from({ length: 10 }, (_, i) => num(r[`sus_q${i + 1}`]));
  if (answers.some(a => !Number.isInteger(a) || a < 1 || a > 5)) throw new Error(`${r.participant}: SUS answers must be 1-5`);
  return answers.reduce((s, a, i) => s + (i % 2 === 0 ? a - 1 : 5 - a), 0) * 2.5;
});
console.log(JSON.stringify({
  participants: rows.length, tasks,
  sus: { n: sus.length, mean: round(sus.reduce((s, x) => s + x, 0) / sus.length), min: Math.min(...sus), max: Math.max(...sus), perParticipant: Object.fromEntries(rows.map((r, i) => [r.participant, sus[i]])) },
}, null, 2));
