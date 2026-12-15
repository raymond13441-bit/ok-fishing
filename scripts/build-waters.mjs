// Builds data/waters.geojson (one point per named public-candidate water body in Oklahoma)
// from an OpenStreetMap export made by osmium (GeoJSON Text Sequence).
//
// Usage: node build-waters.mjs <input.geojsonseq> <output.geojson> <meta.json>
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import area from "@turf/area";
import length from "@turf/length";
import along from "@turf/along";
import pointOnFeature from "@turf/point-on-feature";
import booleanPointInPolygon from "@turf/boolean-point-in-polygon";
import bbox from "@turf/bbox";

const [input, output, metaOut] = process.argv.slice(2);
if (!input || !output || !metaOut) {
  console.error("Usage: node build-waters.mjs <input.geojsonseq> <output.geojson> <meta.json>");
  process.exit(1);
}

// Water tags that are not fishing waters
const SKIP_WATER = new Set(["wastewater", "swimming_pool", "reflecting_pool", "fountain", "basin", "lock", "moat", "canal", "ditch", "drain"]);
const SKIP_ACCESS = new Set(["private", "no"]);

const counties = [];
const polys = [];
const lines = [];

const rl = readline.createInterface({ input: fs.createReadStream(input), crlfDelay: Infinity });
for await (let line of rl) {
  line = line.replace(/^\x1e/, "").trim(); // osmium may prefix each record with a record separator
  if (!line) continue;
  const f = JSON.parse(line);
  const t = f.properties || {};
  const g = f.geometry && f.geometry.type;
  if (t.boundary === "administrative" && t.admin_level === "6" && (g === "Polygon" || g === "MultiPolygon")) {
    counties.push(f);
  } else if (g === "Polygon" || g === "MultiPolygon") {
    polys.push(f);
  } else if (g === "LineString" || g === "MultiLineString") {
    lines.push(f);
  }
}

// Keep only Oklahoma counties (state FIPS 40). The Geofabrik extract includes edges of neighbouring states.
// Some county relations lack the FIPS tag; accept those unless they say they're in another state.
const isOk = c => c.properties["nist:state_fips"] === "40" ||
  (!c.properties["nist:state_fips"] && / County$/.test(c.properties.name || "") && !c.properties["is_in:state"]) || /oklahoma/i.test(c.properties["is_in:state"] || "") ||
  /^(ok|oklahoma)$/i.test(c.properties["is_in:state_code"] || "") || c.properties["ISO3166-2"]?.startsWith("US-OK");
let okCounties = counties.filter(isOk);
if (okCounties.length < 70) {
  console.warn(`Only ${okCounties.length} counties had nist:state_fips=40; falling back to is_in:state / name checks`);
  okCounties = counties.filter(c => / County$/.test(c.properties.name || ""));
}
console.log(`Counties found: ${okCounties.length} (Oklahoma has 77)`);
const countyBoxes = okCounties.map(c => ({ f: c, box: bbox(c), name: (c.properties.name || "").replace(/ County$/, "") }));

function countyOf(pt) {
  const [x, y] = pt.geometry.coordinates;
  for (const c of countyBoxes) {
    if (x < c.box[0] || x > c.box[2] || y < c.box[1] || y > c.box[3]) continue;
    if (booleanPointInPolygon(pt, c.f)) return c.name;
  }
  return null;
}

const norm = s => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const round = n => Math.round(n * 1e5) / 1e5;
const osmRef = p => (p["@type"] && p["@id"] ? `${p["@type"]}/${p["@id"]}` : null);

function polyType(t) {
  if (t.water === "pond") return "pond";
  if (t.water === "reservoir" || t.landuse === "reservoir") return "reservoir";
  if (t.water === "river") return "river";
  return "lake";
}

const stats = { skippedUnnamed: 0, skippedPrivate: 0, skippedNotWater: 0, skippedOutsideOK: 0 };
const waters = new Map(); // key: name|county|kind -> record

