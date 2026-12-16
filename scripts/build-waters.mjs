// Builds data/waters.geojson (one point per named public-candidate water body in Oklahoma)
// from an OpenStreetMap export made by osmium (GeoJSON Text Sequence).
//
// Usage: node build-waters.mjs <input.geojsonseq> <output.geojson> <meta.json> [counties.geojson] [town-check.json] [outlines.json data.js]
//   outlines.json + data.js: writes small SVG outlines for every OSM id listed in data.js osmIds.
//   counties.geojson: Census county boundaries for Oklahoma (property NAME). If missing, OSM county
//                     boundaries from the input are used instead.
//   town-check.json:  report of every water feature (named or not) inside the test towns in TOWN_CHECKS.
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import area from "@turf/area";
import length from "@turf/length";
import along from "@turf/along";
import pointOnFeature from "@turf/point-on-feature";
import booleanPointInPolygon from "@turf/boolean-point-in-polygon";
import bbox from "@turf/bbox";
import { outlineOf, curatedOsmIds } from "./outlines.mjs";

const [input, output, metaOut, countiesFile, townCheckOut, outlinesOut, dataJs] = process.argv.slice(2);
if (!input || !output || !metaOut) {
  console.error("Usage: node build-waters.mjs <input.geojsonseq> <output.geojson> <meta.json> [counties.geojson] [town-check.json]");
  process.exit(1);
}

// Water tags that are not fishing waters
const SKIP_WATER = new Set(["wastewater", "swimming_pool", "reflecting_pool", "fountain", "basin", "lock", "moat", "canal", "ditch", "drain"]);
const SKIP_ACCESS = new Set(["private", "no"]);
// Golf course water hazards are not fishing waters
const isGolf = t => t.golf === "water_hazard" || t.golf === "lateral_water_hazard";
// Unnamed water inside a named public park is kept if at least this big
const MIN_PARK_POND_ACRES = 0.5;
// Towns to report on every run: [name, [west, south, east, north]]
const TOWN_CHECKS = [
  ["Enid", [-97.98, 36.33, -97.80, 36.46]]
];

const osmCounties = [];
const parks = [];
const polys = [];
const lines = [];

const rl = readline.createInterface({ input: fs.createReadStream(input), crlfDelay: Infinity });
for await (let line of rl) {
  line = line.replace(/^\x1e/, "").trim(); // osmium may prefix each record with a record separator
  if (!line) continue;
  const f = JSON.parse(line);
  const t = f.properties || {};
  const g = f.geometry && f.geometry.type;
  const isArea = g === "Polygon" || g === "MultiPolygon";
  if (t.boundary === "administrative" && t.admin_level === "6" && isArea) osmCounties.push(f);
  else if (t.leisure === "park" && isArea && !t.natural && !t.water) parks.push(f);
  else if (isArea) polys.push(f);
  else if (g === "LineString" || g === "MultiLineString") lines.push(f);
}

// ---------- Counties ----------
let countySource;
let countyList;
if (countiesFile && fs.existsSync(countiesFile)) {
  // Census cartographic boundaries: complete and public domain
  countyList = JSON.parse(fs.readFileSync(countiesFile, "utf8")).features
    .map(f => ({ f, name: f.properties.NAME }));
  countySource = "US Census Bureau cartographic boundary file";
} else {
  const isOk = c => c.properties["nist:state_fips"] === "40" ||
    (!c.properties["nist:state_fips"] && / County$/.test(c.properties.name || "") && !c.properties["is_in:state"]);
  countyList = osmCounties.filter(isOk).map(f => ({ f, name: (f.properties.name || "").replace(/ County$/, "") }));
  countySource = "OpenStreetMap county boundaries";
}
console.log(`Counties: ${countyList.length} from ${countySource} (Oklahoma has 77)`);
const countyBoxes = countyList.map(c => ({ ...c, box: bbox(c.f) }));
const parkBoxes = parks.filter(p => p.properties.name).map(p => ({ f: p, box: bbox(p), name: p.properties.name }));

function inBox(pt, box) {
  const [x, y] = pt.geometry.coordinates;
  return !(x < box[0] || x > box[2] || y < box[1] || y > box[3]);
}
function containing(pt, list) {
  for (const c of list) if (inBox(pt, c.box) && booleanPointInPolygon(pt, c.f)) return c.name;
  return null;
}
const countyOf = pt => containing(pt, countyBoxes);

const norm = s => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
// "Lake Holdenville", "Holdenville Lake" and "Holdenville Reservoir" share the core name "holdenville"
const coreName = s => norm(s).replace(/\b(lake|lakes|reservoir|pond|city|the|of|o)\b/g, " ").replace(/\s+/g, " ").trim();
const round = n => Math.round(n * 1e5) / 1e5;
const osmRef = p => (p["@type"] && p["@id"] ? `${p["@type"]}/${p["@id"]}` : null);

function polyType(t) {
  if (t.water === "pond") return "pond";
  if (t.water === "reservoir" || t.landuse === "reservoir") return "reservoir";
  if (t.water === "river") return "river";
  return "lake";
}

const stats = { skippedUnnamed: 0, skippedPrivate: 0, skippedNotWater: 0, skippedOutsideOK: 0, namedFromPark: 0, mergedAliases: 0 };
const waters = new Map(); // key: name|county|kind -> record
const townReport = Object.fromEntries(TOWN_CHECKS.map(([n]) => [n, []]));

function noteTown(f, pt, outcome) {
  for (const [town, box] of TOWN_CHECKS) {
    if (!inBox(pt, box)) continue;
    const t = f.properties;
    const tags = Object.fromEntries(Object.entries(t).filter(([k]) => !k.startsWith("@")));
    townReport[town].push({ osm: osmRef(t), lat: round(pt.geometry.coordinates[1]), lng: round(pt.geometry.coordinates[0]),
      acres: f.geometry.type.includes("Polygon") ? Math.round(area(f) / 4046.86 * 10) / 10 : null, outcome, tags });
  }
}

