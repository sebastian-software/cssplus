import { readFile, writeFile } from "node:fs/promises";

const css = await readFile(new URL("../reset.css", import.meta.url), "utf8");
await writeFile(new URL("../reset.js", import.meta.url), `export default ${JSON.stringify(css)};\n`);
