/* Rendering, input and interface. The rules live in sim.js. */
{
const $ = id => document.getElementById(id), T = window.THREE, { act, BUILD, TECH, UNITS, LEVELS, GOALS, EVENTS, BIOMES, DEPOSITS, RES, YEAR } = Sim;
const R = 10, SIZE = .36, KEY = 'red-meridian-v1', calm = matchMedia('(prefers-reduced-motion: reduce)').matches, coarse = matchMedia('(pointer: coarse)').matches;
let W, S = null, site = 0, level = 'standard', speed = 1, paused = false, place = null, sel = null, hover = -1, modal = null, thumbs = {};

// ---------- scene ----------
let gl;
try { gl = new T.WebGLRenderer({ canvas: $('view'), antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { $('loading').textContent = 'This game needs WebGL, which this browser has turned off or cannot run.'; throw e; }
gl.outputEncoding = T.sRGBEncoding; gl.shadowMap.enabled = !coarse; gl.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(40, 1, .1, 400), bg = new T.Color('#1d0a19').convertSRGBToLinear();
const V = a => new T.Vector3(a[0], a[1], a[2]), Y = new T.Vector3(0, 1, 0), lin = h => new T.Color(h).convertSRGBToLinear();
const sun = new T.DirectionalLight('#fff0dc', 1.25), sky = new T.AmbientLight('#8f7fb8', .5), lamp = new T.DirectionalLight('#93a6ff', .22);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; Object.assign(sun.shadow.camera, { near: 1, far: 50 });
scene.add(sun, sun.target, sky, lamp, lamp.target);

function glowTexture(stops) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); stops.forEach(([o, s]) => g.addColorStop(o, s)); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); }
const soft = glowTexture([[0, 'rgba(255,255,255,1)'], [.25, 'rgba(255,255,255,.45)'], [1, 'rgba(255,255,255,0)']]);
const star = new T.Sprite(new T.SpriteMaterial({ map: glowTexture([[0, '#fff'], [.12, '#fff3d8'], [.2, 'rgba(255,190,140,.5)'], [1, 'rgba(255,120,120,0)']]), blending: T.AdditiveBlending, depthWrite: false, transparent: true })); star.scale.setScalar(46); scene.add(star);
{ const p = [], c = []; for (let i = 0; i < 1800; i++) { const u = Math.random() * 2 - 1, a = Math.random() * 6.283, s = Math.sqrt(1 - u * u), b = .25 + Math.random() ** 3 * .75; p.push(s * Math.cos(a) * 200, u * 200, s * Math.sin(a) * 200); c.push(b, b * .9, b * .95); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); scene.add(new T.Points(g, new T.PointsMaterial({ size: 1.8, sizeAttenuation: false, vertexColors: true }))); }
const moons = [[1.1, 27, .11, '#d9b7c4'], [.55, 36, .06, '#9fd0cf']].map(([r, d, w, c]) => { const m = new T.Mesh(new T.IcosahedronGeometry(r, 2), new T.MeshLambertMaterial({ color: lin(c), flatShading: true })); m.userData = { d, w }; scene.add(m); return m; });
const air = new T.Mesh(new T.SphereGeometry(R * 1.13, 64, 40), new T.ShaderMaterial({
  side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { sun: { value: new T.Vector3(1, 0, 0) } },
  vertexShader: 'varying vec3 n;varying vec3 v;void main(){vec4 w=modelMatrix*vec4(position,1.);n=normalize(position);v=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader: 'uniform vec3 sun;varying vec3 n;varying vec3 v;void main(){float d=dot(normalize(n),sun);float i=pow(clamp(-dot(normalize(n),normalize(v))*2.1,0.,1.),2.2);vec3 c=mix(vec3(.95,.28,.32),vec3(.36,.78,.86),smoothstep(-.05,.45,d));gl_FragColor=vec4(c,i*smoothstep(-.35,.25,d)*.85);}' }));
scene.add(air);
const water = new T.Mesh(new T.SphereGeometry(R, 128, 80), new T.MeshPhongMaterial({ color: lin('#0f8089'), specular: lin('#8a6a60'), shininess: 160, transparent: true, opacity: .74 })); water.receiveShadow = true; scene.add(water);

// ---------- the planet ----------
const COL = ['#0a4655', '#35b9a8', '#dd9c55', '#d1505c', '#8c2c4b', '#9a84b5', '#ecf0f6', '#7a5d69', '#4b3b45'].map(lin), FOG = [lin('#1d4c5c'), lin('#7b5f78')], TXT = ['#0a4655', '#0d6f76'];
let ground, spans, tops, quats, decor = [], pins, borderMesh, fillMesh, ringMesh, selMesh, worldGroup;
const hash = (i, k) => { let x = Math.imul(i + 1, 374761393) ^ Math.imul(k + 7, 668265263); x = Math.imul(x ^ (x >>> 13), 1274126177); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
const topR = i => W.biome[i] < 2 ? R + .005 : R + W.h[i] * 1.15;
const known = i => !S || S.vis[i];
function buildPlanet() {
  if (worldGroup) { scene.remove(worldGroup); worldGroup.traverse(o => { if (o.geometry && o.userData.own) o.geometry.dispose(); }); }
  worldGroup = new T.Group(); scene.add(worldGroup); decor = [];
  const p = []; spans = []; tops = []; quats = [];
  const push = (...v) => { for (const a of v) p.push(a[0], a[1], a[2]); }, mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  for (let i = 0; i < W.n; i++) {
    const c = W.corners[i], r = R + W.h[i] * 1.15, start = p.length / 3, mid = mul(W.pos[i], r), top = c.map(k => mul(mix(k, W.pos[i], .09), r)), edge = c.map(k => mul(k, r - .022)), low = c.map(k => mul(k, R - .4));
    for (let k = 0; k < c.length; k++) { const j = (k + 1) % c.length; push(mid, top[j], top[k]); }
    const wall = p.length / 3;
    for (let k = 0; k < c.length; k++) { const j = (k + 1) % c.length; push(top[k], top[j], edge[j], top[k], edge[j], edge[k], edge[k], edge[j], low[j], edge[k], low[j], low[k]); }
    spans.push([start, wall, p.length / 3]); tops.push(V(W.pos[i]).multiplyScalar(topR(i))); quats.push(new T.Quaternion().setFromUnitVectors(Y, V(W.pos[i])));
  }
  // make sure the first face points outwards, whatever way the corner ring runs
  const a = new T.Vector3(...p.slice(0, 3)), b = new T.Vector3(...p.slice(3, 6)), c = new T.Vector3(...p.slice(6, 9));
  if (b.clone().sub(a).cross(c.clone().sub(a)).dot(a) < 0) for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) { const t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(p.length), 3)); g.computeVertexNormals();
  ground = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true })); ground.userData.own = 1; ground.castShadow = ground.receiveShadow = true; worldGroup.add(ground);
  borderMesh = flat('#fff2f6', .9); fillMesh = flat('#ffffff', .55, true); ringMesh = flat('#ffffff', .95); selMesh = flat('#ffffff', 1);
  // scenery, one instanced mesh per kind
  const want = { tree: [], tuft: [], peak: [], shrub: [], ore: [], crystal: [], vent: [], ruin: [], pod: [], nest: [] };
  for (let i = 0; i < W.n; i++) {
    const b = W.biome[i], bits = (k, n, s, spread) => { for (let j = 0; j < n; j++) { const a = (j + hash(i, j) * .7) / n * 6.283, d = n === 1 ? 0 : spread * (.5 + hash(i, j + 20) * .5); want[k].push([i, Math.cos(a) * d, Math.sin(a) * d, s * (.75 + hash(i, j + 40) * .5), hash(i, j + 60) * 6]); } };
    if (b === 4) bits('tree', 6, .9, .68); if (b === 3 && hash(i, 90) < .7) bits('tuft', 4, 1, .6); if (b === 3 && hash(i, 91) < .12) bits('tree', 1, .8, 0); if (b === 7) bits('peak', 1, 1, 0); if (b === 2 && hash(i, 92) < .4) bits('shrub', 2, 1, .5);
    for (const d in DEPOSITS) want[d].push([i, 0, 0, d === 'nest' ? 1.15 : 1, hash(i, 5) * 6, d]);
  }
  for (const k in want) {
    const list = k in DEPOSITS ? null : want[k], max = list ? list.length : 420; if (!max) continue;
    const m = new T.InstancedMesh(Models.solid(k), Models.lit, max); m.userData = { own: 1, k, list }; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; worldGroup.add(m); decor.push(m);
  }
  pins = new T.Group(); worldGroup.add(pins); clouds(); paint(); scenery();
}
function flat(color, opacity, vertex) { const m = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ color: vertex ? '#fff' : lin(color), vertexColors: !!vertex, transparent: true, opacity, side: T.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.userData.own = 1; m.renderOrder = 2; m.frustumCulled = false; worldGroup.add(m); return m; }
function paint() {
  const c = ground.geometry.attributes.color, a = c.array, t = new T.Color();
  for (let i = 0; i < W.n; i++) {
    const b = W.biome[i], k = known(i); t.copy(k ? COL[b] : FOG[b < 2 ? 0 : 1]);
    const j = (.9 + hash(i, 1) * .2) * (b === 3 && k ? 1 - hash(i, 3) * .12 : 1), [s, w, e] = spans[i];
    for (let v = s; v < e; v++) { const f = v < w ? j : j * .72; a[v * 3] = t.r * f; a[v * 3 + 1] = t.g * f; a[v * 3 + 2] = t.b * f; }
  } c.needsUpdate = true;
}
const M4 = new T.Matrix4(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), P = new T.Vector3(), S3 = new T.Vector3();
function scenery() {
  const built = new Set(S ? S.b.map(b => b.tile) : []), dep = i => S ? Sim.deposit(W, S, i) : W.dep[i];
  for (const m of decor) {
    let n = 0; const u = m.userData, put = ([i, x, z, s, r]) => { Q.copy(quats[i]).multiply(Q2.setFromAxisAngle(Y, r)); P.set(x * SIZE, 0, z * SIZE).applyQuaternion(quats[i]).add(tops[i]); m.setMatrixAt(n++, M4.compose(P, Q, S3.setScalar(s * SIZE))); };
    if (u.list) { for (const e of u.list) if (known(e[0]) && !built.has(e[0]) && !(u.k !== 'peak' && ['ruin', 'pod', 'nest', 'vent', 'ore', 'crystal'].includes(dep(e[0])))) put(e); }
    else for (let i = 0; i < W.n && n < 420; i++) if (dep(i) === u.k && known(i) && !built.has(i) && (S || !['ruin', 'pod', 'nest'].includes(u.k))) put([i, W.biome[i] === 7 ? .5 : 0, W.biome[i] === 7 ? .4 : 0, u.k === 'nest' ? 1.15 : 1, hash(i, 5) * 6]);
    m.count = n; m.instanceMatrix.needsUpdate = true;
  }
  while (pins.children.length) pins.remove(pins.children[0]);
  if (!S) pins.add(pin('home', site));
  if (S) for (let i = 0; i < W.n; i++) { const d = dep(i); if (known(i) && (d === 'ruin' || d === 'pod' || d === 'nest') && !built.has(i)) pins.add(pin(d, i)); }
}
// map pins, drawn once each
const pinTex = {};
function pinMat(k) {
  if (pinTex[k]) return pinTex[k];
  const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'), [bgc, draw] = ({
    ruin: ['#ffcf6b', () => { x.fillRect(28, 34, 9, 30); x.fillRect(44, 34, 9, 30); x.fillRect(60, 34, 9, 30); x.fillRect(23, 26, 51, 8); x.fillRect(23, 63, 51, 7); }],
    pod: ['#f4e8ee', () => { x.fillRect(27, 36, 42, 32); x.clearRect; x.fillStyle = '#d92b4b'; x.fillRect(43, 28, 10, 40); x.fillRect(27, 47, 42, 9); }],
    nest: ['#2a0f22', () => { x.fillStyle = '#ff5470'; for (const a of [-20, 0, 20]) { x.beginPath(); x.moveTo(48 + a - 9, 68); x.lineTo(48 + a, 26 + Math.abs(a) * .5); x.lineTo(48 + a + 9, 68); x.fill(); } }],
    scout: ['#7fe6dc', () => { x.beginPath(); x.moveTo(48, 22); x.lineTo(70, 70); x.lineTo(48, 58); x.lineTo(26, 70); x.fill(); }],
    warden: ['#7fe6dc', () => { x.beginPath(); x.moveTo(26, 28); x.lineTo(70, 28); x.lineTo(68, 52); x.lineTo(48, 74); x.lineTo(28, 52); x.fill(); }],
    settler: ['#7fe6dc', () => { x.beginPath(); x.moveTo(48, 24); x.lineTo(74, 48); x.lineTo(66, 48); x.lineTo(66, 70); x.lineTo(30, 70); x.lineTo(30, 48); x.lineTo(22, 48); x.fill(); }],
    home: ['#d92b4b', () => { x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - 1.571, r = i % 2 ? 12 : 27; x.lineTo(48 + Math.cos(a) * r, 49 + Math.sin(a) * r); } x.fill(); }],
    beast: ['#ff3b3b', () => { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(24, 32); x.lineTo(40, 42); x.lineTo(56, 42); x.lineTo(72, 32); x.lineTo(62, 66); x.lineTo(34, 66); x.fill(); }] })[k];
  x.fillStyle = bgc; x.beginPath(); x.arc(48, 48, 44, 0, 7); x.fill(); x.lineWidth = 5; x.strokeStyle = '#2a0f22'; x.stroke(); x.fillStyle = '#2a0f22'; draw();
  return pinTex[k] = new T.SpriteMaterial({ map: new T.CanvasTexture(c), sizeAttenuation: false, transparent: true, depthWrite: false });
}
function pin(k, i) { const s = new T.Sprite(pinMat(k)); s.scale.setScalar(.03); s.center.set(.5, -.35); if (i !== undefined) s.position.copy(tops[i]).addScaledVector(V(W.pos[i]), .25); s.renderOrder = 5; return s; }

