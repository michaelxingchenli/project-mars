/* Red Meridian: world generation and game rules. No rendering in here, so it also runs in node. */
(function (root) {
'use strict';

// ---------- small maths ----------
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function rotate(v, k, a) { // rotate v about unit axis k
  const c = Math.cos(a), s = Math.sin(a), x = cross(k, v), d = dot(k, v) * (1 - c);
  return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d];
}
function rngFrom(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function rand(S) { // saved with the game
  S.rng = (S.rng + 0x6D2B79F5) | 0; const a = S.rng;
  let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function noiseFrom(seed) {
  const h = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 ^ 1274126177) ^ Math.imul(seed, 1597334677); n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16; return (n >>> 0) / 4294967295 * 2 - 1; };
  const s = t => t * t * t * (t * (t * 6 - 15) + 10), l = (a, b, t) => a + (b - a) * t;
  const n3 = (x, y, z) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = s(x - X), v = s(y - Y), w = s(z - Z);
    return l(l(l(h(X, Y, Z), h(X + 1, Y, Z), u), l(h(X, Y + 1, Z), h(X + 1, Y + 1, Z), u), v),
      l(l(h(X, Y, Z + 1), h(X + 1, Y, Z + 1), u), l(h(X, Y + 1, Z + 1), h(X + 1, Y + 1, Z + 1), u), v), w);
  };
  return (p, f, oct, off) => { let a = 1, sum = 0, t = 0; for (let i = 0; i < oct; i++) { sum += a * n3(p[0] * f + off, p[1] * f + off * 1.7, p[2] * f - off); t += a; a *= .5; f *= 2.03; } return sum / t; };
}

// ---------- the hex globe ----------
let GRID = null;
function grid() { // subdivided icosahedron; every vertex becomes one hex tile (12 are pentagons)
  if (GRID) return GRID;
  const g = (1 + Math.sqrt(5)) / 2;
  const P = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]].map(norm);
  let F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let k = 0; k < 4; k++) {
    const mid = new Map(), N = [];
    const m = (a, b) => { const key = a < b ? a * 1e5 + b : b * 1e5 + a; let i = mid.get(key); if (i === undefined) { i = P.length; P.push(norm([P[a][0] + P[b][0], P[a][1] + P[b][1], P[a][2] + P[b][2]])); mid.set(key, i); } return i; };
    for (const [a, b, c] of F) { const x = m(a, b), y = m(b, c), z = m(c, a); N.push([a, x, z], [b, y, x], [c, z, y], [x, y, z]); }
    F = N;
  }
  const n = P.length, nb = [], corners = [], next = P.map(() => new Map());
  F.forEach(([a, b, c]) => { const m = norm([P[a][0] + P[b][0] + P[c][0], P[a][1] + P[b][1] + P[c][1], P[a][2] + P[b][2] + P[c][2]]); next[a].set(b, [c, m]); next[b].set(c, [a, m]); next[c].set(a, [b, m]); });
  for (let i = 0; i < n; i++) { // walk round each vertex: corner k lies between neighbour k and k+1
    const ring = [], cs = []; const first = next[i].keys().next().value; let at = first;
    do { const [to, m] = next[i].get(at); ring.push(at); cs.push(m); at = to; } while (at !== first);
    nb.push(ring); corners.push(cs);
  }
  return GRID = { n, pos: P, nb, corners };
}

const BIOMES = [
  { k: 'deep', name: 'Open ocean', cost: 1 }, { k: 'shallow', name: 'Shallows', cost: 1 },
  { k: 'sand', name: 'Ochre desert', cost: 1 }, { k: 'meadow', name: 'Red meadow', cost: 1 },
  { k: 'forest', name: 'Spirewood forest', cost: 1.5 }, { k: 'tundra', name: 'Violet tundra', cost: 1.3 },
  { k: 'ice', name: 'Ice sheet', cost: 1.8 }, { k: 'mount', name: 'Mountains', cost: 2.4 }, { k: 'ash', name: 'Ash fields', cost: 1.4 }];
const [DEEP, SHALLOW, SAND, MEADOW, FOREST, TUNDRA, ICE, MOUNT, ASH] = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const DEPOSITS = { ore: 'Ore vein', crystal: 'Crystal outcrop', vent: 'Steam vent', ruin: 'Ancient ruin', pod: 'Lost supply pod', nest: 'Stalker nest' };

const YEAR = 28, TILT = .41;
const season = day => Math.sin(2 * Math.PI * day / YEAR); // +1 is northern midsummer
function meanTemp(W, i, day) {
  const s = W.pos[i][1];
  return 31 - 54 * s * s + 15 * s * season(day) - (W.biome[i] === MOUNT ? 6 : 0) + (W.biome[i] === ASH ? 4 : 0);
}

