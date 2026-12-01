/* Goat Trip 3D — a tiny browser game for $FSG.
   Everything (goat, world, sounds, music) is generated in code: no external assets. */
import * as THREE from './vendor/three.module.js';

const $ = s => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;

/* deterministic world layout */
let seed = 1967;
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const disc = (maxR, minR = 0) => { const a = rnd() * TAU, r = minR + (maxR - minR) * Math.sqrt(rnd()); return [Math.cos(a) * r, Math.sin(a) * r]; };

/* ================= levels ================= */
const LV = [
  { n: 0, name: 'SOBER', trip: 0, hue: 0 },
  { n: 3, name: 'NIBBLE', trip: .12, hue: .22, toast: 'Your tongue fell out', sub: 'You decide to leave it there.' },
  { n: 7, name: 'COME-UP', trip: .4, hue: .5, toast: 'The hillside is breathing', sub: 'The sun is looking at you.' },
  { n: 12, name: 'TRIPPING BALLS', trip: .7, hue: .8, toast: 'Giant shrooms!', sub: 'Jump on them. They are bouncy. Probably real.' },
  { n: 18, name: 'LIFT-OFF', trip: .85, hue: .9, toast: 'Gravity is optional', sub: 'You grew wings. Hold SPACE to fly.' },
  { n: 35, name: 'FIRE GOAT', trip: 1, hue: 1, toast: 'You are the Fire Goat', sub: '2027 belongs to you.' },
];

/* ================= renderer / scene ================= */
const canvas = $('#c');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  $('#err').hidden = false; $('#err').textContent = 'This browser could not start WebGL, so the 3D game cannot run here.';
  $('#play').disabled = true; throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x9fd8ff, 70, 430);
const camera = new THREE.PerspectiveCamera(60, 1, .1, 1500);

const U = { uTime: { value: 0 }, uTrip: { value: 0 }, uHueAmt: { value: 0 } };

/* world-space wobble + hue cycling injected into the built-in materials */
const PROJECT = `
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
vec4 tripWp = modelMatrix * mvPosition;
tripWp.y += sin(tripWp.x * .12 + uTime * 1.1) * cos(tripWp.z * .1 + uTime * .9) * uTrip * 1.1;
tripWp.x += sin(tripWp.y * .35 + uTime * 1.7 + tripWp.z * .05) * uTrip * .22;
mvPosition = viewMatrix * tripWp;
gl_Position = projectionMatrix * mvPosition;
`;
const HUEFN = `
uniform float uTime; uniform float uHueAmt;
vec3 tripHue(vec3 c){
  float a = uHueAmt * (uTime * .7 + sin(gl_FragCoord.y * .012 + uTime * 1.3) * 1.6 + sin(gl_FragCoord.x * .009 - uTime) * 1.2);
  vec3 k = vec3(.57735); float ca = cos(a), sa = sin(a);
  vec3 r = c * ca + cross(k, c) * sa + k * dot(k, c) * (1. - ca);
  return mix(c, r * (1. + .25 * uHueAmt), min(1., uHueAmt * 1.2));
}
`;
function trippy(mat, hue = true) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = U.uTime; sh.uniforms.uTrip = U.uTrip; sh.uniforms.uHueAmt = U.uHueAmt;
    sh.vertexShader = 'uniform float uTime; uniform float uTrip;\n' + sh.vertexShader.replace('#include <project_vertex>', PROJECT);
    if (hue) sh.fragmentShader = HUEFN + sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.rgb = tripHue(gl_FragColor.rgb);');
  };
  mat.customProgramCacheKey = () => 'trip' + (hue ? 1 : 0);
  return mat;
}
const lam = (color, opt = {}, hue = true) => trippy(new THREE.MeshLambertMaterial({ color, flatShading: true, ...opt }), hue);

/* lights */
const hemi = new THREE.HemisphereLight(0xdff3ff, 0x4f7a3a, 1.25); scene.add(hemi);
const sunLight = new THREE.DirectionalLight(0xfff1c9, 1.9); sunLight.position.set(120, 180, 60); scene.add(sunLight);

/* ================= terrain ================= */
const WORLD_R = 172;
function groundH(x, z) {
  let h = Math.sin(x * .035) * Math.cos(z * .03) * 5 + Math.sin(x * .09 + 1.3) * Math.sin(z * .08 + .7) * 2 + Math.sin(x * .21 + z * .17) * .5;
  const r = Math.hypot(x, z);
  if (r > 150) { // a ring of mountains around the meadow
    const k = clamp((r - 150) / 60, 0, 1), e = k * k * (3 - 2 * k);
    h += e * (58 + Math.sin(Math.atan2(z, x) * 9) * 16 + Math.sin(Math.atan2(z, x) * 23 + 1) * 7) - clamp((r - 215) / 60, 0, 1) * 50;
  }
  return h;
}
{
  const g = new THREE.PlaneGeometry(560, 560, 180, 180); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  const g1 = new THREE.Color(0x3fae3a), g2 = new THREE.Color(0x8be05a), rock = new THREE.Color(0x7d7a86), snow = new THREE.Color(0xf4f8ff), dirt = new THREE.Color(0x9c8a4a);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), h = groundH(x, z); p.setY(i, h);
    const n = .5 + .5 * Math.sin(x * .13 + Math.sin(z * .11) * 2) * Math.cos(z * .09);
    c.copy(g1).lerp(g2, n);
    if (Math.sin(x * .05 + 2) * Math.sin(z * .06) > .82) c.lerp(dirt, .6);
    const r = Math.hypot(x, z);
    if (r > 158) c.lerp(rock, clamp((r - 158) / 14, 0, 1));
    if (h > 46) c.lerp(snow, clamp((h - 46) / 12, 0, 1));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  scene.add(new THREE.Mesh(g, lam(0xffffff, { vertexColors: true })));
}

/* ================= sky ================= */
const skyU = { top: { value: new THREE.Color(0x2f8cff) }, bot: { value: new THREE.Color(0xbfe9ff) }, uTime: U.uTime, uTrip: U.uTrip, uSpace: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `
    varying vec3 vDir; uniform vec3 top; uniform vec3 bot; uniform float uTime, uTrip, uSpace;
    float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
    void main(){
      vec3 d = normalize(vDir);
      vec3 c = mix(bot, top, smoothstep(-.05, .6, d.y));
      float a = atan(d.z, d.x);
      float s = sin(a * 6. + uTime * .6 + sin(d.y * 9. - uTime) * 2.) * .5 + .5;
      vec3 r = .5 + .5 * cos(6.2832 * (s * .6 + d.y + uTime * .08 + vec3(0., .33, .67)));
      c = mix(c, r, uTrip * .8 * smoothstep(-.15, .45, d.y));
      c = mix(c, vec3(.02, .0, .07), uSpace);
      c += step(.9982, hash(floor(d * 240.))) * uSpace;
      gl_FragColor = vec4(c, 1.);
    }`,
}));
scene.add(sky);