// clouds and storms share one puff shape
let cloudMesh, cloudList;
function clouds() {
  cloudList = []; for (let k = 0; k < 34; k++) { const u = hash(k, 200) * 1.7 - .85, a = hash(k, 201) * 6.283, s = Math.sqrt(1 - u * u), n = 4 + Math.floor(hash(k, 202) * 5); for (let j = 0; j < n; j++) cloudList.push([[s * Math.cos(a + j * .055 / s), u + (hash(k, j) - .5) * .05, s * Math.sin(a + j * .055 / s)], .3 + hash(k, j + 9) * .45]); }
  cloudMesh = new T.InstancedMesh(Models.solid('puff'), new T.MeshLambertMaterial({ color: '#fff', transparent: true, opacity: .85, depthWrite: false }), cloudList.length); cloudMesh.userData.own = 1; cloudMesh.frustumCulled = false;
  cloudList.forEach(([v, s], n) => { const d = V(v).normalize(); Q.setFromUnitVectors(Y, d); cloudMesh.setMatrixAt(n, M4.compose(d.multiplyScalar(R + 1.15), Q, S3.set(s * 1.3, s * .42, s))); }); worldGroup.add(cloudMesh);
}
const storms = new Map(), puffGeo = Models.solid('puff');
function stormMesh(s) {
  const g = new T.Group(), n = 64, m = new T.InstancedMesh(puffGeo, new T.MeshLambertMaterial({ color: lin('#6b5a7d'), transparent: true, opacity: .8, depthWrite: false }), n), rad = s.r * R;
  for (let k = 0; k < n; k++) { const f = k / n, a = f * 13 + (k % 3) * 2.09, d = rad * (.16 + f * .9); m.setMatrixAt(k, M4.compose(P.set(Math.cos(a) * d, 1 - d * d / 22, Math.sin(a) * d), Q.set(0, 0, 0, 1), S3.set(.75 - f * .3, .3, .75 - f * .3))); }
  m.frustumCulled = false; const f = new T.Sprite(new T.SpriteMaterial({ map: soft, color: '#cfe8ff', blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 })); f.scale.setScalar(rad * 1.6); f.position.y = .8;
  g.add(m, f); g.userData = { m, f }; worldGroup.add(g); return g;
}

// overlays: a fan or a rim per tile
function shape(mesh, list, rim, colour) {
  const p = [], c = []; for (const i of list) { const h = topR(i) + .02, k = W.corners[i], o = W.pos[i], n = k.length, col = colour && colour(i), at = (v, t) => { p.push((v[0] + (o[0] - v[0]) * t) * h, (v[1] + (o[1] - v[1]) * t) * h, (v[2] + (o[2] - v[2]) * t) * h); if (col) c.push(col.r, col.g, col.b); };
    for (let a = 0; a < n; a++) { const b = (a + 1) % n; if (rim) { at(k[a], .02); at(k[b], .02); at(k[b], rim); at(k[a], .02); at(k[b], rim); at(k[a], rim); } else { at(k[a], .1); at(k[b], .1); at(k[0], 1); } } }
  mesh.geometry.dispose(); mesh.geometry = new T.BufferGeometry(); mesh.geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3)); if (c.length) mesh.geometry.setAttribute('color', new T.Float32BufferAttribute(c, 3)); mesh.visible = p.length > 0;
}
function borders() {
  const p = []; if (S) for (let i = 0; i < W.n; i++) if (S.land[i]) { const n = W.nb[i].length, k = W.corners[i], o = W.pos[i], h = topR(i) + .025; for (let e = 0; e < n; e++) if (!S.land[W.nb[i][e]]) { const a = k[(e + n - 1) % n], b = k[e], at = (v, t) => p.push((v[0] + (o[0] - v[0]) * t) * h, (v[1] + (o[1] - v[1]) * t) * h, (v[2] + (o[2] - v[2]) * t) * h); at(a, .01); at(b, .01); at(b, .1); at(a, .01); at(b, .1); at(a, .1); } }
  borderMesh.geometry.dispose(); borderMesh.geometry = new T.BufferGeometry(); borderMesh.geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3)); borderMesh.visible = p.length > 0;
}
function overlay() {
  if (!S) scenery();
  if (place && S) { const ok = lin('#5ff0dc'), low = lin('#ffd27a'); const list = []; for (let i = 0; i < W.n; i++) if (S.land[i] && !Sim.siteError(W, S, place, i)) list.push(i);
    const best = Math.max(1, ...list.map(worth)); shape(fillMesh, list, 0, i => worth(i) > best * .72 ? ok : low); } else shape(fillMesh, [], 0);
  const t = sel && (sel.k === 'unit' ? null : sel.tile); shape(selMesh, !S ? [site] : t != null ? [t] : [], .16);
}
const worth = i => Object.values(Sim.yieldAt(W, S, place, i))[0] || 1;