function makeWorld(seed) {
  const G = grid(), r = rngFrom(seed), fbm = noiseFrom(seed | 0), n = G.n;
  const W = { seed, n, pos: G.pos, nb: G.nb, corners: G.corners, biome: new Uint8Array(n), h: new Float32Array(n), dep: new Array(n).fill(null), nests: [] };
  const el = [], wet = [], ridge = [], hot = [];
  for (let i = 0; i < n; i++) {
    const p = W.pos[i];
    el[i] = fbm(p, 1.5, 5, 11.3) + .28 * fbm(p, 4.2, 3, 41.7);
    wet[i] = fbm(p, 2.4, 4, 77.1); ridge[i] = 1 - Math.abs(fbm(p, 2.6, 4, 23.9)) * 3; hot[i] = fbm(p, 3.1, 3, 131.4);
  }
  const sea = el.slice().sort((a, b) => a - b)[Math.floor(n * .56)], top = Math.max(...el) - sea;
  const hotCut = hot.slice().sort((a, b) => b - a)[Math.floor(n * .06)];
  for (let i = 0; i < n; i++) {
    const e = (el[i] - sea) / top;
    if (e <= 0) { W.biome[i] = DEEP; W.h[i] = -.10 + Math.max(e, -1) * .22; }
    else {
      const t = 31 - 54 * W.pos[i][1] ** 2;
      const m = ridge[i] + e * .9;
      W.biome[i] = m > 1.28 ? MOUNT : t < -13 ? ICE : hot[i] >= hotCut ? ASH : t < 1 ? TUNDRA : wet[i] < -.13 && t > 14 ? SAND : wet[i] > .07 ? FOREST : MEADOW;
      W.h[i] = .05 + e * .16 + (W.biome[i] === MOUNT ? .12 + r() * .1 : 0);
    }
  }
  for (let i = 0; i < n; i++) if (W.biome[i] === DEEP) {
    if (31 - 54 * W.pos[i][1] ** 2 < -17) { W.biome[i] = ICE; W.h[i] = .03; }
    else if (W.nb[i].some(j => W.biome[j] > 1)) { W.biome[i] = SHALLOW; W.h[i] = -.07; }
  }
  const land = []; for (let i = 0; i < n; i++) if (W.biome[i] > 1) land.push(i);
  for (const i of land) {
    const b = W.biome[i], x = r();
    if (b === ASH && x < .3) W.dep[i] = 'vent';
    else if (b !== ICE && x < (W.nb[i].some(j => W.biome[j] === MOUNT) ? .12 : .05)) W.dep[i] = 'ore';
    else if (b !== MEADOW && x > .955) W.dep[i] = 'crystal';
  }
  const scatter = (what, count, gap) => { // spaced out over the whole globe
    const put = [];
    for (let k = 0; k < 4000 && put.length < count; k++) {
      const i = land[Math.floor(r() * land.length)];
      if (W.dep[i] || W.biome[i] === MOUNT || put.some(j => dot(W.pos[i], W.pos[j]) > Math.cos(gap))) continue;
      W.dep[i] = what; put.push(i);
    } return put;
  };
  scatter('ruin', 12, .42); scatter('pod', 20, .3); W.nests = scatter('nest', 16, .4);
  // the largest connected landmass, for good landing sites
  const seen = new Int32Array(n).fill(-1), size = [];
  for (const i of land) if (seen[i] < 0) { const q = [i], id = size.length; seen[i] = id; for (let k = 0; k < q.length; k++) for (const j of W.nb[q[k]]) if (W.biome[j] > 1 && seen[j] < 0) { seen[j] = id; q.push(j); } size.push(q.length); }
  W.mass = seen; W.massSize = size;
  W.sites = land.filter(i => W.biome[i] === MEADOW && size[seen[i]] > 60).map(i => [i, siteScore(W, i)]).sort((a, b) => b[1] - a[1]);
  const best = []; for (const [i] of W.sites) { if (best.every(j => dot(W.pos[i], W.pos[j]) < .8)) best.push(i); if (best.length === 3) break; }
  W.sites = best.length ? best : [land.find(i => W.biome[i] === MEADOW) ?? land[0]];
  return W;
}

const discCache = new Map();
function disc(W, i, r) { // tiles within r steps, nearest first
  const key = i * 8 + r; let d = discCache.get(key); if (d) return d;
  const s = new Set([i]); let edge = [i];
  for (let k = 0; k < r; k++) { const nx = []; for (const a of edge) for (const b of W.nb[a]) if (!s.has(b)) { s.add(b); nx.push(b); } edge = nx; }
  d = [...s]; discCache.set(key, d); return d;
}
function siteReport(W, i) {
  const o = { meadow: 0, forest: 0, ore: 0, sea: 0, crystal: 0, nest: 0, summer: 0, winter: 0 };
  for (const j of disc(W, i, 3)) { const b = W.biome[j]; if (b === MEADOW) o.meadow++; if (b === FOREST) o.forest++; if (b === MOUNT || W.dep[j] === 'ore') o.ore++; if (b === SHALLOW) o.sea++; if (W.dep[j] === 'crystal') o.crystal++; }
  for (const j of disc(W, i, 5)) if (W.dep[j] === 'nest') o.nest++;
  const s = Math.sign(W.pos[i][1]) || 1; o.summer = meanTemp(W, i, s * YEAR / 4); o.winter = meanTemp(W, i, -s * YEAR / 4);
  return o;
}
function siteScore(W, i) {
  const o = siteReport(W, i), c = (x, m) => Math.min(x, m) / m;
  return 3 * c(o.meadow, 8) + 3 * c(o.forest, 6) + 3 * c(o.ore, 3) + 1.5 * c(o.sea, 3) + .6 * c(o.crystal, 1) - 5 * o.nest - Math.abs(o.winter - 6) * .12;
}