/* the sun (grows a face when you are no longer sober) */
function sunTex(face) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d');
  const g = x.createRadialGradient(128, 128, 20, 128, 128, 128);
  g.addColorStop(0, '#fffbe0'); g.addColorStop(.45, '#ffd400'); g.addColorStop(.62, 'rgba(255,170,0,.55)'); g.addColorStop(1, 'rgba(255,120,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  if (face) {
    x.fillStyle = '#14002b';
    x.beginPath(); x.ellipse(100, 112, 13, 17, 0, 0, TAU); x.ellipse(156, 112, 13, 17, 0, 0, TAU); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(104, 106, 5, 0, TAU); x.arc(160, 106, 5, 0, TAU); x.fill();
    x.strokeStyle = '#14002b'; x.lineWidth = 7; x.lineCap = 'round';
    x.beginPath(); x.arc(128, 132, 36, .15 * Math.PI, .85 * Math.PI); x.stroke();
    x.fillStyle = '#ff5fa2'; x.beginPath(); x.ellipse(128, 172, 12, 16, 0, 0, TAU); x.fill();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex(false), fog: false, depthWrite: false, transparent: true }));
const sunFace = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex(true), fog: false, depthWrite: false, transparent: true, opacity: 0 }));
for (const s of [sunSprite, sunFace]) { s.scale.setScalar(170); scene.add(s); }

/* ================= scenery ================= */
const dummy = new THREE.Object3D(), tmpC = new THREE.Color();
const trees = [];
{
  const N = 250;
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.22, .34, 2.2, 6), lam(0x7a4a22), N);
  const f1 = new THREE.InstancedMesh(new THREE.ConeGeometry(1.7, 3.4, 7), lam(0xffffff), N);
  const f2 = new THREE.InstancedMesh(new THREE.ConeGeometry(1.2, 2.8, 7), lam(0xffffff), N);
  for (let i = 0; i < N; i++) {
    const [x, z] = disc(166, 14), s = .8 + rnd() * 1.1, y = groundH(x, z);
    trees.push({ x, z, r: .5 * s, top: y + 7 * s });
    dummy.rotation.set(0, rnd() * TAU, 0); dummy.scale.setScalar(s);
    dummy.position.set(x, y + 1.1 * s, z); dummy.updateMatrix(); trunk.setMatrixAt(i, dummy.matrix);
    dummy.position.y = y + 3.6 * s; dummy.updateMatrix(); f1.setMatrixAt(i, dummy.matrix);
    dummy.position.y = y + 5.5 * s; dummy.updateMatrix(); f2.setMatrixAt(i, dummy.matrix);
    tmpC.setHSL(.3 + rnd() * .1, .55, .26 + rnd() * .14); f1.setColorAt(i, tmpC);
    tmpC.offsetHSL(0, 0, .06); f2.setColorAt(i, tmpC);
  }
  scene.add(trunk, f1, f2);
}
{ // rocks
  const N = 80, m = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), lam(0xffffff), N);
  for (let i = 0; i < N; i++) {
    const [x, z] = disc(168, 8), s = .4 + rnd() * 1.6;
    dummy.position.set(x, groundH(x, z) + s * .3, z); dummy.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); dummy.scale.set(s, s * (.6 + rnd() * .5), s);
    dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); tmpC.setHSL(.72, .06, .4 + rnd() * .2); m.setColorAt(i, tmpC);
  }
  scene.add(m);
}
{ // grass tufts + flowers
  const N = 3600, m = new THREE.InstancedMesh(new THREE.ConeGeometry(.09, .7, 3), lam(0xffffff), N);
  for (let i = 0; i < N; i++) {
    const [x, z] = disc(160), s = .6 + rnd() * 1.2;
    dummy.position.set(x, groundH(x, z) + .3 * s, z); dummy.rotation.set((rnd() - .5) * .4, rnd() * TAU, (rnd() - .5) * .4); dummy.scale.setScalar(s);
    dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); tmpC.setHSL(.27 + rnd() * .1, .7, .3 + rnd() * .2); m.setColorAt(i, tmpC);
  }
  scene.add(m);
  const F = 700, fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.13, 0), lam(0xffffff), F);
  for (let i = 0; i < F; i++) {
    const [x, z] = disc(158);
    dummy.position.set(x, groundH(x, z) + .32, z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(.7 + rnd());
    dummy.updateMatrix(); fl.setMatrixAt(i, dummy.matrix); tmpC.setHSL(rnd(), .9, .65); fl.setColorAt(i, tmpC);
  }
  scene.add(fl);
}
const clouds = [];
{
  const geo = new THREE.IcosahedronGeometry(1, 1), mat = lam(0xffffff, {}, true);
  for (let i = 0; i < 24; i++) {
    const g = new THREE.Group(), [x, z] = disc(260);
    for (let k = 0; k < 5; k++) {
      const m = new THREE.Mesh(geo, mat); m.position.set((rnd() - .5) * 14, (rnd() - .5) * 2.5, (rnd() - .5) * 7);
      m.scale.set(4 + rnd() * 4, 2.2 + rnd() * 1.8, 3 + rnd() * 3); g.add(m);
    }
    g.position.set(x, 55 + rnd() * 60, z); g.userData.v = .6 + rnd() * 1.2; scene.add(g); clouds.push(g);
  }
}

/* ================= shrooms ================= */
const CAPS = [0xff2e88, 0xffd400, 0x7dff3c, 0x21e6ff, 0xb44bff, 0xff5a1f];
function capTex(hex) {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const x = cv.getContext('2d');
  x.fillStyle = '#' + hex.toString(16).padStart(6, '0'); x.fillRect(0, 0, 128, 64);
  x.fillStyle = '#fff';
  for (let i = 0; i < 16; i++) { x.beginPath(); x.ellipse(Math.random() * 128, 6 + Math.random() * 44, 5 + Math.random() * 5, 4 + Math.random() * 4, 0, 0, TAU); x.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t;
}
const capGeo = new THREE.SphereGeometry(.42, 12, 6, 0, TAU, 0, Math.PI / 2); capGeo.scale(1, .78, 1);
const stemGeo = new THREE.CylinderGeometry(.1, .14, .46, 7);
const stemMat = lam(0xfff1d0, {}, false);
const capMats = CAPS.map(c => trippy(new THREE.MeshLambertMaterial({ map: capTex(c), emissive: c, emissiveIntensity: .35 }), false));
function makeShroom(ci) {
  const g = new THREE.Group();
  const s = new THREE.Mesh(stemGeo, stemMat); s.position.y = .23;
  const c = new THREE.Mesh(capGeo, capMats[ci]); c.position.y = .4;
  g.add(s, c); return g;
}
const shrooms = [];
function placeShroom(s) {
  if (s.air) { const [x, z] = disc(150); s.x = x; s.z = z; s.y = Math.max(groundH(x, z) + 14, 18 + Math.random() * 95); }
  else { const [x, z] = disc(158, 5); s.x = x; s.z = z; s.y = groundH(x, z); }
  s.g.position.set(s.x, s.y, s.z); s.g.visible = s.air ? state.wings : true; s.alive = true; s.pop = 0;
}
/* giant hallucinated shrooms: bouncy */
const giants = [];
{
  const sg = new THREE.CylinderGeometry(.55, .8, 4, 8), cg = new THREE.SphereGeometry(2.7, 14, 7, 0, TAU, 0, Math.PI / 2); cg.scale(1, .6, 1);
  for (let i = 0; i < 34; i++) {
    const [x, z] = disc(150, 18), s = .8 + rnd() * 1.1, g = new THREE.Group();
    const stem = new THREE.Mesh(sg, stemMat); stem.position.y = 2;
    const cap = new THREE.Mesh(cg, capMats[i % 6]); cap.position.y = 4;
    g.add(stem, cap); g.position.set(x, groundH(x, z) - .2, z); g.scale.setScalar(.001); g.visible = false; scene.add(g);
    giants.push({ g, cap, x, z, s, base: groundH(x, z) - .2, grow: 0, squash: 0 });
  }
}
/* the Mothershroom, far above the meadow */
const mother = new THREE.Group();
{
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.4, 9, 10), stemMat); stem.position.y = -4.5;
  const cg = new THREE.SphereGeometry(8, 20, 10, 0, TAU, 0, Math.PI / 2); cg.scale(1, .62, 1);
  const cap = new THREE.Mesh(cg, trippy(new THREE.MeshLambertMaterial({ map: capTex(0xffc400), emissive: 0xff8a00, emissiveIntensity: .7 }), false));
  mother.add(stem, cap); mother.position.set(0, 150, 0); mother.visible = false; scene.add(mother);
}