// ---------- things that move or get built ----------
const live = new Map(), beams = [], sparks = [];
const barMat = [new T.SpriteMaterial({ color: '#2a0f22', depthTest: true }), new T.SpriteMaterial({ color: lin('#ff4a62') })];
function thing(id, kind, pinned) {
  let g = live.get(id); if (g) return g;
  g = new T.Group(); const m = Models.make(kind); m.scale.setScalar(SIZE * ({ scout: .8, warden: .85, settler: .85, beast: .85 }[kind] || 1)); g.add(m);
  const halo = new T.Sprite(new T.SpriteMaterial({ map: soft, color: kind === 'beast' ? '#ff2040' : ['heart', 'turret', 'pylon', 'drill'].includes(kind) ? '#6fe9e0' : '#ff9d52', blending: T.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false, opacity: 0 })); halo.scale.setScalar(kind === 'heart' ? 2.4 : kind === 'watchfire' ? 1.3 : .9); halo.position.y = .15; g.add(halo);
  const b0 = new T.Sprite(barMat[0]), b1 = new T.Sprite(barMat[1]); b0.scale.set(.44, .06, 1); b1.center.set(0, .5); b0.position.y = b1.position.y = .62; b0.renderOrder = 3; b1.renderOrder = 4; g.add(b0, b1);
  g.userData = { m, halo, b0, b1, kind, born: performance.now(), from: null }; if (pinned) { const s = pin(pinned); s.position.y = .3; g.add(s); g.userData.pin = s; }
  worldGroup.add(g); live.set(id, g); return g;
}
const right = new T.Vector3();
function health(g, f) { const u = g.userData, on = f < .985; u.b0.visible = u.b1.visible = on; if (on) { right.set(1, 0, 0).applyQuaternion(cam.quaternion).applyQuaternion(Q2.copy(g.quaternion).invert()); u.b1.scale.set(.42 * Math.max(.01, f), .04, 1); u.b1.position.set(0, .62, 0).addScaledVector(right, -.21); } }
const A = new T.Vector3(), B = new T.Vector3(), F = new T.Vector3(), X = new T.Vector3();
function glide(g, from, to, t) { // stand on the globe between two tiles, facing the way it is going
  A.copy(tops[from]); if (to !== undefined && to !== from) { B.copy(tops[to]); const r = A.length() + (B.length() - A.length()) * t; A.lerp(B, t).setLength(r + Math.sin(t * Math.PI) * .03); g.userData.face = to; g.userData.at = from; }
  g.position.copy(A); X.copy(A).normalize(); const u = g.userData;
  if (u.face !== undefined) { F.copy(tops[u.face]).sub(tops[u.at]); F.addScaledVector(X, -F.dot(X)).normalize(); B.crossVectors(X, F); M4.makeBasis(B, X, F); g.quaternion.setFromRotationMatrix(M4); } else g.quaternion.setFromUnitVectors(Y, X);
}
function syncThings(now) {
  const seen = new Set(), dark = i => 1 - T.MathUtils.smoothstep(Sim.dot(W.pos[i], S.sun), -.12, .22);
  for (const b of S.b) {
    const id = 'b' + b.id, fresh = !live.has(id), g = thing(id, b.type, b.type === 'core' ? 'home' : null), u = g.userData; seen.add(id);
    if (fresh) { g.position.copy(tops[b.tile]); g.quaternion.copy(quats[b.tile]).multiply(Q2.setFromAxisAngle(Y, Math.floor(hash(b.tile, 8) * 6) * Math.PI / 3)); }
    u.m.scale.y = SIZE * (b.prog < 1 ? .12 + .88 * b.prog : 1 + Math.max(0, .18 * Math.sin(Math.min(1, (now - (u.up || 0)) / 260) * Math.PI)));
    if (b.prog >= 1 && !u.up) u.up = b.prog === 1 && fresh ? 1 : now;
    health(g, b.hp / BUILD[b.type].hp); const n = dark(b.tile), on = b.prog >= 1 && b.on;
    u.halo.material.opacity = on ? n * (b.type === 'watchfire' ? .8 + (calm ? 0 : Math.sin(now * .012 + b.id) * .15) : .5) + (b.type === 'heart' && b.live ? .5 : 0) : 0;
    if (u.m.userData.spin && on && (b.live || b.type === 'mine') && !paused && !calm) u.m.userData.spin.rotation[u.m.userData.axis] = now * .001;
    if (u.pin) u.pin.visible = eye.d > 13;
  }
  for (const v of S.units) { const id = 'u' + v.id, g = thing(id, v.type, v.type); seen.add(id); glide(g, v.tile, v.path[0], v.prog); health(g, v.hp / v.max); g.userData.halo.material.opacity = dark(v.tile) * .4; const on = sel && sel.k === 'unit' && sel.id === v.id; g.userData.pin.scale.setScalar(on ? .042 : .031); }
  for (const f of S.foes) { const id = 'f' + f.id, g = thing(id, 'beast', 'beast'); seen.add(id); glide(g, f.tile, f.to, Math.max(0, f.prog)); g.userData.pin.visible = eye.d > 9; g.userData.pin.scale.setScalar(.024); if (!calm) g.userData.m.position.y = Math.abs(Math.sin(now * .012 + f.id)) * .03; health(g, f.hp / f.max); g.userData.halo.material.opacity = f.burn ? .9 : .35; }
  for (const [id, g] of live) if (!seen.has(id)) { worldGroup.remove(g); g.userData.halo.material.dispose(); live.delete(id); }
  for (const [, g] of live) { X.copy(g.position).normalize(); g.userData.halo.visible = B.copy(cam.position).sub(g.position).normalize().dot(X) > .12; }
  // storms
  const ids = new Set(); for (const s of S.storms) { ids.add(s.id); let g = storms.get(s.id); if (!g) storms.set(s.id, g = stormMesh(s)); A.copy(V(s.pos)); g.position.copy(A).multiplyScalar(R); g.quaternion.setFromUnitVectors(Y, A).multiply(Q2.setFromAxisAngle(Y, -now * .0004)); g.userData.m.material.opacity = (eye.d < 9 ? .4 : .8) * Math.min(1, s.life / 8); g.userData.f.material.opacity = !calm && Math.sin(now * .0031 + s.id) > .93 ? .5 : 0; }
  for (const [id, g] of storms) if (!ids.has(id)) { worldGroup.remove(g); storms.delete(id); }
}
const beamGeo = new T.BoxGeometry(.022, .022, 1);
function beam(from, to, kind) { const g = new T.Mesh(beamGeo, new T.MeshBasicMaterial({ color: kind === 'turret' ? '#a8fff6' : '#ffb566', transparent: true, blending: T.AdditiveBlending, depthWrite: false })); A.copy(tops[from]).addScaledVector(V(W.pos[from]), .33); B.copy(tops[to]).addScaledVector(V(W.pos[to]), .12); g.position.copy(A).lerp(B, .5); g.lookAt(B); g.scale.z = A.distanceTo(B); worldGroup.add(g); beams.push([g, performance.now()]); }
function spark(i, color, size, ms) { const s = new T.Sprite(new T.SpriteMaterial({ map: soft, color, blending: T.AdditiveBlending, transparent: true, depthWrite: false })); s.position.copy(tops[i]).addScaledVector(V(W.pos[i]), .15); worldGroup.add(s); sparks.push([s, performance.now(), ms, size]); }
function fade(now) {
  for (let k = beams.length; k--;) { const [g, t] = beams[k], a = 1 - (now - t) / 140; if (a <= 0) { worldGroup.remove(g); g.material.dispose(); beams.splice(k, 1); } else g.material.opacity = a; }
  for (let k = sparks.length; k--;) { const [s, t, ms, size] = sparks[k], a = (now - t) / ms; if (a >= 1) { worldGroup.remove(s); s.material.dispose(); sparks.splice(k, 1); } else { s.scale.setScalar(size * (.3 + a)); s.material.opacity = 1 - a; } }
}

