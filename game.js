'use strict';
{
const $ = id => document.getElementById(id);
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const stage = $('stage'), view = $('view'), world = $('world'), fx = $('fx');

/* ------------------------------ подарки: по одному за комнату ------------------------------ */
const PRIZES = [
  { icon: 'apple', big: '5 000 ₽', small: 'в «Золотое Яблоко»', cheer: 'Ура, это тебе!', burst: 'gold' },
  { icon: 'kiss', big: '1 000 000', small: 'поцелуев', cheer: 'Лови!', burst: 'heart' },
  { icon: 'gym', big: '5 000 ₽', small: 'на Фитмост', cheer: 'Вот это да!', burst: 'confetti' },
  { icon: 'apple', big: '5 000 ₽', small: 'ещё раз в «Золотое Яблоко»', cheer: 'И снова ура!', burst: 'gold' },
  { icon: 'hug', big: '1 000 000 ч', small: 'обниманий', cheer: 'Иди ко мне!', burst: 'heart' },
];
const ICON = {
  find: '<circle cx="10.500" cy="10.500" r="6.800"/><path d="m15.700 15.700 5 5"/>',
  steam: '<path d="M7 20c-2.200-2.600 2.200-4.400 0-7.500S9.200 8 7 5M12 20c-2.200-2.600 2.200-4.400 0-7.500s2.200-4.500 0-7.500M17 20c-2.200-2.600 2.200-4.400 0-7.500s2.200-4.500 0-7.500"/>',
  torch: '<g transform="rotate(45 12 12)"><path d="M8.500 5h7v3.200L14 11v9.500a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1V11L8.500 8.200zM12 14v2.500M8.500 2.500 7.700.7M12 2.200V0M15.500 2.500l.8-1.800"/></g>',
  run: '<path d="M13.500 3h3v3.500l2 3.500v10a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1V10l2-3.500zM11.500 12.500h7M11.500 17h7M3 8h5M1.500 12.500H8M4 17h4"/>',
  lens: '<circle cx="10.500" cy="10.500" r="7.200"/><path d="m16 16 5 5M10.500 7l1 2.500 2.500 1-2.500 1-1 2.500-1-2.500-2.500-1 2.500-1z"/>',
};

/* ------------------------------ прогресс ------------------------------ */
const KEY = 'kola-2027-b';
let save = { rooms: {}, open: [], mute: false };
const read = o => { if (o && o.rooms && Array.isArray(o.open)) save = { ...save, ...o }; };
try { read(JSON.parse(localStorage.getItem(KEY))); } catch {}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };

/* ------------------------------ звук ------------------------------ */
const LOOP = { music: [.5, .5 + 92.90322580645162], fire: [.5, 14.5], scratch: [.5, 1.7] };
const SOUNDS = ['tap', 'found', 'chime', 'miss', 'hint', 'whoosh', 'win', 'prize', 'bell', 'boom', 'purr', 'scratch', 'fire', 'music'];
const raw = {}, buf = {}, live = {};
let ac, master, music, sfx;

function audioOn() {
  if (!ac) {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain(); master.gain.value = save.mute ? 0 : 1; master.connect(ac.destination);
    music = ac.createGain(); music.gain.value = 0; music.connect(master);
    sfx = ac.createGain(); sfx.gain.value = .9; sfx.connect(master);
    for (const n of SOUNDS) raw[n] && raw[n].then(b => b && new Promise((ok, no) => ac.decodeAudioData(b, ok, no)))
      .then(b => { if (!b) return; buf[n] = b; if (n === 'music') loop('music', music, 1), fade(music.gain, .46, 2.5); if (n === 'fire' && screen === 'play' && R) hearth(R.hearth || 0); })
      .catch(() => {});
  }
  wake();
}
// iPhone в беззвучном режиме глушит Web Audio. Обычно хватает audioSession = 'playback', а внутри чужой рамки и на старых iOS помогает неслышная дорожка
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
let hush;
function loud() {
  if (!IOS || (navigator.audioSession && navigator.audioSession.type === 'playback')) return;
  if (!hush) {
    const n = 22050, v = new DataView(new ArrayBuffer(44 + n * 4)), w = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, 44100, true); v.setUint32(28, 176400, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 4, true);
    hush = new Audio(URL.createObjectURL(new Blob([v.buffer], { type: 'audio/wav' }))); hush.loop = true; hush.setAttribute('playsinline', ''); hush.disableRemotePlayback = true;
  }
  if (hush.paused) { const p = hush.play(); p && p.catch(() => {}); }
}
function wake() { if (!ac) return; if (ac.state !== 'running') ac.resume().catch(() => {}); loud(); }
const fade = (p, v, s) => { const t = ac.currentTime; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(v, t + s); };
function loop(n, out, g) {
  if (!ac || !buf[n] || live[n]) return live[n];
  const s = ac.createBufferSource(), v = ac.createGain();
  s.buffer = buf[n]; s.loop = true; [s.loopStart, s.loopEnd] = LOOP[n];
  v.gain.value = g; s.connect(v); v.connect(out || sfx); s.start(0, LOOP[n][0]);
  return live[n] = { s, g: v.gain };
}
function hearth(v) { const l = loop('fire', sfx, 0); if (l) fade(l.g, v, 1.5); }
function play(n, { rate = 1, gain = 1, pan = 0, when = 0 } = {}) {
  if (!ac || !buf[n]) return;
  const s = ac.createBufferSource(), v = ac.createGain();
  s.buffer = buf[n]; s.playbackRate.value = rate; v.gain.value = gain; s.connect(v);
  if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); v.connect(p); p.connect(sfx); } else v.connect(sfx);
  s.start(ac.currentTime + when);
}
// короткие синтезированные звуки: прыжок, щелчок выключателя
function blip(f0, f1, dur, type = 'sine', gain = .25, when = 0) {
  if (!ac) return;
  const t = ac.currentTime + when, o = ac.createOscillator(), v = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  v.gain.setValueAtTime(.0001, t); v.gain.linearRampToValueAtTime(gain, t + .008); v.gain.exponentialRampToValueAtTime(.0006, t + dur);
  o.connect(v); v.connect(sfx); o.start(t); o.stop(t + dur + .03);
}
// шорох ладони по запотевшему стеклу
function rubOn() {
  if (!ac || live.rub) return;
  const n = ac.sampleRate, b = ac.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain();
  s.buffer = b; s.loop = true; f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = 1.2; v.gain.value = 0;
  s.connect(f); f.connect(v); v.connect(sfx); s.start(); live.rub = { g: v.gain, f: f.frequency };
}
function duck(sec) { if (!ac) return; fade(music.gain, .16, .25); setTimeout(() => ac && fade(music.gain, .46, 1.6), sec * 1000); }
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch {} };
// каждая находка звучит чуть выше предыдущей
const SCALE = [-7, -5, -3, 0, 2, 5, 7, 9, 12, 17];
function setMute(m) {
  save.mute = m; keep(); $('mute').classList.toggle('off', m);
  $('mute').setAttribute('aria-label', m ? 'Включить звук' : 'Выключить звук');
  if (ac) fade(master.gain, m ? 0 : 1, .2);
}
document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) { ac.suspend(); if (hush) hush.pause(); } else wake(); });
for (const e of ['pointerdown', 'pointerup', 'touchend', 'click']) addEventListener(e, wake, true);

/* ------------------------------ картинки ------------------------------ */
const pics = {}, ready = {};
const pic = src => pics[src] || (pics[src] = new Promise((ok, no) => {
  const i = new Image(); i.onload = () => Promise.race([i.decode ? i.decode().catch(() => {}) : 0, wait(700)]).then(() => { ready[src] = i; ok(i); });
  i.onerror = () => { delete pics[src]; no(new Error(src)); }; i.src = src;
}));
const wait = ms => new Promise(r => setTimeout(r, ms));
function glow(size, stops) {
  const c = mk(size, size), g = c.getContext('2d'), r = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([o, col]) => r.addColorStop(o, col)); g.fillStyle = r; g.fillRect(0, 0, size, size); return c;
}
const WARM = glow(64, [[0, 'rgba(255,240,190,1)'], [.18, 'rgba(255,205,105,.75)'], [.5, 'rgba(255,150,40,.22)'], [1, 'rgba(255,120,20,0)']]);
const FIRE = glow(128, [[0, 'rgba(255,170,70,.9)'], [.4, 'rgba(255,110,30,.35)'], [1, 'rgba(255,70,10,0)']]);
const FLAKE = glow(32, [[0, 'rgba(255,255,255,1)'], [.35, 'rgba(255,255,255,.75)'], [1, 'rgba(255,255,255,0)']]);
const BRUSH = glow(64, [[0, 'rgba(0,0,0,1)'], [.6, 'rgba(0,0,0,.9)'], [1, 'rgba(0,0,0,0)']]);
const HOLE = glow(128, [[0, 'rgba(0,0,0,1)'], [.55, 'rgba(0,0,0,1)'], [.82, 'rgba(0,0,0,.4)'], [1, 'rgba(0,0,0,0)']]);
const BEAM = glow(128, [[0, 'rgba(255,226,170,.3)'], [.6, 'rgba(255,206,130,.16)'], [1, 'rgba(255,190,110,0)']]);
const SHADE = glow(128, [[0, 'rgba(0,0,0,1)'], [.62, 'rgba(0,0,0,.9)'], [1, 'rgba(0,0,0,0)']]);
const GLASS = glow(256, [[0, 'rgba(255,255,255,0)'], [.72, 'rgba(210,235,255,0)'], [.93, 'rgba(190,225,255,.3)'], [1, 'rgba(230,245,255,.55)']]);
const HALO = glow(128, [[0, 'rgba(255,214,120,0)'], [.66, 'rgba(255,214,120,0)'], [.74, 'rgba(255,214,120,.95)'], [1, 'rgba(255,170,60,0)']]);