/* ================= the goat ================= */
function furTex() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d');
  x.fillStyle = '#fbf7ee'; x.fillRect(0, 0, 256, 256);
  x.fillStyle = '#c0762f';
  for (const [cx, cy, rx, ry] of [[60, 70, 54, 40], [190, 120, 60, 44], [110, 210, 50, 34], [236, 30, 40, 30], [10, 180, 34, 40]]) { x.beginPath(); x.ellipse(cx, cy, rx, ry, .4, 0, TAU); x.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function labelTex() {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const x = cv.getContext('2d');
  x.fillStyle = '#f2f2f2'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#111'; x.font = 'bold 30px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('Psilocybin', 128, 34);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function buildGoat() {
  const root = new THREE.Group(), tilt = new THREE.Group(), model = new THREE.Group();
  root.add(tilt); tilt.add(model);
  const fur = trippy(new THREE.MeshLambertMaterial({ map: furTex() }), false);
  const white = lam(0xfbf7ee, { flatShading: false }, false), brown = lam(0x8a5a2b, { flatShading: false }, false);
  const dark = lam(0x3a2414, {}, false), pink = lam(0xff7fa8, { flatShading: false }, false), cream = lam(0xf1e6c8, {}, false);
  const P = {};

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.43, .95, 6, 14), fur); body.rotation.x = Math.PI / 2; body.position.y = 1.02; body.scale.set(.95, 1, 1.05);
  model.add(body);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(.09, .32, 5), white); tail.position.set(0, 1.32, -.88); tail.rotation.x = -.9; model.add(tail); P.tail = tail;

  // neck + head
  const neck = new THREE.Group(); neck.position.set(0, 1.2, .52); neck.rotation.x = .55; model.add(neck); P.neck = neck;
  const nm = new THREE.Mesh(new THREE.CylinderGeometry(.19, .27, .8, 10), fur); nm.position.y = .36; neck.add(nm);
  const head = new THREE.Group(); head.position.set(0, .8, 0); head.rotation.x = -.35; neck.add(head); P.head = head;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(.27, 14, 10), white); skull.scale.set(.86, .9, 1.1); head.add(skull);
  const cheek = new THREE.Mesh(new THREE.SphereGeometry(.2, 10, 8), brown); cheek.scale.set(.9, .8, .9); cheek.position.set(0, .08, -.12); head.add(cheek);
  const snout = new THREE.Mesh(new THREE.SphereGeometry(.17, 12, 8), white); snout.scale.set(.9, .82, 1.35); snout.position.set(0, -.09, .3); head.add(snout);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(.06, 8, 6), pink); nose.scale.set(1.3, .8, .8); nose.position.set(0, -.05, .52); head.add(nose);
  P.eyes = [];
  for (const sx of [-1, 1]) {
    const eye = new THREE.Group(); eye.position.set(sx * .2, .07, .14); head.add(eye);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(.075, 10, 8), lam(0xf2dc7a, { flatShading: false }, false)); eye.add(ball);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(.04, 10, 8), lam(0x111111, { flatShading: false }, false)); pupil.scale.set(.4, .55, 1.25); pupil.position.x = sx * .052; eye.add(pupil);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(.082, 10, 6, 0, TAU, 0, Math.PI / 2), white); lid.rotation.z = sx * -.25; eye.add(lid);
    P.eyes.push({ pupil, lid, sx });
    const ear = new THREE.Mesh(new THREE.ConeGeometry(.1, .4, 5), white); ear.scale.set(1, 1, .35); ear.position.set(sx * .3, .1, -.08); ear.rotation.z = sx * -(Math.PI / 2 + .25); head.add(ear);
    (P.ears ||= []).push(ear);
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, .24, -.06), new THREE.Vector3(sx * .03, .4, -.25), new THREE.Vector3(sx * .08, .4, -.5), new THREE.Vector3(sx * .1, .3, -.62)]);
    const horn = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, .045, 6), lam(0x7a5a3a, {}, false)); horn.position.set(sx * .1, .2, -.04); head.add(horn);
  }
  const beard = new THREE.Mesh(new THREE.ConeGeometry(.07, .34, 5), cream); beard.rotation.x = Math.PI; beard.position.set(0, -.36, .2); head.add(beard); P.beard = beard;
  const tongue = new THREE.Group(); tongue.position.set(.05, -.17, .4); head.add(tongue); P.tongue = tongue;
  const tm = new THREE.Mesh(new THREE.CapsuleGeometry(.05, .34, 4, 8), pink); tm.scale.set(1.2, 1, .5); tm.position.y = -.2; tongue.add(tm); tongue.scale.setScalar(.001);

  // legs
  P.legs = [];
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const leg = new THREE.Group(); leg.position.set(sx * .24, .98, sz * .47); model.add(leg);
    const up = new THREE.Mesh(new THREE.CylinderGeometry(.1, .07, .84, 8), sz < 0 && sx > 0 ? brown : white); up.position.y = -.42; leg.add(up);
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(.085, .095, .14, 8), dark); hoof.position.y = -.9; leg.add(hoof);
    P.legs.push({ leg, diag: sx * sz });
  }
  const balls = new THREE.Group(); balls.position.set(0, .7, -.5); model.add(balls); P.balls = balls;
  for (const sx of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), pink); b.position.set(sx * .055, -.09, 0); balls.add(b); }

  // syringe (shows up with the wings)
  const syr = new THREE.Group(); syr.position.set(-.46, 1.08, -.18); syr.rotation.set(.2, 0, Math.PI / 2 + .25); model.add(syr); P.syringe = syr;
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(.075, .075, .5, 12), trippy(new THREE.MeshLambertMaterial({ map: labelTex() }), false)); barrel.rotation.y = Math.PI / 2; syr.add(barrel);
  const plunger = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .3, 6), lam(0xdddddd, {}, false)); plunger.position.y = .38; syr.add(plunger);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .03, 10), lam(0xdddddd, {}, false)); cap.position.y = .53; syr.add(cap);
  const needle = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .2, 4), lam(0x999999, {}, false)); needle.position.y = -.34; syr.add(needle);
  syr.visible = false;

  // wings
  const shape = new THREE.Shape(); shape.moveTo(0, .28);
  shape.quadraticCurveTo(1.2, .5, 2.7, .12);
  const tips = [[2.3, -.35], [1.9, -.5], [1.5, -.62], [1.1, -.7], [.7, -.72], [.3, -.66]];
  let px = 2.7; for (const [tx, ty] of tips) { shape.quadraticCurveTo((px + tx) / 2 + .12, ty - .16, tx, ty); px = tx; }
  shape.lineTo(0, -.45); shape.closePath();
  const wg = new THREE.ShapeGeometry(shape, 6); wg.rotateX(Math.PI / 2);
  const wg2 = wg.clone(); wg2.scale(.72, 1, .7); wg2.translate(0, .03, .08);
  const wm = lam(0xfbfbfb, { side: THREE.DoubleSide, flatShading: false, emissive: 0x8a8a8a }, false), wm2 = lam(0xd9dbe2, { side: THREE.DoubleSide, flatShading: false, emissive: 0x6c6e75 }, false);
  P.wings = [];
  for (const sx of [1, -1]) {
    const piv = new THREE.Group(); piv.position.set(sx * .2, 1.4, .18); model.add(piv);
    const inner = new THREE.Group(); inner.scale.x = sx; piv.add(inner);
    inner.add(new THREE.Mesh(wg, wm), new THREE.Mesh(wg2, wm2));
    piv.scale.setScalar(.001); piv.visible = false; P.wings.push({ piv, sx });
  }
  return { root, tilt, model, P };
}
const goat = buildGoat(); scene.add(goat.root);
const shadow = new THREE.Mesh(new THREE.CircleGeometry(.75, 16), trippy(new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .28, depthWrite: false }), false));
shadow.rotation.x = -Math.PI / 2; scene.add(shadow);