// ---------- camera ----------
const eye = { lon: 0, lat: .3, d: 30, tlon: 0, tlat: .3, td: 30 }, focus = new T.Vector3(), north = new T.Vector3(), ray = new T.Raycaster();
const lonlat = i => [Math.atan2(W.pos[i][2], W.pos[i][0]), Math.asin(W.pos[i][1])];
function lookAt(i, d) { const [lon, lat] = lonlat(i); eye.tlon = eye.lon + Math.atan2(Math.sin(lon - eye.lon), Math.cos(lon - eye.lon)); eye.tlat = lat; if (d) eye.td = d; }
let wide = 0, high = 0;
function moveCamera(dt) {
  const k = calm ? 1 : 1 - Math.exp(-dt * 9); eye.tlat = Math.max(-1.45, Math.min(1.45, eye.tlat)); eye.td = Math.max(3.2, Math.min(38, eye.td));
  eye.lon += (eye.tlon - eye.lon) * k; eye.lat += (eye.tlat - eye.lat) * k; eye.d += (eye.td - eye.d) * k;
  const cl = Math.cos(eye.lat), sl = Math.sin(eye.lat), co = Math.cos(eye.lon), so = Math.sin(eye.lon); focus.set(cl * co, sl, cl * so); north.set(-sl * co, cl, -sl * so);
  const near = 1 - T.MathUtils.smoothstep(eye.d, 4, 20), tilt = .92 * near;
  cam.position.copy(focus).multiplyScalar(R + eye.d * Math.cos(tilt)).addScaledVector(north, -eye.d * Math.sin(tilt)); cam.up.copy(north); A.copy(focus).multiplyScalar(R); cam.lookAt(A);
  const w = innerWidth, h = innerHeight, intro = !S; let ox = 0, oy = 0; if (intro) { if (w > 640) ox = -Math.min(420, w * .44) / 2; else oy = h * .27; } wide += (ox - wide) * k; high += (oy - high) * k;
  if (Math.abs(wide) > .5 || Math.abs(high) > .5) cam.setViewOffset(w, h, wide, high, w, h); else if (cam.view) cam.clearViewOffset(); cam.updateMatrixWorld();
}
function resize() { const w = innerWidth, h = innerHeight; gl.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.5 : 2)); gl.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 56 : 40; cam.updateProjectionMatrix(); }
addEventListener('resize', resize);
const fit = new ResizeObserver(() => { for (const k of ['top', 'dock']) document.body.style.setProperty('--' + k, $(k).offsetHeight + 'px'); }); fit.observe($('top')); fit.observe($('dock'));
let lastPick = 0;
function pick(x, y) {
  ray.setFromCamera({ x: x / innerWidth * 2 - 1, y: 1 - y / innerHeight * 2 }, cam); const o = ray.ray.origin, d = ray.ray.direction; let r = R + .1, at = -1;
  for (let k = 0; k < 4; k++) { const b = o.dot(d), c = o.lengthSq() - r * r, q = b * b - c; if (q < 0) return at; A.copy(d).multiplyScalar(-b - Math.sqrt(q)).add(o).normalize(); let i = lastPick, go = true; const f = j => W.pos[j][0] * A.x + W.pos[j][1] * A.y + W.pos[j][2] * A.z; while (go) { go = false; for (const j of W.nb[i]) if (f(j) > f(i)) { i = j; go = true; } } if (i === at) break; at = lastPick = i; r = topR(i); }
  return at;
}

// ---------- pointer and keys ----------
const cv = $('view'), ptr = new Map(); let moved = 0, pinch = 0;
const pan = (dx, dy) => { const k = 2 * Math.max(3, eye.d) * Math.tan(cam.fov * Math.PI / 360) / innerHeight / R; eye.tlon += dx * k / Math.max(.25, Math.cos(eye.lat)); eye.tlat += dy * k; };
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 1) moved = 0; pinch = 0; audio(); });
cv.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId); if (!p) { if (!modal) setHover(pick(e.clientX, e.clientY)); return; }
  const dx = e.clientX - p[0], dy = e.clientY - p[1]; moved += Math.abs(dx) + Math.abs(dy); p[0] = e.clientX; p[1] = e.clientY;
  if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) eye.td *= pinch / d; pinch = d; moved = 99; } else if (moved > 6) { cv.classList.add('drag'); pan(dx, dy); }
});
const up = e => { if (!ptr.delete(e.pointerId)) return; cv.classList.remove('drag'); pinch = 0; if (e.type === 'pointerup' && moved <= 6 && !ptr.size && e.button !== 2) click(pick(e.clientX, e.clientY)); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', () => setHover(-1));
cv.addEventListener('contextmenu', e => { e.preventDefault(); cancel(); });
cv.addEventListener('wheel', e => { e.preventDefault(); eye.td *= Math.exp(Math.max(-80, Math.min(80, e.deltaY)) * .0022); }, { passive: false });
const held = new Set();
addEventListener('keydown', e => {
  const k = e.key.toLowerCase(); if ((e.metaKey || e.ctrlKey) && k === 's' && S && !S.over && (!modal || modal === 'menu')) { e.preventDefault(); saving('save-menu'); return; }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (modal) { if (k === 'enter' && e.target.id === 'save-name') { e.preventDefault(); saving('save'); return; } if (k === 'escape' && modal !== 'event' && modal !== 'end') S && S.over ? openEnd() : closeModal(); if (k === 'tab') { const f = [...$('sheet').querySelectorAll('button:not(:disabled),input,textarea')], a = document.activeElement; if (f.length && (e.shiftKey ? a === f[0] || a === $('sheet') : a === f[f.length - 1])) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } } return; }
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', '+', '=', '-'].includes(k)) { held.add(k); if (k.startsWith('arrow')) e.preventDefault(); } if (!S) return;
  if (k === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); setSpeed(paused ? speed : 0); } if ('123'.includes(k)) setSpeed([1, 2, 5][k - 1]); if (k === 'escape') cancel(); if (k === 'r') openTech(); if (k === 'c') openCrew(); if (k === 'h') goHome();
});
addEventListener('keyup', e => held.delete(e.key.toLowerCase())); addEventListener('blur', () => held.clear());
function keys(dt) { const v = dt * 620, g = (...k) => k.some(x => held.has(x)); if (g('arrowleft', 'a')) pan(v, 0); if (g('arrowright', 'd')) pan(-v, 0); if (g('arrowup', 'w')) pan(0, v); if (g('arrowdown', 's')) pan(0, -v); if (g('+', '=')) eye.td *= 1 - dt * 1.4; if (g('-')) eye.td *= 1 + dt * 1.4; }

function setHover(i) { if (i === hover) return; hover = i; shape(ringMesh, i < 0 ? [] : [i], .07); hint(); }
function click(i) {
  if (i < 0) return;
  if (!S) { if (W.biome[i] < 2) return; site = i; intro(); overlay(); return; }
  if (place) { const e = act.build(W, S, place, i); if (e) { flash(e); beep('no'); return; } spark(i, '#ffd9a0', 1.2, 450); beep('build'); drain(); const more = Sim.buildError(W, S, place); if (more) setPlace(null); else overlay(); ui(true); return; }
  const u = S.units.find(v => v.tile === i);
  if (sel && sel.k === 'unit' && !(u && u.id !== sel.id)) { const v = S.units.find(x => x.id === sel.id); if (v && v.tile !== i) { const e = act.move(W, S, v, i); if (e) { flash(e); beep('no'); } else { spark(i, '#7fe6dc', .9, 500); beep('move'); } ui(true); return; } sel = { k: 'tile', tile: i }; }
  else sel = u && !(sel && sel.k === 'unit' && sel.id === u.id) ? { k: 'unit', id: u.id } : { k: 'tile', tile: i };
  beep('tick'); overlay(); hint(); ui(true);
}
function cancel() { if (place) setPlace(null); else if (sel) { sel = null; overlay(); hint(); ui(true); } }
function setPlace(t) { place = t; if (t) { sel = null; if (eye.td > 11) lookAt(S.home, 9); } cv.classList.toggle('place', !!t); overlay(); hint(); ui(true); }
let flashText = '', flashEnd = 0; function flash(t) { flashText = t; flashEnd = performance.now() + 2400; hint(); }
const per = y => Object.keys(y).map(k => `${y[k] < 9.95 ? y[k].toFixed(1) : Math.round(y[k])} ${RES[k]} a day`).join(', ');
function hint() {
  let t = ''; if (flashText && performance.now() < flashEnd) t = flashText;
  else if (S && place) { t = `Placing ${BUILD[place].name.toLowerCase()}. Click a lit tile, Esc to stop`; if (hover >= 0) { const e = Sim.siteError(W, S, place, hover); t = e ? e : `${BUILD[place].name}: ${per(Sim.yieldAt(W, S, place, hover)) || 'good spot'}`; } }
  else if (S && sel && sel.k === 'unit') t = 'Click a tile to send this crew there'; $('hint').textContent = t; $('hint').hidden = !t;
}