/* ------------------------------ эффекты поверх экрана ------------------------------ */
const fc = fx.getContext('2d');
let FW = 1, FH = 1, fdpr = 1, bits = [], flakes = [], dirty = false;
function snow(n) {
  flakes = Array.from({ length: calm ? n / 4 | 0 : n }, () => { const z = Math.random(); return { x: Math.random(), y: Math.random(), z, r: 1.2 + z * z * 4.6, v: .025 + z * .06, w: rnd(0, TAU), a: .25 + z * .6 }; });
}
const STAR = (g, r) => { g.beginPath(); for (let i = 0; i < 8; i++) { const q = i % 2 ? r * .28 : r, a = i * TAU / 8; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fill(); };
const HEART = (g, r) => { g.beginPath(); g.moveTo(0, r * .9); g.bezierCurveTo(-r * 1.5, -r * .15, -r * .75, -r * 1.15, 0, -r * .35); g.bezierCurveTo(r * .75, -r * 1.15, r * 1.5, -r * .15, 0, r * .9); g.fill(); };
function burst(x, y, kind, n = 26, pow = 1) {
  if (calm) n = n / 3 | 0;
  for (let i = 0; i < n; i++) {
    const a = rnd(0, TAU), v = rnd(60, 330) * pow, b = { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90 * pow, t: 0, life: rnd(.8, 1.7), rot: rnd(0, TAU), vr: rnd(-7, 7), s: rnd(4, 9), g: 420, drag: 1.6, kind };
    if (kind === 'heart') Object.assign(b, { s: rnd(6, 14), g: -30, vy: b.vy * .7 - 60, life: rnd(1.3, 2.5), col: pick(['#ff3b5c', '#f40f2c', '#ff7d93', '#ffd3da']) });
    else if (kind === 'gold') b.col = pick(['#fff', '#ffe9a8', '#ffcf5c', '#fff7dc']);
    else if (kind === 'confetti') b.col = pick(['#f40f2c', '#ffd36b', '#fff', '#8f6bff', '#ff9db0', '#7fd4ff']), b.life = rnd(1.4, 2.8), b.g = 260, b.drag = 2.2;
    bits.push(b);
  }
}
function crumb(x, y) { bits.push({ x, y, vx: rnd(-60, 60), vy: rnd(-50, 40), t: 0, life: rnd(.5, 1), rot: rnd(0, TAU), vr: rnd(-9, 9), s: rnd(1.8, 4.6), g: 700, drag: .5, kind: 'crumb', col: pick(['#ffd6ec', '#cfe6ff', '#fff0c9', '#e2d4ff', '#fff']) }); }
function rocket() {
  const x = rnd(.1, .9) * FW, y = (Math.random() < .3 ? rnd(.02, .07) : rnd(.34, .5)) * FH, n = calm ? 18 : 54, c = pick([['#ffd36b', '#fff4cf'], ['#ff5d73', '#ffd0d6'], ['#7fd4ff', '#e4f7ff'], ['#b79bff', '#f0e8ff']]);
  for (let i = 0; i < n; i++) { const a = i / n * TAU + rnd(-.05, .05), v = rnd(110, 260); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: rnd(.9, 1.7), rot: 0, vr: 0, s: rnd(1.6, 3), g: 90, drag: 1.5, kind: 'spark', col: pick(c) }); }
  play('boom', { gain: rnd(.3, .55), rate: rnd(.85, 1.2), pan: x / FW * 2 - 1 });
}
function drawFx(t, dt) {
  if (!bits.length && !flakes.length) { if (dirty) { fc.setTransform(1, 0, 0, 1, 0, 0); fc.clearRect(0, 0, fx.width, fx.height); dirty = false; } return; }
  dirty = true;
  fc.setTransform(1, 0, 0, 1, 0, 0); fc.clearRect(0, 0, fx.width, fx.height); fc.setTransform(fdpr, 0, 0, fdpr, 0, 0);
  for (const f of flakes) {
    f.y += f.v * dt; if (f.y > 1.03) { f.y = -.03; f.x = Math.random(); }
    const x = (f.x + Math.sin(t * .5 + f.w) * .02 * (1 + f.z)) * FW; fc.globalAlpha = f.a; fc.drawImage(FLAKE, x - f.r, f.y * FH - f.r, f.r * 2, f.r * 2);
  }
  bits = bits.filter(b => (b.t += dt) < b.life);
  for (const b of bits) {
    const q = Math.exp(-b.drag * dt); b.vx *= q; b.vy = b.vy * q + b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt;
    fc.globalAlpha = Math.min(1, (b.life - b.t) * 2.4); fc.fillStyle = b.col; fc.save(); fc.translate(b.x, b.y); fc.rotate(b.kind === 'heart' ? Math.sin(b.rot) * .4 : b.rot);
    if (b.kind === 'heart') HEART(fc, b.s); else if (b.kind === 'gold') STAR(fc, b.s);
    else if (b.kind === 'spark') { fc.beginPath(); fc.arc(0, 0, b.s, 0, TAU); fc.fill(); }
    else { fc.scale(1, Math.cos(b.t * 9 + b.s)); fc.fillRect(-b.s / 2, -b.s / 2.6, b.s, b.s / 1.3); }
    fc.restore();
  }
  fc.globalAlpha = 1;
}

/* ------------------------------ комната ------------------------------ */
const wc = world.getContext('2d', { alpha: false });
const cam = { x: 0, y: 0, s: 1, min: 1, max: 3 };
const scene = mk(1024, 1536), sc = scene.getContext('2d');
const clean = mk(1024, 1536), kc = clean.getContext('2d');
const hot = mk(1, 1), hc = hot.getContext('2d');
let R, atlas, bottle, fireMask, found = [], gone = [], fading = [], motes = [], embers = [], outside = [], puffs = [], rings = [], runners = [], hintOn = null, hintAt = -99, lastHit = 0, busy = true, misses = 0;
let cw = 1, ch = 1, dpr = 1, now = 0, idx = 0;
// инструмент комнаты: ладонь, фонарик или лупа (координаты экрана)
const tool = { on: false, t0: 0, off: 0, x: 0, y: 0, tx: 0, ty: 0, used: false, near: 0, seen: new Set() };
const left = () => found.reduce((n, f) => n + !f, 0);
const mid = b => ({ x: (b.a[0] + b.b[0]) / 2, y: (b.a[1] + b.b[1]) / 2, len: Math.hypot(b.a[0] - b.b[0], b.a[1] - b.b[1]) });