/* ================= horses (their year is over) ================= */
function buildHorse() {
  const g = new THREE.Group(), coat = lam([0x8b4a1f, 0x5a3a22, 0xb98a55, 0x2e2420][Math.floor(rnd() * 4)], {}, false), mane = lam(0x1d1410, {}, false);
  const b = new THREE.Mesh(new THREE.BoxGeometry(.6, .7, 1.7), coat); b.position.y = 1.3; g.add(b);
  const n = new THREE.Mesh(new THREE.BoxGeometry(.32, .9, .4), coat); n.position.set(0, 1.85, .85); n.rotation.x = .5; g.add(n);
  const h = new THREE.Mesh(new THREE.BoxGeometry(.3, .36, .7), coat); h.position.set(0, 2.25, 1.25); h.rotation.x = .25; g.add(h);
  const m = new THREE.Mesh(new THREE.BoxGeometry(.1, .8, .22), mane); m.position.set(0, 1.98, .66); m.rotation.x = .5; g.add(m);
  const t = new THREE.Mesh(new THREE.BoxGeometry(.12, .8, .12), mane); t.position.set(0, 1.15, -.92); t.rotation.x = .35; g.add(t);
  const legs = [];
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const l = new THREE.Group(); l.position.set(sx * .2, 1, sz * .68); g.add(l);
    const lm = new THREE.Mesh(new THREE.BoxGeometry(.16, 1, .16), coat); lm.position.y = -.5; l.add(lm); legs.push({ l, d: sx * sz });
  }
  return { g, legs };
}
const horses = [];
for (let i = 0; i < 9; i++) {
  const h = buildHorse(), [x, z] = disc(140, 22);
  Object.assign(h, { x, z, y: groundH(x, z), head: rnd() * TAU, turn: 0, t: rnd() * 5, fly: false, vx: 0, vy: 0, vz: 0, ft: 0, ph: rnd() * 6 });
  h.g.position.set(h.x, h.y, h.z); h.g.rotation.y = h.head;
  scene.add(h.g); horses.push(h);
}

/* ================= particles ================= */
const PN = 500, pPos = new Float32Array(PN * 3), pCol = new Float32Array(PN * 3), pData = [];
for (let i = 0; i < PN; i++) { pData.push({ life: 0, vx: 0, vy: 0, vz: 0, g: 0 }); pPos[i * 3 + 1] = -999; }
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
const dotCv = document.createElement('canvas'); dotCv.width = dotCv.height = 32;
{ const x = dotCv.getContext('2d'), g = x.createRadialGradient(16, 16, 2, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(.6, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); }
const points = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: .42, map: new THREE.CanvasTexture(dotCv), vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true }));
points.frustumCulled = false; scene.add(points);
let pNext = 0;
function emit(x, y, z, color, n = 1, spread = 3, up = 2, grav = 6, life = 1) {
  for (let k = 0; k < n; k++) {
    const i = pNext; pNext = (pNext + 1) % PN; const d = pData[i];
    pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = z;
    tmpC.set(color); pCol[i * 3] = tmpC.r; pCol[i * 3 + 1] = tmpC.g; pCol[i * 3 + 2] = tmpC.b;
    d.vx = (Math.random() - .5) * spread; d.vy = Math.random() * up + up * .3; d.vz = (Math.random() - .5) * spread; d.g = grav; d.life = life * (.6 + Math.random() * .6);
  }
}
function stepParticles(dt) {
  for (let i = 0; i < PN; i++) {
    const d = pData[i]; if (d.life <= 0) continue;
    d.life -= dt; d.vy -= d.g * dt;
    pPos[i * 3] += d.vx * dt; pPos[i * 3 + 1] += d.vy * dt; pPos[i * 3 + 2] += d.vz * dt;
    if (d.life <= 0) pPos[i * 3 + 1] = -999;
  }
  pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
}

