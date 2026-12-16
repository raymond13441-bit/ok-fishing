// Lake outlines for the researched spots: small SVG paths drawn from the same
// OpenStreetMap geometry (ODbL), used on cards instead of a blank placeholder.
// Exported so build-waters.mjs can call it; also testable on its own.

// Douglas-Peucker simplification on [x, y] points
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  // Closed ring: start and end are the same point, so split it in two halves first
  const [fx, fy] = pts[0], [lx, ly] = pts[pts.length - 1];
  if (fx === lx && fy === ly && pts.length > 4) {
    const mid = Math.floor(pts.length / 2);
    return [...simplify(pts.slice(0, mid + 1), tol).slice(0, -1), ...simplify(pts.slice(mid), tol)];
  }
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1e-12;
    let maxD = 0, idx = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / len;
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > tol && idx > 0) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

// Returns { w, h, paths: ["M..Z", ...], kind } in a box whose longer side is 100
export function outlineOf(geometry) {
  const g = geometry.type;
  let rings = [], kind = "area";
  if (g === "Polygon") rings = [geometry.coordinates[0]];
  else if (g === "MultiPolygon") rings = geometry.coordinates.map(p => p[0]);
  else if (g === "LineString") { rings = [geometry.coordinates]; kind = "line"; }
  else if (g === "MultiLineString") { rings = geometry.coordinates; kind = "line"; }
  else return null;
  const all = rings.flat();
  const lat0 = all.reduce((s, p) => s + p[1], 0) / all.length;
  const k = Math.cos(lat0 * Math.PI / 180);
  const proj = rings.map(r => r.map(([x, y]) => [x * k, -y]));
  const xs = proj.flat().map(p => p[0]), ys = proj.flat().map(p => p[1]);
  const minX = Math.min(...xs), minY = Math.min(...ys);
  const span = Math.max(Math.max(...xs) - minX, Math.max(...ys) - minY) || 1e-9;
  const scaled = proj.map(r => r.map(([x, y]) => [(x - minX) / span * 100, (y - minY) / span * 100]));
  // Biggest parts first; drop slivers so the file stays small
  const size = r => { const bx = r.map(p => p[0]), by = r.map(p => p[1]); return (Math.max(...bx) - Math.min(...bx)) + (Math.max(...by) - Math.min(...by)); };
  const parts = scaled.sort((a, b) => size(b) - size(a)).filter((r, i) => i < 12 && size(r) > 3);
  const paths = parts.map(r => simplify(r, 0.35)).filter(r => r.length >= 2)
    .map(r => "M" + r.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L") + (kind === "area" ? "Z" : ""));
  const w = Math.round((Math.max(...xs) - minX) / span * 100), h = Math.round((Math.max(...ys) - minY) / span * 100);
  return { w: Math.max(w, 1), h: Math.max(h, 1), kind, paths };
}

// OSM ids the site's researched spots use, read from data.js (osmIds: [...])
export function curatedOsmIds(dataJsText) {
  const ids = new Set();
  for (const m of dataJsText.matchAll(/osmIds:\s*\[([^\]]*)\]/g))
    for (const q of m[1].matchAll(/"([a-z]+\/\d+)"/g)) ids.add(q[1]);
  return ids;
}
