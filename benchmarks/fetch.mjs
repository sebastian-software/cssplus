import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const folder = ".fixtures/resets";
const sources = JSON.parse(await readFile(new URL("sources.json", import.meta.url)));
await mkdir(folder, { recursive: true });
for (const [id, url] of Object.entries(sources)) {
  const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw Error(`${url} returned ${response.status}`);
  const css = await response.text();
  if (!css.includes("{") || /^\s*</.test(css)) throw Error("Invalid CSS for " + id);
  await writeFile(join(folder, id + ".css"), css);
  console.log(id, url);
}