/* ================= audio (all synthesized) ================= */
const AU = { ctx: null, out: null, bus: null, noise: null, muted: false, step: 0, next: 0 };
function initAudio() {
  const C = window.AudioContext || window.webkitAudioContext; if (!C || AU.ctx) return;
  const c = AU.ctx = new C();
  AU.out = c.createGain(); AU.out.gain.value = .55; AU.out.connect(c.destination);
  const delay = c.createDelay(1); delay.delayTime.value = .34; const fb = c.createGain(); fb.gain.value = .32; AU.fb = fb; AU.delay = delay;
  delay.connect(fb); fb.connect(delay); delay.connect(AU.out);
  AU.bus = c.createGain(); AU.bus.gain.value = .5; AU.bus.connect(AU.out); AU.bus.connect(delay);
  const len = c.sampleRate, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  AU.noise = buf; AU.next = c.currentTime + .1;
  setInterval(music, 90);
}
function tone(freq, t, dur, type = 'triangle', vol = .2, dest = AU.out, f2 = 0, detune = 0) {
  const c = AU.ctx; if (!c) return;
  const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  o.detune.value = detune;
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + .05); return o;
}
function noise(t, dur, freq, q = 1, vol = .3, type = 'bandpass', f2 = 0) {
  const c = AU.ctx; if (!c) return;
  const s = c.createBufferSource(); s.buffer = AU.noise; s.loop = true;
  const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q; if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(AU.out); s.start(t, Math.random()); s.stop(t + dur + .05);
}
const PENT = [0, 2, 4, 7, 9, 12, 14, 16, 19];
const semi = n => 220 * Math.pow(2, n / 12);
function music() {
  const c = AU.ctx; if (!c || c.state !== 'running') return;
  const trip = U.uTrip.value, bpm = 86 + trip * 44, sd = 60 / bpm / 2;
  if (AU.next < c.currentTime) AU.next = c.currentTime + .05;
  while (AU.next < c.currentTime + .25) {
    const s = AU.step++, t = AU.next, bar = Math.floor(s / 8);
    let idx = [0, 2, 4, 2, 5, 4, 2, 1][s % 8] + (bar % 4 === 2 ? 1 : 0) + (bar % 8 > 5 ? 2 : 0);
    if (Math.random() < trip * .45) idx += Math.floor(Math.random() * 4) - 1;
    idx = clamp(idx, 0, PENT.length - 1);
    if (s % 2 === 0 || trip > .3) tone(semi(PENT[idx]), t, sd * 1.8, trip > .6 ? 'sawtooth' : 'triangle', .1, AU.bus, 0, Math.sin(s * .7) * trip * 45);
    if (trip > .45 && s % 4 === 2) tone(semi(PENT[idx] + 7), t, sd * 1.2, 'sine', .07, AU.bus);
    if (s % 8 === 0) tone(semi([0, 0, 5, 7][bar % 4] - 24), t, sd * 7, 'triangle', .22, AU.out);
    if (trip > .25 && s % 2 === 1) noise(t, .04, 7000, 1, .05 + trip * .05, 'highpass');
    if (trip > .65 && s % 8 === 4) noise(t, .12, 1800, 2, .12);
    AU.next += sd;
  }
  AU.fb.gain.value = .3 + trip * .32;
}
const sfx = {
  munch() { const c = AU.ctx; if (!c) return; const t = c.currentTime; for (let i = 0; i < 3; i++) noise(t + i * .07, .05, 900 + i * 200, 3, .35); tone(520, t, .16, 'sine', .2, AU.out, 240); },
  baa() { const c = AU.ctx; if (!c) return; const t = c.currentTime, o = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(430, t); o.frequency.linearRampToValueAtTime(340, t + .7);
    l.frequency.value = 10; lg.gain.value = 28; l.connect(lg); lg.connect(o.frequency);
    f.type = 'bandpass'; f.frequency.value = 1150; f.Q.value = 2.5;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.5, t + .05); g.gain.setValueAtTime(.5, t + .5); g.gain.exponentialRampToValueAtTime(.0001, t + .75);
    o.connect(f); f.connect(g); g.connect(AU.out); o.start(t); l.start(t); o.stop(t + .8); l.stop(t + .8); },
  flap() { const c = AU.ctx; if (!c) return; noise(c.currentTime, .16, 700, .7, .16, 'lowpass', 200); },
  fart() { const c = AU.ctx; if (!c) return; const t = c.currentTime, o = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(95, t); o.frequency.linearRampToValueAtTime(60, t + .55);
    l.type = 'square'; l.frequency.value = 31; lg.gain.value = 26; l.connect(lg); lg.connect(o.frequency);
    f.type = 'lowpass'; f.frequency.value = 420;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.5, t + .03); g.gain.exponentialRampToValueAtTime(.0001, t + .6);
    o.connect(f); f.connect(g); g.connect(AU.out); o.start(t); l.start(t); o.stop(t + .65); l.stop(t + .65); },
  neigh() { const c = AU.ctx; if (!c) return; const t = c.currentTime, o = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), g = c.createGain();
    o.type = 'square'; o.frequency.setValueAtTime(1000, t); o.frequency.exponentialRampToValueAtTime(380, t + .8);
    l.frequency.value = 15; lg.gain.value = 90; l.connect(lg); lg.connect(o.frequency);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + .04); g.gain.exponentialRampToValueAtTime(.0001, t + .85);
    o.connect(g); g.connect(AU.out); o.start(t); l.start(t); o.stop(t + .9); l.stop(t + .9); },
  boing() { const c = AU.ctx; if (!c) return; const t = c.currentTime; const o = tone(170, t, .45, 'sine', .4, AU.out); if (o) { o.frequency.exponentialRampToValueAtTime(560, t + .12); o.frequency.exponentialRampToValueAtTime(230, t + .45); } },
  level() { const c = AU.ctx; if (!c) return; const t = c.currentTime; [0, 4, 7, 12, 16, 19].forEach((n, i) => tone(semi(n) * 2, t + i * .07, .4, 'square', .1, AU.bus)); },
};

/* ================= input ================= */
const keys = {}, inp = { jx: 0, jy: 0, jump: false, boost: false };
const once = { baa: false, trick: false, jump: false };
addEventListener('keydown', e => {
  if (e.repeat) { if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); return; }
  keys[e.code] = true;
  if (e.code === 'Space') { once.jump = true; e.preventDefault(); }
  if (e.code.startsWith('Arrow')) e.preventDefault();
  if (e.code === 'KeyE' || e.code === 'KeyB') once.baa = true;
  if (e.code === 'KeyQ') once.trick = true;
  if (e.code === 'KeyM') toggleMute();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
function toggleMute() { AU.muted = !AU.muted; if (AU.out) AU.out.gain.value = AU.muted ? 0 : .55; $('#mute').textContent = AU.muted ? '🔇' : '🔊'; }
$('#mute').addEventListener('click', toggleMute);

if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('is-touch');
{
  const joy = $('#joy'), nub = joy.firstElementChild; let id = null;
  const mv = t => { const r = joy.getBoundingClientRect(); let dx = (t.clientX - r.left - r.width / 2) / 50, dy = (t.clientY - r.top - r.height / 2) / 50;
    const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } inp.jx = -dx; inp.jy = -dy; nub.style.transform = `translate(${dx * 38}px,${dy * 38}px)`; };
  joy.addEventListener('touchstart', e => { e.preventDefault(); const t = e.changedTouches[0]; id = t.identifier; mv(t); }, { passive: false });
  joy.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === id) mv(t); }, { passive: false });
  const end = e => { for (const t of e.changedTouches) if (t.identifier === id) { id = null; inp.jx = inp.jy = 0; nub.style.transform = ''; } };
  joy.addEventListener('touchend', end); joy.addEventListener('touchcancel', end);
  const hold = (el, down, up) => { el.addEventListener('pointerdown', e => { e.preventDefault(); down(); }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, up); };
  hold($('#tJump'), () => { inp.jump = true; once.jump = true; }, () => { inp.jump = false; });
  hold($('#tBoost'), () => { inp.boost = true; }, () => { inp.boost = false; });
  $('#tBaa').addEventListener('pointerdown', e => { e.preventDefault(); once.baa = true; });
  $('#tRoll').addEventListener('pointerdown', e => { e.preventDefault(); once.trick = true; });
}

/* ================= game state ================= */
const state = {
  x: 0, y: groundH(0, 0), z: 0, vy: 0, heading: 0, speed: 0, ground: true, wings: false, wingGrow: 0,
  count: 0, level: 0, yeeted: 0, boostT: 0, boostCd: 0, trickT: 0, trickKind: 0, chomp: 0, walk: 0, flapT: 0, tongue: 0,
  running: false, space: false, mother: false, bubbleT: 0,
};
for (let i = 0; i < 46; i++) { const s = { g: makeShroom(i % 6), air: false }; scene.add(s.g); shrooms.push(s); placeShroom(s); }
for (let i = 0; i < 48; i++) { const s = { g: makeShroom(i % 6), air: true }; s.g.scale.setScalar(2.2); scene.add(s.g); shrooms.push(s); placeShroom(s); }
// a few easy ones right next to the start so nobody is lost
[[4, 7], [-6, 10], [9, 15]].forEach(([x, z], i) => { const s = shrooms[i]; s.x = x; s.z = z; s.y = groundH(x, z); s.g.position.set(x, s.y, z); });

