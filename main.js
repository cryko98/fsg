/* =========================================================
   $FSG — edit these when the token is live
   ========================================================= */
const CONFIG = {
  ca: 'COMING SOON',                // contract address
  links: {
    buy: '#',                       // e.g. https://pump.fun/coin/<CA> or https://jup.ag/swap/SOL-<CA>
    chart: '#',                     // e.g. https://dexscreener.com/solana/<CA>
    x: '#',                         // e.g. https://x.com/<handle>
  },
  fireGoat: '2027-02-06T00:00:00+08:00', // Chinese New Year 2027 — Year of the Fire Goat
};

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- links + contract address ---------- */
$$('[data-link]').forEach(a => {
  const url = CONFIG.links[a.dataset.link];
  if (!url) return;
  a.href = url;
  if (/^https?:/.test(url)) { a.target = '_blank'; a.rel = 'noopener'; }
});
const caText = $('#caText'), caHint = $('#caHint');
caText.textContent = CONFIG.ca;
function copyCA(btn) {
  const done = msg => {
    const el = btn === $('#ca') ? caHint : btn, old = el.textContent;
    el.textContent = msg; setTimeout(() => (el.textContent = old), 1400);
  };
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(CONFIG.ca)) return done('soon™');
  navigator.clipboard.writeText(CONFIG.ca).then(() => done('copied!'), () => done('copy failed'));
}
$('#ca').addEventListener('click', e => copyCA(e.currentTarget));
$$('[data-copy]').forEach(b => b.addEventListener('click', () => copyCA(b)));

/* ---------- wavy title letters ---------- */
const PAL = ['#ff2e88', '#ffd400', '#7dff3c', '#21e6ff', '#ff5a1f', '#b44bff'];
let li = 0;
$$('[data-split]').forEach(w => {
  const txt = w.textContent; w.textContent = '';
  [...txt].forEach(ch => {
    const s = document.createElement('span');
    s.className = 'l'; s.textContent = ch; s.setAttribute('aria-hidden', 'true');
    s.style.setProperty('--i', li);
    s.style.setProperty('--c', PAL[li % PAL.length]);
    s.style.setProperty('--s1', PAL[(li + 2) % PAL.length]);
    s.style.setProperty('--s2', PAL[(li + 3) % PAL.length]);
    w.appendChild(s); li++;
  });
});

/* ---------- marquee ---------- */
const bandText = [
  ['$FSG', 'GOATS EAT SHROOMS', 'TRIP BALLS', 'GRAVITY IS OPTIONAL', 'NEVER TOUCH GRASS'],
  ['YEAR OF THE FIRE GOAT', '火羊 2027', 'THE HORSE HAD ITS RUN', 'ABSOLUTELY ZOOTED', 'TIME FOR THE GOAT TO FLY'],
];
$$('.band .run').forEach((run, i) => {
  const one = bandText[i].map(t => `<span>${t}<img src="assets/goat-sm.webp" alt=""></span>`).join('');
  run.innerHTML = one.repeat(6);
});

/* ---------- pointer + scroll state ---------- */
const mouse = { x: .5, y: .5, tx: .5, ty: .5 };
addEventListener('pointermove', e => { mouse.tx = e.clientX / innerWidth; mouse.ty = e.clientY / innerHeight; }, { passive: true });
let scrollN = 0;
addEventListener('scroll', () => { scrollN = scrollY / innerHeight; }, { passive: true });

