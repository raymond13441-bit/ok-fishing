// Downloads every photo listed in PHOTOS (data.js) from Wikimedia Commons into images/
// at two widths, so the site serves them itself (faster, no redirects, works offline).
// Credits and licenses stay in data.js and are shown on every card.
// Usage: node scripts/fetch-photos.mjs   (run from the repo root; skips files already there)
import fs from "node:fs";

const src = fs.readFileSync("data.js", "utf8");
const block = src.slice(src.indexOf("const PHOTOS = {"));
const photos = [...block.matchAll(/^\s+(\w+): \{ file: "([^"]+)"/gm)].map(m => ({ key: m[1], file: m[2] }));
fs.mkdirSync("images", { recursive: true });
const UA = "ok-fishing-site/1.0 (https://github.com/raymond13441-bit/ok-fishing)";
let fetched = 0;
for (const { key, file } of photos) {
  for (const width of [480, 1000]) {
    const out = `images/${key}-${width}.jpg`;
    if (fs.existsSync(out)) continue;
    const url = `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=${width}`;
    for (let attempt = 1; attempt <= 4; attempt++) {
      const res = await fetch(url, { headers: { "User-Agent": UA } });
      if (res.status === 429) { await new Promise(r => setTimeout(r, 5000 * attempt)); continue; }
      if (!res.ok) { console.error(`${key} ${width}: HTTP ${res.status}`); break; }
      fs.writeFileSync(out, Buffer.from(await res.arrayBuffer()));
      fetched++; console.log(`saved ${out}`);
      break;
    }
    await new Promise(r => setTimeout(r, 1500)); // be gentle with Commons
  }
}
console.log(`${photos.length} photos listed, ${fetched} files downloaded`);