// ---------- rules ----------
// out: per day at full staff. use: power per day.
const BUILD = {
  core: { name: 'Landfall', cost: {}, hours: 0, hp: 320, house: 8, range: 2, dmg: 10, about: 'Your lander. If it falls, the colony is lost.' },
  farm: { name: 'Spore farm', cost: { wood: 20 }, hours: 6, hp: 60, crew: 2, out: { food: 8 }, about: 'Grows food on open ground. Yield follows the season.' },
  logger: { name: 'Spirewood camp', cost: { wood: 15 }, hours: 5, hp: 60, crew: 2, out: { wood: 11 }, on: [FOREST], about: 'Cuts timber in spirewood forest.' },
  mine: { name: 'Ore mine', cost: { wood: 35 }, hours: 8, hp: 90, crew: 2, out: { ore: 8 }, about: 'Digs mountains or ore veins. Veins give half as much again.' },
  habitat: { name: 'Habitat', cost: { wood: 30, ore: 5 }, hours: 8, hp: 80, house: 5, about: 'Room for five colonists. Needs heat when it is cold.' },
  lab: { name: 'Field lab', cost: { wood: 40, ore: 20 }, hours: 10, hp: 70, crew: 2, use: 1, out: { know: 9 }, about: 'Studies the planet to earn knowledge.' },
  solar: { name: 'Solar array', cost: { wood: 15, ore: 20 }, hours: 6, hp: 50, about: 'Makes power while the sun is up. None in a storm.' },
  watchfire: { name: 'Watchfire', cost: { wood: 30 }, hours: 5, hp: 110, range: 2, dmg: 14, burn: .25, about: 'Burns timber to hold back stalkers within two tiles.' },
  depot: { name: 'Depot', cost: { wood: 50, ore: 15 }, hours: 8, hp: 110, about: 'Holds 150 more of everything and 40 more power.' },
  kelp: { name: 'Kelp rig', cost: { wood: 40, ore: 10 }, hours: 8, hp: 70, crew: 2, out: { food: 10 }, on: [SHALLOW], tech: 'kelp', about: 'Harvests food in shallows, summer or winter.' },
  drill: { name: 'Crystal drill', cost: { wood: 40, ore: 50 }, hours: 12, hp: 90, crew: 2, use: 3, out: { crystal: 5 }, tech: 'drill', about: 'Cuts crystal from an outcrop.' },
  geo: { name: 'Vent plant', cost: { wood: 30, ore: 60 }, hours: 12, hp: 100, tech: 'geo', about: 'Steady power, day and night, from a steam vent.' },
  dome: { name: 'Greenhouse', cost: { wood: 40, ore: 40, crystal: 5 }, hours: 12, hp: 70, crew: 2, use: 5, out: { food: 15 }, tech: 'dome', about: 'Grows food on any land in any season.' },
  turret: { name: 'Arc turret', cost: { ore: 50, crystal: 8 }, hours: 8, hp: 150, range: 3, dmg: 34, zap: .35, tech: 'turret', about: 'Fires lightning at stalkers within three tiles. Uses power.' },
  pylon: { name: 'Storm pylon', cost: { ore: 40, crystal: 15 }, hours: 10, hp: 120, use: 2, tech: 'pylon', about: 'Shields buildings within three tiles from storms.' },
  outpost: { name: 'Outpost', cost: {}, hours: 0, hp: 180, house: 4, range: 2, dmg: 5, about: 'A second foothold. Extends your territory.' },
  heart: { name: 'Worldheart', cost: { wood: 150, ore: 200, crystal: 80 }, hours: 30, hp: 400, tech: 'heart', about: 'Wakes the planet. Must charge on your power while every nest comes for it.' }
};
const TECH = {
  kelp: { name: 'Kelp rigs', cost: 25, row: 0, col: 0, req: [], about: 'Build kelp rigs in the shallows.' },
  insul: { name: 'Insulation', cost: 45, row: 0, col: 1, req: ['kelp'], about: 'Homes need 45% less heat.' },
  dome: { name: 'Greenhouses', cost: 90, row: 0, col: 2, req: ['insul'], about: 'Build greenhouses that ignore winter.' },
  drill: { name: 'Crystal drills', cost: 35, row: 1, col: 0, req: [], about: 'Mine crystal outcrops.' },
  geo: { name: 'Vent plants', cost: 60, row: 1, col: 1, req: ['drill'], about: 'Draw constant power from steam vents.' },
  tools: { name: 'Laser tools', cost: 100, row: 1, col: 2, req: ['geo'], about: 'Mines, drills and camps give 40% more.' },
  scouts: { name: 'Trail lore', cost: 25, row: 2, col: 0, req: [], about: 'Crews move 50% faster and see further.' },
  boats: { name: 'Skiffs', cost: 55, row: 2, col: 1, req: ['scouts'], about: 'Crews can cross water.' },
  border: { name: 'Far borders', cost: 80, row: 2, col: 2, req: ['boats'], about: 'Every settlement claims one more ring of tiles.' },
  turret: { name: 'Arc turrets', cost: 50, row: 3, col: 0, req: ['drill'], about: 'Build arc turrets.' },
  pylon: { name: 'Storm pylons', cost: 70, row: 3, col: 1, req: ['turret'], about: 'Shield the colony from storms.' },
  suits: { name: 'Exo suits', cost: 90, row: 3, col: 2, req: ['pylon'], about: 'Wardens hit twice as hard and survive longer.' },
  heart: { name: 'The Worldheart', cost: 160, row: 1, col: 3, req: ['geo', 'pylon'], relics: 3, about: 'Understand what the ruins were built for. Needs 3 relics.' }
};
const UNITS = {
  scout: { name: 'Scout', cost: { food: 15, wood: 10 }, pop: 1, hp: 35, dmg: 2, speed: 1.1, see: 2, about: 'Explores, opens supply pods and studies ruins.' },
  warden: { name: 'Warden', cost: { food: 15, ore: 20 }, pop: 1, hp: 90, dmg: 13, speed: .9, see: 1, about: 'Fights stalkers and clears nests.' },
  settler: { name: 'Settlers', cost: { food: 40, wood: 60, ore: 20 }, pop: 3, hp: 40, dmg: 1, speed: .7, see: 1, about: 'Found an outpost far from home.' }
};
const LEVELS = { calm: { name: 'Calm', foe: .5, storm: .6, start: 1.4 }, standard: { name: 'Standard', foe: .8, storm: .9, start: 1.1 }, harsh: { name: 'Harsh', foe: 1.15, storm: 1.3, start: .95 } };
const GOALS = [
  { text: 'Build 2 spore farms', hint: 'Pick Spore farm below, then a teal tile near Landfall.', of: 2, n: S => count(S, 'farm'), give: { wood: 20 } },
  { text: 'Build a spirewood camp', hint: 'Forest tiles only. Timber builds nearly everything.', of: 1, n: S => count(S, 'logger'), give: { wood: 20 } },
  { text: 'Open a mine', hint: 'Use mountains or an ore vein.', of: 1, n: S => count(S, 'mine'), give: { ore: 15 } },
  { text: 'Raise a watchfire', hint: 'Stalkers hunt after dark and burn in sunlight.', of: 1, n: S => count(S, 'watchfire'), give: { wood: 25 } },
  { text: 'Reach 12 colonists', hint: 'People arrive when there is spare food and housing.', of: 12, n: S => S.pop, give: { food: 25 } },
  { text: 'Learn 2 technologies', hint: 'Field labs earn knowledge. Spend it under Research.', of: 2, n: S => S.tech.length, give: { ore: 30 } },
  { text: 'Recover 3 relics', hint: 'Send scouts to ancient ruins. Skiffs let them cross water.', of: 3, n: S => S.relics, give: { crystal: 20 } },
  { text: 'Found an outpost', hint: 'Train settlers, walk them to new ground, then settle.', of: 1, n: S => count(S, 'outpost'), give: { wood: 60, ore: 40 } },
  { text: 'Learn the Worldheart', hint: 'Needs vent plants, storm pylons and 3 relics.', of: 1, n: S => +S.tech.includes('heart'), give: { crystal: 25 } },
  { text: 'Build and charge the Worldheart', hint: 'Every nest will come. Stock power and turrets first.', of: 100, n: S => Math.floor(S.charge), give: {} }];
const EVENTS = [
  { id: 'pod', title: 'A second capsule', text: 'A capsule from your ship has been drifting for weeks. It can land here, but the people inside are weak and hungry.', a: ['Bring them down', 'Gain 4 colonists, lose 25 food', S => { S.pop += 4; take(S, 'food', 25); }], b: ['Salvage it empty', 'Gain 40 ore', S => gain(S, 'ore', 40)] },
  { id: 'fever', title: 'Spore fever', text: 'Red dust has got into the air filters and people are falling ill. The lab thinks crystal salts could treat it.', a: ['Quarantine the sick', 'Lose 2 colonists', S => { S.pop = Math.max(1, S.pop - 2); }], b: ['Burn the stores', 'Lose 45 food and 20 timber', S => { take(S, 'food', 45); take(S, 'wood', 20); }] },
  { id: 'hum', title: 'The hum', text: 'Every night the ground hums in the same key. Listening closely might teach you something, or wake something.', a: ['Listen', 'Gain 30 knowledge, a raid tonight', S => { gain(S, 'know', 30); S.angry = 14; }], b: ['Drown it out', 'Lose 20 power', S => take(S, 'power', 20)] },
  { id: 'herd', title: 'Glass deer', text: 'A herd of translucent grazers is crossing your fields. They show no fear of people.', a: ['Hunt', 'Gain 60 food', S => gain(S, 'food', 60)], b: ['Follow them', 'Gain 20 knowledge and a wide view of the land', (S, W) => { gain(S, 'know', 20); reveal(W, S, S.home, 7); }] },
  { id: 'cold', title: 'Pressure drop', text: 'Barometers are falling faster than you have ever seen. Two days of bitter cold are coming.', a: ['Stockpile fuel', 'Spend 30 food, gain 50 timber', S => { S.cold = 48; take(S, 'food', 30); gain(S, 'wood', 50); }], b: ['Huddle and wait', 'Face the cold as you are', S => { S.cold = 48; }] },
  { id: 'bloom', title: 'Crimson bloom', text: 'The meadows have flowered overnight. The pollen is rich, and it draws stalkers from a long way off.', a: ['Harvest everything', 'Gain 50 food and 15 crystal, a raid tonight', S => { gain(S, 'food', 50); gain(S, 'crystal', 15); S.angry = 14; }], b: ['Leave it alone', 'Nothing happens', () => {}] }];