/* ---------- dose ---------- */
const LABELS = ['SOBER', 'NIBBLE', 'COME-UP', 'TRIPPING BALLS', 'LIFT-OFF', 'FIRE GOAT'];
let dose = 0, doseSmooth = 0;
const sky = $('#sky'), pips = $$('.pips i');
function spawnGoat(n = 1) {
  if (reduced) return;
  for (let k = 0; k < n; k++) {
    const g = document.createElement('img');
    g.src = 'assets/goat-sm.webp'; g.alt = ''; g.className = 'flyer' + (Math.random() < .4 ? ' rtl' : '');
    const w = 110 + Math.random() * 240;
    g.style.setProperty('--w', w + 'px');
    g.style.setProperty('--y0', Math.random() * 85 + 'vh');
    g.style.setProperty('--y1', Math.random() * 85 + 'vh');
    g.style.setProperty('--dur', 3.5 + Math.random() * 5 + 's');
    g.style.setProperty('--hue', Math.random() * 360 + 'deg');
    g.style.setProperty('--glow', Math.floor(Math.random() * 360));
    g.style.setProperty('--rot', (Math.random() * 30 - 15) + 'deg');
    g.style.animationDelay = k * 0.18 + 's';
    g.addEventListener('animationend', () => g.remove());
    sky.appendChild(g);
  }
}
function setDose(d) {
  dose = Math.max(0, Math.min(5, d));
  document.body.dataset.dose = dose;
  document.documentElement.style.setProperty('--dose', dose);
  $('#doseLabel').textContent = LABELS[dose];
  pips.forEach((p, i) => p.classList.toggle('on', i < dose));
  const hint = $('#patchHint');
  if (hint) hint.innerHTML = dose === 0 ? '<i>👇</i> Click the shrooms to feed the goat <i>👇</i>'
    : dose < 5 ? '<i>🍄</i> ' + dose + ' / 5 eaten — keep clicking <i>🍄</i>'
    : '<i>🔥</i> He is gone. You did this. <i>🔥</i>';
}
function eat() {
  if (dose >= 5) { spawnGoat(8); flash(); return; }
  setDose(dose + 1);
  spawnGoat(dose + 1);
  if (dose === 5) flash();
}
function flash() {
  if (reduced) return;
  const f = $('#flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
}
$('#doseBtn').addEventListener('click', eat);
$('#soberBtn').addEventListener('click', () => {
  setDose(0);
  $$('.shroom.eaten').forEach(s => s.classList.remove('eaten'));
});
$$('.patch .shroom').forEach(s => s.addEventListener('click', () => {
  if (s.classList.contains('eaten')) return;
  s.classList.add('eaten'); eat();
}));
// a lone goat drifts by every now and then
setInterval(() => { if (!document.hidden && Math.random() < .5 + dose * .1) spawnGoat(1 + (dose > 2)); }, 7000);

/* ---------- lore: chapter reveal + hypno disc ---------- */
const hypno = $('#hypno'), clock = $('#clock');
const io = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) {
    e.target.classList.add('in');
    hypno.dataset.ch = e.target.dataset.ch;
    clock.textContent = e.target.dataset.clock;
  }
}), { rootMargin: '-35% 0px -35% 0px' });
const ioIn = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && e.target.classList.add('in')), { threshold: .15 });
$$('.chapter').forEach(c => { io.observe(c); ioIn.observe(c); });

/* ---------- goat oracle ---------- */
const PROPHECIES = [
  'The grass is not greener on the other side. The grass is purple. Always was.',
  'Sell? I do not have hands.',
  'Wings are just legs that believed in themselves.',
  'I have four stomachs and every single one of them is tripping.',
  'The shepherd is looking for me. The shepherd is also a cloud now.',
  'I saw the top once. I flew past it.',
  'The fence was a suggestion.',
  'My tongue has been out since Tuesday. It knows things now.',
  'I licked the sun. Tastes like 1967.',
  'Somebody tell the wolf I am a bird now.',
  'You are not holding a bag. The bag is holding you. Gently.',
  'I do not chase pumps. I chase a butterfly that owes me money.',
  'I asked the mountain for directions. It said up. Good mountain.',
  'Time is a flat pasture and I ate it.',
  'Every candle is green if you squint hard enough.',
  'The syringe is decorative.',
  'I forgot which way is down, so the chart only has one option.',
  'Baaaa. Translation: baaaa.',
  'In 2027 the calendar turns into me. I have seen the paperwork.',
  'I am not lost. The ground is.',
];
const METAS = ['Confidence: 420%', 'Source: a cloud told him', 'Peer reviewed by three other goats', 'Accuracy: yes',
  'Verified by the moon', 'Pupils: enormous', 'He has not blinked since', 'Said while upside down'];
const oText = $('#oracleText'), oNo = $('#oracleNo'), oMeta = $('#oracleMeta'), oGoat = $('#oracleGoat'), oShare = $('#oracleShare');
let deck = [], typing = 0;
function setShare(line) {
  oShare.href = 'https://x.com/intent/post?text=' + encodeURIComponent('The goat has spoken: "' + line + '" $FSG');
}
function ask() {
  if (!deck.length) deck = PROPHECIES.map((_, i) => i).sort(() => Math.random() - .5);
  const line = PROPHECIES[deck.pop()];
  oNo.textContent = 'Prophecy №' + String(Math.floor(Math.random() * 900) + 100);
  oMeta.textContent = METAS[Math.floor(Math.random() * METAS.length)];
  setShare(line);
  oGoat.classList.remove('talk'); void oGoat.offsetWidth; oGoat.classList.add('talk');
  clearInterval(typing);
  if (reduced) { oText.textContent = line; return; }
  let n = 0; oText.textContent = '';
  typing = setInterval(() => { oText.textContent = line.slice(0, ++n); if (n >= line.length) clearInterval(typing); }, 22);
}
setShare('Wings are just legs that believed in themselves.');
$('#oracleBtn').addEventListener('click', ask);
oGoat.addEventListener('click', ask);

