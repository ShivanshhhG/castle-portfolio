// Packs shots/*.jpg into shots.js so the site also works when opened as a file.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
const dir = new URL("../shots/", import.meta.url), out = {};
for (const f of readdirSync(dir)) if (f.endsWith(".jpg")) out[f.slice(0, -4)] = "data:image/jpeg;base64," + readFileSync(new URL(f, dir)).toString("base64");
writeFileSync(new URL("../shots.js", import.meta.url), "window.SHOTS=" + JSON.stringify(out));