const count = (S, t) => S.b.filter(b => b.type === t && b.prog >= 1).length;
const has = (S, t) => S.tech.includes(t);
const cap = (S, k) => k === 'power' ? 60 + 40 * count(S, 'depot') : k === 'know' ? 999 : 250 + 150 * count(S, 'depot');
const gain = (S, k, v) => { S.res[k] = Math.max(S.res[k], Math.min(cap(S, k), S.res[k] + v)); };
const gift = (S, k, v) => { const o = S.res[k]; gain(S, k, v); S.gifts[k] = (S.gifts[k] || 0) + S.res[k] - o; }; // one-off income, kept out of the daily rates
const take = (S, k, v) => { S.res[k] = Math.max(0, S.res[k] - v); };
const canPay = (S, c) => Object.keys(c).every(k => S.res[k] >= c[k]);
const pay = (S, c) => { for (const k in c) S.res[k] -= c[k]; };
const say = (S, text, tile, kind) => { S.log.push({ t: S.t, text, tile, kind }); if (S.log.length > 40) S.log.shift(); S.fx.push({ k: 'log', text, tile, kind }); };
const housing = S => S.b.reduce((n, b) => n + (b.prog >= 1 ? BUILD[b.type].house || 0 : 0), 0);
const at = (S, i) => S.b.find(b => b.tile === i);
const isWater = (W, i) => W.biome[i] < 2;

function sunDir(S) {
  const a = 2 * Math.PI * S.t / 24 + S.phase, d = TILT * season(S.day0 + S.t / 24);
  return [Math.cos(a) * Math.cos(d), Math.sin(d), Math.sin(a) * Math.cos(d)];
}
const dayOf = S => S.day0 + S.t / 24;
const temp = (W, S, i) => meanTemp(W, i, dayOf(S)) + 8 * dot(W.pos[i], S.sun) - (S.cold > 0 ? 14 : 0);

function newGame(W, site, level) {
  const L = LEVELS[level], north = W.pos[site][1] >= 0;
  const S = {
    v: 1, seed: W.seed, level, t: 0, day0: north ? 0 : YEAR / 2, phase: 0, rng: W.seed ^ (site * 7919), home: site,
    res: { food: 60 * L.start, wood: 110 * L.start, ore: 30 * L.start, crystal: 0, power: 25, know: 0 }, rate: { food: 0, wood: 0, ore: 0, crystal: 0, power: 0, know: 0 },
    pop: 6, grow: 0, starve: 0, freeze: 0, coldShare: 0, tech: [], relics: 0, charge: 0, cold: 0, angry: 0, goal: 0,
    b: [], units: [], foes: [], storms: [], nests: W.nests.map(i => ({ tile: i, hp: 130, max: 130, wait: 0 })), dep: {}, seen: [], uid: 1,
    nextStorm: 24 * 5, nextEvent: 24 * 4.5, lastEvent: '', event: null, over: null, won: false, night: false, log: [], fx: [], stats: { killed: 0, lost: 0, peak: 6 }
  };
  S.phase = Math.atan2(W.pos[site][2], W.pos[site][0]) - .9; // land in the morning
  hydrate(W, S);
  const clear = disc(W, site, 4); S.nests = S.nests.filter(n => !clear.includes(n.tile));
  for (const n of W.nests) if (clear.includes(n)) S.dep[n] = null;
  if (S.dep[site] === undefined && W.dep[site]) S.dep[site] = null;
  // whatever the site, there is ore and crystal in walking distance
  if (!disc(W, site, 2).some(j => W.dep[j] === 'ore' || W.biome[j] === MOUNT)) { const c = disc(W, site, 2).find(j => j !== site && !isWater(W, j) && !W.dep[j]); if (c !== undefined) S.dep[c] = 'ore'; }
  if (!disc(W, site, 3).some(j => W.dep[j] === 'crystal')) { const c = disc(W, site, 3).reverse().find(j => !isWater(W, j) && !deposit(W, S, j) && W.biome[j] !== MOUNT); if (c !== undefined) S.dep[c] = 'crystal'; }
  S.b.push({ id: S.uid++, type: 'core', tile: site, hp: BUILD.core.hp, prog: 1, w: 0, on: true, hit: 0 });
  reveal(W, S, site, 5); refresh(W, S);
  const near = W.nb[site].find(j => !isWater(W, j)) ?? site;
  spawnUnit(S, 'scout', near);
  return S;
}
function hydrate(W, S) { // things derived from the save rather than stored in it
  S.fx = []; S.vis = new Uint8Array(W.n); for (const i of S.seen) S.vis[i] = 1;
  S.sun = sunDir(S); refresh(W, S);
}
const deposit = (W, S, i) => S.dep[i] !== undefined ? S.dep[i] : W.dep[i];
function pack(S) { const o = Object.assign({}, S); for (const k of ['gifts', 'fx', 'vis', 'sun', 'land', 'field']) delete o[k]; return JSON.parse(JSON.stringify(o)); }