/* ---------- mini game: stay high (tap to flap, collect shrooms) ---------- */
(() => {
  const arena = $('#arena'), goat = $('#gGoat'), over = $('#gOver'), msg = $('#gMsg');
  const scoreEl = $('#gScore'), bestEl = $('#gBest'), startBtn = $('#gStart');
  const CAPS = ['#ff2e88', '#ffd400', '#7dff3c', '#21e6ff', '#b44bff', '#ff5a1f'];
  const pick = () => CAPS[Math.floor(Math.random() * CAPS.length)];
  let best = 0;
  try { best = +localStorage.getItem('fsg-fly-best') || 0; } catch (e) {}
  bestEl.textContent = best;

  let state = 'idle', W = 0, H = 0, y = 0, vy = 0, score = 0, last = 0, nextObs = 0, deadAt = 0;
  let obs = [], shr = [];

  const spacing = () => Math.max(230, Math.min(340, W * .42));
  function addShroom(x, yy) {
    const el = document.createElement('span');
    el.className = 'g-item'; el.style.setProperty('--s', '40px'); el.style.setProperty('--cap', pick());
    el.innerHTML = '<svg viewBox="0 0 100 120"><use href="#shroom"/></svg>';
    arena.appendChild(el);
    shr.push({ el, x, y: yy, wob: Math.random() * 6 });
  }
  function addObs() {
    const gap = Math.max(H * .36, H * .48 - score * 1.5);
    const g0 = H * .1 + Math.random() * (H * .8 - gap - 16), g1 = g0 + gap;
    const w = Math.max(50, Math.min(76, W * .1)), x = W + 30;
    const top = document.createElement('div'), bot = document.createElement('div');
    top.className = bot.className = 'g-pipe';
    top.style.cssText = 'width:' + w + 'px;--w:' + w + 'px;height:' + g0 + 'px;--cap:' + pick();
    bot.style.cssText = 'width:' + w + 'px;--w:' + w + 'px;height:' + (H - g1) + 'px;--cap:' + pick();
    arena.append(top, bot);
    obs.push({ top, bot, x, w, g0, g1 });
    addShroom(x + w / 2 - 20, g0 + gap / 2 - 20 + (Math.random() - .5) * gap * .4);
    if (Math.random() < .65) addShroom(x + w / 2 + spacing() / 2 - 20, H * .15 + Math.random() * H * .6);
  }
  function pop(x, yy, text, bad) {
    const p = document.createElement('span');
    p.className = 'g-pop' + (bad ? ' bad' : ''); p.textContent = text;
    p.style.left = x + 'px'; p.style.top = yy + 'px';
    arena.appendChild(p); setTimeout(() => p.remove(), 700);
  }
  function clear() { obs.forEach(o => { o.top.remove(); o.bot.remove(); }); shr.forEach(s => s.el.remove()); obs = []; shr = []; }
  function placeGoat(now) {
    const gw = goat.offsetWidth, gh = goat.offsetHeight;
    const rot = Math.max(-22, Math.min(55, vy / 11));
    goat.style.transform = 'translate3d(' + (W * .22 - gw / 2).toFixed(1) + 'px,' + (y - gh / 2).toFixed(1) + 'px,0) rotate(' + rot.toFixed(1) + 'deg) scaleX(-1)';
  }
  function die(how) {
    state = 'dead'; deadAt = performance.now();
    arena.classList.remove('hit'); void arena.offsetWidth; arena.classList.add('hit');
    if (score > best) { best = score; bestEl.textContent = best; try { localStorage.setItem('fsg-fly-best', best); } catch (e) {} }
    const verdict = score < 3 ? 'Stone cold sober. Embarrassing.' : score < 10 ? 'A mild buzz. The grass looked at you funny.'
      : score < 20 ? 'Tripping balls. The herd is worried.' : score < 35 ? 'Gravity has left the chat.' : 'You are the Fire Goat.';
    msg.innerHTML = (how === 'grass' ? 'You touched grass.' : 'Bonk. That shroom was too big to eat.') + '<br><b>' + score + '</b> shrooms eaten. ' + verdict;
    startBtn.textContent = 'Fly again';
    setTimeout(() => { if (state === 'dead') over.hidden = false; }, 450);
  }
  function flap() { vy = -H * .82; }
  function loop(now) {
    if (state !== 'play') return;
    const dt = Math.min(.034, (now - last) / 1000); last = now;
    W = arena.clientWidth; H = arena.clientHeight;
    const gw = goat.offsetWidth, gh = goat.offsetHeight, gx = W * .22, hw = gw * .2, hh = gh * .28;
    vy += H * 2.9 * dt; y += vy * dt;
    if (y < hh) { y = hh; vy = 0; }
    placeGoat(now);

    const v = (W < 520 ? 150 : 200) + Math.min(score * 3, 110);
    nextObs -= v * dt;
    if (nextObs <= 0) { addObs(); nextObs = spacing(); }

    let dead = y + hh > H - 14 ? 'grass' : '';
    for (let k = obs.length - 1; k >= 0; k--) {
      const o = obs[k]; o.x -= v * dt;
      o.top.style.transform = 'translate3d(' + o.x.toFixed(1) + 'px,0,0) scaleY(-1)';
      o.bot.style.transform = 'translate3d(' + o.x.toFixed(1) + 'px,' + o.g1.toFixed(1) + 'px,0)';
      if (gx + hw > o.x && gx - hw < o.x + o.w && (y - hh < o.g0 || y + hh > o.g1)) dead = dead || 'bonk';
      if (o.x < -o.w - 30) { o.top.remove(); o.bot.remove(); obs.splice(k, 1); }
    }
    for (let k = shr.length - 1; k >= 0; k--) {
      const s = shr[k]; s.x -= v * dt;
      const sy = s.y + Math.sin(now / 280 + s.wob) * 7;
      s.el.style.transform = 'translate3d(' + s.x.toFixed(1) + 'px,' + sy.toFixed(1) + 'px,0)';
      if (Math.abs(s.x + 20 - gx) < gw * .3 + 14 && Math.abs(sy + 20 - y) < gh * .4 + 16) {
        score++; scoreEl.textContent = score; pop(gx, y - 40, '+1');
        if (score % 10 === 0) spawnGoat(2);
        s.el.remove(); shr.splice(k, 1);
      } else if (s.x < -60) { s.el.remove(); shr.splice(k, 1); }
    }
    if (dead) return die(dead);
    requestAnimationFrame(loop);
  }
  function start() {
    clear();
    W = arena.clientWidth; H = arena.clientHeight;
    score = 0; scoreEl.textContent = '0'; y = H * .42; nextObs = W * .35;
    over.hidden = true; state = 'play'; last = performance.now();
    flap();
    arena.focus({ preventScroll: true });
    requestAnimationFrame(loop);
  }
  const act = () => { if (state === 'play') flap(); else if (state === 'idle' || performance.now() - deadAt > 500) start(); };
  startBtn.addEventListener('click', e => { e.stopPropagation(); start(); });
  startBtn.addEventListener('pointerdown', e => e.stopPropagation());
  arena.addEventListener('pointerdown', act);
  arena.addEventListener('keydown', e => {
    if (e.code === 'Space' || e.key === 'ArrowUp') { e.preventDefault(); if (!e.repeat) act(); }
  });
  // idle: goat hovers in place until take-off
  function idle(now) {
    if (state !== 'idle') return;
    W = arena.clientWidth; H = arena.clientHeight; y = H * .42 + Math.sin(now / 320) * 12; vy = 0;
    placeGoat(now);
    if (!reduced) requestAnimationFrame(idle);
  }
  requestAnimationFrame(idle);
  document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') die('grass'); });
})();

