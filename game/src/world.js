// The island of Lantern Skies: deterministic terrain, the runway, villages,
// lantern rings and the three-leg mail route. World units are metres; x is
// east, z is south, y is up. Heading 0 faces north (-z), 90 faces east (+x).

export const RUNWAY = { x: 0, z: 0, heading: 0, length: 900, width: 46 };
export const SEA_LEVEL = 0;

// Smooth deterministic height field: rolling green hills, a ridge to the
// north-east, a sheltered bay to the south-west, flattened near the runway.
// Results are memoised on a 5 m grid: the renderer asks for thousands of
// heights a frame and the island never changes.
const heightCache = new Map();
export function terrainHeight(x, z) {
  const key = `${Math.round(x / 5)},${Math.round(z / 5)}`;
  const cached = heightCache.get(key);
  if (cached !== undefined) return cached;
  const h = rawTerrainHeight(x, z);
  if (heightCache.size > 60000) heightCache.clear();
  heightCache.set(key, h);
  return h;
}

function rawTerrainHeight(x, z) {
  const d = Math.hypot(x, z);
  const island = Math.max(0, 1 - d / 5200);
  let h = island * island * 118;
  h += 42 * Math.sin(x * 0.00085 + 1.7) * Math.cos(z * 0.00072 - 0.6);
  h += 26 * Math.sin(x * 0.0021 - z * 0.0016 + 4.0);
  h += 16 * Math.sin(x * 0.0052 + 2.0) * Math.sin(z * 0.0046);
  // North-east ridge the ring leg climbs over.
  const ridge = Math.exp(-(((x - 1500) ** 2) + ((z + 1700) ** 2)) / (2 * 950 ** 2));
  h += ridge * 330;
  // South-west bay carved below the waterline.
  const bay = Math.exp(-(((x + 2700) ** 2) + ((z - 2500) ** 2)) / (2 * 1000 ** 2));
  h -= bay * 110;
  h -= 26;
  // Flatten a generous apron around the runway so approaches are fair.
  const flat = smoothstep(1650, 430, Math.hypot(x - RUNWAY.x, z - RUNWAY.z));
  return h * (1 - flat) + 6 * flat;
}

function smoothstep(edge0, edge1, v) {
  const t = Math.min(1, Math.max(0, (v - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function onRunway(x, z) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.width / 2 + 14 &&
    Math.abs(z - RUNWAY.z) <= RUNWAY.length / 2 + 70;
}

// Villages that wait for parcels, each with a lit drop target.
export const VILLAGES = [
  { name: 'Emberwick', x: -1450, z: -900, hue: 28 },
  { name: 'Tidehollow', x: -1550, z: 650, hue: 200 },
  { name: 'Pinefall', x: 1750, z: 1050, hue: 130 },
];

// Lantern rings of the first leg: a climbing slalom over the ridge and back.
export const RINGS = [
  { x: 0, y: 150, z: -950 },
  { x: 520, y: 330, z: -1500 },
  { x: 1180, y: 405, z: -1850 },
  { x: 1750, y: 430, z: -1500 },
  { x: 1900, y: 470, z: -750 },
  { x: 1450, y: 390, z: -80 },
  { x: 760, y: 285, z: 420 },
  { x: 180, y: 205, z: 860 },
];
export const RING_RADIUS = 46;

// Scattered houses, pines and harbour lights, placed once from a fixed seed
// so every sortie flies over the same island.
export const DECOR = buildDecor();

function buildDecor() {
  let seed = 20261219;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const items = [];
  for (const v of VILLAGES) {
    for (let i = 0; i < 26; i++) {
      const a = rand() * Math.PI * 2, r = 40 + rand() * 260;
      const x = v.x + Math.cos(a) * r, z = v.z + Math.sin(a) * r;
      items.push({ kind: 'house', x, z, y: terrainHeight(x, z), s: 9 + rand() * 8, hue: v.hue + rand() * 24 - 12, rot: rand() * Math.PI });
    }
  }
  for (let i = 0; i < 420; i++) {
    const a = rand() * Math.PI * 2, r = 500 + rand() * 3900;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const y = terrainHeight(x, z);
    if (y < 4 || onRunway(x, z)) continue;
    items.push({ kind: 'pine', x, z, y, s: 10 + rand() * 16, hue: 120 + rand() * 40, rot: rand() * Math.PI });
  }
  for (let i = 0; i < 70; i++) {
    const a = rand() * Math.PI * 2, r = 700 + rand() * 3300;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const y = terrainHeight(x, z);
    if (y < 2) continue;
    items.push({ kind: 'rock', x, z, y, s: 6 + rand() * 14, hue: 0, rot: rand() * Math.PI });
  }
  // Runway edge lanterns and the little tower beside the apron.
  for (let i = -8; i <= 8; i++) {
    items.push({ kind: 'lantern', x: -34, z: i * 52, y: 6, s: 5, hue: 42, rot: 0 });
    items.push({ kind: 'lantern', x: 34, z: i * 52, y: 6, s: 5, hue: 42, rot: 0 });
  }
  items.push({ kind: 'tower', x: 120, z: 180, y: terrainHeight(120, 180), s: 34, hue: 210, rot: 0.4 });
  items.push({ kind: 'hangar', x: -150, z: 300, y: terrainHeight(-150, 300), s: 46, hue: 16, rot: 0 });
  items.push({ kind: 'hangar', x: -150, z: 150, y: terrainHeight(-150, 150), s: 38, hue: 200, rot: 0 });
  return items;
}

// Clouds drift slowly east; positions wrap around the island.
export const CLOUDS = (() => {
  let seed = 987654;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  return Array.from({ length: 46 }, () => ({
    x: (rand() - 0.5) * 9000,
    y: 560 + rand() * 420,
    z: (rand() - 0.5) * 9000,
    s: 180 + rand() * 340,
    puff: 0.6 + rand() * 0.7,
  }));
})();

export function bearingTo(fromX, fromZ, toX, toZ) {
  const deg = Math.atan2(toX - fromX, -(toZ - fromZ)) * 180 / Math.PI;
  return (deg + 360) % 360;
}

export function angleDelta(a, b) {
  let d = (a - b) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}