// ---------- interface ----------
const svg = (c, d) => `<svg viewBox="0 0 20 20" aria-hidden="true"><path fill="${c}" d="${d}"/></svg>`;
const ICON = {
  pop: svg('#2a0f22', 'M10 2a4 4 0 110 8 4 4 0 010-8zM2 18c0-4 4-6 8-6s8 2 8 6z'), food: svg('#d92b4b', 'M10 6c5-4 9 0 8 5s-5 8-8 7c-3 1-7-2-8-7S5 2 10 6zM10 5c0-3 2-4 4-4 0 2-1 4-4 4z'), wood: svg('#8a4a3a', 'M2 6h13a3 4 0 010 8H2a3 4 0 010-8zm13 2a1.4 2 0 100 4 1.4 2 0 000-4z'),
  ore: svg('#6d4a61', 'M3 9l5-6 7 2 3 7-5 6H6l-4-4z'), crystal: svg('#0d8f95', 'M10 1l5 7-5 11L5 8z'), power: svg('#d9771c', 'M12 1L3 11h5l-2 8 10-11h-6z'), know: svg('#5b48a8', 'M10 2l9 4-9 4-9-4zM4 9.500l6 2.800 6-2.800V14c-3 3-9 3-12 0z') };
const money = c => Object.keys(c).map(k => `${c[k]} ${RES[k]}`).join(', ') || 'Free';
const html = (el, s) => { if (el._h === s || el._hold) return; const f = document.activeElement, key = f && el.contains(f) && f.dataset.a; el._h = s; el.innerHTML = s; if (key) { const n = [...el.querySelectorAll('[data-a]')].find(x => x.dataset.a === key); if (n) n.focus({ preventScroll: true }); } };
for (const id of ['panel', 'log', 'cards', 'sheet', 'sites']) { $(id).addEventListener('pointerdown', () => { $(id)._hold = true; }); }
addEventListener('pointerup', () => setTimeout(() => { for (const id of ['panel', 'log', 'cards', 'sheet', 'sites']) $(id)._hold = false; }, 0)); addEventListener('pointercancel', () => { for (const id of ['panel', 'log', 'cards', 'sheet', 'sites']) $(id)._hold = false; });