/* ---------- countdown ---------- */
const target = new Date(CONFIG.fireGoat).getTime();
const units = { d: $('[data-u=d]'), h: $('[data-u=h]'), m: $('[data-u=m]'), s: $('[data-u=s]') };
function tick() {
  let t = Math.floor((target - Date.now()) / 1000);
  if (t <= 0) {
    $('#count').style.display = 'none';
    $('#countNote').textContent = 'The Fire Goat is here. It is his year now.';
    return;
  }
  const p = n => String(n).padStart(2, '0');
  units.d.textContent = p(Math.floor(t / 86400)); t %= 86400;
  units.h.textContent = p(Math.floor(t / 3600)); t %= 3600;
  units.m.textContent = p(Math.floor(t / 60));
  units.s.textContent = p(t % 60);
  setTimeout(tick, 1000);
}
tick();

/* ---------- hero goat: float + chromatic echoes ---------- */
const hg = $('#heroGoat');
const mainGoat = $('.main', hg), echoes = $$('.echo', hg);
echoes.forEach((e, i) => {
  e.style.filter = `sepia(1) saturate(7) hue-rotate(${[280, 40, 130, 200][i]}deg)`;
});
function goatPose(t, amp) {
  const x = Math.sin(t * .7) * 26 * amp + (mouse.x - .5) * -50;
  const y = Math.sin(t * 1.1 + 1) * 18 * amp + (mouse.y - .5) * -30;
  const r = Math.sin(t * .5) * 4 * amp;
  const s = 1 + Math.sin(t * .9) * .025 * amp;
  return `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${r.toFixed(2)}deg) scale(${s.toFixed(3)})`;
}