let door = 0;
async function openRoom(i) {
  const room = ROOMS[i], my = ++door; idx = i; busy = true; $('wait').classList.add('on'); $('intro').classList.remove('on'); $('cheer').classList.remove('on'); show('play'); snow(0);
  let img;
  for (;;) try { [img, atlas, bottle] = await Promise.all([pic(room.img), pic(room.atlas), pic('img/bottle.webp')]); break; } catch { await wait(1200); }
  if (my !== door) return;
  R = room; hintOn = null; fading = []; rings = []; embers = []; puffs = []; runners = []; hintAt = -99; misses = 0; gone = R.bottles.map(() => false);
  scene.width = clean.width = R.w; scene.height = clean.height = R.h; sc.drawImage(img, 0, 0);
  if (R.mode === 'lens') { kc.drawImage(img, 0, 0); R.bottles.forEach((_, k) => bake(k, kc)); }
  found = R.bottles.map((_, k) => !!(save.rooms[R.id] || [])[k]); found.forEach((f, k) => f && bake(k, sc));
  const n = found.filter(Boolean).length;
  $('slots').innerHTML = R.bottles.map(() => '<li><img class="ghost" src="img/bottle.webp" alt=""><img class="full" src="img/bottle.webp" alt=""></li>').join('');
  [...$('slots').children].forEach((li, k) => li.classList.toggle('got', k < n));
  $('room').textContent = $('iname').textContent = R.name; $('time').textContent = R.time;
  $('istep').textContent = `Комната ${i + 1} из ${ROOMS.length}`; $('irule').textContent = R.rule; $('iico').innerHTML = `<svg viewBox="0 0 24 24">${ICON[R.mode]}</svg>`;
  $('ready').textContent = n ? 'Искать дальше' : 'Искать';
  R.twinkle = R.lights.map(([x, y, k], j) => ({ x, y, r: 15 + k * 13, p: rnd(0, TAU), v: rnd(1.1, 2.6), g: j % 3 }));
  if (R.panes) {
    const xs = R.panes.map(p => p[0]), ys = R.panes.map(p => p[1]), b = R.sky = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    outside = Array.from({ length: clamp((b[2] - b[0]) * (b[3] - b[1]) / 1100, 20, 90) | 0 }, () => ({ x: rnd(b[0], b[2]), y: rnd(b[1], b[3]), r: rnd(1, 2.7), v: rnd(16, 44), w: rnd(0, TAU) }));
  } else outside = [];
  motes = Array.from({ length: calm ? 0 : 18 }, () => ({ x: rnd(0, R.w), y: rnd(200, R.h), p: rnd(0, TAU), v: rnd(5, 14), r: rnd(1.6, 3.6) }));
  if (R.fire) {
    const f = R.fire; hot.width = f.w; hot.height = f.h; fireMask = mk(f.w, f.h);
    const g = fireMask.getContext('2d'), m = g.createRadialGradient(0, 0, 0, 0, 0, 1); m.addColorStop(0, '#000'); m.addColorStop(.62, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)');
    g.setTransform(f.w / 2, 0, 0, f.h / 2, f.w / 2, f.h / 2); g.fillStyle = m; g.fillRect(-1, -1, 2, 2);
  }
  fit(true); Object.assign(tool, { on: false, t0: now, off: 0, used: false, near: 0, x: cw * .5, y: ch * .46, tx: cw * .5, ty: ch * .46 }); tool.seen.clear();
  if (R.mode === 'steam') fogInit();
  hearth(R.hearth || 0); $('wait').classList.remove('on');
  setTimeout(() => { const q = ROOMS[i + 1]; if (q) { pic(q.img).catch(() => {}); pic(q.atlas).catch(() => {}); } }, 1500);
  if (!left()) return complete();
  $('intro').classList.add('on');
}
$('ready').onclick = () => {
  audioOn(); play('tap'); $('intro').classList.remove('on'); busy = false; lastHit = now; tool.on = true; tool.t0 = now;
  if (R.mode === 'steam') { rubOn(); play('whoosh', { rate: .5, gain: .9 }); }
  if (R.mode === 'torch') [0, .24, .48, .6].forEach((w, i) => blip(i % 2 ? 90 : 170, 50, .09, 'square', .1, w));
  if (R.mode === 'lens') play('hint', { gain: .7 });
};
const bake = (k, g) => { const p = R.bottles[k].patch; g.drawImage(atlas, p[0], p[1], p[2], p[3], p[4], p[5], p[2], p[3]); };

function fit(reset) {
  const b = { width: view.clientWidth, height: view.clientHeight }; if (!b.width || !R) return;
  const c = { x: cam.x + cw / cam.s / 2, y: cam.y + ch / cam.s / 2, z: cam.s / cam.min }, ow = cw, oh = ch;
  cw = b.width; ch = b.height; dpr = Math.min(devicePixelRatio || 1, 2.5);
  const W = Math.round(cw * dpr), H = Math.round(ch * dpr); if (world.width !== W || world.height !== H) { world.width = W; world.height = H; }
  cam.min = Math.max(cw / R.w, ch / R.h); cam.max = cam.min * 3.4; cam.s = reset ? cam.min : cam.min * c.z;
  cam.x = (reset ? R.w / 2 : c.x) - cw / cam.s / 2; cam.y = (reset ? R.h / 2 : c.y) - ch / cam.s / 2; hold();
  if (!reset) { tool.x = tool.tx *= cw / ow; tool.y = tool.ty *= ch / oh; }
}
const hold = () => { cam.s = clamp(cam.s, cam.min, cam.max); cam.x = clamp(cam.x, 0, Math.max(0, R.w - cw / cam.s)); cam.y = clamp(cam.y, 0, Math.max(0, R.h - ch / cam.s)); };
const inWorld = () => { const k = cam.s * dpr; wc.setTransform(k, 0, 0, k, -cam.x * k, -cam.y * k); };
const inScreen = () => wc.setTransform(dpr, 0, 0, dpr, 0, 0);
const blob = (img, x, y, r, a) => { wc.globalAlpha = clamp(a, 0, 1); wc.drawImage(img, x - r, y - r, r * 2, r * 2); };

function drawFire(t) {
  const f = R.fire;
  hc.globalCompositeOperation = 'copy'; hc.drawImage(scene, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h); hc.globalCompositeOperation = 'source-over';
  const lift = 1 + .055 * Math.sin(t * 5.1) + .04 * Math.sin(t * 8.7 + 1);
  for (let y = 0; y < f.h; y += 2) {
    const up = 1 - y / f.h, a = up ** 1.15 * 7.5, dx = a * Math.sin(t * 7.3 + y * .075) + a * .6 * Math.sin(t * 12.1 + y * .16 + 1.3);
    hc.drawImage(scene, f.x, f.y + clamp(f.h - (f.h - y) / lift, 0, f.h - 2), f.w, 2, dx, y, f.w, 2.4);
  }
  hc.globalCompositeOperation = 'destination-in'; hc.drawImage(fireMask, 0, 0); hc.globalCompositeOperation = 'source-over';
  wc.drawImage(hot, f.x, f.y);
}
function drawSky(t, dt) {
  const [x0, y0, x1, y1] = R.sky;
  wc.save(); wc.beginPath(); R.panes.forEach(p => wc.lineTo(p[0], p[1])); wc.closePath(); wc.clip();
  for (const f of outside) { f.y += f.v * dt; f.x += Math.sin(t + f.w) * 7 * dt; if (f.y > y1) { f.y = y0; f.x = rnd(x0, x1); } blob(FLAKE, f.x, f.y, f.r * 1.5, .85); }
  (R.salute || []).forEach(([x, y, r], i) => {
    const p = (t * .42 + i * .37) % 1; if (p > .75) return; const q = p / .75, d = r * 1.15 * (1 - (1 - q) ** 3); wc.globalAlpha = (1 - q) * .95;
    wc.fillStyle = ['#ffe6a0', '#ff9fc0', '#b9e4ff', '#fff'][(i + (t * .42 + i * .37 | 0)) % 4];
    for (let j = 0; j < 16; j++) { const a = j / 16 * TAU + i; wc.beginPath(); wc.arc(x + Math.cos(a) * d, y + Math.sin(a) * d + q * q * 9, 1.9 * (1 - q * .5), 0, TAU); wc.fill(); }
  });
  wc.restore(); wc.globalAlpha = 1;
}
function drawLights(t, dt, m) {
  wc.globalCompositeOperation = 'lighter';
  if (R.fire) {
    const f = R.fire, n = .5 + .2 * Math.sin(t * 6.2) + .14 * Math.sin(t * 11.7 + 2) + .1 * Math.sin(t * 17.3);
    blob(FIRE, f.x + f.w / 2, f.y + f.h * .6, 330, .1 + .13 * n); blob(FIRE, f.x + f.w / 2, f.y + f.h * .62, 110, .1 + .2 * n);
    if (!calm && Math.random() < dt * 7) embers.push({ x: f.x + f.w / 2 + rnd(-34, 34), y: f.y + f.h * .72, vx: rnd(-9, 9), vy: rnd(-70, -36), t: 0, life: rnd(.9, 1.9), r: rnd(1.6, 3.2) });
    embers = embers.filter(e => (e.t += dt) < e.life);
    for (const e of embers) { e.x += (e.vx + Math.sin(e.t * 9 + e.r * 9) * 16) * dt; e.y += e.vy * dt; blob(WARM, e.x, e.y, e.r * 2, 1 - e.t / e.life); }
  }
  for (const c of R.candles || []) blob(WARM, c[0], c[1], 30 * c[2], (.26 + .12 * Math.sin(t * 9.3 + c[0]) + .08 * Math.sin(t * 15.1 + c[1])) * m);
  for (const l of R.twinkle) { const a = .5 + .5 * Math.sin(t * l.v + l.p), w = .5 + .5 * Math.sin(t * .9 - l.g * TAU / 3); blob(WARM, l.x, l.y, l.r * (1.05 + .5 * a), (.16 + .8 * a * (.35 + .65 * w)) * Math.min(1, m)); }
  for (const p of motes) { p.y -= p.v * dt; p.x += Math.sin(t * .6 + p.p) * 5 * dt; if (p.y < 160) { p.y = R.h; p.x = rnd(0, R.w); } blob(WARM, p.x, p.y, p.r * 2, .18 + .22 * Math.sin(t * 1.7 + p.p)); }
  wc.globalCompositeOperation = 'source-over'; wc.globalAlpha = 1;
}