function unpack(o) { // rebuild a save field by field, so a damaged or hand-edited one cannot do harm. null if unusable
  try {
    if (!o || o.v !== 1 || !LEVELS[o.level]) return null; const n = grid().n;
    const num = (x, d = 0, a = -1e9, b = 1e9) => typeof x === 'number' && isFinite(x) ? clamp(x, a, b) : d;
    const tile = x => { if (!Number.isInteger(x) || x < 0 || x >= n) throw 0; return x; }, own = (t, k) => { if (typeof k !== 'string' || !Object.prototype.hasOwnProperty.call(t, k)) throw 0; return k; };
    const vec = v => norm([num(v[0]), num(v[1]), num(v[2])]), arr = (x, m) => Array.isArray(x) ? x.slice(0, m) : [], id = x => Math.floor(num(x, 0, 0)), nums = (src, keys, d = 0) => Object.fromEntries(keys.map(k => [k, num(src && src[k], d)]));
    const S = { v: 1, seed: id(o.seed), level: o.level, home: tile(o.home), rng: num(o.rng) | 0, res: nums(o.res, Object.keys(RES)), rate: nums(o.rate, Object.keys(RES)), stats: nums(o.stats, ['killed', 'lost', 'peak']), dep: {}, log: [], over: null, won: !!o.won, night: !!o.night };
    for (const k of ['t', 'day0', 'phase', 'grow', 'starve', 'freeze', 'coldShare', 'cold', 'angry', 'nextStorm', 'nextEvent', 'homeless', 'charge']) S[k] = num(o[k]);
    for (const k of ['pop', 'relics', 'goal', 'uid']) S[k] = id(o[k]); S.goal = Math.min(S.goal, GOALS.length - 1); S.pop = Math.min(S.pop, 9999);
    const ev = x => EVENTS.some(e => e.id === x) ? x : null; S.event = ev(o.event); S.lastEvent = ev(o.lastEvent) || '';
    S.tech = [...new Set(arr(o.tech, 50).map(k => own(TECH, k)))]; S.seen = [...new Set(arr(o.seen, n).map(tile))];
    for (const k in o.dep || {}) S.dep[tile(+k)] = o.dep[k] === null ? null : own(DEPOSITS, o.dep[k]);
    S.b = arr(o.b, 600).map(b => ({ id: id(b.id), type: own(BUILD, b.type), tile: tile(b.tile), hp: num(b.hp, 1), prog: num(b.prog, 1, 0, 1), w: id(b.w), on: !!b.on, live: !!b.live, hit: num(b.hit) }));
    S.units = arr(o.units, 40).map(u => ({ id: id(u.id), type: own(UNITS, u.type), tile: tile(u.tile), hp: num(u.hp, 1), max: num(u.max, 1, 1), path: arr(u.path, n).map(tile), prog: num(u.prog, 0, 0, 1), auto: !!u.auto, dig: num(u.dig) }));
    S.foes = arr(o.foes, 200).map(f => ({ id: id(f.id), tile: tile(f.tile), hp: num(f.hp, 1), max: num(f.max, 1, 1), prog: num(f.prog, 0, -20, 1), to: f.to == null ? undefined : tile(f.to) }));
    S.nests = arr(o.nests, 100).map(x => ({ tile: tile(x.tile), hp: num(x.hp, 1), max: num(x.max, 1, 1), wait: 0 }));
    S.storms = arr(o.storms, 20).map(s => ({ id: id(s.id), pos: vec(s.pos), axis: vec(s.axis), life: num(s.life), r: num(s.r, .15, .02, .4), told: !!s.told }));
    return S.b.some(b => b.type === 'core') && S.pop > 0 ? S : null;
  } catch (e) { return null; }
}

function reveal(W, S, i, r) { let any = false; for (const j of disc(W, i, r)) if (!S.vis[j]) { S.vis[j] = 1; S.seen.push(j); any = true; } if (any) S.fx.push({ k: 'reveal' }); return any; }
function refresh(W, S) { // territory, and the stalkers' map to the nearest building
  const land = S.land = new Uint8Array(W.n), wide = has(S, 'border') ? 1 : 0;
  for (const b of S.b) if (b.type === 'core' || b.type === 'outpost') for (const j of disc(W, b.tile, (b.type === 'core' ? 3 : 2) + wide)) land[j] = 1;
  for (let i = 0; i < W.n; i++) if (land[i] && !S.vis[i]) { S.vis[i] = 1; S.seen.push(i); }
  const f = S.field = new Float32Array(W.n).fill(1e9), q = [];
  for (const b of S.b) { f[b.tile] = 0; q.push(b.tile); }
  for (let k = 0; k < q.length; k++) for (const j of W.nb[q[k]]) { const d = f[q[k]] + BIOMES[W.biome[j]].cost; if (!isWater(W, j) && d < f[j] - .01) { f[j] = d; q.push(j); } }
  S.fx.push({ k: 'land' });
}

function yieldAt(W, S, type, i) { // how much a building produces here, per day, fully staffed
  const B = BUILD[type], o = {}, b = W.biome[i], d = deposit(W, S, i), m = has(S, 'tools') ? 1.4 : 1;
  if (type === 'farm') o.food = B.out.food * ({ [MEADOW]: 1, [FOREST]: .6, [ASH]: .9, [SAND]: .4, [TUNDRA]: .5 }[b] || 0) * clamp((meanTemp(W, i, dayOf(S)) + 4) / 15, 0, 1.15);
  else if (type === 'mine') o.ore = B.out.ore * (d === 'ore' ? 1.5 : 1) * m;
  else if (type === 'logger') o.wood = B.out.wood * m;
  else if (type === 'drill') o.crystal = B.out.crystal * m;
  else if (type === 'solar') o.power = 11 * Math.sqrt(1 - W.pos[i][1] ** 2) + 1;
  else if (type === 'geo') o.power = 16;
  else Object.assign(o, B.out || {});
  return o;
}
function siteError(W, S, type, i) { // why this building cannot stand here, or null
  const B = BUILD[type], b = W.biome[i], d = deposit(W, S, i);
  if (!S.land[i]) return 'Outside your territory';
  if (at(S, i)) return 'Already built on';
  if (d === 'nest') return 'A nest is in the way';
  if (B.on) { if (!B.on.includes(b)) return 'Needs ' + B.on.map(x => BIOMES[x].name.toLowerCase()).join(' or '); return null; }
  if (b < 2) return 'Cannot build on water';
  if (type === 'mine') return b === MOUNT || d === 'ore' ? null : 'Needs mountains or an ore vein';
  if (type === 'drill') return d === 'crystal' ? null : 'Needs a crystal outcrop';
  if (type === 'geo') return d === 'vent' ? null : 'Needs a steam vent';
  if (b === MOUNT && type !== 'watchfire' && type !== 'turret' && type !== 'pylon') return 'Too steep';
  if (type === 'farm' && b === ICE) return 'Nothing grows on ice';
  return null;
}
function buildError(W, S, type, i) {
  const B = BUILD[type];
  if (B.tech && !has(S, B.tech)) return 'Research ' + TECH[B.tech].name + ' first';
  if (type === 'heart' && S.b.some(b => b.type === 'heart')) return 'Only one Worldheart can stand';
  if (!canPay(S, B.cost)) return 'Not enough ' + Object.keys(B.cost).filter(k => S.res[k] < B.cost[k]).map(k => RES[k]).join(' or ');
  return i === undefined ? null : siteError(W, S, type, i);
}
const RES = { food: 'food', wood: 'timber', ore: 'ore', crystal: 'crystal', power: 'power', know: 'knowledge' };