const seasonNow = () => { const f = (((Sim.dayOf(S) + (W.pos[S.home][1] >= 0 ? 0 : YEAR / 2)) % YEAR) + YEAR) % YEAR; const k = f / YEAR; return { name: k < .125 || k >= .875 ? 'Spring' : k < .375 ? 'Summer' : k < .625 ? 'Autumn' : 'Winter', winter: Math.ceil(.625 * YEAR - f) }; };
const hourNow = () => { const a = 2 * Math.PI * S.t / 24 + S.phase - Math.atan2(W.pos[S.home][2], W.pos[S.home][0]); return ((12 + a * 12 / Math.PI) % 24 + 24) % 24; };
let uiAt = 0;
function ui(force) {
  const now = performance.now(); if (!force && now - uiAt < 220) return; uiAt = now; if (!S) return; if (flashText && now > flashEnd) { flashText = ''; hint(); }
  const rate = k => { const v = S.rate[k]; return Math.abs(v) < .5 ? 'steady' : (v > 0 ? '+' : '−') + Math.abs(v).toFixed(0) + '/day'; };
  const idle = S.idle || 0;
  html($('res'), `<div class="r" title="Colonists and housing">${ICON.pop}<b>${S.pop}/${Sim.housing(S)}</b><small>${idle ? idle + ' free' : 'all working'}</small></div>` + ['food', 'wood', 'ore', 'power', 'know', ...(S.res.crystal || S.tech.length ? ['crystal'] : [])].map(k => { const v = Math.floor(S.res[k]), full = k !== 'know' && v >= Sim.cap(S, k), bad = k === 'food' ? v < S.pop : k === 'power' ? v < 3 : false; return `<div class="r" title="${RES[k]}${k === 'know' ? '' : `, room for ${Sim.cap(S, k)}`}">${ICON[k]}<b class="${bad ? 'bad' : ''}">${v}<span hidden> ${RES[k]}</span></b><small class="${S.rate[k] < -.5 && bad ? 'bad' : ''}">${full ? 'full' : rate(k)}</small></div>`; }).join(''));
  const s = seasonNow(), h = hourNow(), dark = Sim.dot(W.pos[S.home], S.sun) < -.05, t = Math.round(Sim.temp(W, S, S.home));
  html($('clock'), `<b>Day ${Math.floor(S.t / 24) + 1}, ${String(Math.floor(h)).padStart(2, '0')}:00</b> ${dark ? 'night' : ''}<br> ${s.name}, ${t}°C${s.winter > 0 && s.winter < 12 ? `, winter in ${s.winter}d` : ''}`);
  const g = GOALS[S.goal], n = Math.min(g.of, g.n(S)); html($('goal'), `<h2>${S.won ? 'The planet is awake' : g.text}</h2><p>${S.won ? 'Keep building for as long as you like.' : g.hint}</p><div class="bar"><i style="width:${n / g.of * 100}%"></i></div>`);
  const foes = S.foes.length, st = S.storms.find(x => x.told), warn = foes ? `${foes} stalker${foes > 1 ? 's' : ''} on the hunt` : S.res.food <= 0 ? 'The colony is starving' : S.coldShare > .3 ? 'Homes are freezing. Get timber or power' : st ? 'Storm overhead' : S.cold > 0 ? 'Bitter cold' : ''; if ($('alert').textContent !== warn) $('alert').textContent = warn;
  html($('log'), S.log.filter(l => S.t - l.t < 14).slice(-4).map(l => `<button class="${l.kind || ''}" data-a="go:${l.tile}">${l.text}</button>`).join(''));
  html($('cards'), Object.keys(BUILD).filter(k => k !== 'core' && k !== 'outpost' && (!BUILD[k].tech || Sim.has(S, BUILD[k].tech))).map(k => `<button class="card ${Sim.canPay(S, BUILD[k].cost) ? '' : 'short'}" data-a="b:${k}" aria-pressed="${place === k}" title="${BUILD[k].about}"><img src="${thumbs[k]}" alt="">${BUILD[k].name}<span>${money(BUILD[k].cost)}</span></button>`).join(''));
  const ready = Object.keys(TECH).some(k => !Sim.techError(S, k)); $('b-tech').className = ready ? 'main' : '';
  panel(); if (modal === 'tech') openTech(); if (modal === 'crew') openCrew();
}
function panel() {
  const el = $('panel'); let s = ''; const head = t => `<header><h2>${t}</h2><button data-a="x">Close</button></header>`, hp = (v, m) => `<div class="bar hp" title="${Math.ceil(v)} of ${Math.round(m)} health"><i style="width:${v / m * 100}%"></i></div>`;
  if (sel && sel.k === 'unit') {
    const u = S.units.find(x => x.id === sel.id); if (!u) sel = null; else {
      s = head(UNITS[u.type].name) + hp(u.hp, u.max) + `<p>${u.dig > 0 ? `Studying the ruin, ${Math.round(u.dig / 8 * 100)}%` : u.path.length ? (u.auto ? 'Exploring' : `On the way, ${u.path.length} tile${u.path.length > 1 ? 's' : ''} to go`) : UNITS[u.type].about}</p>`;
      if (u.type === 'scout') s += `<button data-a="auto" class="${u.auto ? '' : 'main'}">${u.auto ? 'Stop exploring' : 'Explore on its own'}</button>`; if (u.type === 'settler') s += '<button data-a="settle" class="main">Settle here</button>'; s += `<button data-a="go:${u.tile}">Show on globe</button>`;
    }
  } else if (sel) {
    const i = sel.tile, b = Sim.at(S, i), known = S.vis[i], d = Sim.deposit(W, S, i);
    if (b) {
      const Bd = BUILD[b.type], y = Sim.yieldAt(W, S, b.type, i); s = head(Bd.name) + hp(b.hp, Bd.hp) + `<p>${Bd.about}</p>`;
      if (b.prog < 1) s += `<p><b>Under construction, ${Math.floor(b.prog * 100)}%</b></p>`; else {
        if (Bd.crew) s += `<p class="${b.w < Bd.crew && b.on ? 'bad' : ''}">${b.w} of ${Bd.crew} workers</p>`; if (Object.keys(y).length) s += `<p>Up to ${per(y)}</p>`; if (Bd.use) s += `<p class="${b.on && !b.live && b.w ? 'bad' : ''}">Uses ${Bd.use} power a day</p>`;
        if (b.type === 'heart') s += `<p><b>Charge ${Math.floor(S.charge)}%</b>${b.live ? '' : '. Waiting for power'}</p>`; }
      if (b.type !== 'core' && b.type !== 'outpost') s += `<div class="row"><button data-a="toggle">${b.on ? 'Shut down' : 'Start up'}</button><button data-a="${sel.sure ? 'demolish' : 'ask'}" class="${sel.sure ? 'main' : ''}">${sel.sure ? 'Confirm removal' : 'Remove'}</button></div>`;
    } else if (!known) s = head('Uncharted') + `<p>${W.biome[i] < 2 ? 'Water' : 'Land'}, seen only from orbit. Send a scout.</p>`;
    else {
      const nest = S.nests.find(n => n.tile === i); s = head(d ? DEPOSITS[d] : BIOMES[W.biome[i]].name) + `<p>${d ? BIOMES[W.biome[i]].name + ', ' : ''}${Math.round(Sim.temp(W, S, i))}°C now</p>`;
      if (nest) s += hp(nest.hp, nest.max) + '<p>Stalkers leave here at dusk. Wardens can clear it by standing next to it.</p>'; if (d === 'ruin') s += '<p>A scout can recover a relic in 8 hours.</p>'; if (d === 'pod') s += '<p>Send any crew to open it.</p>'; if (d === 'vent') s += '<p>Vent plants make power here.</p>';
      if (S.land[i]) { const can = Object.keys(BUILD).filter(k => k !== 'core' && k !== 'outpost' && (!BUILD[k].tech || Sim.has(S, BUILD[k].tech)) && !Sim.siteError(W, S, k, i)).sort((a, c) => !!Object.keys(Sim.yieldAt(W, S, c, i)).length - !!Object.keys(Sim.yieldAt(W, S, a, i)).length);
        s += can.length ? '<h3 style="margin:0;font-size:15px">Build here</h3><div class="list">' + can.map(k => `<button class="opt" data-a="here:${k}" ${Sim.canPay(S, BUILD[k].cost) ? '' : 'disabled'}><img src="${thumbs[k]}" alt="">${BUILD[k].name}<span>${per(Sim.yieldAt(W, S, k, i)) || money(BUILD[k].cost)}</span></button>`).join('') + '</div>' : '<p>Nothing you know can be built here.</p>'; } else s += '<p>Outside your territory. An outpost would claim it.</p>';
    }
  }
  el.hidden = !s; document.body.classList.toggle('picked', !!s); html(el, s);
}
function command(a) {
  const [k, v] = a.split(':'), u = sel && sel.k === 'unit' && S.units.find(x => x.id === sel.id), b = sel && sel.k === 'tile' && Sim.at(S, sel.tile); let e = null; beep('tick'); if (saving(k, v)) return;
  if (k === 'x') { sel = null; overlay(); hint(); } if (k === 'go') lookAt(+v, Math.min(eye.td, 10)); if (k === 'b') setPlace(place === v ? null : v);
  if (k === 'here') { e = act.build(W, S, v, sel.tile); if (!e) { spark(sel.tile, '#ffd9a0', 1.2, 450); beep('build'); } } if (k === 'auto' && u) { u.auto = !u.auto; if (!u.auto) u.path = u.path.slice(0, 1); }
  if (k === 'settle' && u) { const i = u.tile; e = act.settle(W, S, u); if (!e) { sel = { k: 'tile', tile: i }; overlay(); beep('good'); } }
  if (k === 'toggle' && b) b.on = !b.on; if (k === 'ask') sel.sure = true; if (k === 'demolish' && b) { e = act.demolish(W, S, b); sel.sure = false; }
  if (k === 'tech') { e = act.research(W, S, v); if (!e) beep('good'); } if (k === 'train') { e = act.train(W, S, v); if (!e) { const n = S.units[S.units.length - 1]; closeModal(); sel = { k: 'unit', id: n.id }; lookAt(n.tile, 8); overlay(); hint(); } }
  if (k === 'pick') { act.choose(W, S, v); closeModal(); } if (k === 'close') closeModal(); if (k === 'quit') { save(); closeModal(); toIntro(); } if (k === 'on') { S.over = null; closeModal(); } if (k === 'sound') { muted = !muted; if (master) master.gain.value = muted ? 0 : .5; openMenu(); } if (k === 'help') openHelp();
  if (e) { flash(e); beep('no'); } if (S) { drain(); ui(true); }
}
for (const id of ['panel', 'log', 'cards', 'sheet']) $(id).addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) { $(id)._hold = false; command(b.dataset.a); } });
$('b-tech').onclick = () => openTech(); $('b-crew').onclick = () => openCrew(); $('b-home').onclick = goHome; $('menu').onclick = () => openMenu();
function goHome() { lookAt(S.home, 8); }
$('modal').addEventListener('click', e => { if (e.target === $('modal') && !['event', 'end'].includes(modal) && !(S && S.over)) closeModal(); });
let back = null;
function open(kind, body, big) { const first = modal !== kind; if (!modal) back = document.activeElement; modal = kind; $('modal').hidden = false; $('sheet').className = big ? 'wide' : ''; html($('sheet'), body); if (first) { $('sheet').scrollTop = 0; $('sheet').focus(); } }
function closeModal() { modal = null; $('modal').hidden = true; $('sheet')._h = ''; if (back && back.isConnected) back.focus({ preventScroll: true }); }
const close = '<button data-a="close">Back to the colony</button>';
function openTech() { open('tech', `<h2>Research</h2><p>You have <b>${Math.floor(S.res.know)} knowledge</b> and <b>${S.relics} relic${S.relics === 1 ? '' : 's'}</b>. Labs, ruins and cleared nests give knowledge.</p><div class="tree">` + Object.keys(TECH).sort((a, b) => TECH[a].col - TECH[b].col || TECH[a].row - TECH[b].row).map(k => { const t = TECH[k], e = Sim.techError(S, k), done = Sim.has(S, k); return `<button class="tech ${done ? 'done' : ''}" style="grid-column:${t.col + 1};grid-row:${t.row + 1}" data-a="tech:${k}" ${e ? 'disabled' : ''}>${t.name}<span>${t.about}</span><em>${done ? 'Learned' : e || `Learn for ${t.cost}`}</em></button>`; }).join('') + `</div>${close}`, true); }
function openCrew() { open('crew', '<h2>Crews</h2>' + Object.keys(UNITS).map(k => { const u = UNITS[k], poor = !Sim.canPay(S, u.cost) || S.pop - u.pop < 2; return `<div class="crew"><img src="${thumbs[k]}" alt=""><div><h3>${u.name}</h3><p>${u.about}</p><p>${money(u.cost)}, ${u.pop} colonist${u.pop > 1 ? 's' : ''}</p></div><button data-a="train:${k}" ${poor ? 'disabled' : ''}>Send out</button></div>`; }).join('') + close); }
function openMenu() { save(); open('menu', `<h2>Red Meridian</h2><p>Your colony also saves itself every few seconds.</p><button data-a="close" class="main">Back to the colony</button><button data-a="save-menu">Save colony</button><button data-a="load-menu">Load colony</button><button data-a="help">How to play</button><button data-a="sound">Sound: ${muted ? 'off' : 'on'}</button><button data-a="quit">Leave for a new planet</button>`); }
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), when = t => new Date(+t || 0).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const about = s => `Day ${Math.floor(+s.t / 24) + 1}, ${Math.floor(+s.pop)} people, ${LEVELS[s.level] ? LEVELS[s.level].name : ''}`;
let note = '', sure = -1;
function saveRow(s, i, buttons) { return `<div class="save"><div><h3>${esc(s.name)}</h3><p>${esc(about(s.save))}<br>Saved ${esc(when(s.at))}</p></div><div class="row">${buttons}</div></div>`; }
const noteLine = () => `<p id="note" role="status" class="${note.startsWith('!') ? 'bad' : 'ok'}">${esc(note.replace(/^!/, ''))}</p>`;
function openSave() { const a = slots(); open('save', `<h2>Save colony</h2><label for="save-name">Name this save</label><div class="row"><input id="save-name" maxlength="40" value="${esc(`Day ${Math.floor(S.t / 24) + 1}, ${S.pop} people`)}"><button data-a="save" class="main">Save</button></div>${noteLine()}` + a.map((s, i) => s.name === PREV ? '' : saveRow(s, i, sure === i ? `<button data-a="over:${i}" class="main">Confirm</button>` : `<button data-a="ask-over:${i}">Overwrite</button>`)).join('') + `<button data-a="code">Copy a save code</button><p class="note">Saves stay in this browser. A save code is text you can paste into the game on another device.</p>${S ? close : ''}`); }
function openLoad() { const a = slots(); open('load', '<h2>Load colony</h2>' + (a.length ? '' : '<p>No saves in this browser yet.</p>') + noteLine() + a.map((s, i) => saveRow(s, i, `<button data-a="load:${i}" class="main">Load</button><button data-a="${sure === i ? 'del' : 'ask-del'}:${i}">${sure === i ? 'Confirm delete' : 'Delete'}</button>`)).join('') + `<label for="load-code">Or paste a save code</label><textarea id="load-code" rows="3" spellcheck="false" autocomplete="off"></textarea><button data-a="paste">Load from code</button>${S && !S.over ? `<p class="note">The colony you are playing will be kept as “${PREV}”.</p>` : ''}<button data-a="${S && S.over ? 'end' : 'close'}">${S && !S.over ? 'Back to the colony' : 'Back'}</button>`); }
function loadSave(raw) { const s = Sim.unpack(raw); if (!s) { note = '!That save is damaged and cannot be loaded'; openLoad(); return; } stash(); closeModal(); audio(); restore(s); save(); flash('Loaded and paused. Press Space or pick a speed'); }
function saving(k, v) { // returns true if it handled the command
  const i = +v, a = slots(), name = $('save-name') && $('save-name').value.trim(); let e = null;
  if (k === 'save-menu') { note = ''; sure = -1; openSave(); } else if (k === 'load-menu') { note = ''; sure = -1; openLoad(); } else if (k === 'end') openEnd();
  else if (k === 'save') { if (!name) e = 'Give the save a name'; else if (name === PREV) e = 'That name is reserved'; else if (a.some(s => s.name === name)) { sure = a.findIndex(s => s.name === name); e = 'That name is taken. Confirm below to overwrite it'; } else e = keep(name, Sim.pack(S)); note = e ? '!' + e : 'Saved'; if (!e) { sure = -1; beep('good'); } openSave(); }
  else if (k === 'ask-over' || k === 'ask-del') { sure = i; note = ''; k === 'ask-del' ? openLoad() : openSave(); }
  else if (k === 'over') { if (a[i]) { e = keep(a[i].name, Sim.pack(S)); note = e ? '!' + e : 'Saved'; } sure = -1; openSave(); }
  else if (k === 'del') { a.splice(i, 1); note = putSlots(a) ? 'Deleted' : '!Could not delete it'; sure = -1; openLoad(); }
  else if (k === 'load') { if (a[i]) loadSave(a[i].save); } else if (k === 'paste') { const s = fromCode($('load-code').value); if (s) loadSave(s); else { note = '!That is not a complete save code'; openLoad(); } }
  else if (k === 'code') { const c = toCode(Sim.pack(S)), done = t => { note = t; if (modal === 'save') openSave(); }; const manual = () => { done('!Copying was blocked. Select the code below and copy it'); const t = document.createElement('textarea'); t.readOnly = true; t.rows = 3; t.value = c; t.setAttribute('aria-label', 'Save code'); $('note').after(t); t.select(); }; try { navigator.clipboard.writeText(c).then(() => done('Save code copied'), manual); } catch (x) { manual(); } }
  else return false; return true;
}
function openHelp() { open('help', `<h2>How to play</h2><dl><dt>Goal</dt><dd>Survive long enough to build the Worldheart and charge it to 100%.</dd><dt>Look</dt><dd>Drag to turn the globe. Scroll or pinch to zoom.</dd><dt>Build</dt><dd>Pick a building, then a lit tile. Teal tiles are the best spots.</dd><dt>Crews</dt><dd>Click a crew, then a tile to send it there. Scouts can explore alone.</dd><dt>Night</dt><dd>Stalkers hunt your buildings after dark. Watchfires, turrets and wardens stop them, and sunlight burns them.</dd><dt>Winter</dt><dd>Homes burn power, then timber, to stay warm. Farms slow down, so stock food in autumn.</dd><dt>Storms</dt><dd>They wear buildings down and shade solar arrays. Storm pylons shield three tiles around.</dd><dt>Keys</dt><dd>Space pauses. 1, 2, 3 set speed. R research, C crews, H home, Ctrl or Cmd S saves, Esc cancels. WASD or arrows move.</dd></dl><button data-a="close" class="main">Start</button>`); }
function openEvent() { const e = EVENTS.find(x => x.id === S.event); open('event', `<h2>${e.title}</h2><p>${e.text}</p>` + ['a', 'b'].map(k => `<button class="opt" style="display:block;padding:10px 14px" data-a="pick:${k}">${e[k][0]}<br><span>${e[k][1]}</span></button>`).join('')); }
function openEnd() {
  const d = Math.floor(S.t / 24), st = S.stats, won = S.over === 'won'; const line = `<dl><dt>Days survived</dt><dd>${d}</dd><dt>Largest colony</dt><dd>${st.peak} people</dd><dt>Stalkers killed</dt><dd>${st.killed}</dd><dt>People lost</dt><dd>${st.lost}</dd><dt>Relics</dt><dd>${S.relics}</dd></dl>`;
  open('end', won ? `<h2>The planet wakes</h2><p>The Worldheart rings once and every ruin on the globe answers. The stalkers lie down in the dark. You are home.</p>${line}<button data-a="on" class="main">Keep playing</button><button data-a="quit">New planet</button>` : `<h2>${S.over === 'fallen' ? 'Landfall is lost' : 'Nobody is left'}</h2><p>${S.over === 'fallen' ? 'The lander is gone, and the last lights with it.' : 'The habitats are quiet. The hum goes on without you.'}</p>${line}<button data-a="quit" class="main">Try again</button>${slots().length ? '<button data-a="load-menu">Load a save</button>' : ''}`); if (!won) forget(); beep(won ? 'win' : 'bad');
}
$('speed').innerHTML = [[0, 'II', 'Pause'], [1, '1×', 'Normal speed'], [2, '2×', 'Double speed'], [5, '5×', 'Five times speed']].map(([v, t, l]) => `<button data-v="${v}" aria-label="${l}">${t}</button>`).join('');
$('speed').onclick = e => { const b = e.target.closest('button'); if (b) setSpeed(+b.dataset.v); };
function setSpeed(v) { if (v) { speed = v; paused = false; } else paused = !paused || v === 0 && !paused; for (const b of $('speed').children) b.setAttribute('aria-pressed', String(paused ? b.dataset.v === '0' : +b.dataset.v === speed)); }