/* --- кухня: запотевшее стекло --- */
const VEIL = mk(256, 384), vg = VEIL.getContext('2d'), FOG = mk(256, 384), fg = FOG.getContext('2d'), DEN = mk(128, 192), dg = DEN.getContext('2d', { willReadFrequently: true });
let drops = [], regrow = 0, wiped = 0;
function fogInit() {
  const a = mk(256, 384), b = mk(64, 96), c = mk(26, 39), q = (d, s) => { const g = d.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, d.width, d.height); };
  q(a, scene); q(b, a); q(c, b); vg.globalAlpha = 1; vg.imageSmoothingQuality = 'high'; vg.drawImage(c, 0, 0, 256, 384);
  const l = vg.createLinearGradient(0, 0, 0, 384); l.addColorStop(0, 'rgba(228,236,246,.68)'); l.addColorStop(1, 'rgba(228,236,246,.54)'); vg.fillStyle = l; vg.fillRect(0, 0, 256, 384);
  for (let i = 0; i < 1100; i++) { vg.fillStyle = `rgba(255,255,255,${rnd(.05, .32)})`; vg.beginPath(); vg.arc(rnd(0, 256), rnd(0, 384), rnd(.3, 1.1), 0, TAU); vg.fill(); }
  dg.globalCompositeOperation = 'source-over'; dg.clearRect(0, 0, 128, 192); dg.fillStyle = '#fff'; dg.fillRect(0, 0, 128, 192); drops = [];
}
const fogAt = (x, y) => dg.getImageData(clamp(x / 8 | 0, 0, 127), clamp(y / 8 | 0, 0, 191), 1, 1).data[3] / 255;
function wipe(x0, y0, x1, y1, r) {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (r * .35))), q = r / 8; dg.globalCompositeOperation = 'destination-out';
  for (let i = 0; i <= n; i++) dg.drawImage(BRUSH, lerp(x0, x1, i / n) / 8 - q, lerp(y0, y1, i / n) / 8 - q, q * 2, q * 2);
  dg.globalCompositeOperation = 'source-over';
}
function drawFog(t, dt, a) {
  if ((regrow += dt) > .4) { regrow = 0; if (!pts.size) { dg.fillStyle = 'rgba(255,255,255,.013)'; dg.fillRect(0, 0, 128, 192); } }
  drops = drops.filter(d => (d.life -= dt) > 0 && d.y < R.h);
  for (const d of drops) { d.y += d.v * dt * (.25 + Math.abs(Math.sin(t * 2.6 + d.p))); wipe(d.x, d.y, d.x, d.y, d.r); }
  fg.globalCompositeOperation = 'copy'; fg.drawImage(VEIL, 0, 0); fg.globalCompositeOperation = 'destination-in'; fg.drawImage(DEN, 0, 0, 256, 384);
  wc.globalAlpha = .97 * a; wc.drawImage(FOG, 0, 0, R.w, R.h);
  for (const d of drops) blob(FLAKE, d.x, d.y, d.r * .55, .75 * a);
  wc.globalAlpha = 1;
}
function drawPuffs(dt) {
  for (const [x, y] of R.steam) if (!calm && Math.random() < dt * 3) puffs.push({ x: x + rnd(-5, 5), y, t: 0, life: rnd(1.8, 3), vx: rnd(-8, 14), vy: rnd(-62, -40) });
  puffs = puffs.filter(p => (p.t += dt) < p.life);
  for (const p of puffs) { const q = p.t / p.life; p.x += p.vx * dt; p.y += p.vy * dt; blob(FLAKE, p.x, p.y, 14 + q * 62, .2 * Math.sin(q * Math.PI)); }
  wc.globalAlpha = 1;
}

/* --- спальня: темнота и фонарик --- */
const DARK = mk(1, 1), dk = DARK.getContext('2d');
const beamR = () => clamp(cw * .25, 92, 150);
function drawDark(t, a) {
  const q = 3, w = Math.ceil(cw / q), h = Math.ceil(ch / q), e = t - tool.t0, r = beamR() * (1 + .015 * Math.sin(t * 9));
  if (DARK.width !== w || DARK.height !== h) { DARK.width = w; DARK.height = h; }
  if (e < .72) a *= [.75, .1, .85, .2, .95, 1][Math.min(5, e / .12 | 0)];
  dk.globalAlpha = 1; dk.globalCompositeOperation = 'copy'; dk.fillStyle = `rgba(6,7,24,${a * (.965 - .013 * (10 - left()))})`; dk.fillRect(0, 0, w, h); dk.globalCompositeOperation = 'destination-out';
  if (R.panes) { dk.globalAlpha = .42; dk.fillStyle = '#000'; dk.beginPath(); R.panes.forEach(p => dk.lineTo((p[0] - cam.x) * cam.s / q, (p[1] - cam.y) * cam.s / q)); dk.fill(); }
  dk.globalAlpha = 1; dk.drawImage(HOLE, (tool.x - r) / q, (tool.y - r) / q, r * 2 / q, r * 2 / q);
  if (hintOn) { const m = mid(R.bottles[hintOn.k]), x = (m.x - cam.x) * cam.s, y = (m.y - cam.y) * cam.s, z = 62; dk.globalAlpha = clamp((t - hintOn.t) * 3, 0, .9); dk.drawImage(HOLE, (x - z) / q, (y - z) / q, z * 2 / q, z * 2 / q); dk.globalAlpha = 1; }
  inScreen(); wc.globalAlpha = 1; wc.imageSmoothingEnabled = true; wc.drawImage(DARK, 0, 0, w * q, h * q);
  wc.globalCompositeOperation = 'lighter'; wc.globalAlpha = a; wc.drawImage(BEAM, tool.x - r, tool.y - r, r * 2, r * 2); wc.globalCompositeOperation = 'source-over'; wc.globalAlpha = 1; inWorld();
}

/* --- чердак: волшебная лупа --- */
const MAG = 1.5, lensR = () => clamp(cw * .235, 82, 130);
const inLens = p => Math.hypot(p.x - tool.x, p.y - tool.y) < lensR();
const lensWorld = p => ({ x: cam.x + (tool.x + (p.x - tool.x) / MAG) / cam.s, y: cam.y + (tool.y + (p.y - tool.y) / MAG) / cam.s });
function drawLens(t, a) {
  const e = clamp((t - tool.t0) / .5, 0, 1), r = lensR() * a * (1 - (1 - e) ** 3), x = tool.x, y = tool.y, k = cam.s * MAG; if (r < 2) return;
  const cx = cam.x + x / cam.s, cy = cam.y + y / cam.s; let near = 0;
  R.bottles.forEach((b, i) => { if (found[i]) return; const m = mid(b), d = Math.hypot(m.x - cx, m.y - cy) * k; near = Math.max(near, clamp(1.6 - d / r * .62, 0, 1)); if (d < r * .8) { if (!tool.seen.has(i)) { tool.seen.add(i); play('chime', { gain: .35, rate: 1.5 }); } } else tool.seen.delete(i); });
  tool.near = lerp(tool.near, near, .12);
  inScreen(); blob(SHADE, x + r * .06, y + r * .12, r * 1.32, .5);
  wc.globalCompositeOperation = 'lighter'; blob(HALO, x, y, r * 1.44, tool.near * (.75 + .25 * Math.sin(t * 7))); wc.globalCompositeOperation = 'source-over'; wc.globalAlpha = 1;
  wc.save(); wc.translate(x, y); wc.rotate(Math.PI * .27);                                   // ручка
  let g = wc.createLinearGradient(0, -11, 0, 11); [[0, '#ff8a98'], [.3, '#f40f2c'], [1, '#7c0016']].forEach(s => g.addColorStop(...s)); wc.fillStyle = g; wc.beginPath(); wc.arc(r + 92, 0, 11, -Math.PI / 2, Math.PI / 2); wc.lineTo(r + 22, 9); wc.lineTo(r + 22, -9); wc.closePath(); wc.fill();
  g = wc.createLinearGradient(0, -9, 0, 9); [[0, '#fff'], [.5, '#c9cfdb'], [1, '#7f8796']].forEach(s => g.addColorStop(...s)); wc.fillStyle = g; wc.fillRect(r, -7, 24, 14); wc.restore();
  wc.save(); wc.beginPath(); wc.arc(x, y, r, 0, TAU); wc.clip(); wc.fillStyle = '#1a1010'; wc.fillRect(x - r, y - r, r * 2, r * 2);
  wc.setTransform(dpr * k, 0, 0, dpr * k, dpr * (x - cx * k), dpr * (y - cy * k)); wc.drawImage(scene, 0, 0);
  for (const f of fading) { const p = R.bottles[f.k].patch; wc.globalAlpha = f.a; wc.drawImage(atlas, p[0], p[1], p[2], p[3], p[4], p[5], p[2], p[3]); }
  inScreen(); wc.globalAlpha = 1; wc.drawImage(GLASS, x - r, y - r, r * 2, r * 2); wc.restore();
  wc.lineCap = 'round'; wc.lineWidth = 3.5; wc.strokeStyle = 'rgba(255,255,255,.75)'; wc.beginPath(); wc.arc(x, y, r * .85, -2.55, -1.85); wc.stroke(); wc.beginPath(); wc.arc(x, y, r * .85, -1.68, -1.6); wc.stroke();
  g = wc.createLinearGradient(x - r, y - r, x + r, y + r); [[0, '#fff'], [.3, '#cfd5e0'], [.5, '#8b93a3'], [.68, '#fff'], [1, '#9aa2b2']].forEach(s => g.addColorStop(...s)); wc.lineWidth = 8; wc.strokeStyle = g; wc.beginPath(); wc.arc(x, y, r + 2, 0, TAU); wc.stroke();
  wc.lineWidth = 1.5; wc.strokeStyle = 'rgba(20,10,20,.45)'; wc.beginPath(); wc.arc(x, y, r - 2.5, 0, TAU); wc.stroke(); inWorld();
}