for (const f of polys) {
  const t = f.properties;
  const isWater = t.natural === "water" || t.landuse === "reservoir" || t.water;
  if (!isWater || SKIP_WATER.has(t.water) || t.landuse === "basin") { stats.skippedNotWater++; continue; }
  if (!t.name) { stats.skippedUnnamed++; continue; }
  if (SKIP_ACCESS.has(t.access)) { stats.skippedPrivate++; continue; }
  const pt = pointOnFeature(f);
  const county = countyOf(pt);
  if (!county) { stats.skippedOutsideOK++; continue; }
  const type = polyType(t);
  const acres = area(f) / 4046.86;
  const key = `${norm(t.name)}|${county}|${type === "river" ? "river" : "still"}`;
  const prev = waters.get(key);
  if (prev && prev.acres >= acres) continue; // keep the largest polygon with this name in this county
  waters.set(key, {
    name: t.name, type, county, acres: Math.round(acres),
    access: t.access || "unknown", operator: t.operator || null,
    osm: osmRef(t), lng: round(pt.geometry.coordinates[0]), lat: round(pt.geometry.coordinates[1])
  });
}

// Rivers and creeks: many OSM segments per stream, so group by name + county and keep the longest segment's midpoint.
const streams = new Map();
for (const f of lines) {
  const t = f.properties;
  if (!["river", "stream"].includes(t.waterway)) { stats.skippedNotWater++; continue; }
  if (!t.name) { stats.skippedUnnamed++; continue; }
  if (SKIP_ACCESS.has(t.access)) { stats.skippedPrivate++; continue; }
  const km = length(f);
  const mid = f.geometry.type === "LineString" ? along(f, km / 2) : pointOnFeature(f);
  const county = countyOf(mid);
  if (!county) { stats.skippedOutsideOK++; continue; }
  const key = `${norm(t.name)}|${county}`;
  const s = streams.get(key) || { name: t.name, county, km: 0, best: 0, pt: null, osm: null, waterway: t.waterway };
  s.km += km;
  if (km > s.best) { s.best = km; s.pt = mid; s.osm = osmRef(t); }
  if (t.waterway === "river") s.waterway = "river";
  streams.set(key, s);
}
for (const s of streams.values()) {
  const type = s.waterway === "river" ? "river" : /creek/i.test(s.name) ? "creek" : "stream";
  // A river drawn as an area (riverbank) duplicates the river line: drop the area.
  waters.delete(`${norm(s.name)}|${s.county}|river`);
  waters.set(`${norm(s.name)}|${s.county}|line`, {
    name: s.name, type, county: s.county, miles: Math.round(s.km * 0.621371 * 10) / 10,
    access: "unknown", operator: null, osm: s.osm,
    lng: round(s.pt.geometry.coordinates[0]), lat: round(s.pt.geometry.coordinates[1])
  });
}

// Big lakes are often split into pieces per county with the same name: merge pieces within 25 km.
function kmBetween(a, b) {
  const R = 6371, r = Math.PI / 180;
  const h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const merged = [];
for (const w of [...waters.values()].sort((a, b) => (b.acres || b.miles || 0) - (a.acres || a.miles || 0))) {
  const isLine = w.miles !== undefined;
  const twin = merged.find(m => (m.miles !== undefined) === isLine && norm(m.name) === norm(w.name) && kmBetween(m, w) < 25);
  if (twin) {
    if (!twin.county.split(", ").includes(w.county)) twin.county += ", " + w.county;
    if (isLine) twin.miles = Math.round((twin.miles + w.miles) * 10) / 10;
    else twin.acres += w.acres;
    continue;
  }
  merged.push({ ...w });
}

const features = merged
  .sort((a, b) => a.name.localeCompare(b.name))
  .map(w => {
    const { lng, lat, ...props } = w;
    props.id = w.osm ? w.osm.replace("/", "-") : `${norm(w.name).replace(/ /g, "-")}-${norm(w.county)}`;
    for (const k of Object.keys(props)) if (props[k] === null) delete props[k];
    return { type: "Feature", geometry: { type: "Point", coordinates: [lng, lat] }, properties: props };
  });

fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, JSON.stringify({ type: "FeatureCollection", features }));
const byType = {};
for (const f of features) byType[f.properties.type] = (byType[f.properties.type] || 0) + 1;
const meta = {
  generated: new Date().toISOString(),
  source: "OpenStreetMap contributors, via Geofabrik Oklahoma extract",
  license: "ODbL 1.0 (https://opendatacommons.org/licenses/odbl/)",
  attribution: "© OpenStreetMap contributors",
  total: features.length, byType, counties: okCounties.length, countiesWithoutFips: okCounties.filter(c => !c.properties["nist:state_fips"]).map(c => c.properties.name),
  countyNames: okCounties.map(c => c.properties.name).sort(), stats
};
fs.writeFileSync(metaOut, JSON.stringify(meta, null, 2));
console.log(JSON.stringify(meta, null, 2));