// ---------- sound: a few synthesised notes ----------
let ac = null, master = null, muted = false; const last = {};
function audio() { if (ac) return; try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = muted ? 0 : .5; master.connect(ac.destination); for (const [f, v] of [[55, .05], [82.500, .03], [110.300, .02]]) { const o = ac.createOscillator(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); o.frequency.value = f; g.gain.value = v; l.frequency.value = .05 + v; lg.gain.value = v * .6; l.connect(lg); lg.connect(g.gain); o.connect(g); g.connect(master); o.start(); l.start(); } } catch (e) { ac = null; } }
function beep(k) { if (!ac || muted) return; const t = ac.currentTime; if (t - (last[k] || -1) < .12) return; last[k] = t; const n = { tick: [[660, 0, .04, .05]], no: [[150, 0, .14, .12]], build: [[220, 0, .1, .15], [330, .07, .14, .12]], move: [[520, 0, .06, .07], [700, .06, .08, .07]], good: [[392, 0, .15, .12], [494, .1, .15, .12], [587, .2, .3, .12]], bad: [[196, 0, .25, .16], [139, .18, .4, .16]], warn: [[311, 0, .2, .12], [294, .22, .3, .12]], shot: [[900, 0, .05, .02]], win: [[262, 0, .5, .14], [330, .2, .5, .14], [392, .4, .6, .14], [523, .6, 1.4, .16]] }[k];
  for (const [f, at, len, v] of n || []) { const o = ac.createOscillator(), g = ac.createGain(); o.type = k === 'bad' || k === 'no' ? 'sawtooth' : 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t + at); g.gain.linearRampToValueAtTime(v, t + at + .01); g.gain.exponentialRampToValueAtTime(.0001, t + at + len + .05); o.connect(g); g.connect(master); o.start(t + at); o.stop(t + at + len + .1); } }

// ---------- saving ----------
function save() { if (!S || S.over && S.over !== 'won') return; try { localStorage.setItem(KEY, JSON.stringify(Sim.pack(S))); } catch (e) { /* private window: play on without a save */ } }
function forget() { try { localStorage.removeItem(KEY); } catch (e) { /* nothing saved */ } }
function stored() { try { return Sim.unpack(JSON.parse(localStorage.getItem(KEY))); } catch (e) { return null; } }
const SLOTS = KEY + '-slots', PREV = 'Previous colony', MAX = 12;
function slots() { try { const a = JSON.parse(localStorage.getItem(SLOTS)); return Array.isArray(a) ? a.filter(s => s && s.save && typeof s.name === 'string') : []; } catch (e) { return []; } }
function putSlots(a) { try { localStorage.setItem(SLOTS, JSON.stringify(a)); return true; } catch (e) { return false; } }
function keep(name, save) { const a = slots().filter(s => s.name !== name); if (a.length >= MAX && name !== PREV) return `All ${MAX} slots are in use. Delete one first`; a.unshift({ name, at: Date.now(), save }); return putSlots(a) ? null : 'This browser would not store the save. Copy a save code instead'; }
function stash() { const s = S && !S.over ? Sim.pack(S) : S ? null : stored(); if (s) keep(PREV, s); } // the colony being replaced is never simply lost
const toCode = s => 'RM1.' + btoa(JSON.stringify(s));
function fromCode(t) { try { const m = t.replace(/\s+/g, ''); return m.startsWith('RM1.') ? Sim.unpack(JSON.parse(atob(m.slice(4)))) : null; } catch (e) { return null; } }
addEventListener('visibilitychange', () => { if (document.hidden) save(); }); addEventListener('pagehide', save);