/* --- прихожая: непоседы --- */
function launch(k, p) {
  const m = mid(R.bottles[k]); gone[k] = true; fading.push({ k, t: now, a: 0 }); lastHit = now; misses = 0;
  runners.push({ k, x: m.x, y: m.y, q: 0, hops: 0, rest: 0, len: Math.max(150, m.len * 1.5), dir: 1, hop: false, land: -9, x0: 0, y0: 0, x1: 0, y1: 0 });
  say(pick(['Не догонишь!', 'Ой, меня нашли!', 'Побежала-а!', 'Поймай меня!', 'Хи-хи!']), p); buzz(12);
  burst(p.x, p.y + view.offsetTop, 'gold', 10, .6);
}
function hop(r) {
  const m = 62 / cam.s, x0 = cam.x + m, x1 = cam.x + cw / cam.s - m, y0 = cam.y + 140 / cam.s, y1 = cam.y + ch / cam.s - m; let x, y;
  for (let i = 0; i < 12; i++) { const a = rnd(0, TAU), d = rnd(220, 420); x = r.x + Math.cos(a) * d; y = r.y + Math.sin(a) * d; if (x > x0 && x < x1 && y > y0 && y < y1) break; }
  Object.assign(r, { x0: r.x, y0: r.y, x1: clamp(x, x0, x1), y1: clamp(y, y0, y1), q: 0, hop: true }); r.dir = Math.sign(r.x1 - r.x0) || 1; blip(260, 720, .2, 'triangle', .2);
}
const lift = r => r.hop ? Math.sin(r.q * Math.PI) * 150 : 0;
function drawRunners(t, dt) {
  for (const r of runners) {
    if (r.hop) { r.q = Math.min(1, r.q + dt / .6); r.x = lerp(r.x0, r.x1, r.q); r.y = lerp(r.y0, r.y1, r.q); if (r.q >= 1) { r.hop = false; r.hops++; r.land = t; r.rest = r.tired ? 5 : r.hops < 4 ? rnd(.45, .8) : rnd(1.5, 2.2); blip(190, 90, .1, 'sine', .3); } }
    else if ((r.rest -= dt) <= 0 && !busy) hop(r);
    const H = r.len, W = H * .2993, up = lift(r), h = up / 150, sq = r.hop ? 1 + .07 * Math.cos(r.q * TAU) : 1 - .16 * Math.max(0, 1 - (t - r.land) * 6) + .02 * Math.sin(t * 11), wig = r.hop ? r.dir * .3 * Math.cos(r.q * Math.PI) : Math.sin(t * 13) * .06;
    wc.globalCompositeOperation = 'lighter'; blob(WARM, r.x, r.y - up, H * 1.15, .5 + .12 * Math.sin(t * 5)); blob(FLAKE, r.x, r.y - up, H * .72, .3); wc.globalCompositeOperation = 'source-over';
    wc.globalAlpha = .42 * (1 - h * .6); wc.fillStyle = '#000'; wc.beginPath(); wc.ellipse(r.x, r.y + H * .53, W * .72 * (1 - h * .35), 8 * (1 - h * .35), 0, 0, TAU); wc.fill(); wc.globalAlpha = 1;
    wc.save(); wc.translate(r.x, r.y - up + H * .5); wc.rotate(wig); wc.lineCap = 'round';
    for (const s of [-1, 1]) {                                                            // ножки в красных сапожках
      const kick = r.hop ? s * r.dir * 9 * Math.sin(r.q * Math.PI) : 0, fx_ = s * W * .22 + kick, fy = 13 - (r.hop ? 5 * Math.sin(r.q * Math.PI) : 0);
      wc.strokeStyle = '#1b0f12'; wc.lineWidth = 5; wc.beginPath(); wc.moveTo(s * W * .18, -4); wc.lineTo(fx_, fy); wc.stroke();
      wc.fillStyle = '#f40f2c'; wc.beginPath(); wc.ellipse(fx_ + r.dir * 4, fy + 2, 9, 5.5, 0, 0, TAU); wc.fill();
    }
    wc.scale(1 / sq, sq); wc.drawImage(bottle, -W / 2, -H, W, H); wc.restore();
  }
}
function catchAt(p) {
  let best = null, bd = 1e9;
  for (const r of runners) { const x = (r.x - cam.x) * cam.s, y = (r.y - lift(r) - cam.y) * cam.s, d = Math.hypot(p.x - x, p.y - y); if (d < Math.max(52, r.len * cam.s * .75) && d < bd) { bd = d; best = { r, x, y }; } }
  if (!best) return false;
  runners.splice(runners.indexOf(best.r), 1); take(best.r.k, { x: best.x, y: best.y, len: best.r.len * cam.s, rot: 0 }); return true;
}

function drawWorld(t, dt) {
  // камера: плавный перелёт, инерция, сдвиг у края экрана
  if (glide) { glide.t += dt; const q = clamp(glide.t / .55, 0, 1), e = 1 - (1 - q) ** 3; cam.x = lerp(glide.x0, glide.x1, e); cam.y = lerp(glide.y0, glide.y1, e); hold(); if (q >= 1) glide = null; }
  else if (!pts.size && Math.abs(slide.x) + Math.abs(slide.y) > 4) { cam.x -= slide.x * dt / cam.s; cam.y -= slide.y * dt / cam.s; const q = Math.exp(-5 * dt); slide.x *= q; slide.y *= q; hold(); }
  const wide = R.w - cw / cam.s; if (!tool.on && wide > 6) cam.x = wide / 2 * (1 + .96 * Math.sin((t - tool.t0) * .8));       // пока открыта карточка, камера показывает комнату целиком
  const m = R.mode, toolish = m === 'torch' || m === 'lens' || m === 'steam';
  if (tool.on && !busy && toolish && pts.size === 1) {
    const p = m === 'steam' ? [...pts.values()][0] : { x: tool.tx, y: tool.ty }, e = m === 'lens' ? lensR() * .8 : 46, v = 240 / cam.s * dt, f = d => d < e ? 1 - d / e : 0;
    cam.x += v * (f(cw - p.x) - f(p.x)); cam.y += v * (f(ch - p.y) - f(p.y)); hold();
  }
  if (tool.on && !tool.used && (m === 'torch' || m === 'lens')) { const e = t - tool.t0; tool.tx = cw * (.5 + .27 * Math.sin(e * .8)); tool.ty = ch * (.48 + .2 * Math.sin(e * 1.13)); }
  const z = 1 - Math.exp(-24 * dt); tool.x = lerp(tool.x, tool.tx, z); tool.y = lerp(tool.y, tool.ty, z);
  const power = !tool.on ? 0 : tool.off ? clamp(1 - (t - tool.off) / .9, 0, 1) : 1;

  inWorld(); wc.globalAlpha = 1; wc.imageSmoothingQuality = 'high'; wc.drawImage(m === 'lens' ? clean : scene, 0, 0);
  for (const f of fading) { f.a = clamp((t - f.t) / .5, 0, 1); if (m !== 'lens') { const p = R.bottles[f.k].patch; wc.globalAlpha = f.a; wc.drawImage(atlas, p[0], p[1], p[2], p[3], p[4], p[5], p[2], p[3]); } if (f.a >= 1) bake(f.k, sc); }
  fading = fading.filter(f => f.a < 1); wc.globalAlpha = 1;
  if (R.fire && !calm) drawFire(t);
  if (R.panes) drawSky(t, dt);
  if (R.steam) drawPuffs(dt);
  if (m !== 'torch' || power < .5) drawLights(t, dt, 1);
  if (runners.length) drawRunners(t, dt);
  if (power > 0) {
    if (m === 'steam') drawFog(t, dt, power * clamp((t - tool.t0) / 1.8, 0, 1));
    if (m === 'torch') { drawDark(t, power); if (power >= .5) drawLights(t, dt, .8); }
    if (m === 'lens') drawLens(t, power);
  }

  if (hintOn) {
    const h = hintOn, q = (t - h.t) / 3; if (q >= 1 || found[h.k] || gone[h.k] && !h.r) hintOn = null; else {
      const o = h.r ? { x: h.r.x, y: h.r.y, len: h.r.len } : mid(R.bottles[h.k]), r = o.len / 2 + 22 + 5 * Math.sin(t * 6) + 130 * Math.max(0, 1 - q * 5) ** 2;
      wc.globalAlpha = Math.min(1, q * 8, (1 - q) * 4); wc.lineWidth = 11; wc.strokeStyle = '#f40f2c88'; wc.beginPath(); wc.arc(o.x, o.y, r, 0, TAU); wc.stroke(); wc.lineWidth = 4.5; wc.strokeStyle = '#fff'; wc.stroke(); wc.fillStyle = '#fff';
      for (let j = 0; j < 7; j++) { const a = t * 1.8 + j * TAU / 7; wc.save(); wc.translate(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r); wc.rotate(a * 2); STAR(wc, 10 + 3 * Math.sin(t * 8 + j)); wc.restore(); }
    }
  }
  rings = rings.filter(r => (r.t += dt) < r.life);
  for (const r of rings) { const q = r.t / r.life; wc.globalAlpha = (1 - q) * r.a; wc.lineWidth = r.w * (1 - q) + 1; wc.strokeStyle = r.col; wc.beginPath(); wc.arc(r.x, r.y, lerp(r.r0, r.r1, 1 - (1 - q) ** 3), 0, TAU); wc.stroke(); }
  wc.globalAlpha = 1;
}