for (const f of polys) {
  const t = f.properties;
  const isWater = t.natural === "water" || t.landuse === "reservoir" || t.water;
  const pt = pointOnFeature(f);
  if (!isWater || SKIP_WATER.has(t.water) || t.landuse === "basin" || isGolf(t)) { stats.skippedNotWater++; noteTown(f, pt, "skipped: not a fishing water"); continue; }
  if (SKIP_ACCESS.has(t.access)) { stats.skippedPrivate++; noteTown(f, pt, "skipped: tagged private"); continue; }
  const acres = area(f) / 4046.86;
  let name = t.name;
  let nameFrom = "osm";
  if (!name) {
    // Unnamed pond inside a named city or state park: name it after the park
    const park = acres >= MIN_PARK_POND_ACRES ? containing(pt, parkBoxes) : null;
    if (!park) { stats.skippedUnnamed++; noteTown(f, pt, "skipped: unnamed, not in a named park"); continue; }
    name = `${park} pond`;
    nameFrom = "park";
    stats.namedFromPark++;
  }
  const county = countyOf(pt);
  if (!county) { stats.skippedOutsideOK++; continue; }
  noteTown(f, pt, `kept as "${name}"`);
  const type = nameFrom === "park" ? "pond" : polyType(t);
  const key = `${norm(name)}|${county}|${type === "river" ? "river" : "still"}`;
  const prev = waters.get(key);
  if (prev && prev.acres >= acres) continue; // keep the largest polygon with this name in this county
  waters.set(key, {
    name, type, county, acres: Math.round(acres * 10) / 10, nameFrom,
    access: t.access || "unknown", operator: t.operator || null,
    osm: osmRef(t), lng: round(pt.geometry.coordinates[0]), lat: round(pt.geometry.coordinates[1])
  });
}

// Rivers and creeks: many OSM segments per stream, so group by name + county and keep the longest segment's midpoint.
const streams = new Map();
for (const f of lines) {
  const t = f.properties;
  // Rivers only: creeks and small streams were dropped at Ray's request (Dec 16) to keep the map and file small
  if (t.waterway !== "river") { stats.skippedNotWater++; continue; }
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
    name: s.name, type, county: s.county, miles: Math.round(s.km * 0.621371 * 10) / 10, nameFrom: "osm",
    access: "unknown", operator: null, osm: s.osm,
    lng: round(s.pt.geometry.coordinates[0]), lat: round(s.pt.geometry.coordinates[1])
  });
}

// ---------- De-duplication ----------
function kmBetween(a, b) {
  const R = 6371, r = Math.PI / 180;
  const h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const merged = [];
for (const w of [...waters.values()].sort((a, b) => (b.acres || b.miles || 0) - (a.acres || a.miles || 0))) {
  const isLine = w.miles !== undefined;
  // 1) Same name split across counties (big lakes, rivers): within 25 km
  // 2) Name variants of one lake ("Lake Eufaula" / "Eufaula Reservoir"): same core name within 8 km
  const twin = merged.find(m => (m.miles !== undefined) === isLine && (
    (norm(m.name) === norm(w.name) && kmBetween(m, w) < 25) ||
    (!isLine && w.nameFrom === "osm" && m.nameFrom === "osm" && coreName(m.name).length >= 3 &&
      coreName(m.name) === coreName(w.name) && kmBetween(m, w) < 8)));
  if (twin) {
    if (norm(twin.name) !== norm(w.name)) {
      stats.mergedAliases++;
      twin.aliases = [...new Set([...(twin.aliases || []), w.name])];
    }
    for (const c of w.county.split(", ")) if (!twin.county.split(", ").includes(c)) twin.county += ", " + c;
    if (isLine) twin.miles = Math.round((twin.miles + w.miles) * 10) / 10;
    else if (norm(twin.name) === norm(w.name)) twin.acres = Math.round((twin.acres + w.acres) * 10) / 10;
    continue;
  }
  merged.push({ ...w });
}

const features = merged
  .sort((a, b) => a.name.localeCompare(b.name))
  .map(w => {
    const { lng, lat, ...props } = w;
    props.id = w.osm ? w.osm.replace("/", "-") : `${norm(w.name).replace(/ /g, "-")}-${norm(w.county)}`;
    if (props.nameFrom === "osm") delete props.nameFrom;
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
  countySource,
  total: features.length, byType, counties: countyList.length,
  countyNames: countyList.map(c => c.name).sort(), stats
};
fs.writeFileSync(metaOut, JSON.stringify(meta, null, 2));
if (outlinesOut && dataJs && fs.existsSync(dataJs)) {
  const want = curatedOsmIds(fs.readFileSync(dataJs, "utf8"));
  const outlines = {};
  for (const f of [...polys, ...lines]) {
    const ref = osmRef(f.properties || {});
    if (ref && want.has(ref)) { const o = outlineOf(f.geometry); if (o) outlines[ref] = o; }
  }
  fs.writeFileSync(outlinesOut, JSON.stringify({ generated: meta.generated, attribution: "© OpenStreetMap contributors (ODbL)", outlines }));
  console.log(`Outlines: ${Object.keys(outlines).length} of ${want.size} researched-spot OSM ids`);
}
if (townCheckOut) fs.writeFileSync(townCheckOut, JSON.stringify({ generated: meta.generated, towns: townReport }, null, 2));
console.log(JSON.stringify({ ...meta, countyNames: undefined }, null, 2));