const act = {
  build(W, S, type, i) { const e = buildError(W, S, type, i); if (e) return e; pay(S, BUILD[type].cost); S.b.push({ id: S.uid++, type, tile: i, hp: BUILD[type].hp, prog: 0, w: 0, on: true, hit: 0 }); refresh(W, S); return null; },
  demolish(W, S, b) { if (b.type === 'core') return 'Landfall cannot be removed'; for (const k in BUILD[b.type].cost) gain(S, k, BUILD[b.type].cost[k] * (b.prog < 1 ? 1 : .5)); S.b.splice(S.b.indexOf(b), 1); if (b.type === 'heart') S.charge = 0; refresh(W, S); return null; },
  train(W, S, type) {
    const U = UNITS[type]; if (!canPay(S, U.cost)) return 'Not enough ' + Object.keys(U.cost).filter(k => S.res[k] < U.cost[k]).map(k => RES[k]).join(' or ');
    if (S.pop - U.pop < 2) return 'Too few colonists to spare'; if (S.units.length >= 12) return 'Twelve crews is the limit';
    pay(S, U.cost); S.pop -= U.pop; return spawnUnit(S, type, W.nb[S.home].find(j => !isWater(W, j) && !S.units.some(u => u.tile === j)) ?? S.home), null;
  },
  research(W, S, id) { const e = techError(S, id); if (e) return e; S.res.know -= TECH[id].cost; S.tech.push(id); if (id === 'border') refresh(W, S); say(S, TECH[id].name + ' learned', S.home, 'good'); return null; },
  move(W, S, u, to) { const p = path(W, S, u.tile, to); if (!p) return has(S, 'boats') ? 'No way to get there' : 'No land route. Skiffs would help'; u.path = p; u.auto = false; return null; },
  settle(W, S, u) {
    if (isWater(W, u.tile) || W.biome[u.tile] === MOUNT) return 'Settle on open land'; if (at(S, u.tile)) return 'Already built on'; if (deposit(W, S, u.tile) === 'nest') return 'A nest is in the way';
    if (S.b.some(b => (b.type === 'core' || b.type === 'outpost') && disc(W, b.tile, 4).includes(u.tile))) return 'Too close to another settlement';
    S.units.splice(S.units.indexOf(u), 1); S.pop += 3; S.b.push({ id: S.uid++, type: 'outpost', tile: u.tile, hp: BUILD.outpost.hp, prog: 1, w: 0, on: true, hit: 0 });
    reveal(W, S, u.tile, 3); refresh(W, S); say(S, 'Outpost founded', u.tile, 'good'); return null;
  },
  choose(W, S, k) { const e = EVENTS.find(x => x.id === S.event); S.event = null; if (e) e[k][2](S, W); }
};
function techError(S, id) {
  const T = TECH[id]; if (has(S, id)) return 'Already learned';
  const m = T.req.filter(r => !has(S, r)); if (m.length) return 'Needs ' + m.map(r => TECH[r].name).join(' and ');
  if (T.relics && S.relics < T.relics) return `Needs ${T.relics} relics, you have ${S.relics}`;
  return S.res.know < T.cost ? `Needs ${T.cost} knowledge` : null;
}
function spawnUnit(S, type, tile) { const hp = UNITS[type].hp * (type === 'warden' && has(S, 'suits') ? 1.6 : 1); const u = { id: S.uid++, type, tile, hp, max: hp, path: [], prog: 0, auto: false, dig: 0 }; S.units.push(u); return u; }

function flood(W, S, from) { // cheapest routes over ground a crew can cross
  const d = new Float32Array(W.n).fill(1e9), prev = new Int32Array(W.n).fill(-1), q = [from], boats = has(S, 'boats'); d[from] = 0;
  for (let k = 0; k < q.length; k++) for (const j of W.nb[q[k]]) { if (isWater(W, j) && !boats) continue; const c = d[q[k]] + BIOMES[W.biome[j]].cost; if (c < d[j] - .01) { d[j] = c; prev[j] = q[k]; q.push(j); } }
  return { d, prev };
}
function trace(prev, from, to) { const p = []; for (let i = to; i !== from; i = prev[i]) { if (i < 0) return null; p.push(i); } return p.reverse(); }
const path = (W, S, a, b) => a === b ? [] : trace(flood(W, S, a).prev, a, b);

function autoTarget(W, S, u) { // nearest known ruin or pod, else the nearest edge of the known world
  const { d, prev } = flood(W, S, u.tile); let best = -1, bd = 1e8;
  for (let i = 0; i < W.n; i++) {
    if (d[i] > 1e8 || i === u.tile || S.units.some(v => v !== u && v.path.length && v.path[v.path.length - 1] === i)) continue;
    const x = deposit(W, S, i); let c = 1e9;
    if (S.vis[i] && (x === 'ruin' || x === 'pod')) c = d[i] - 8;
    else if (!S.vis[i] && W.nb[i].some(j => S.vis[j])) c = d[i] + (S.nests.some(n => S.vis[n.tile] && dot(W.pos[n.tile], W.pos[i]) > .975) ? 12 : 0);
    if (c < bd) { bd = c; best = i; }
  }
  return best < 0 ? null : trace(prev, u.tile, best);
}