/* ------------------------------ управление ------------------------------ */
const pts = new Map(), slide = { x: 0, y: 0 };
let press = null, glide = null, pinch = null, grab = null;
const at = e => { const b = view.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
const toWorld = p => ({ x: cam.x + p.x / cam.s, y: cam.y + p.y / cam.s });
const aim = p => { tool.used = true; const r = R.mode === 'lens' ? lensR() * .3 : 0; tool.tx = clamp(p.x + grab.dx, r, cw - r); tool.ty = clamp(p.y + grab.dy, r, ch - r); };
function rubAt(o, p) {
  const a = toWorld(o), b = toWorld(p), r = 40 / cam.s; wipe(a.x, a.y, b.x, b.y, r); wiped += Math.hypot(p.x - o.x, p.y - o.y);
  if (!calm && drops.length < 12 && Math.random() < .09) drops.push({ x: b.x + rnd(-r, r) * .6, y: b.y + r * .7, v: rnd(90, 220), r: rnd(9, 15), p: rnd(0, TAU), life: rnd(1.4, 3.4) });
}
view.addEventListener('pointerdown', e => {
  if (e.target.closest('button') || busy) return;
  const p = at(e), touch = e.pointerType !== 'mouse'; pts.set(e.pointerId, p); try { view.setPointerCapture(e.pointerId); } catch {}
  slide.x = slide.y = 0; glide = null; pinch = null;
  if (pts.size > 1) { press = null; return; }
  const t = performance.now(), w = toWorld(p); press = { ...p, t, far: 0, lt: t, clear: true, inside: false };
  if (R.mode === 'steam') { press.clear = fogAt(w.x, w.y) < .5; rubAt(p, p); }
  if (R.mode === 'torch') { grab = { dx: 0, dy: touch ? -30 : 0 }; aim(p); }
  if (R.mode === 'lens') { press.inside = inLens(p); grab = press.inside ? { dx: tool.x - p.x, dy: tool.y - p.y } : { dx: 0, dy: touch ? -lensR() * .5 : 0 }; tool.used = true; if (!press.inside) aim(p); else { tool.tx = tool.x; tool.ty = tool.y; } }
});
view.addEventListener('pointermove', e => {
  const p = at(e), o = pts.get(e.pointerId);
  if (!o) { if (e.pointerType === 'mouse' && tool.on && !busy && (R.mode === 'torch' || R.mode === 'lens')) { grab = { dx: 0, dy: 0 }; aim(p); } return; }
  const t = performance.now(); pts.set(e.pointerId, p);
  if (pts.size === 1) {
    if (press) press.far = Math.max(press.far, Math.hypot(p.x - press.x, p.y - press.y));
    if (R.mode === 'steam') return rubAt(o, p);
    if (press && press.far < 9) return;
    if (R.mode === 'torch' || R.mode === 'lens') return aim(p);
    const dx = p.x - o.x, dy = p.y - o.y; cam.x -= dx / cam.s; cam.y -= dy / cam.s; hold();
    if (press) { const d = Math.max(8, t - press.lt) / 1000; slide.x = lerp(slide.x, dx / d, .4); slide.y = lerp(slide.y, dy / d, .4); press.lt = t; }
  } else if (pts.size === 2) {
    const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    if (pinch) zoom(d / pinch.d, m, pinch.m); pinch = { d, m };
  }
});
function zoom(k, m, from = m) { const w = toWorld(from); cam.s = clamp(cam.s * k, cam.min, cam.max); cam.x = w.x - m.x / cam.s; cam.y = w.y - m.y / cam.s; hold(); }
const release = e => {
  if (!pts.delete(e.pointerId)) return;
  if (press && e.type === 'pointerup' && press.far < 9 && performance.now() - press.t < 700) tap(press);
  if (press && performance.now() - press.lt > 90) slide.x = slide.y = 0;
  press = null; pinch = null;
};
view.addEventListener('pointerup', release); view.addEventListener('pointercancel', release);
view.addEventListener('wheel', e => { e.preventDefault(); if (!busy) zoom(Math.exp(-e.deltaY * .0022), at(e)); }, { passive: false });
for (const n of ['gesturestart', 'gesturechange', 'dblclick', 'contextmenu']) document.addEventListener(n, e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });

