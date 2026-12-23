/* Low-poly models, built from primitives and merged so each one draws in at most three calls. */
const Models = (() => {
  const T = THREE, C = { bone: '#f1e2da', dark: '#3b2034', teal: '#13818a', aqua: '#7fe6dc', hot: '#ff5a4d', rust: '#a8553c', wood: '#8a4a3a', steel: '#8d8797', glow: '#ffd9a0', soil: '#5c2436', leaf: '#e8506e', gem: '#8df0ea', stone: '#77606d' };
  const box = (w, h, d) => new T.BoxGeometry(w, h, d), cyl = (a, b, h, n = 8) => new T.CylinderGeometry(a, b, h, n), cone = (r, h, n = 6) => new T.ConeGeometry(r, h, n),
    ball = (r, a = 10, b = 7) => new T.SphereGeometry(r, a, b), half = r => new T.SphereGeometry(r, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2), gem = r => new T.OctahedronGeometry(r), ring = (r, t, n = 14) => new T.TorusGeometry(r, t, 5, n);
  // [geometry, colour, position, rotation, scale, kind] where kind is 'g' for glowing, 's' for spinning
  function merge(parts) {
    const p = [], n = [], c = [], m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), col = new T.Color();
    for (const [g0, color, at = [0, 0, 0], rot = [0, 0, 0], sc = [1, 1, 1]] of parts) {
      const g = g0.index ? g0.toNonIndexed() : g0.clone(); g.applyMatrix4(m.compose(new T.Vector3(...at), q.setFromEuler(e.set(...rot)), new T.Vector3(...sc))); g.computeVertexNormals();
      col.set(color).convertSRGBToLinear(); p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) c.push(col.r, col.g, col.b);
    }
    const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); o.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return o;
  }
  const lit = new T.MeshLambertMaterial({ vertexColors: true }), glow = new T.MeshBasicMaterial({ vertexColors: true });
  const around = (n, f, off = 0) => Array.from({ length: n }, (_, i) => f(i / n * Math.PI * 2 + off, i));
  const windows = (r, y, n, s = .09) => around(n, a => [box(s, s, .03), C.glow, [Math.sin(a) * r, y, Math.cos(a) * r], [0, a, 0], , 'g']);
  const tent = (x, z, r) => [[half(r), C.bone, [x, .04, z]], [cyl(r * 1.04, r * 1.08, .1, 12), C.teal, [x, .05, z]], [ball(r * .22, 6, 4), C.glow, [x, r * .98, z], , , 'g'], ...around(4, a => [box(.08, .1, .03), C.glow, [x + Math.sin(a) * r * .97, .16, z + Math.cos(a) * r * .97], [0, a, 0], , 'g'], .4)];

  const defs = {
    core: [[cyl(.36, .56, .42, 8), C.bone, [0, .42, 0]], [cyl(.58, .5, .12, 8), C.teal, [0, .2, 0]], [half(.34), C.aqua, [0, .63, 0]], [cyl(.12, .2, .16, 8), C.dark, [0, .1, 0]], [cyl(.012, .02, .55, 4), C.steel, [.18, 1.05, 0]], [ball(.05, 6, 4), C.hot, [.18, 1.34, 0], , , 'g'],
      ...around(4, a => [cyl(.035, .05, .55, 5), C.dark, [Math.sin(a) * .62, .2, Math.cos(a) * .62], [Math.cos(a) * -.6, 0, Math.sin(a) * .6]], .78), ...around(4, a => [cyl(.12, .14, .05, 8), C.steel, [Math.sin(a) * .76, .03, Math.cos(a) * .76]], .78), ...windows(.49, .42, 8)],
    farm: [[box(1.25, .05, .95), C.soil, [0, .02, 0]], ...[-.33, 0, .33].flatMap(z => [-.48, -.24, 0, .24, .48].flatMap((x, i) => [[cyl(.02, .03, .14, 4), C.bone, [x, .1, z]], [half(.09 + (i % 2) * .025), i % 2 ? C.leaf : '#ff9a7a', [x, .16, z]]])), [box(.26, .26, .26), C.bone, [.56, .13, -.52]], [cone(.24, .18, 4), C.teal, [.56, .34, -.52], [0, .78, 0]], [box(.08, .1, .02), C.glow, [.56, .12, -.38], , , 'g']],
    logger: [[box(.5, .34, .42), C.wood, [-.3, .17, -.2]], [box(.62, .05, .34), C.dark, [-.3, .42, -.32], [.5, 0, 0]], [box(.62, .05, .34), C.dark, [-.3, .42, -.08], [-.5, 0, 0]], [box(.1, .12, .02), C.glow, [-.3, .18, .02], , , 'g'], ...[[0, 0], [.17, 0], [.34, 0], [.085, .15], [.255, .15], [.17, .3]].map(([x, y]) => [cyl(.08, .08, .72, 7), '#c9705c', [.22 + x, .08 + y, .2], [Math.PI / 2, 0, 0]]), [ring(.17, .03), C.steel, [-.3, .24, .4], [0, 0, 0], , 's']],
    mine: [...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => [cyl(.03, .045, 1.02, 4), C.dark, [x * .17, .48, z * .17], [z * -.16, 0, x * .16]]), [box(.24, .07, .24), C.rust, [0, .98, 0]], [ring(.17, .03), C.hot, [0, 1.08, 0], , , 's'], [box(.42, .28, .32), C.bone, [.48, .14, -.18]], [box(.46, .05, .36), C.teal, [.48, .3, -.18]], [box(.1, .1, .02), C.glow, [.48, .15, -.01], , , 'g'], [cone(.3, .3, 7), C.stone, [-.48, .13, .22]], [cone(.2, .2, 6), C.rust, [-.26, .09, .46]], [cyl(.24, .27, .07, 10), C.dark, [0, .03, 0]]],
    habitat: [...tent(-.26, -.16, .34), ...tent(.32, -.12, .27), ...tent(.02, .36, .25), [box(.5, .13, .12), C.steel, [.04, .07, -.14]]],
    lab: [[cyl(.42, .46, .3, 10), C.bone, [-.08, .15, 0]], [half(.42), C.teal, [-.08, .3, 0]], [box(.12, .3, .5), C.dark, [-.08, .58, .12], [.7, 0, 0]], ...windows(.44, .17, 7).map(w => (w[2][0] -= .08, w)), [cyl(.02, .03, .5, 4), C.steel, [.52, .25, .22]], [cone(.2, .12, 10), C.bone, [.52, .54, .22], [2.4, 0, 0]], [ball(.035, 6, 4), C.hot, [.52, .62, .3], , , 'g']],
    solar: [[-.36, -.2], [.36, -.2], [0, .34]].flatMap(([x, z]) => [[cyl(.025, .03, .3, 5), C.steel, [x, .15, z]], [box(.6, .03, .42), '#23456e', [x, .32, z], [.45, 0, 0]], [box(.64, .02, .46), C.bone, [x, .305, z], [.45, 0, 0]], [box(.02, .036, .42), C.aqua, [x, .322, z], [.45, 0, 0]], [box(.6, .036, .02), C.aqua, [x, .322, z], [.45, 0, 0]]]),
    watchfire: [[cyl(.16, .3, .62, 6), C.stone, [0, .31, 0]], [cyl(.3, .17, .16, 6), C.dark, [0, .7, 0]], [cone(.2, .46, 6), C.hot, [0, .98, 0], , , 'g'], [cone(.11, .28, 5), '#ffe2a6', [.03, .92, .05], , , 'g'], ...around(5, a => [cone(.05, .36, 4), C.wood, [Math.sin(a) * .52, .15, Math.cos(a) * .52], [Math.cos(a) * .35, 0, -Math.sin(a) * .35]])],
    depot: [[box(.95, .05, .8), C.dark, [0, .02, 0]], ...[[-.24, 0, C.teal], [.24, 0, C.rust], [0, .3, C.bone]].flatMap(([x, y, c]) => [[box(.42, .28, .7), c, [x, .19 + y, 0]], [box(.44, .03, .72), C.dark, [x, .19 + y, 0]]]), [box(.06, .06, .02), C.glow, [0, .52, .36], , , 'g']],
    kelp: [[box(.8, .06, .7), C.wood, [0, .16, 0]], ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => [cyl(.035, .035, .5, 5), C.dark, [x * .35, 0, z * .3]]), [box(.32, .26, .28), C.bone, [-.18, .32, -.14]], [box(.36, .04, .32), C.teal, [-.18, .47, -.14]], [box(.08, .1, .02), C.glow, [-.18, .32, .01], , , 'g'], [cyl(.02, .03, .6, 4), C.steel, [.26, .46, 0]], [cyl(.02, .02, .55, 4), C.steel, [.42, .72, .12], [0, -.6, 1.25]], ...[0, .12, .24].map(x => [cone(.05, .36, 4), '#c13a6b', [.5 + x * .5, .5, .1 + x], [Math.PI, 0, 0]])],
    drill: [...around(3, a => [cyl(.03, .05, .95, 4), C.steel, [Math.sin(a) * .26, .44, Math.cos(a) * .26], [-Math.cos(a) * .55, 0, Math.sin(a) * .55]]), [cyl(.1, .1, .22, 8), C.bone, [0, .88, 0]], [cone(.09, .62, 6), C.hot, [0, .46, 0], [Math.PI, 0, 0], , 's'], [gem(.16), C.gem, [.42, .12, .36], [.2, .4, .1], [.8, 1.5, .8], 'g'], [gem(.12), C.gem, [-.42, .1, .3], [.3, 0, -.3], [.8, 1.5, .8], 'g'], [box(.3, .22, .24), C.teal, [-.42, .11, -.32]]],
    geo: [[cyl(.2, .34, .7, 10), C.bone, [-.2, .35, -.1]], [cyl(.21, .21, .06, 10), C.hot, [-.2, .68, -.1]], [cyl(.14, .24, .5, 10), C.bone, [.3, .25, -.2]], [box(.62, .2, .3), C.teal, [.12, .1, .38]], [cyl(.05, .05, .6, 6), C.steel, [-.05, .12, .14], [Math.PI / 2, 0, 0]], [cyl(.05, .05, .6, 6), C.steel, [.36, .12, .12], [Math.PI / 2, 0, 0]], ...[-.1, .1, .3].map(x => [box(.09, .07, .02), C.glow, [x, .11, .54], , , 'g'])],
    dome: [[cyl(.42, .42, 1.1, 14, 1), '#9fe3dc', [0, .06, 0], [0, 0, Math.PI / 2]], [box(1.2, .08, .9), C.dark, [0, .02, 0]], ...[-.42, 0, .42].map(x => [ring(.43, .025, 18), C.bone, [x, .06, 0], [0, Math.PI / 2, 0]]), [box(1.06, .03, .1), C.leaf, [0, .475, 0], , , 'g'], [box(1.02, .03, .07), '#ffb08a', [0, .4, .26], [.8, 0, 0], , 'g'], [box(1.02, .03, .07), '#ffb08a', [0, .4, -.26], [-.8, 0, 0], , 'g']],
    turret: [[cyl(.3, .4, .22, 8), C.stone, [0, .11, 0]], [cyl(.09, .15, .62, 8), C.dark, [0, .5, 0]], ...[.42, .56, .7].map((y, i) => [ring(.17 - i * .02, .03), C.hot, [0, y, 0], [Math.PI / 2, 0, 0]]), [ball(.15, 10, 8), C.gem, [0, .94, 0], , , 'g']],
    pylon: [[cyl(.2, .3, .16, 6), C.bone, [0, .08, 0]], [cyl(.025, .07, 1.3, 6), C.steel, [0, .75, 0]], ...[.6, .9, 1.2].map((y, i) => [ring(.26 - i * .06, .025, 16), C.aqua, [0, y, 0], [Math.PI / 2, 0, 0], , 'g']), [gem(.09), C.gem, [0, 1.48, 0], , , 'g'], ...around(3, a => [cyl(.012, .012, .8, 3), C.dark, [Math.sin(a) * .22, .36, Math.cos(a) * .22], [-Math.cos(a) * .5, 0, Math.sin(a) * .5]])],
    outpost: [...tent(0, 0, .4), [cyl(.02, .02, .95, 4), C.steel, [.46, .47, .2]], [box(.3, .18, .015), C.hot, [.62, .82, .2]], [box(.24, .16, .2), C.rust, [-.46, .08, .3]], [box(.18, .14, .18), C.teal, [-.5, .07, .05]]],
    heart: [[cyl(.62, .72, .1, 6), C.stone, [0, .05, 0]], [cyl(.42, .5, .1, 6), C.dark, [0, .15, 0]], ...around(3, a => [ring(.6, .055, 16), C.bone, [0, .62, 0], [0, a / 2, 0]]), [gem(.28), '#ff8f9e', [0, .95, 0], , [1, 1.9, 1], 's'], ...around(6, a => [box(.08, .05, .08), C.gem, [Math.sin(a) * .56, .12, Math.cos(a) * .56], [0, a, 0], , 'g'])],
    // crews and creatures
    scout: [[box(.34, .16, .56), C.teal, [0, .2, 0]], [box(.28, .16, .26), C.aqua, [0, .34, .02]], ...[[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]].map(([x, z]) => [cyl(.1, .1, .08, 8), C.dark, [x * .21, .1, z * .22], [0, 0, Math.PI / 2]]), [cyl(.01, .01, .4, 3), C.steel, [-.1, .55, -.2]], [ball(.035, 6, 4), C.hot, [-.1, .76, -.2], , , 'g'], [box(.2, .04, .02), C.glow, [0, .22, .29], , , 'g']],
    warden: [[box(.3, .3, .24), C.bone, [0, .54, 0]], [box(.2, .16, .18), C.hot, [0, .76, .02]], [box(.16, .05, .02), C.glow, [0, .77, .12], , , 'g'], [box(.1, .38, .12), C.dark, [-.1, .2, 0]], [box(.1, .38, .12), C.dark, [.1, .2, 0]], [box(.1, .3, .12), C.teal, [-.22, .5, .02]], [cyl(.05, .06, .5, 6), C.steel, [.24, .52, .14], [Math.PI / 2, 0, 0]], [ball(.05, 6, 4), C.gem, [.24, .52, .4], , , 'g']],
    settler: [[box(.36, .3, .62), C.bone, [0, .3, -.08]], [box(.32, .22, .2), C.hot, [0, .26, .34]], [box(.38, .05, .64), C.teal, [0, .47, -.08]], ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => [cyl(.12, .12, .08, 8), C.dark, [x * .21, .12, z * .26], [0, 0, Math.PI / 2]]), [box(.24, .07, .02), C.glow, [0, .3, .45], , , 'g']],
    beast: [[gem(.26), '#24101f', [0, .36, 0], , [1, .75, 1.5]], [cone(.13, .34, 5), '#24101f', [0, .42, .42], [1.9, 0, 0]], [ball(.04, 5, 4), '#ff3b3b', [-.07, .46, .42], , , 'g'], [ball(.04, 5, 4), '#ff3b3b', [.07, .46, .42], , , 'g'], ...[-.24, 0, .24].flatMap(z => [-1, 1].map(s => [cone(.045, .56, 4), '#4d1e3b', [s * .3, .24, z], [0, 0, s * 2.6]])), ...[-.2, 0, .2].map(z => [cone(.05, .2, 4), '#ff3b5c', [0, .58, z], , , 'g'])],
    // scenery
    tree: [[cyl(.025, .05, .4, 4), '#4d2036', [0, .2, 0]], [cone(.17, .5, 6), '#a92a55', [0, .46, 0]], [cone(.13, .42, 6), '#c93e63', [0, .7, 0]], [cone(.07, .34, 5), '#f08a86', [0, .98, 0]]],
    tuft: [[cone(.035, .2, 3), '#ee7d78', [0, .1, 0], [.2, 0, .2]], [cone(.035, .16, 3), '#d8536a', [.05, .08, .03], [-.2, 0, -.3]]],
    peak: [[cone(.62, 1.05, 6), '#80626f', [0, .42, 0]], [cone(.225, .39, 6), '#f3eaf0', [0, .77, 0]], [cone(.36, .6, 5), '#6d5160', [.4, .22, .22], [0, .5, 0]]],
    shrub: [[cyl(.05, .06, .3, 5), '#c98a4a', [0, .15, 0]], [ball(.09, 6, 4), '#a35a3e', [0, .32, 0]]],
    ore: [[new T.DodecahedronGeometry(.2), '#5d4854', [-.18, .1, .1]], [new T.DodecahedronGeometry(.15), '#5d4854', [.22, .08, -.12]], [new T.DodecahedronGeometry(.09), '#ff9a62', [-.1, .25, .16]], [new T.DodecahedronGeometry(.07), '#ff9a62', [.26, .2, -.06]], [new T.DodecahedronGeometry(.07), '#ff9a62', [-.3, .22, .06]]],
    crystal: [[gem(.17), C.gem, [0, .26, 0], [.1, 0, .1], [.8, 2, .8]], [gem(.12), '#5fcfd0', [.2, .16, .1], [.3, 0, -.4], [.8, 1.9, .8]], [gem(.12), '#b9fff6', [-.2, .15, .05], [0, .4, .5], [.8, 1.8, .8]]],
    vent: [[cyl(.12, .34, .26, 8), '#3a2c34', [0, .13, 0]], [cyl(.09, .09, .02, 8), '#ff7a3d', [0, .262, 0]]],
    ruin: [...around(5, (a, i) => [box(.12, [.8, .5, .95, .3, .7][i], .14), '#cdb9a8', [Math.sin(a) * .42, [.4, .25, .47, .15, .35][i], Math.cos(a) * .42], [0, a, 0]]), [cyl(.52, .58, .06, 10), '#a08d86', [0, .03, 0]], [gem(.1), '#ffcf6b', [0, .3, 0]]],
    pod: [[ball(.2, 8, 6), C.bone, [0, .16, 0], [.4, 0, .3], [1, 1.35, 1]], [cyl(.205, .205, .07, 10), C.hot, [0, .17, 0], [.4, 0, .3]], [box(.5, .02, .4), '#ffb08a', [.3, .02, .24], [0, .5, 0]]],
    nest: [...around(7, (a, i) => [cone(.09, .7 + (i % 3) * .2, 5), '#2b1325', [Math.sin(a) * .36, .3, Math.cos(a) * .36], [-Math.cos(a) * .3, 0, Math.sin(a) * .3]]), [half(.26), '#7c1739', [0, 0, 0]], [ball(.09, 6, 5), '#ff5470', [.08, .24, .1]], [ball(.07, 6, 5), '#ff5470', [-.1, .22, -.02]]],
    puff: [[ball(.5, 8, 6), '#ffffff']]
  };
  const cache = {};
  const geo = k => cache[k] || (cache[k] = { lit: pick(k, x => !x), glow: pick(k, x => x === 'g'), spin: pick(k, x => x === 's') });
  function pick(k, f) { const p = defs[k].filter(x => f(x[5])); if (!p.length) return null; if (!f('s')) return merge(p); const o = p[0][2]; const g = merge(p.map(x => [x[0], x[1], [0, 0, 0], x[3], x[4]])); g.userData.at = o; return g; }
  function make(k) {
    const g = geo(k), o = new T.Group();
    if (g.lit) { const m = new T.Mesh(g.lit, lit); m.castShadow = m.receiveShadow = true; o.add(m); }
    if (g.glow) o.add(new T.Mesh(g.glow, glow));
    if (g.spin) { const m = new T.Mesh(g.spin, k === 'heart' ? glow : lit); m.position.set(...g.spin.userData.at); o.add(m); o.userData.spin = m; o.userData.axis = ['drill', 'heart'].includes(k) ? 'y' : 'z'; }
    return o;
  }
  return { make, solid: k => merge(defs[k]), lit, glow };
})();