// ---------- one slice of time (dt in hours) ----------
function step(W, S, dt) {
  if (S.over || S.event) return;
  const L = LEVELS[S.level], before = Object.assign({}, S.res); S.gifts = {}; S.t += dt; S.sun = sunDir(S);
  const day = S.t / 24; S.cold = Math.max(0, S.cold - dt); S.angry = Math.max(0, S.angry - dt);

  // storms
  for (const s of S.storms) { s.pos = norm(rotate(s.pos, s.axis, .018 * dt)); s.life -= dt; }
  S.storms = S.storms.filter(s => s.life > 0);
  if (S.t > S.nextStorm) {
    S.nextStorm = S.t + (70 + rand(S) * 80) / L.storm;
    const home = W.pos[S.home], side = norm(cross(home, [rand(S) - .5, rand(S) - .5, rand(S) - .5])); // passes near home
    const miss = norm(rotate(home, norm(cross(side, home)), (rand(S) - .5) * .5)), start = norm(rotate(miss, side, -.75));
    S.storms.push({ id: S.uid++, pos: start, axis: side, life: 95, r: .15 + rand(S) * .05, told: false });
    say(S, 'A storm is forming over the horizon', S.home, 'warn');
  }
  const inStorm = i => S.storms.some(s => dot(s.pos, W.pos[i]) > Math.cos(s.r));

  // staffing: food first, then the rest in the order built
  let hands = Math.floor(S.pop);
  const crewed = S.b.filter(b => BUILD[b.type].crew), rank = { farm: 0, kelp: 0, dome: 0, logger: 1, mine: 2, drill: 3, lab: 4 };
  crewed.sort((a, b) => rank[a.type] - rank[b.type] || a.id - b.id);
  for (const b of crewed) { b.w = b.prog >= 1 && b.on ? Math.min(BUILD[b.type].crew, hands) : 0; hands -= b.w; }
  S.idle = hands;

  // heat comes first, then everything else that wants power
  let gen = 0, need = 0, room = 0;
  for (const b of S.b) {
    if (b.prog < 1) continue;
    if (b.type === 'solar' && !inStorm(b.tile)) gen += 36 * Math.max(0, dot(W.pos[b.tile], S.sun)) / 24 * dt;
    if (b.type === 'geo') gen += 16 / 24 * dt;
    if (BUILD[b.type].house) { need += BUILD[b.type].house * Math.max(0, 11 - temp(W, S, b.tile)); room += BUILD[b.type].house; }
  }
  gain(S, 'power', gen);
  need = room ? need / room * S.pop * .055 * (has(S, 'insul') ? .55 : 1) / 24 * dt : 0; S.heatNeed = need / dt * 24;
  let left = need; const p = Math.min(S.res.power, left); S.res.power -= p; left -= p;
  const w = Math.min(S.res.wood, left); S.res.wood -= w; left -= w; S.burning = w > 0;
  S.coldShare = need > 0 ? left / need : 0;

  const pylons = [];
  for (const b of S.b) {
    const B = BUILD[b.type]; b.hit = Math.max(0, b.hit - dt);
    if (b.prog < 1) { b.prog = Math.min(1, b.prog + dt / B.hours); if (b.prog >= 1) { S.fx.push({ k: 'done', tile: b.tile }); if (b.type === 'heart') say(S, 'The Worldheart is standing. It needs 40 power a day', b.tile, 'good'); } continue; }
    b.live = b.on;
    if (B.use) { const u = B.use / 24 * dt; if (!b.on || (B.crew && !b.w) || S.res.power < u) b.live = false; else S.res.power -= u; }
    if (b.type === 'pylon' && b.live) pylons.push(b.tile);
    if (B.crew && b.live) { const y = yieldAt(W, S, b.type, b.tile); for (const k in y) gain(S, k, y[k] * b.w / B.crew / 24 * dt); }
    if (b.type === 'heart' && b.on) { const u = 40 / 24 * dt; if (S.res.power >= u) { S.res.power -= u; S.charge = Math.min(100, S.charge + dt * 100 / 96); b.live = true; } else b.live = false; }
    if (!b.hit) b.hp = Math.min(B.hp, b.hp + 1.5 * dt);
  }
  for (const b of S.b.slice()) if (inStorm(b.tile) && !pylons.some(q => disc(W, q, 3).includes(b.tile))) hurt(W, S, b, 2.2 * L.storm * dt, 'the storm');
  for (const s of S.storms) if (!s.told && S.b.some(b => dot(s.pos, W.pos[b.tile]) > Math.cos(s.r + .05))) { s.told = true; say(S, 'A storm is hitting the colony', S.home, 'bad'); }

  // people
  take(S, 'food', S.pop / 24 * dt);
  if (S.res.food <= 0) { S.starve += dt; if (S.starve > 9) { S.starve = 0; die(S, 'starved'); } } else S.starve = Math.max(0, S.starve - dt);
  if (S.coldShare > .3) { S.freeze += dt * S.coldShare; if (S.freeze > 10) { S.freeze = 0; die(S, 'froze'); } } else S.freeze = Math.max(0, S.freeze - dt);
  if (S.res.food > S.pop * 2 && S.pop < housing(S) && S.coldShare < .1) { S.grow += dt * (1 + S.pop / 14); if (S.grow > 17) { S.grow = 0; S.pop++; S.stats.peak = Math.max(S.stats.peak, S.pop); } }
  if (S.pop > housing(S) + 3) { S.homeless = (S.homeless || 0) + dt; if (S.homeless > 30) { S.homeless = 0; S.pop--; say(S, 'A colonist without shelter was lost', S.home, 'bad'); } }

  // crews
  for (const u of S.units.slice()) {
    const U = UNITS[u.type], foe = S.foes.find(f => f.tile === u.tile || W.nb[u.tile].includes(f.tile)), nest = S.nests.find(n => n.tile === u.tile || W.nb[u.tile].includes(n.tile));
    const dmg = U.dmg * (u.type === 'warden' && has(S, 'suits') ? 2 : 1); let busy = false;
    if (foe) { foe.hp -= dmg * dt; busy = u.type === 'warden'; S.fx.push({ k: 'hit', tile: foe.tile }); }
    else if (nest && u.type === 'warden') {
      nest.hp -= dmg * dt; busy = true; S.fx.push({ k: 'hit', tile: nest.tile });
      if (nest.hp <= 0) { S.nests.splice(S.nests.indexOf(nest), 1); S.dep[nest.tile] = null; gift(S, 'crystal', 25); gift(S, 'know', 15); say(S, 'Nest destroyed: 25 crystal, 15 knowledge', nest.tile, 'good'); S.fx.push({ k: 'reveal' }); }
    }
    const x = deposit(W, S, u.tile);
    if (x === 'pod') { S.dep[u.tile] = null; const g = [['wood', 60], ['ore', 45], ['food', 60], ['crystal', 12]][Math.floor(rand(S) * 4)]; gift(S, g[0], g[1]); say(S, `Supply pod opened: ${g[1]} ${RES[g[0]]}`, u.tile, 'good'); S.fx.push({ k: 'reveal' }); }
    if (x === 'ruin' && !u.path.length || x === 'ruin' && u.dig > 0) { u.dig += dt; busy = true; if (u.dig > 8) { u.dig = 0; S.dep[u.tile] = null; S.relics++; gift(S, 'know', 20); say(S, `Relic recovered (${S.relics}): 20 knowledge`, u.tile, 'good'); S.fx.push({ k: 'reveal' }); } } else if (x !== 'ruin') u.dig = 0;
    if (u.auto && !u.path.length && !busy) { const q = autoTarget(W, S, u); if (q && q.length) u.path = q; else { u.auto = false; say(S, 'A scout has nowhere left to explore on foot', u.tile, 'warn'); } }
    if (u.path.length && !busy) {
      u.prog += dt * U.speed * (has(S, 'scouts') ? 1.5 : 1) / BIOMES[W.biome[u.path[0]]].cost;
      while (u.prog >= 1 && u.path.length) { u.prog -= 1; u.tile = u.path.shift(); reveal(W, S, u.tile, U.see + (has(S, 'scouts') ? 1 : 0)); if (deposit(W, S, u.tile) === 'ruin' && u.auto) u.path = []; }
      if (!u.path.length) u.prog = 0;
    }
    if (!foe && S.land[u.tile]) u.hp = Math.min(u.max, u.hp + 2 * dt);
  }

  // stalkers: they leave their nests in the dark and burn in sunlight
  const dark = dot(W.pos[S.home], S.sun) < -.05;
  if (dark && !S.night) { S.night = true; if (day > 2.2 && !S.won) raid(W, S, L, day); } else if (!dark && dot(W.pos[S.home], S.sun) > .05) S.night = false;
  for (const f of S.foes) {
    if (dot(W.pos[f.tile], S.sun) > .08) { f.hp -= 7 * dt; f.burn = true; } else f.burn = false;
    const u = S.units.find(v => v.tile === f.tile || W.nb[f.tile].includes(v.tile));
    const b = u ? null : S.b.find(c => c.tile === f.tile || W.nb[f.tile].includes(c.tile));
    f.bite = !!(u || b);
    if (u) { u.hp -= 4.5 * dt; if (u.hp <= 0) { S.units.splice(S.units.indexOf(u), 1); S.stats.lost += UNITS[u.type].pop; say(S, UNITS[u.type].name + ' lost to stalkers', u.tile, 'bad'); } }
    else if (b) hurt(W, S, b, 3.4 * dt, 'stalkers');
    else {
      if (f.to === undefined || f.to === f.tile) { let m = f.tile; for (const j of W.nb[f.tile]) if (S.field[j] < S.field[m]) m = j; f.to = m; f.prog = 0; }
      if (f.to !== f.tile) { f.prog += dt * 1.15 / BIOMES[W.biome[f.to]].cost; if (f.prog >= 1) { f.tile = f.to; f.prog = 0; f.to = undefined; } }
    }
  }
  for (const b of S.b) {
    const B = BUILD[b.type]; b.fire = false; if (!B.range || b.prog < 1 || !b.on) continue;
    const near = disc(W, b.tile, B.range), f = S.foes.find(x => near.includes(x.tile)); if (!f) continue;
    if (B.burn) { if (S.res.wood < B.burn * dt) continue; S.res.wood -= B.burn * dt; }
    if (B.zap) { if (S.res.power < B.zap * dt) continue; S.res.power -= B.zap * dt; }
    f.hp -= B.dmg * dt; b.fire = true; S.fx.push({ k: 'shot', from: b.tile, to: f.tile, type: b.type });
  }
  const n = S.foes.length; S.foes = S.foes.filter(f => { if (f.hp <= 0) S.fx.push({ k: 'dead', tile: f.tile }); return f.hp > 0; }); S.stats.killed += n - S.foes.length;

  // events, goals, endings
  if (S.t > S.nextEvent) { S.nextEvent = S.t + 24 * (5 + rand(S) * 3); const o = EVENTS.filter(e => e.id !== S.lastEvent); S.event = S.lastEvent = o[Math.floor(rand(S) * o.length)].id; }
  const g = GOALS[S.goal]; if (g && S.goal < GOALS.length - 1 && g.n(S) >= g.of) { for (const k in g.give) gift(S, k, g.give[k]); S.goal++; const got = Object.keys(g.give).map(k => `${g.give[k]} ${RES[k]}`).join(', '); say(S, `Goal met: ${got}`, S.home, 'good'); }
  if (S.charge >= 100 && !S.won) { S.won = true; S.over = 'won'; S.foes = []; }
  if (S.pop < 1) S.over = 'empty';
  if (!S.b.some(b => b.type === 'core')) S.over = 'fallen';
  const k = 1 - Math.exp(-dt / 5); for (const r in S.rate) S.rate[r] += ((S.res[r] - before[r] - (S.gifts[r] || 0)) / dt * 24 - S.rate[r]) * k;
}
function die(S, how) { S.pop--; S.stats.lost++; say(S, `A colonist ${how}`, S.home, 'bad'); }
function hurt(W, S, b, d, by) {
  if (!b.hit && by === 'stalkers') say(S, `Stalkers are attacking the ${BUILD[b.type].name.toLowerCase()}`, b.tile, 'bad');
  b.hp -= d; b.hit = 4;
  if (b.hp <= 0) { const i = S.b.indexOf(b); if (i < 0) return; S.b.splice(i, 1); if (b.type === 'heart') S.charge = 0; say(S, `${BUILD[b.type].name} destroyed by ${by}`, b.tile, 'bad'); S.fx.push({ k: 'boom', tile: b.tile }); refresh(W, S); }
}
function raid(W, S, L, day) {
  const heart = S.b.some(b => b.type === 'heart' && b.prog >= 1), near = S.nests.filter(n => S.field[n.tile] < (heart ? 60 : 13)).sort((a, b) => S.field[a.tile] - S.field[b.tile]);
  let total = Math.round((1 + day / 7) * L.foe * (heart ? 1.8 : 1) * (S.angry > 0 ? 1.8 : 1)); total = Math.min(total, 26);
  if (!total) return; const spots = near.slice(0, 4).map(n => n.tile);
  if (!spots.length || spots.every(i => S.field[i] > 9)) { // none close: a pack comes in from the wilds
    const wild = []; for (let i = 0; i < W.n; i++) if (S.field[i] > 5 && S.field[i] < 8) wild.push(i); if (wild.length) { spots.length = 0; spots.push(wild[Math.floor(rand(S) * wild.length)]); } total = Math.ceil(total * .7); }
  if (!spots.length) return; const hp = 20 + day * .8;
  for (let k = 0; k < total; k++) S.foes.push({ id: S.uid++, tile: spots[k % spots.length], hp, max: hp, prog: -k * .22, to: undefined });
  for (const f of S.foes) if (f.prog < 0) { f.to = f.tile; let m = f.tile; for (const j of W.nb[f.tile]) if (S.field[j] < S.field[m]) m = j; f.to = m; }
  say(S, total === 1 ? 'Nightfall. A stalker is coming' : `Nightfall. ${total} stalkers are coming`, spots[0], 'warn');
}

const Sim = { makeWorld, newGame, hydrate, pack, unpack, step, act, siteReport, siteError, buildError, techError, yieldAt, deposit, temp, meanTemp, disc, housing, cap, count, has, at, isWater, sunDir, season, dayOf, canPay, dot, cross, norm, rotate, clamp, BUILD, TECH, UNITS, LEVELS, GOALS, EVENTS, BIOMES, DEPOSITS, RES, YEAR };
if (typeof module !== 'undefined') module.exports = Sim; else root.Sim = Sim;
})(typeof self !== 'undefined' ? self : this);
