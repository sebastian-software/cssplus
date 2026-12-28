import { readFile, writeFile } from "node:fs/promises";

function quantile(values, p) {
  const sorted = values.slice().sort((a, b) => a - b);
  const position = (values.length - 1) * p;
  const left = Math.floor(position);
  return sorted[left] + (sorted[Math.ceil(position)] - sorted[left]) * (position - left);
}

const input = process.argv[2] || "benchmark.json";
const prefix = input.replace(/\.json$/, "");
const { engines, shapes, runs, warmup, viewport, cpu, comparison } = JSON.parse(await readFile(input, "utf8"));
const entries = [];
for (const [engine, { version, samples }] of Object.entries(engines)) {
  for (const [id, rounds] of Object.entries(samples)) {
    const { count, levels } = shapes.find(s => s.id === id);
    if (rounds.length !== runs) throw Error("Incomplete results for " + id);
    for (const variant of Object.keys(rounds[0])) {
      for (const phase of ["mount", "restyle", "patch"]) {
        const times = rounds.map(r => r[variant][phase]);
        if (!times.every(n => Number.isFinite(n) && n >= 0)) throw Error("Invalid sample");
        const [q1, median, q3] = [.25, .5, .75].map(p => +quantile(times, p).toFixed(2));
        entries.push({ engine, version, id, count, levels, variant, phase, q1, median, q3 });
      }
    }
  }
}
const csv = [Object.keys(entries[0]), ...entries.map(Object.values)].map(row => row.join(",")).join("\n");
await writeFile(prefix + ".csv", csv + "\n");
const template = await readFile(new URL("report.html", import.meta.url), "utf8");
const data = JSON.stringify({ entries, runs, warmup, viewport, cpu, comparison }).replaceAll("<", "\\u003c");
await writeFile(prefix + ".html", template.replace("/*DATA*/", () => data));
console.log("Wrote", entries.length, "rows to", prefix + ".csv", "and", prefix + ".html");