/* ---------- WebGL trip ---------- */
const cv = $('#trip');
const gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
let U = null;
if (gl) {
  const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const fs = `
precision highp float;
uniform vec2 uR; uniform float uT, uD, uS; uniform vec2 uM;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return v;}
vec3 pal(float t){return .5+.5*cos(6.2832*(t+vec3(.0,.33,.67)));}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*uR)/min(uR.x,uR.y);
  uv+=(uM-.5)*vec2(-.12,.12);
  float t=uT*(.07+.025*uD);
  float r=length(uv), a=atan(uv.y,uv.x);
  // kaleidoscope fold, stronger with dose
  float seg=6.2832/8.;
  float ka=abs(mod(a+t*.6,seg)-seg*.5);
  vec2 k=vec2(cos(ka),sin(ka))*r;
  float km=clamp(.25+.15*uD,0.,1.);
  vec2 p=mix(uv,k,km)*(1.7+.25*sin(t*2.))+vec2(0.,-uS*.35);
  // domain warp
  vec2 q=vec2(fbm(p+t),fbm(p+vec2(5.2,1.3)-t));
  vec2 w=vec2(fbm(p+3.5*q+vec2(1.7,9.2)+t*1.3),fbm(p+3.5*q+vec2(8.3,2.8)-t*1.1));
  float f=fbm(p+3.5*w);
  vec3 col=pal(f*1.6+r*.35-t*1.5+uS*.12);
  col=mix(col,pal(w.x*1.3+t+.45),.55*w.y);
  // liquid contour bands
  float bands=.5+.5*sin(f*(26.+8.*uD)-uT*(.9+.3*uD)+r*5.);
  col*=.45+.55*smoothstep(.15,.85,bands);
  // breathing tunnel rings
  col+=.10*uD*pal(r*2.-uT*.25)*smoothstep(.9,1.,sin(r*22.-uT*2.));
  col=pow(col,vec3(1.25));
  // keep it dark enough to read on; open up with dose
  float lum=.42+.085*uD;
  col=mix(vec3(.055,.0,.13),col,lum);
  col*=1.-.35*smoothstep(.5,1.3,r);
  gl_FragColor=vec4(col,1.);
}`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr);
  if (gl.getProgramParameter(pr, gl.LINK_STATUS)) {
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    U = { R: gl.getUniformLocation(pr, 'uR'), T: gl.getUniformLocation(pr, 'uT'), D: gl.getUniformLocation(pr, 'uD'),
          S: gl.getUniformLocation(pr, 'uS'), M: gl.getUniformLocation(pr, 'uM') };
  }
}
function resize() {
  const scale = innerWidth < 800 ? .5 : .42; // shader is soft — low res is plenty
  cv.width = Math.max(2, Math.round(innerWidth * scale));
  cv.height = Math.max(2, Math.round(innerHeight * scale));
  if (gl) gl.viewport(0, 0, cv.width, cv.height);
}
addEventListener('resize', resize); resize();

/* ---------- main loop ---------- */
const t0 = performance.now();
function frame(now) {
  const t = (now - t0) / 1000;
  mouse.x += (mouse.tx - mouse.x) * .06; mouse.y += (mouse.ty - mouse.y) * .06;
  doseSmooth += (dose - doseSmooth) * .04;

  if (U) {
    gl.uniform2f(U.R, cv.width, cv.height); gl.uniform1f(U.T, t + 20); gl.uniform1f(U.D, doseSmooth);
    gl.uniform1f(U.S, scrollN); gl.uniform2f(U.M, mouse.x, mouse.y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  if (scrollN < 1.2) {
    const amp = 1 + doseSmooth * .35, lag = .16 + doseSmooth * .05;
    mainGoat.style.transform = goatPose(t, amp);
    echoes.forEach((e, i) => {
      e.style.transform = goatPose(t - (i + 1) * lag, amp * (1 + (i + 1) * .25));
      e.style.opacity = (.2 + doseSmooth * .1) * (1 - i * .15);
    });
  }
  if (!reduced) requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