const hCount = $('#hCount'), hLevel = $('#hLevel'), hBar = $('#hBar'), hAlt = $('#hAlt'), hHorse = $('#hHorse'), hint = $('#hint'), bubble = $('#bubble');
function toast(text, sub) {
  const d = document.createElement('div'); d.className = 'toast'; d.textContent = text;
  if (sub) { const s = document.createElement('small'); s.textContent = sub; d.appendChild(s); }
  $('#toasts').appendChild(d); setTimeout(() => d.remove(), 3700);
}
function say(text) { bubble.textContent = text; bubble.style.opacity = 1; state.bubbleT = 2.2; }
function flash() { const f = $('#flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
function updateHud() {
  hCount.textContent = state.count;
  const l = state.level, nx = LV[l + 1];
  hLevel.textContent = LV[l].name;
  hBar.style.width = (nx ? clamp((state.count - LV[l].n) / (nx.n - LV[l].n), 0, 1) * 100 : 100) + '%';
}
function setLevel(l) {
  state.level = l; const L = LV[l];
  if (L.toast) toast(L.toast, L.sub);
  sfx.level();
  if (l >= 3) giants.forEach(g => { g.g.visible = true; });
  if (l >= 4 && !state.wings) {
    state.wings = true; flash(); goat.P.syringe.visible = true; goat.P.wings.forEach(w => { w.piv.visible = true; });
    shrooms.forEach(s => { if (s.air && s.alive) s.g.visible = true; });
    mother.visible = !state.mother; hAlt.hidden = false; state.vy = 13; state.ground = false;
    hint.innerHTML = '<kbd>Space</kbd> hold to fly · <kbd>W</kbd> faster · <kbd>S</kbd> dive · <kbd>Shift</kbd> zoomies · <kbd>Q</kbd> barrel roll · <kbd>E</kbd> baa';
    setTimeout(() => toast('Look up', 'Something enormous is glowing above the meadow.'), 6000);
  }
  if (l >= 5) flash();
}
function eat(n = 1) {
  state.count += n; state.chomp = 1; sfx.munch();
  let l = state.level; while (LV[l + 1] && state.count >= LV[l + 1].n) l++;
  if (l !== state.level) for (let k = state.level + 1; k <= l; k++) setLevel(k);
  updateHud();
}
const BAA = [['baa.', 'BAAA', 'meh.', 'baa?'], ['BAAAA', 'my tongue is cold', 'baa (derogatory)'], ['the grass is talking', 'who put the sky there', 'I can taste purple'],
  ['my legs are spaghetti', '*screams in goat*', 'the sun owes me money'], ['I am a bird now', 'gravity is a rumour', 'BAAAAAAA'], ['I AM THE CALENDAR', '2027 IS MINE', 'the horse had its run']];
function baa() {
  const a = BAA[state.level]; say(a[Math.floor(Math.random() * a.length)]); sfx.baa();
  emit(state.x, state.y + 1.8, state.z, 0xffffff, 10, 4, 2, 1, .6);
  for (const h of horses) if (!h.fly && Math.hypot(h.x - state.x, h.z - state.z) < 14) { h.head = Math.atan2(h.x - state.x, h.z - state.z); h.t = 2.5; h.scared = 2.5; }
}

/* ================= update ================= */
const fwd = new THREE.Vector3(), camTarget = new THREE.Vector3(), look = new THREE.Vector3(), v3 = new THREE.Vector3();
const RAINBOW = [0xff2e88, 0xff5a1f, 0xffd400, 0x7dff3c, 0x21e6ff, 0xb44bff];
let camDist = 7, tPrev = performance.now(), time = 0;

function update(dt) {
  const S = state, P = goat.P;
  const ax = clamp((keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0) + inp.jx, -1, 1);
  const ay = clamp((keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) + inp.jy, -1, 1);
  const holdJump = keys.Space || inp.jump, wantBoost = keys.ShiftLeft || keys.ShiftRight || inp.boost;
  const flying = S.wings && !S.ground;

  // zoomies
  S.boostCd -= dt;
  if (wantBoost && S.boostCd <= 0 && S.boostT <= 0) { S.boostT = 1.3; S.boostCd = 2.6; sfx.fart(); say(['💨', 'pffft', 'excuse me', 'ZOOM'][Math.floor(Math.random() * 4)]); }
  const boosting = S.boostT > 0; if (boosting) S.boostT -= dt;

  // heading + speed
  S.heading += ax * dt * (flying ? 1.7 : 2.5) * (S.speed < 0 ? -1 : 1);
  let target;
  if (flying) target = 10 + ay * (ay > 0 ? 9 : 6);
  else target = ay > 0 ? ay * 6.5 : ay * 3;
  if (boosting) target = (flying ? 30 : 17);
  S.speed = lerp(S.speed, target, 1 - Math.exp(-dt * (flying ? 2 : 7)));
  fwd.set(Math.sin(S.heading), 0, Math.cos(S.heading));
  S.x += fwd.x * S.speed * dt; S.z += fwd.z * S.speed * dt;

  // trees
  for (const t of trees) {
    const dx = S.x - t.x, dz = S.z - t.z, d = Math.hypot(dx, dz), r = t.r + .45;
    if (d < r && S.y < t.top && d > .0001) { S.x = t.x + dx / d * r; S.z = t.z + dz / d * r; }
  }
  const rr = Math.hypot(S.x, S.z); if (rr > WORLD_R) { S.x *= WORLD_R / rr; S.z *= WORLD_R / rr; }

  // vertical
  const gh = groundH(S.x, S.z);
  if (once.jump && S.ground) { S.vy = 9.5; S.ground = false; if (S.wings) sfx.flap(); }
  if (S.ground) { S.y = gh; S.vy = 0; }
  else {
    if (S.wings) {
      if (holdJump) { S.vy = lerp(S.vy, 11, 1 - Math.exp(-dt * 3.5)); S.flapT -= dt; if (S.flapT <= 0) { sfx.flap(); S.flapT = .32; } }
      else { S.vy -= 11 * dt; const term = ay < -.3 ? -16 : -4.5; if (S.vy < term) S.vy = lerp(S.vy, term, 1 - Math.exp(-dt * 5)); }
    } else S.vy -= 25 * dt;
    S.y += S.vy * dt;
    if (S.y > 330) { S.y = 330; S.vy = Math.min(S.vy, 0); }
    if (S.y <= gh) { S.y = gh; S.ground = true; if (S.vy < -8) emit(S.x, gh + .2, S.z, 0xc9b98a, 10, 4, 2, 6, .5); S.vy = 0; }
  }
  // giant shroom trampolines
  if (S.level >= 3 && S.vy <= 0) for (const g of giants) {
    if (g.grow < .9) continue;
    const top = g.base + (4 + 2.7 * .6) * g.s, d = Math.hypot(S.x - g.x, S.z - g.z);
    if (d < 2.6 * g.s && S.y < top + .3 && S.y > top - 1.6 && (!S.ground || gh < top - 1.6)) {
      S.y = top; S.vy = 21; S.ground = false; g.squash = 1; sfx.boing(); emit(S.x, top, S.z, 0xffffff, 12, 5, 3, 6, .6);
    }
  }

  // tricks
  if (once.trick && S.trickT <= 0) {
    S.trickT = .8; S.trickKind = S.ground ? 1 : 0;
    if (S.ground) { S.vy = 10; S.ground = false; }
    say(S.trickKind ? 'backflip!' : 'wheee');
  }
  if (once.baa) baa();
  once.jump = once.baa = once.trick = false;

  // ----- goat pose -----
  goat.root.position.set(S.x, S.y, S.z); goat.root.rotation.y = S.heading;
  const air = !S.ground, moving = Math.abs(S.speed) > .4;
  let pitch = 0, roll = 0;
  if (air) { pitch = clamp(-S.vy * .035, -.5, .6); roll = -ax * (flying ? .55 : .15); }
  if (S.trickT > 0) { S.trickT -= dt; const k = 1 - clamp(S.trickT / .8, 0, 1), e = k * k * (3 - 2 * k); if (S.trickKind) pitch -= e * TAU; else roll += e * TAU; }
  goat.tilt.rotation.x = lerp(goat.tilt.rotation.x, pitch, S.trickT > 0 ? 1 : 1 - Math.exp(-dt * 8));
  goat.tilt.rotation.z = lerp(goat.tilt.rotation.z, roll, S.trickT > 0 ? 1 : 1 - Math.exp(-dt * 8));
  goat.tilt.position.y = S.trickT > 0 ? 1 : 0; goat.model.position.y = S.trickT > 0 ? -1 : 0;

  S.walk += Math.abs(S.speed) * dt * 2.1;
  const amp = air ? .25 : clamp(Math.abs(S.speed) / 6, 0, 1) * .75;
  for (const L of P.legs) L.leg.rotation.x = air ? .35 * L.diag * Math.sin(time * 3) + (L.leg.position.z > 0 ? -.45 : .5) : Math.sin(S.walk) * amp * L.diag;
  goat.model.position.y += moving && !air ? Math.abs(Math.sin(S.walk)) * .05 : 0;
  S.chomp = Math.max(0, S.chomp - dt * 3);
  P.neck.rotation.x = .55 + Math.sin(time * 1.3) * .04 + Math.sin(S.chomp * Math.PI * 3) * .35 * S.chomp + (moving ? Math.sin(S.walk * 2) * .04 : 0);
  P.head.rotation.z = Math.sin(time * .8) * .06 * (1 + S.level);
  P.tail.rotation.z = Math.sin(time * 9) * .4;
  P.balls.rotation.x = Math.sin(S.walk + 1) * amp * .9 + Math.sin(time * 5) * .1; P.balls.rotation.z = Math.sin(time * 4.3) * .2;
  P.ears.forEach((e, i) => { e.rotation.x = Math.sin(time * 2 + i) * .15 + (air ? -.4 : 0); });
  S.tongue = lerp(S.tongue, S.level >= 1 ? 1 : 0, 1 - Math.exp(-dt * 2));
  P.tongue.scale.setScalar(Math.max(.001, S.tongue)); P.tongue.rotation.x = .25 + Math.sin(S.walk * 2) * .2 - clamp(S.speed * .03, -.2, .6); P.tongue.rotation.z = Math.sin(time * 3.1) * .25;
  for (const e of P.eyes) { e.lid.rotation.x = -.15 - S.level * .12 - (S.level >= 3 ? .9 : 0); e.pupil.scale.set(.4 + S.level * .04, .55 + S.level * .22, 1.25 + S.level * .05); }
  S.wingGrow = lerp(S.wingGrow, S.wings ? 1 : 0, 1 - Math.exp(-dt * 1.6));
  const flapSpeed = holdJump && air ? 17 : air ? 4 : 2, flapAmp = holdJump && air ? .75 : air ? .16 : .08;
  const fa = Math.sin(time * flapSpeed) * flapAmp + (air ? .12 : .75);
  for (const w of P.wings) { w.piv.scale.setScalar(Math.max(.001, S.wingGrow)); w.piv.rotation.z = fa * w.sx; w.piv.rotation.y = air ? 0 : -.5 * w.sx; }

  shadow.position.set(S.x, gh + .06, S.z); const hgt = S.y - gh; shadow.scale.setScalar(clamp(1 - hgt / 40, .25, 1)); shadow.material.opacity = clamp(.3 - hgt / 150, .05, .3);

  // trails
  if (boosting) { v3.copy(fwd).multiplyScalar(-1.1); for (let k = 0; k < 3; k++) emit(S.x + v3.x, S.y + .9 + Math.random() * .4, S.z + v3.z, RAINBOW[(Math.floor(time * 30) + k) % 6], 1, 1.2, .6, .5, .9); }
  if (S.level >= 5 && Math.random() < .8) emit(S.x - fwd.x, S.y + .9, S.z - fwd.z, [0xff3d00, 0xffb300, 0xffe45c][Math.floor(Math.random() * 3)], 2, 1.6, 1.6, -2, .7);

  // ----- shrooms -----
  for (const s of shrooms) {
    if (!s.alive) { s.pop -= dt; if (s.pop <= 0) placeShroom(s); continue; }
    if (s.air && !S.wings) continue;
    s.g.rotation.y += dt * (s.air ? 1.5 : .6);
    if (s.air) s.g.position.y = s.y + Math.sin(time * 1.6 + s.x) * .8;
    else s.g.scale.setScalar(1 + Math.sin(time * 3 + s.x) * .06 * (1 + S.level));
    const dx = s.x - S.x, dz = s.z - S.z, dy = s.g.position.y + .4 - (S.y + .8), reach = s.air ? 2.6 : 1.5;
    if (dx * dx + dz * dz + dy * dy < reach * reach) {
      s.alive = false; s.g.visible = false; s.pop = 3 + Math.random() * 5;
      emit(s.x, s.g.position.y + .5, s.z, RAINBOW[Math.floor(Math.random() * 6)], 14, 4, 3, 7, .7); eat(1);
    }
  }
  if (mother.visible) {
    mother.rotation.y += dt * .3; mother.position.y = 150 + Math.sin(time * .6) * 2;
    if (Math.hypot(S.x, S.z) < 9 && Math.abs(S.y - mother.position.y) < 7) {
      S.mother = true; mother.visible = false; flash();
      for (let k = 0; k < 120; k++) emit(S.x, S.y, S.z, RAINBOW[k % 6], 1, 22, 10, 4, 1.8);
      toast('You ate the Mothershroom', 'She was holding the sky up. Oh well.'); eat(Math.max(15, LV[5].n - S.count));
    }
  }
  for (const g of giants) {
    if (S.level >= 3 && g.grow < 1) g.grow = Math.min(1, g.grow + dt * (.25 + (g.x * 7 % 1 + 1) * .12));
    g.squash = Math.max(0, g.squash - dt * 2.5);
    const sq = 1 - Math.sin(g.squash * Math.PI) * .25, e = g.grow * g.grow * (3 - 2 * g.grow);
    if (g.g.visible) { g.g.scale.set(g.s * e * (2 - sq), Math.max(.001, g.s * e * sq * (1 + Math.sin(time * 2 + g.x) * .04)), g.s * e * (2 - sq)); g.cap.rotation.y += dt * .2; }
  }

  // ----- horses -----
  for (const h of horses) {
    if (h.fly) {
      h.ft += dt; h.vy -= 6 * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.z += h.vz * dt;
      h.g.rotation.x += dt * 7; h.g.rotation.z += dt * 4;
      if (h.ft > 7) { const [x, z] = disc(140, 20); Object.assign(h, { x, z, y: groundH(x, z), fly: false, ft: 0 }); h.g.rotation.set(0, 0, 0); }
    } else {
      h.t -= dt; if (h.t <= 0) { h.t = 2 + Math.random() * 5; h.turn = (Math.random() - .5) * 1.2; h.walk = Math.random() < .7; }
      h.scared = Math.max(0, (h.scared || 0) - dt);
      const sp = h.scared > 0 ? 7 : h.walk ? 1.4 : 0; h.head += h.turn * dt * (h.scared > 0 ? 0 : 1);
      h.x += Math.sin(h.head) * sp * dt; h.z += Math.cos(h.head) * sp * dt;
      if (Math.hypot(h.x, h.z) > 150) h.head += Math.PI * dt;
      h.y = groundH(h.x, h.z); h.ph += sp * dt * 2.4;
      for (const L of h.legs) L.l.rotation.x = Math.sin(h.ph) * .5 * L.d * (sp ? 1 : 0);
      h.g.rotation.y = h.head;
      if (Math.hypot(h.x - S.x, h.z - S.z) < 1.7 && Math.abs(S.y - h.y) < 2.2) {
        h.fly = true; h.ft = 0; const k = 9 + Math.abs(S.speed) * .8; h.vx = fwd.x * k + (Math.random() - .5) * 4; h.vz = fwd.z * k + (Math.random() - .5) * 4; h.vy = 34;
        S.yeeted++; hHorse.hidden = false; hHorse.textContent = '🐴 yeeted: ' + S.yeeted; sfx.neigh();
        emit(h.x, h.y + 1.5, h.z, 0xffd400, 18, 7, 5, 6, .8);
        if (S.yeeted === 1) toast('Horse yeeted', 'The horse had its run.');
        else if (S.yeeted % 5 === 0) toast(S.yeeted + ' horses in orbit', 'Their year is very over.');
      }
    }
    h.g.position.set(h.x, h.y, h.z);
  }
  for (const c of clouds) { c.position.x += c.userData.v * dt; if (c.position.x > 300) c.position.x = -300; }

  // ----- trip + atmosphere -----
  const L = LV[S.level];
  U.uTrip.value = lerp(U.uTrip.value, L.trip, 1 - Math.exp(-dt * .8));
  U.uHueAmt.value = lerp(U.uHueAmt.value, L.hue, 1 - Math.exp(-dt * .8));
  const trip = U.uTrip.value, space = clamp((S.y - 170) / 130, 0, 1);
  skyU.uSpace.value = space;
  if (space > .6 && !S.space) { S.space = true; toast('You left the atmosphere', 'Nobody has seen you touch grass since.'); }
  if (S.level >= 5) { skyU.top.value.lerp(tmpC.set(0xff3d00), dt * .6); skyU.bot.value.lerp(tmpC.set(0xffc23d), dt * .6); }
  tmpC.setHSL((.55 + trip * time * .05) % 1, .6 + trip * .3, .78 - trip * .12); if (S.level >= 5) tmpC.set(0xff9a4a);
  scene.fog.color.lerp(tmpC, dt * 2);
  if (space > 0) scene.fog.color.lerp(tmpC.set(0x05000f), space);
  scene.fog.far = 430 - trip * 120;
  sunFace.material.opacity = lerp(sunFace.material.opacity, S.level >= 2 ? 1 : 0, dt);
  const ss = 170 * (1 + trip * .5 + Math.sin(time * 2) * .06 * trip);
  for (const s of [sunSprite, sunFace]) { s.position.set(camera.position.x + 380, camera.position.y + 300 + Math.sin(time * .7) * 30 * trip, camera.position.z + 240); s.scale.setScalar(ss); }
  sunFace.material.rotation = Math.sin(time * .9) * .3 * trip;
  sky.position.copy(camera.position);

  // ----- camera -----
  camDist = lerp(camDist, flying ? 10.5 : 7, dt * 2);
  camTarget.set(S.x - fwd.x * camDist, S.y + 3 + (flying ? 1.2 : 0), S.z - fwd.z * camDist);
  camera.position.lerp(camTarget, 1 - Math.exp(-dt * 4.5));
  const minY = groundH(camera.position.x, camera.position.z) + 1.2; if (camera.position.y < minY) camera.position.y = minY;
  look.set(S.x + fwd.x * 2, S.y + 1.3, S.z + fwd.z * 2); camera.lookAt(look);
  camera.rotation.z += Math.sin(time * .7) * .07 * trip;
  const fov = 60 + Math.sin(time * 1.3) * 7 * trip + (boosting ? 14 : 0) + (flying ? 6 : 0);
  if (Math.abs(camera.fov - fov) > .05) { camera.fov = lerp(camera.fov, fov, dt * 5); camera.updateProjectionMatrix(); }

  // ----- hud bits -----
  if (S.wings) hAlt.textContent = 'ALT ' + Math.max(0, Math.round(S.y - gh)) + ' m';
  if (S.bubbleT > 0) {
    S.bubbleT -= dt; v3.set(S.x, S.y + 2.6, S.z).project(camera);
    bubble.style.transform = `translate(${((v3.x * .5 + .5) * innerWidth + 14).toFixed(0)}px,${((-v3.y * .5 + .5) * innerHeight - 50).toFixed(0)}px)`;
    if (S.bubbleT <= 0) bubble.style.opacity = 0;
  }
  stepParticles(dt);
}

/* ================= loop ================= */
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
camera.position.set(0, state.y + 3.5, -8); camera.lookAt(0, state.y + 1.2, 0);

const CAPTURE = new URLSearchParams(location.search).has('capture'); // frame-by-frame mode used to record footage
function frame(now) {
  if (CAPTURE) return;
  const dt = Math.min(.05, (now - tPrev) / 1000); tPrev = now;
  if (state.running) { time += dt; U.uTime.value = time; update(dt); }
  else { // slow orbit behind the start screen
    const a = now / 6000; camera.position.set(Math.sin(a) * 7, state.y + 2.6, Math.cos(a) * 7); camera.lookAt(0, state.y + 1.1, 0);
    sky.position.copy(camera.position); for (const s of [sunSprite, sunFace]) s.position.set(camera.position.x + 380, camera.position.y + 300, camera.position.z + 240);
    goat.root.position.set(0, state.y, 0); shadow.position.set(0, state.y + .06, 0);
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

$('#play').addEventListener('click', () => {
  $('#start').hidden = true; initAudio(); if (AU.ctx && AU.ctx.state === 'suspended') AU.ctx.resume();
  state.running = true; tPrev = performance.now(); updateHud();
  toast('Find the shrooms', 'They glow a little. Walk into them to eat.');
});
document.addEventListener('visibilitychange', () => { if (AU.ctx) document.hidden ? AU.ctx.suspend() : AU.ctx.resume(); });

/* little cheat for the curious: FSG.eat(10) in the console */
window.FSG = { eat: n => eat(n || 1), state };
if (CAPTURE) {
  document.body.classList.add('capture'); $('#start').hidden = true; state.running = true;
  Object.assign(window.FSG, {
    keys, inp, once, U, groundH, world: { horses, shrooms, giants, mother, goat, camera, scene, clouds, trees },
    sim(dt) { time += dt; U.uTime.value = time; update(dt); },
    step(dt, cam) { time += dt; U.uTime.value = time; update(dt); if (cam) cam(camera, state, time); sky.position.copy(camera.position); renderer.render(scene, camera); },
  });
}