const near = (b, x, y) => { const vx = b.b[0] - b.a[0], vy = b.b[1] - b.a[1], t = clamp(((x - b.a[0]) * vx + (y - b.a[1]) * vy) / (vx * vx + vy * vy), 0, 1); return Math.hypot(x - b.a[0] - t * vx, y - b.a[1] - t * vy) - b.r; };
function hit(x, y, slack) { let best = -1, bd = slack; R.bottles.forEach((b, k) => { if (found[k] || gone[k]) return; const d = near(b, x, y); if (d < bd) { bd = d; best = k; } }); return best; }
function tap(p) {
  if (busy) return;
  if (R.mode === 'steam' && !press.clear) return;                                          // первое касание только протирает стекло
  if (runners.length && catchAt(p)) return;
  const w = toWorld(p); let k = -1, o = null;
  if (R.mode === 'lens') {
    if (press.inside) {
      const q = lensWorld(p); k = hit(q.x, q.y, 18 / (cam.s * MAG));
      if (k >= 0) { const m = mid(R.bottles[k]); o = { x: tool.x + ((m.x - cam.x) * cam.s - tool.x) * MAG, y: tool.y + ((m.y - cam.y) * cam.s - tool.y) * MAG, len: m.len * cam.s * MAG }; }
    }
  } else k = hit(w.x, w.y, clamp(12 / cam.s, 5, 30));
  if (k >= 0) return R.mode === 'run' && R.runs.includes(k) ? launch(k, p) : take(k, o);
  const pan = p.x / cw * 1.4 - .7, s = !press.inside && (R.spots || []).find(s => Math.hypot(s.at[0] - w.x, s.at[1] - w.y) < s.r);
  if (s) {
    s.n = s.n || 0; say(s.say[s.n++ % s.say.length], p); play(s.sfx || 'tap', { pan, gain: s.sfx === 'bell' ? .5 : .9 });
    if (s.fire) for (let i = 0; i < 26; i++) embers.push({ x: s.at[0] + rnd(-36, 36), y: s.at[1] + rnd(-10, 14), vx: rnd(-40, 40), vy: rnd(-150, -50), t: 0, life: rnd(.7, 1.6), r: rnd(2, 4) });
  } else if (R.mode !== 'lens' || press.inside) { misses++; play('miss', { pan, gain: .7, rate: rnd(.92, 1.08) }); if (misses % 3 === 0) say(pick(['Не-а', 'Тут пусто', 'Холодно…', 'Это не кола']), p); }
  rings.push({ x: w.x, y: w.y, r0: 4 / cam.s, r1: 22 / cam.s, t: 0, life: .45, a: .8, w: 3 / cam.s, col: '#fff' });
}
function say(text, p) {
  const el = $('say'); el.classList.remove('on'); el.textContent = text; void el.offsetWidth;
  el.style.left = clamp(p.x - el.offsetWidth / 2, 8, cw - el.offsetWidth - 8) + 'px'; el.style.top = Math.max(66, p.y - el.offsetHeight - 30) + 'px'; el.classList.add('on');
}
function take(k, o) {
  const b = R.bottles[k], m = mid(b); found[k] = true; lastHit = now; misses = 0; save.rooms[R.id] = found.map(Number); keep();
  if (!gone[k]) fading.push({ k, t: now, a: 0 });
  o = { x: (m.x - cam.x) * cam.s, y: (m.y - cam.y) * cam.s, len: m.len * cam.s * 1.12, rot: Math.atan2(b.a[0] - b.b[0], b.b[1] - b.a[1]) * 180 / Math.PI, ...o };
  const n = 10 - left(), w = toWorld(o), y0 = view.offsetTop;
  rings.push({ ...w, r0: 10, r1: 120, t: 0, life: .7, a: 1, w: 12, col: '#fff' }, { ...w, r0: 6, r1: 74, t: 0, life: .5, a: .9, w: 8, col: '#ff5a6e' });
  burst(o.x, o.y + y0, 'gold', 24, .8);
  const pan = o.x / cw * 1.4 - .7; play('found', { pan }); play('chime', { rate: 2 ** (SCALE[n - 1] / 12), gain: .75, pan, when: .1 }); play('chime', { rate: 2 ** ((SCALE[n - 1] + (n % 2 ? 4 : 3)) / 12), gain: .4, pan, when: .2 }); buzz(18);
  fly(o.x, o.y + y0, o.len, o.rot, n);
  if (!left()) { busy = true; tool.off = now; pts.clear(); press = null; setTimeout(complete, 1350); }
}
// бутылочка со свечением рисуется заранее: Safari обрезает CSS-тени у картинок
let halo;
function flyer() {
  if (!halo) {
    halo = mk(280, 560); const g = halo.getContext('2d'), w = 400 * .2993, d = () => g.drawImage(bottle, 140 - w / 2, 80, w, 400); g.imageSmoothingQuality = 'high';
    g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 24; g.shadowOffsetY = 16; d(); g.shadowColor = 'rgba(255,255,255,.75)'; g.shadowBlur = 40; g.shadowOffsetY = 0; d(); g.shadowColor = 'transparent'; d();
  }
  const c = mk(280, 560); c.getContext('2d').drawImage(halo, 0, 0); c.className = 'fly'; return c;
}
function fly(x, y, len, rot, n) {
  const li = $('slots').children[n - 1], r = li.getBoundingClientRect(), s = stage.getBoundingClientRect(), H = 200, tx = r.left - s.left + r.width / 2, ty = r.top - s.top + r.height / 2;
  const el = flyer(); stage.append(el);
  const mx = lerp(x, tx, .3) + (x < tx ? -50 : 50), my = Math.min(y, ty) - 110, big = Math.max(.72, len / H * 1.6), fr = [];
  for (let i = 0; i <= 24; i++) {
    const q = i / 24, e = q < .5 ? 2 * q * q : 1 - (2 - 2 * q) ** 2 / 2, u = 1 - e, px = u * u * x + 2 * u * e * mx + e * e * tx, py = u * u * y + 2 * u * e * my + e * e * ty;
    const z = e < .42 ? lerp(len / H, big, Math.sin(e / .42 * Math.PI / 2)) : lerp(big, 56 / H, ((e - .42) / .58) ** 1.3);
    fr.push({ transform: `translate(${px - 70}px,${py - 140}px) rotate(${lerp(rot, 360 * (Math.sign(rot) || 1), e)}deg) scale(${z})` });
  }
  play('whoosh', { when: .3, gain: .6 });
  el.animate(fr, { duration: calm ? 300 : 980, easing: 'linear' }).onfinish = () => { el.remove(); li.classList.add('got'); play('tap', { gain: .9, rate: 1.3 }); };
}
$('hint').onclick = () => {
  if (busy || now - hintAt < 10) return;
  hintAt = lastHit = now; play('hint', { gain: .8 });
  if (runners.length) { const r = runners[0]; r.tired = true; if (!r.hop) r.rest = 5; hintOn = { k: r.k, t: now, r }; return; }   // непоседа устала
  const k = pick(R.bottles.map((_, k) => k).filter(k => !found[k] && !gone[k])); if (k === undefined) return;
  const m = mid(R.bottles[k]), e = 70 / cam.s; hintOn = { k, t: now };
  if (m.x < cam.x + e || m.x > cam.x + cw / cam.s - e || m.y < cam.y + e || m.y > cam.y + ch / cam.s - e) glide = { t: 0, x0: cam.x, x1: clamp(m.x - cw / cam.s / 2, 0, R.w - cw / cam.s), y0: cam.y, y1: clamp(m.y - ch / cam.s / 2, 0, R.h - ch / cam.s) };
  const cx = glide ? glide.x1 : cam.x, cy = glide ? glide.y1 : cam.y;
  if (R.mode === 'lens' || R.mode === 'torch') { tool.used = true; tool.tx = (m.x - cx) * cam.s; tool.ty = (m.y - cy) * cam.s; }
  if (R.mode === 'steam') wipe(m.x, m.y - m.len / 3, m.x, m.y + m.len / 3, 95);
};
$('mute').onclick = () => { setMute(!save.mute); play('tap'); };

/* ------------------------------ комната пройдена ------------------------------ */
async function complete() {
  busy = true; runners = []; hintOn = null; const c = $('clock'), i = idx; c.textContent = R.time; c.classList.remove('tick'); $('cheer').classList.add('on'); hearth(0);
  duck(4); play('win'); burst(FW * .5, FH * .4, 'confetti', 80, 1.6); setTimeout(() => burst(FW * .5, FH * .36, 'gold', 36, 1.3), 260);
  await wait(1250); c.textContent = R.after; $('time').textContent = R.after; c.classList.add('tick'); play('bell', { gain: .55 });
  await wait(1650); $('cheer').classList.remove('on'); openGift(i);
}