// ---------- start screen ----------
const compass = i => { const la = Math.round(Math.asin(W.pos[i][1]) * 57.3); return `${Math.abs(la)}° ${la >= 0 ? 'north' : 'south'}`; };
function siteCard(i, label) { const r = Sim.siteReport(W, i), f = [r.meadow > 7 && 'open meadow', r.forest > 4 && 'timber', r.ore > 1 && 'ore', r.sea > 2 && 'coast', r.crystal && 'crystal'].filter(Boolean).slice(0, 3).join(', ') || 'little of anything'; return `<button class="site" data-i="${i}" aria-pressed="${i === site}">${label}<span>${compass(i)}</span><span>${f[0].toUpperCase() + f.slice(1)}</span><span>${Math.round(r.winter)} to ${Math.round(r.summer)}°C</span></button>`; }
function intro() { html($('sites'), W.sites.map((i, k) => siteCard(i, ['First choice', 'Second choice', 'Third choice'][k])).join('') + (W.sites.includes(site) ? '' : siteCard(site, 'Your own pick')));
  $('levels').innerHTML = Object.keys(LEVELS).map(k => `<button data-l="${k}" aria-pressed="${k === level}">${LEVELS[k].name}</button>`).join(''); $('resume').hidden = !stored(); }
$('sites').onclick = e => { const b = e.target.closest('[data-i]'); if (b) { site = +b.dataset.i; $('sites')._hold = false; intro(); overlay(); lookAt(site, 28); } };
$('levels').onclick = e => { const b = e.target.closest('[data-l]'); if (b) { level = b.dataset.l; intro(); $('levels').querySelector(`[data-l=${level}]`).focus(); } };
$('reroll').onclick = () => { world(1 + Math.floor(Math.random() * 1e6)); site = W.sites[0]; intro(); overlay(); lookAt(site, 28); };
$('load').onclick = () => saving('load-menu');
$('land').onclick = () => { audio(); stash(); begin(Sim.newGame(W, site, level)); let first = true; try { first = !localStorage.getItem(KEY + '-seen'); localStorage.setItem(KEY + '-seen', '1'); } catch (e) { /* show help */ } save(); if (first) openHelp(); };
$('resume').onclick = () => { audio(); const s = stored(); if (s) restore(s); };
function world(seed) { clearThings(); W = Sim.makeWorld(seed); lastPick = 0; hover = -1; buildPlanet(); }
function clearThings() { for (const [, g] of live) worldGroup.remove(g); live.clear(); for (const [, g] of storms) worldGroup.remove(g); storms.clear(); beams.length = sparks.length = 0; }
function restore(s) { S = null; if (!W || W.seed !== s.seed) world(s.seed); Sim.hydrate(W, s); site = s.home; level = s.level; begin(s); setSpeed(0); }
function begin(s) { clearThings(); S = s; sel = null; place = null; paused = true; setSpeed(1); document.body.classList.remove('intro'); paint(); scenery(); borders(); overlay(); lookAt(S.home, 8); const c = S.units[0]; if (S.t === 0 && c) sel = { k: 'unit', id: c.id }; hint(); ui(true); if (S.over) openEnd(); }
function toIntro() { S = null; flashText = ''; sel = place = null; clearThings(); document.body.classList.add('intro'); document.body.classList.remove('picked'); hint(); paint(); scenery(); borders(); intro(); overlay(); lookAt(site, 28); }

// ---------- main loop ----------
function drain() { // turn what the rules reported into things you can see and hear
  let look = false, land = false; const shots = new Set();
  for (const f of S.fx) { if (f.k === 'reveal') look = true; if (f.k === 'land') land = true; if (f.k === 'log') beep(f.kind || 'tick'); if (f.k === 'shot' && !shots.has(f.from) && Math.random() < .25) { shots.add(f.from); beam(f.from, f.to, f.type); beep('shot'); } if (f.k === 'hit' && Math.random() < .12) spark(f.tile, '#ffb566', .5, 200); if (f.k === 'dead') spark(f.tile, '#ff3b5c', 1.1, 500); if (f.k === 'boom') spark(f.tile, '#ff8a4a', 2.6, 900); if (f.k === 'done') { spark(f.tile, '#8df0ea', 1.4, 600); beep('move'); } }
  S.fx.length = 0; if (look || land) { paint(); scenery(); } if (land) { borders(); overlay(); }
}
let was = 0, savedAt = 0, spin = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.1, (now - was) / 1000 || 0); was = now; if (!W) return;
  keys(dt); moveCamera(dt);
  if (S && !modal && !paused && !S.over) { let h = dt * .5 * speed; while (h > 0 && !S.event && !S.over) { const q = Math.min(.1, h); Sim.step(W, S, q); h -= q; } drain(); if (now - savedAt > 12000) { savedAt = now; save(); } if (S.event) openEvent(); if (S.over) openEnd(); }
  if (S) { syncThings(now); ui(); } else if (!calm) spin += dt * .05;
  fade(now);
  const s = S ? V(S.sun) : X.copy(focus).multiplyScalar(.75).addScaledVector(B.crossVectors(north, focus), -.62).addScaledVector(north, .25).normalize().clone();
  A.copy(focus).multiplyScalar(R); const span = Math.min(12, 2.5 + eye.d * .75), sc = sun.shadow.camera; if (Math.abs(sc.right - span) > .2) { sc.left = sc.bottom = -span; sc.right = sc.top = span; sc.updateProjectionMatrix(); }
  sun.target.position.copy(A); sun.position.copy(A).addScaledVector(s, 25); lamp.target.position.copy(A); lamp.position.copy(cam.position).addScaledVector(north, 5); star.position.copy(s).multiplyScalar(180); air.material.uniforms.sun.value.copy(s);
  moons.forEach((m, k) => { const a = (S ? S.t * m.userData.w * .3 : spin) + k * 2.4; m.position.set(Math.cos(a), .25 - k * .5, Math.sin(a)).multiplyScalar(m.userData.d); });
  cloudMesh.rotation.y = (S ? S.t * .004 : spin * .5); cloudMesh.material.opacity = .85 * T.MathUtils.smoothstep(eye.d, 9, 19); cloudMesh.visible = eye.d > 9.2; pins.visible = true;
  scene.background = bg; gl.render(scene, cam);
}
function makeThumbs() { // small portraits of every model for the buttons
  const s = new T.Scene(), c = new T.PerspectiveCamera(26, 1, .1, 20), l = new T.DirectionalLight('#fff4e6', 1.15); l.position.set(-2, 4, 3); s.add(l, new T.AmbientLight('#c9b6e0', .7)); gl.setPixelRatio(1); gl.setSize(160, 160, false); gl.setClearColor(0, 0);
  for (const k of [...Object.keys(BUILD), ...Object.keys(UNITS)]) { const m = Models.make(k), box = new T.Box3().setFromObject(m), mid = box.getCenter(new T.Vector3()), r = box.getSize(new T.Vector3()).length() / 2; m.rotation.y = 0; s.add(m); c.position.set(2.2, 1.7, 3).setLength(r / Math.sin(.21)).add(mid); c.lookAt(mid); gl.render(s, c); thumbs[k] = gl.domElement.toDataURL(); s.remove(m); }
}
function start(data) {
  makeThumbs(); resize(); const s = data && data.save && Sim.unpack(data.save); world(s ? s.seed : 505); site = W.sites[0]; $('loading').hidden = true; $('setup').hidden = false; setSpeed(1); const [lo, la] = lonlat(site); eye.lon = eye.tlon = lo + .5; eye.lat = la * .4; lookAt(site, 28); intro(); overlay(); if (s) restore(s); requestAnimationFrame(frame);
}
const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => S && (!S.over || S.over === 'won') ? { save: Sim.pack(S) } : {});
const boot = d => setTimeout(() => { try { start(d); } catch (e) { $('loading').hidden = false; $('loading').textContent = 'The planet failed to load: ' + e.message; throw e; } }, 30);
if (hot && hot.ready) hot.ready(boot); else boot((hot && hot.data) || {});
window.RM = { get S() { return S; }, get W() { return W; }, eye, click, Sim, lookAt };
}
