import { readFile, writeFile } from "node:fs/promises";
import { basename } from "node:path";
import { isDeepStrictEqual } from "node:util";

function quantile(values, p) {
  const sorted = values.slice().sort((a, b) => a - b);
  const position = (values.length - 1) * p;
  const left = Math.floor(position);
  return sorted[left] + (sorted[Math.ceil(position)] - sorted[left]) * (position - left);
}

const input = process.argv[2] || "benchmark.json";
const prefix = input.replace(/\.json$/, "");
const first = JSON.parse(await readFile(input, "utf8"));
const { runs, warmup, viewport, cpu, comparison } = first;
const omissions = first.ids?.includes("identical") || Boolean(Object.values(first.engines)[0]?.rounds?.[0]?.identical);
const entries = [];
function collect(report, file) {
  for (const [engine, result] of Object.entries(report.engines)) {
    const { version, samples } = result;
    if (!samples && !omissions) throw Error("Expected DOM results or a playground run with OMIT");
    const phases = samples ? ["mount", "restyle", "patch"] : ["ms"];
    for (const [id, rounds] of Object.entries(samples ?? { playground: result.rounds })) {
      const { count, levels } = report.shapes?.find(s => s.id === id) ?? {};
      if (!rounds?.length || (samples && rounds.length !== report.runs)) throw Error("Incomplete results for " + id);
      if (omissions && (!rounds[0].current || !rounds[0].identical)) throw Error("Expected an OMIT run in " + file);
      for (const variant of Object.keys(rounds[0])) {
        for (const phase of phases) {
          const times = rounds.map(r => r[variant][phase]);
          if (!times.every(n => Number.isFinite(n) && n >= 0)) throw Error("Invalid sample");
          const [q1, median, q3] = [.25, .5, .75].map(p => +quantile(times, p).toFixed(2));
          const row = { engine, version, id, count, levels, variant, phase, q1, median, q3 };
          if (omissions) {
            const probe = samples ? "height" : "shape";
            row.series = basename(file, ".json").replace(/[^a-zA-Z0-9._-]/g, "_");
            row.rounds = rounds.length;
            row.faster = rounds.filter(r => r[variant][phase] < r.current[phase]).length;
            row.changed = rounds.some(r => !isDeepStrictEqual(r[variant][probe], r.current[probe]));
          }
          entries.push(row);
        }
      }
    }
  }
}
collect(first, input);
if (omissions) {
  for (const path of process.argv.slice(3)) collect(JSON.parse(await readFile(path, "utf8")), path);
}
const csv = [Object.keys(entries[0]), ...entries.map(Object.values)].map(row => row.join(",")).join("\n");
await writeFile(prefix + ".csv", csv + "\n");
const template = await readFile(new URL(omissions ? "omissions.html" : "report.html", import.meta.url), "utf8");
const data = JSON.stringify({ entries, runs, warmup, viewport, cpu, comparison }).replaceAll("<", "\\u003c");
await writeFile(prefix + ".html", template.replace("/*DATA*/", () => data));
console.log("Wrote", entries.length, "rows to", prefix + ".csv", "and", prefix + ".html");