/* ------------------------------ один скретч за комнату ------------------------------ */
const GX = 18, GY = 20;
let gi = 0, F = null, rub = null, rubV = 0, fireworks = 0;
const tile = (p, on) => on ? `<img src="img/${p.icon}.webp" alt="${p.big} ${p.small}">` : '';
async function openGift(i) {
  gi = i; busy = true; await Promise.race([pic('img/foil.webp').catch(() => {}), wait(3000)]); const p = PRIZES[i], card = $('card'), box = $('gbox'), q = card.querySelector('.prize');
  box.classList.remove('ready'); card.classList.remove('open', 'held'); $('gstep').textContent = `Подарок ${i + 1} из ${PRIZES.length}`; $('gtitle').textContent = 'Сотри фольгу';
  q.className = 'prize ' + p.icon; q.querySelector('img').src = `img/${p.icon}.webp`; q.querySelector('b').textContent = p.big; q.querySelector('span').textContent = p.small;
  $('row').innerHTML = PRIZES.map((x, k) => `<li class="${save.open[k] ? 'got ' + x.icon : k === i ? 'now' : ''}">${save.open[k] ? tile(x, 1) : k + 1}</li>`).join('');
  $('gnext').textContent = i < ROOMS.length - 1 ? `Дальше: ${ROOMS[i + 1].name.toLowerCase()}` : 'И ещё кое-что…';
  show('gift'); snow(40);
  const W = stage.clientWidth, H = stage.clientHeight, w = Math.min(W - 60, 330), h = clamp(H - 330, 210, w * 1.12), g = $('foil').getContext('2d');
  card.style.width = w + 'px'; card.style.height = h + 'px'; g.setTransform(1, 0, 0, 1, 0, 0); g.font = '800 40px "Unbounded",sans-serif';
  card.style.setProperty('--big', Math.min(46, 40 * w * .86 / g.measureText(p.big).width).toFixed(1) + 'px');
  F = { w, h, g, open: false, cells: new Uint8Array(GX * GY), n: 0 }; foil();
  play('whoosh', { gain: .9, rate: .7 }); play('hint', { when: .35, gain: .6 }); setTimeout(() => { busy = false; }, 450);
}
function foil() {
  const q = Math.min(devicePixelRatio || 1, 2.5), c = $('foil'), { w, h, g } = F, im = ready['img/foil.webp']; c.width = Math.round(w * q); c.height = Math.round(h * q); g.setTransform(q, 0, 0, q, 0, 0); g.globalCompositeOperation = 'source-over';
  if (im) { const s = Math.max(w / im.width, h / im.height); g.drawImage(im, (w - im.width * s) / 2, (h - im.height * s) / 2, im.width * s, im.height * s); }
  else { const l = g.createLinearGradient(0, 0, w, h); ['#ffe3c4', '#ffc9e6', '#cfd6ff', '#c6f0ff', '#fff1cf', '#f3c9ff'].forEach((v, i) => l.addColorStop(i / 5, v)); g.fillStyle = l; g.fillRect(0, 0, w, h); }
  g.font = '700 20px "Unbounded",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const tw = g.measureText('Сотри меня').width + 48, x = w / 2, y = h / 2;
  g.fillStyle = 'rgba(255,255,255,.82)'; g.beginPath(); g.moveTo(x - tw / 2 + 27, y - 27); g.arcTo(x + tw / 2, y - 27, x + tw / 2, y + 27, 27); g.arcTo(x + tw / 2, y + 27, x - tw / 2, y + 27, 27); g.arcTo(x - tw / 2, y + 27, x - tw / 2, y - 27, 27); g.arcTo(x - tw / 2, y - 27, x + tw / 2, y - 27, 27); g.closePath(); g.fill();
  g.fillStyle = '#2a0f22'; g.fillText('Сотри меня', x, y + 1);
}
const spot = e => { const b = $('foil').getBoundingClientRect(); return { x: (e.clientX - b.left) / b.width * F.w, y: (e.clientY - b.top) / b.height * F.h }; };
function scrape(o, p, e) {
  const r = clamp(F.w * .095, 24, 34), g = F.g, d = Math.hypot(p.x - o.x, p.y - o.y), n = Math.max(1, Math.ceil(d / (r * .3))), sx = F.w / GX, sy = F.h / GY; rubV += d;
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
  for (let s = 0; s <= n; s++) {
    const x = lerp(o.x, p.x, s / n), y = lerp(o.y, p.y, s / n); g.beginPath(); for (let a = 0; a < 12; a++) { const q = r * rnd(.82, 1.08), u = a / 12 * TAU; g.lineTo(x + Math.cos(u) * q, y + Math.sin(u) * q); } g.closePath(); g.fill();
    for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) { const c = j * GX + i; if (!F.cells[c] && Math.hypot((i + .5) * sx - x, (j + .5) * sy - y) < r * .95) { F.cells[c] = 1; F.n++; } }
  }
  if (d > 1) { const s = stage.getBoundingClientRect(); for (let i = 0; i < Math.min(3, d / 5); i++) crumb(e.clientX - s.left + rnd(-9, 9), e.clientY - s.top + rnd(-7, 7)); }
  if (F.n / F.cells.length > .56) reveal();
}
function reveal() {
  if (F.open) return; F.open = true; rub = null; save.open[gi] = 1; keep(); const p = PRIZES[gi], card = $('card'), b = card.getBoundingClientRect(), s = stage.getBoundingClientRect(), i = gi;
  card.classList.remove('held'); card.classList.add('open'); $('gtitle').textContent = p.cheer; duck(2.6);
  for (const [u, v] of [[.2, .3], [.8, .3], [.5, .5], [.25, .8], [.75, .8]]) burst(b.left - s.left + b.width * u, b.top - s.top + b.height * v, p.burst, 16, 1.05);
  play('prize', { rate: 2 ** ([0, 2, 4, 5, 7][i] / 12) }); play('chime', { when: .3, gain: .5, rate: 1.5 }); buzz([15, 40, 25]);
  setTimeout(() => { if (gi !== i || screen !== 'gift') return; const li = $('row').children[i]; li.className = `got fresh ${p.icon}`; li.innerHTML = tile(p, 1); play('found', { gain: .7 }); }, 800);
  setTimeout(() => { if (gi === i) $('gbox').classList.add('ready'); }, 1250);
}
const card = $('card');
card.addEventListener('pointerdown', e => { if (busy || !F || F.open) return; try { card.setPointerCapture(e.pointerId); } catch {} card.classList.add('held'); const p = spot(e); rub = { p, id: e.pointerId }; loop('scratch', sfx, 0); scrape(p, p, e); });
card.addEventListener('pointermove', e => {
  if (!rub || e.pointerId !== rub.id) return;
  const ev = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
  for (const q of ev.length ? ev : [e]) { if (!rub) return; const p = spot(q), o = rub.p; rub.p = p; scrape(o, p, q); }
});
for (const n of ['pointerup', 'pointercancel']) card.addEventListener(n, () => { rub = null; });
$('gnext').onclick = () => { play('tap'); go(); };

/* ------------------------------ поздравление ------------------------------ */
function finale() {
  busy = false; hearth(0); show('final'); snow(60); fireworks = now + 25; duck(6); play('win');
  for (let i = 0; i < 3; i++) play('bell', { when: 1 + i * 1.7, gain: .5 });
}
$('final').addEventListener('pointerdown', e => { const s = stage.getBoundingClientRect(); burst(e.clientX - s.left, e.clientY - s.top, 'heart', 14, .9); play('chime', { gain: .5, rate: rnd(1, 1.6) }); });

/* ------------------------------ сцены и цикл ------------------------------ */
let screen = 'cover';
function go() {
  for (let i = 0; i < ROOMS.length; i++) { const r = save.rooms[ROOMS[i].id]; if (!r || !r.length || !r.every(Boolean)) return openRoom(i); if (!save.open[i]) return openGift(i); }
  finale();
}
function show(id) { screen = id; for (const s of ['cover', 'play', 'gift', 'final']) $(s).classList.toggle('on', s === id); }
function size() {
  FW = stage.clientWidth; FH = stage.clientHeight; fdpr = Math.min(devicePixelRatio || 1, 2); fx.width = Math.round(FW * fdpr); fx.height = Math.round(FH * fdpr); dirty = true; stage.style.setProperty('--u', FW / 100 + 'px');
  if (screen === 'play') fit();
}
new ResizeObserver(size).observe(stage);
let prev = 0;
function tick(ms) {
  requestAnimationFrame(tick);
  const dt = Math.min(.05, (ms - prev) / 1000 || .016); prev = ms; now += dt;
  if (screen === 'play' && R && cw > 1) {
    drawWorld(now, dt);
    const cd = clamp(1 - (now - hintAt) / 10, 0, 1); $('hint').style.setProperty('--cd', cd);
    if (!busy && now - lastHit > 30 && !cd) { lastHit = now - 16; $('hint').classList.remove('nudge'); void $('hint').offsetWidth; $('hint').classList.add('nudge'); }
  }
  if (ac && live.scratch) { live.scratch.g.setTargetAtTime(clamp(rubV / dt / 900, 0, 1) * .9, ac.currentTime, .03); }
  if (ac && live.rub) { const v = clamp(wiped / dt / 800, 0, 1); live.rub.g.setTargetAtTime(v * .16, ac.currentTime, .05); live.rub.f.setTargetAtTime(900 + v * 1100, ac.currentTime, .05); }
  rubV = wiped = 0;
  if (screen === 'final' && now > fireworks - 24 && Math.random() < dt * (now < fireworks ? 1.7 : .4)) rocket();
  drawFx(now, dt);
}

/* ------------------------------ старт ------------------------------ */
const full = () => ROOMS.every((r, i) => save.open[i] && (save.rooms[r.id] || [0]).every(Boolean));
const label = () => { const any = Object.values(save.rooms).some(r => r.some(Boolean)); $('start').textContent = full() ? 'К поздравлению' : any ? 'Продолжить' : 'Войти в дом'; $('start').disabled = false; $('again').hidden = !full(); };
$('start').onclick = () => { audioOn(); play('tap'); go(); };
$('again').onclick = () => { save = { rooms: {}, open: [], mute: save.mute }; keep(); audioOn(); play('tap'); go(); };
$('cover').addEventListener('pointerdown', () => { if (!$('start').disabled) audioOn(); });

function start(d) {
  const css = $('fonts'), on = () => { css.media = 'all'; }; css.sheet ? on() : css.addEventListener('load', on);   // шрифты не задерживают первый экран
  read(d && d.save); setMute(save.mute); snow(80); requestAnimationFrame(tick);
  let quiet; const gate = new Promise(r => { quiet = r; });                               // сначала картинки, потом звуки, музыка последней
  for (const n of SOUNDS) raw[n] = gate.then(() => fetch(`audio/${n}.mp3`)).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null);
  const i = Math.max(0, ROOMS.findIndex(r => !(save.rooms[r.id] || [0]).every(Boolean))), need = ['img/cover.webp', 'img/logo.webp', 'img/bottle.webp', ROOMS[i].img, ROOMS[i].atlas]; let n = 0;
  const first = Promise.all(need.slice(0, 2).map(s => pic(s).catch(() => {})));           // обложка и логотип вперёд всех
  Promise.all(need.map((s, k) => (k < 2 ? pic(s) : first.then(() => pic(s))).catch(() => {}).then(() => { $('start').textContent = `Загружаем… ${Math.round(++n / need.length * 100)}%`; }))).then(() => {
    label(); quiet(); for (const x of ['foil', 'apple', 'kiss', 'gym', 'hug']) pic(`img/${x}.webp`).catch(() => {});      // подарки догружаются во время игры
  });
  if (document.fonts) for (const f of ['700 20px "Unbounded"', '800 40px "Unbounded"']) document.fonts.load(f, 'Сотри 1 ₽').catch(() => {});
}
window.__kola = { cam, tool, go, openGift, openRoom, reveal, save: () => save, get found() { return found; }, get runners() { return runners; }, get busy() { return busy; }, get sound() { return { ac, master, buf, hush }; }, at: k => { const m = mid(R.bottles[k]); return [(m.x - cam.x) * cam.s, (m.y - cam.y) * cam.s]; } };
const h = window.claude && window.claude.hot;
if (h && h.snapshot) h.snapshot(() => ({ save }));
if (h && h.ready) h.ready(start); else start(h && h.data);
}
