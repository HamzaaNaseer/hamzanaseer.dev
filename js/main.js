// hamzanaseer.dev: one walk from the desert to the sea, drawn live.
import { World, wordField, buildPlan, DAY, mixDay, clamp, lerp, smooth } from './world.js';
import { SYSTEMS, HALF, centre } from './systems.js';
import { School } from './fish.js';

const $ = (s, r = document) => r.querySelector(s),
  $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement,
  body = document.body,
  params = new URLSearchParams(location.search);
const still = matchMedia('(prefers-reduced-motion:reduce)').matches,
  touch = matchMedia('(pointer:coarse)').matches;
const rad = (d) => (d * Math.PI) / 180;
const dir = (az, el) => [
  Math.sin(rad(az)) * Math.cos(rad(el)),
  Math.sin(rad(el)),
  -Math.cos(rad(az)) * Math.cos(rad(el)),
];
const mixv = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

// ---------------------------------------------------------------------------
// A link such as hamzanaseer.dev/?for=Elm greets that company by name
// ---------------------------------------------------------------------------
const guest = (params.get('for') || '')
  .replace(/[^\p{L}\p{N} &.\-+]/gu, '')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, 26);
const isArabic = (s) => /[\u0600-\u06ff]/.test(s);
if (guest) $('#talk').textContent = `Let's talk, ${guest}`;

// Break a greeting into the lines that allow the largest letters on the dune
function greeting(text) {
  const words = text.split(' ');
  let best = { size: 0, lines: [text] };
  const tryLines = (lines) => {
    const longest = Math.max(...lines.map((l) => l.length));
    const size = Math.min(1.29 / longest, 0.45 / (lines.length * 1.2 - 0.2));
    if (size > best.size) best = { size, lines };
  };
  tryLines([text]);
  for (let i = 1; i < words.length; i++) {
    const first = words.slice(0, i).join(' ');
    tryLines([first, words.slice(i).join(' ')]);
    for (let j = i + 1; j < words.length; j++) tryLines([first, words.slice(i, j).join(' '), words.slice(j).join(' ')]);
  }
  return best.lines;
}

// ---------------------------------------------------------------------------
// The time in Jeddah
// ---------------------------------------------------------------------------
function tick() {
  try {
    const time = new Intl.DateTimeFormat('en-GB', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Riyadh',
    }).format(new Date());
    $('#clock').textContent = `It's ${time.replace(/\s/g, '\u00a0')} here right now.`;
  } catch {
    /* the sentence simply stays out */
  }
}
tick();
setInterval(tick, 20000);

// ---------------------------------------------------------------------------
// The land again in JavaScript, to know where a finger meets the ground
// ---------------------------------------------------------------------------
const fract = (x) => x - Math.floor(x);
const hash = (x, y) => {
  let a = fract(x * 0.1031),
    b = fract(y * 0.1031),
    c = a;
  const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
  a += d;
  b += d;
  c += d;
  return fract((a + b) * c);
};
const noise = (x, y) => {
  const i = Math.floor(x),
    j = Math.floor(y);
  let f = x - i,
    g = y - j;
  f = f * f * f * (f * (f * 6 - 15) + 10);
  g = g * g * g * (g * (g * 6 - 15) + 10);
  return lerp(lerp(hash(i, j), hash(i + 1, j), f), lerp(hash(i, j + 1), hash(i + 1, j + 1), f), g);
};
function land(x, z) {
  if (x > 300) return 0.046 * (z - 1);
  const n1 = noise(x * 0.085 + 3.1, z * 0.085 + 3.1) - 0.5,
    n2 = noise(x * 0.21 + 7.7, z * 0.21 + 7.7) - 0.5,
    h = 0.13 * n2 + 0.2 * n1;
  const zc = -9.4 + 1.7 * Math.sin(x * 0.19 + 0.55) + 0.75 * Math.sin(x * 0.43 + 2.1) + 0.03 * x,
    hc = 3.35 + 0.6 * Math.sin(x * 0.15 - 0.9) + 0.18 * Math.sin(x * 0.41 + 0.4);
  const t = clamp((5.5 - z) / (5.5 - zc)),
    face = hc * lerp(t * t * (3 - 2 * t), t, 0.62);
  return lerp(h, h * 0.35 + (z > zc ? face : hc), smooth(9, 4, z));
}

// ---------------------------------------------------------------------------
// Quality to start with. It adjusts itself to the device while running.
// ---------------------------------------------------------------------------
const small = Math.min(screen.width, screen.height) < 600; // a phone
const LIGHT = { near: 896, far: 512, shN: 640, shF: 320, trail: 448, plan: 768, steps: 24 };
const FULL = { near: 1280, far: 1024, shN: 1024, shF: 512, trail: 768, plan: 1024, steps: 32 };
const Q = small
  ? { ...LIGHT, grid: 170, dust: 1600, max: 1.05e6 }
  : {
      ...FULL,
      grid: touch ? 200 : 250,
      dust: touch ? 2600 : 4200,
      max: touch ? 2.0e6 : devicePixelRatio > 1.4 ? 3.0e6 : 2.3e6,
    };

const canvas = $('#land'),
  labelBox = $('#labels'),
  talk = $('.talkbox'),
  themeColor = $('meta[name=theme-color]');
const part = {
  hero: $('.hero'),
  intro: $('.intro'),
  sys: $$('.sys'),
  deep: $('.deep'),
  quote: $('.quote'),
  exp: $('#experience'),
  sea: $('.sea'),
};
let W,
  school,
  swim = false,
  alive = false,
  tall = false;
let vw = 0,
  vh = 0,
  lvh = 0,
  share = 0.58,
  scale = 1,
  rescale = 0,
  M = {},
  P = [],
  labels = [],
  plans = [];
let Y = scrollY,
  sy = Y,
  began = 0,
  last = 0,
  drawn = 0,
  lastDrawn = -1;
let wipe = null,
  queue = [],
  turn = { n: 0, t: 0 },
  wordKey = '',
  seatKey = '';
let finger = null,
  cursor = null,
  lean = [0, 0],
  lastPt = null,
  inked = 0;

const box = (e) => {
  const r = e.getBoundingClientRect();
  return { top: r.top + scrollY, h: r.height, bottom: r.bottom + scrollY };
};
function measure() {
  vw = innerWidth;
  vh = innerHeight;
  tall = vw <= 900 || vw <= vh;
  share = vh <= 480 && vw > vh ? 1 : 0.58;
  lvh = Math.max(vh, canvas.clientHeight || vh);
  M = {
    intro: box(part.intro),
    sys: part.sys.map(box),
    deep: box(part.deep),
    quote: box(part.quote),
    exp: box(part.exp),
    sea: box(part.sea),
  };
  M.rise = Math.max(1, M.sea.h - lvh);
  if (!W || !W.words) return;
  const dpr = Math.min(devicePixelRatio || 1, 2),
    w = vw * dpr,
    h = lvh * dpr,
    k = Math.min(1, Math.sqrt(Q.max / (w * h))) * scale;
  W.resize(Math.round(w * k), Math.round(h * k));
  poses();
  jobs.set('names', seat);
  words();
}

// ---------------------------------------------------------------------------
// Camera positions along the way
// ---------------------------------------------------------------------------
// An edge of shade is [x, z, angle]: ground on one side of it lies in the shadow of a dune.
const edge = (x, z, angle) => [x, z, angle],
  noShade = (z) => edge(0, z - 60, -1.35),
  allLit = edge(60, 0, 0);
const across = (p, r) => edge(p[0], p[1], Math.atan2(p[0] - r[0], r[1] - p[1]));

// Opening: tilt the camera until the name sits just above the words, whatever the window
function openingPose() {
  const a = vw / lvh,
    o = {
      fov: rad(tall ? 44 : 36),
      eye: tall ? [0, 6.8, 13.2] : [0, 5, 11],
      at: [0, 1.35, -3],
      az: -62,
      el: 21,
      day: 0,
      nearC: [0, -1.2],
      nearH: 8,
      farC: [0, -14],
      farH: 46,
      grid: [0, -8, 46, 0.72],
      wob: 0.34,
      k: 0.8,
      ridges: 1,
      dust: 1,
    };
  const away = Math.hypot(o.eye[1] - 0.8, o.eye[2] + 2.6),
    wide = 2 * away * Math.tan(o.fov / 2) * a,
    words = box($('.hero .shade'));
  o.TW = Math.min(11.4, wide * (tall ? 0.855 : 0.8));
  o.TH = o.TW * 0.755;
  o.tz = tall ? -2.2 : -2.6;
  const low = () => o.tz + o.TH * 0.43,
    high = () => o.tz - o.TH * 0.43,
    yOf = (z) => W.project(0, land(0, z), z)[1],
    tilt = (y) => {
      o.at[1] = y;
      W.camera(o);
    };
  let y = tall ? 1.5 : 1.35;
  tilt(y);
  while (y > -2.4 && yOf(low()) > (words.top - 16) / lvh) tilt((y -= 0.05));
  for (let i = 0; i < 4 && yOf(high()) < 74 / lvh; i++) {
    o.TW *= 0.93;
    o.TH *= 0.93;
  }
  for (let i = 0; i < 7 && yOf(low()) > (words.top - 8) / lvh; i++) {
    o.TW *= 0.94;
    o.TH *= 0.92;
    o.tz -= 0.16;
  }
  const at = (px, py) => W.ground(clamp(px / vw, -0.2, 1.2), py / lvh, 0.5) || [0, 4];
  o.l1 = across(at(0, words.top - 4), at(vw * 0.5, words.top - 10));
  o.l1[2] = Math.atan2(
    -(at(vw * 0.5, words.top - 10)[0] - at(0, words.top - 4)[0]),
    at(vw * 0.5, words.top - 10)[1] - at(0, words.top - 4)[1],
  );
  if (tall) o.l2 = allLit;
  else {
    const x = Math.min(vw * 0.74, $('.hero .shade').getBoundingClientRect().right + 34 + vw * 0.02),
      u = at(x, words.top),
      v = at(x + vw * 0.13, lvh);
    o.l2 = across(v, u);
    o.l2[2] = Math.atan2(-(v[0] - u[0]), v[1] - u[1]);
  }
  return o;
}

// Projects: drawing on the right and words in the shade, or drawing on top on a phone
function projectPose(i) {
  const a = vw / lvh,
    zc = centre(i);
  if (tall) {
    const f = rad(40),
      p = rad(66),
      per = (2 * Math.tan(f / 2)) / Math.sin(p),
      room = (Math.max(0.2, share - 100 / vh) * vh) / lvh;
    const D = Math.max(10.9 / (2 * Math.tan(f / 2) * a), 10.9 / room / per, 15.5),
      view = D * per,
      z = zc + 0.2 + view * (0.5 - ((share / 2) * vh) / lvh - 16 / lvh);
    return {
      fov: f,
      eye: [0, D * Math.sin(p), z + D * Math.cos(p)],
      at: [0, 0, z],
      az: -42,
      el: 46,
      day: 1,
      nearC: [0, zc + 1],
      nearH: Math.max(12.6, Math.min(16, view * 0.62)),
      farC: [0, zc],
      farH: 34,
      grid: [0, zc + 2, 34, 0.3],
      l1: edge(0, zc + 200, -1.45),
      l2: allLit,
      wob: 0.5,
      k: 1,
      ridges: 0,
      dust: 0,
    };
  }
  const f = rad(36),
    p = rad(61),
    D = 19.3 * Math.max(1, 19.4 / (12.55 * a)),
    wide = 2 * D * Math.tan(f / 2) * a,
    x = -0.172 * wide;
  const text = (vw * 0.05 + Math.min(vw * 0.25, 400) + 30) / vw,
    shadeX = x + (text - 0.5) * wide + 0.62;
  return {
    fov: f,
    eye: [x, D * Math.sin(p), zc + 0.35 + D * Math.cos(p)],
    at: [x, 0, zc + 0.35],
    az: -42,
    el: 45,
    day: 1,
    nearC: [0, zc],
    nearH: 12.6,
    farC: [x, zc],
    farH: 34,
    grid: [x, zc, 31, 0.32],
    l1: noShade(zc),
    l2: edge(shadeX, zc, 0),
    wob: 0.62,
    k: 0.46,
    ridges: 0,
    dust: 0,
  };
}

function introPose(s) {
  const back = tall ? 13.1 : 15.5,
    o = {
      ...s,
      eye: [s.eye[0], s.eye[1] * 0.82, s.eye[2] - back + 1],
      at: [s.at[0], 0, s.at[2] - back],
      nearC: [0, s.nearC[1] - 12],
      farC: [s.farC[0], s.farC[1] - 14],
      grid: [s.grid[0], s.grid[1] - 14, 40, 0.45],
      az: -50,
      el: 34,
      day: 0.6,
      wob: 0.7,
      k: 0.5,
      dust: 0.5,
    };
  W.camera(o);
  if (tall) {
    const u = W.ground(0, 0.455),
      v = W.ground(1, 0.47);
    o.l1 = edge(u[0], u[1], Math.atan2(-(v[0] - u[0]), v[1] - u[1]));
    o.l2 = allLit;
  } else {
    const x = (vw * 0.05 + Math.min(vw * 0.3, 440) + 78) / vw,
      u = W.ground(x, 0.06),
      v = W.ground(x, 1);
    o.l1 = noShade(0);
    o.l2 = edge(v[0], v[1], Math.atan2(-(v[0] - u[0]), v[1] - u[1]));
  }
  return o;
}

// Contact: standing on the beach at Jeddah, the number in the wet sand
function beachPose() {
  const a = vw / lvh,
    X = 400,
    f = rad(tall ? 46 : 40),
    y = tall ? 4.7 : 4.1,
    words = $('.talk'),
    end = words.offsetTop + words.offsetHeight;
  const horizon = clamp((end + (tall ? 30 : 18)) / lvh, tall ? 0.5 : 0.455, tall ? 0.63 : 0.56),
    up = Math.atan((horizon - 0.5) * 2 * Math.tan(f / 2));
  const s = { X, fov: f, horizon: up, tz: tall ? 5.4 : 6.0 },
    near = s.tz + (tall ? 3.0 : 1.75); // the nearest edge of the number stays in the picture
  const z = Math.max(tall ? 18 : 17, near + (y - 0.33) / Math.tan(f / 2 - up - rad(tall ? 1.1 : 1.6)));
  s.eye = [X, y, z];
  s.at = [X, y + (z + 6) * Math.tan(up), -6];
  const away = Math.hypot(y, z - s.tz),
    wide = 2 * away * Math.tan(f / 2) * a;
  s.TW = tall ? Math.min(9, wide * 0.84) : Math.min(15.5, wide * 0.84);
  s.TH = tall ? Math.min(7, s.TW * 1.05) : 4.6;
  return s;
}

function poses() {
  W.landJS = land;
  const opening = openingPose(),
    first = projectPose(0);
  P = [opening, introPose(first), first];
  for (let i = 1; i < SYSTEMS.length; i++) P.push(projectPose(i));
  P.sea = beachPose();
}

// ---------------------------------------------------------------------------
// Work the opening does not need waits here until the sunrise is over.
// Each job runs on its own frame, or at once when the reader gets there first.
// ---------------------------------------------------------------------------
const jobs = new Map();
let lastJob = 0;
function run(name) {
  const job = jobs.get(name);
  if (jobs.delete(name)) job();
}
function workOff(now) {
  if (!jobs.size || now - began < 3.6 || now - lastJob < 0.8) return;
  lastJob = now;
  run(jobs.keys().next().value);
}

// ---------------------------------------------------------------------------
// What is written in the sand
// ---------------------------------------------------------------------------
function words() {
  const h = P[0],
    s = P.sea,
    key = [h.TW, h.TH, s.TW, s.TH].map((v) => v.toFixed(2)).join() + tall;
  if (key === wordKey) return;
  wordKey = key;
  const res = small ? 512 : 896,
    put = (name, lines, o = {}) =>
      W.word(
        name,
        wordField(lines, { width: h.TW, height: h.TH, res, stretch: 1.75, gap: 1.2, track: 0.09, align: 'left', ...o }),
      );
  const arabic = { rtl: true, font: 'KufamAr', align: 'center' },
    room = { fit: 0.82, lift: 0.045 }; // keeps tall greetings clear of the words below
  put('en', ['HAMZA', 'NASEER']);
  queue = ['en'];
  if (guest) {
    if (isArabic(guest)) put('for', greeting('مرحبا ' + guest), { ...arabic, ...room });
    else put('for', greeting(('HELLO ' + guest).toUpperCase()), room);
    if (!still) queue = ['for', 'en'];
  }
  jobs.set('arabic', () =>
    document.fonts
      .load('900 60px KufamAr', 'حمزة')
      .then(() => {
        put('ar', ['حمزة', 'نصير'], { ...arabic, gap: 1.0, stretch: 1.55, fit: 0.87, lift: 0.065 });
        if (!queue.includes('ar')) queue.push('ar');
      })
      .catch(() => {}),
  );
  jobs.set('number', () => {
    const lines = tall ? ['+966 59', '942 8326'] : ['+966 59 942 8326'];
    W.word(
      'tel',
      wordField(lines, { width: s.TW, height: s.TH, res, stretch: tall ? 2.5 : 4.4, gap: 1.3, track: 0.13 }),
    );
  });
}

// ---------------------------------------------------------------------------
// Names beside the pools. Each one looks for clear sand around its pool,
// so they fit any screen, and no bush grows where a name stands.
// ---------------------------------------------------------------------------
function makeLabels() {
  labels = SYSTEMS.map((s, i) =>
    Object.values(plans[i].nodes)
      .filter((n) => n.label)
      .map((n) => {
        const e = document.createElement('div');
        e.className = 'lb' + (n.at === 'c' ? ' c' : '');
        e.textContent = n.label;
        if (n.sub) {
          const sub = document.createElement('i');
          sub.textContent = n.sub;
          e.append(sub);
        }
        labelBox.append(e);
        return { e, n, dx: 0, dy: 0 };
      }),
  );
}
const WANT = { r: 0, br: 45, b: 90, bl: 135, l: 180, tl: 225, t: 270, tr: 315 };

function seat() {
  if (!labels.length) return;
  const key = [vw, vh, lvh, labels[0][0].e.offsetWidth].join();
  if (key === seatKey) return;
  seatKey = key;
  labels.forEach((group, i) => {
    const pose = P[i + 2],
      zc = centre(i);
    W.camera(pose);
    const px = (x, z) => {
        const s = W.project(x, land(x, zc + z), zc + z);
        return [s[0] * vw, s[1] * lvh];
      },
      metre = px(1, 0)[0] - px(0, 0)[0];
    const plan = plans[i],
      lines = [],
      pools = Object.values(plan.nodes)
        .filter((n) => n.r > 0.01)
        .map((n) => [...px(n.x, n.z), n.r * metre * 1.05 + 5]);
    for (let k = 0; k < plan.ns; k++)
      lines.push([
        ...px(plan.segs[k * 4], plan.segs[k * 4 + 1]),
        ...px(plan.segs[k * 4 + 2], plan.segs[k * 4 + 3]),
        (plan.segT[k * 4 + 2] + 0.15) * metre,
      ]);
    const top = 70,
      bottom = tall ? vh * share - 30 : vh - 12,
      taken = [],
      over = (a, b) =>
        Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0]) + 6) *
        Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]) + 4);
    for (const l of group)
      if (l.n.at === 'c') {
        const [x, y] = px(l.n.x, l.n.z),
          w = l.e.offsetWidth,
          h = l.e.offsetHeight;
        l.dx = -w / 2;
        l.dy = -h / 2;
        taken.push([x - w / 2, y - h / 2, x + w / 2, y + h / 2]);
      }
    plan.labels = [];
    for (const l of group) {
      if (l.n.at === 'c') continue;
      const w = l.e.offsetWidth,
        h = l.e.offsetHeight,
        [cx, cy] = px(l.n.x, l.n.z),
        R = l.n.r * metre * 1.05 + 8,
        want = WANT[l.n.at || 'b'],
        left = tall ? 8 : px(pose.l2[0] + 0.75, l.n.z)[0] + 10;
      let best = null;
      for (let deg = 0; deg < 360; deg += 15)
        for (const gap of [0, 7, 16, 28]) {
          const ux = Math.cos(rad(deg)),
            uy = Math.sin(rad(deg)),
            reach = R + gap + Math.min(w / 2 / Math.max(0.001, Math.abs(ux)), h / 2 / Math.max(0.001, Math.abs(uy)));
          let x = cx + ux * reach - w / 2,
            y = cy + uy * reach - h / 2;
          if (tall) x = clamp(x, left, vw - 8 - w);
          const b = [x, y, x + w, y + h];
          let cost = (1 - Math.cos(rad(deg - want))) * (tall ? 7 : 16) + gap * 0.7;
          cost +=
            (Math.max(0, left - x) +
              Math.max(0, x + w - vw + 10) +
              Math.max(0, top - y) +
              Math.max(0, y + h - bottom)) *
            6;
          for (const t of taken) cost += over(b, t) * 0.5;
          for (let s = 0; s < 14 && (!best || cost < best.cost); s++) {
            const sx = x + (w * (s % 7)) / 6,
              yy = y + h * (s < 7 ? 0.22 : 0.8);
            for (const p of pools) {
              const d = Math.hypot(sx - p[0], (yy - p[1]) * 1.08) - p[2];
              if (d < 2) cost += (2 - d) * 2.2;
            }
            for (const q of lines) {
              const ex = q[2] - q[0],
                ey = q[3] - q[1],
                t = clamp(((sx - q[0]) * ex + (yy - q[1]) * ey) / (ex * ex + ey * ey + 0.01)),
                d = Math.hypot(sx - q[0] - ex * t, yy - q[1] - ey * t) - q[4];
              if (d < 1) cost += (1 - d) * 0.9;
            }
          }
          if (!best || cost < best.cost) best = { cost, b, ux };
        }
      const b = best.b;
      taken.push(b);
      l.dx = b[0] - cx;
      l.dy = b[1] - cy;
      l.e.style.textAlign = best.ux < -0.35 ? 'right' : best.ux > 0.35 ? 'left' : 'center';
      const g = W.ground((b[0] + b[2]) / 2 / vw, (b[1] + b[3]) / 2 / lvh);
      if (g) plan.labels.push(g[0], g[1] - zc, (w / 2 + 5) / metre, ((h / 2 + 3) / metre) * 1.15);
    }
  });
  W.setPlans(plans);
}

function placeLabels(S) {
  const surface = S.water ? S.water.line - 6 : 1e5;
  labels.forEach((group, i) => {
    const on = !S.sea && !S.only && (i === S.planA || i === S.planB) && S.u > 0.9,
      f = on ? fills(i) : 0,
      zc = centre(i);
    for (const l of group) {
      let show = on && f > l.n.T + 0.015;
      if (show) {
        const { n } = l,
          s = W.project(n.x, land(n.x, zc + n.z) - (n.at === 'c' ? 0.12 : 0), zc + n.z),
          x = s[0] * vw + l.dx,
          y = s[1] * lvh + l.dy;
        if (s[2] < 0 || y < 40 || y + 36 > surface) show = false;
        else l.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      }
      if (l.shown !== show) {
        l.shown = show;
        l.e.classList.toggle('in', show);
      }
    }
  });
}

// ---------------------------------------------------------------------------
// The journey: turn a scroll position into everything the renderer needs
// ---------------------------------------------------------------------------
const NUMS = ['fov', 'az', 'el', 'day', 'nearH', 'farH', 'k', 'wob', 'ridges', 'dust'],
  VECS = ['eye', 'at', 'nearC', 'farC', 'grid', 'l1', 'l2'];
function pose(u) {
  const i = Math.min(P.length - 2, Math.floor(u)),
    t = u - i,
    a = P[i],
    b = P[i + 1],
    e = smooth(0, 1, t),
    o = {};
  if (t === 0) return a;
  for (const k of NUMS) o[k] = lerp(a[k], b[k], e);
  for (const k of VECS) o[k] = mixv(a[k], b[k], e);
  if (i > 1 && !tall) o.eye[1] += Math.sin(Math.PI * e) * 2.2;
  return o;
}
const arrive = (m) => clamp((sy + vh - m.top) / vh);

// how far the water has run through system i
function fills(i) {
  const m = M.sys[i],
    a = tall ? m.top - vh * 0.55 : m.top - vh * 0.62,
    b = tall ? m.top + vh * 0.22 : m.top + (m.h - vh) * 0.62;
  return Math.max(clamp((sy - a) / (b - a)) * 1.16, i ? 0 : 0.062); // the first spring always holds water
}

// where the surface is on screen, how deep the reader is, and how close to sunset
function underwater() {
  if (!swim) return null;
  const enter = M.deep.top - sy,
    up = clamp((sy - M.sea.top) / M.rise);
  if (enter > lvh + 30) return null;
  const rise = clamp((sy + vh - M.deep.bottom) / vh),
    depth = (y) => clamp((sy + y - M.deep.top) / (M.deep.h - vh * 0.5)) * (1 - smooth(0, 0.95, rise));
  const line = up > 0 ? lerp(-46, lvh + 60, clamp(up / 0.66)) : enter < -60 ? -1e4 : enter;
  if (up > 0 && line > lvh + 50) return { gone: true, up };
  return {
    line,
    up,
    rise,
    only: up <= 0 && enter < -40,
    d0: depth(0),
    d1: depth(lvh),
    dusk: smooth(0.1, 0.9, rise),
    page: sy,
    size: [vw, lvh],
    head: header.offsetHeight,
  };
}

function beach(t, up) {
  const s = P.sea,
    X = s.X,
    w = still ? 0 : 1,
    c = swim ? smooth(0.08, 1, up) : smooth(0, 1, arrive(M.sea));
  // surface in the water, then drift back onto the sand
  const eye = swim ? mixv([X, 1.15, -7], s.eye, c) : [X, s.eye[1] + (1 - c) * 1.6, s.eye[2] + (1 - c) * 3],
    at = swim ? mixv([X, 1.15 + Math.tan(s.horizon) * 26, -33], s.at, c) : [X, s.at[1] + (1 - c) * 0.5, s.at[2]];
  return {
    sea: true,
    fov: s.fov,
    eye: [
      eye[0] + lean[0] * 0.25 * w,
      eye[1] + Math.sin(t * 0.3) * 0.03 * w + (1 - c) * 0.1 * Math.sin(t * 0.9) * w,
      eye[2],
    ],
    at: [at[0] + lean[0] * 0.1 * w, at[1], at[2]],
    sun: dir(40, 17),
    disc: dir(tall ? 7.1 : 22.5, tall ? 0.55 : 2.2),
    sunR: tall ? 0.125 : 0.165,
    fount: tall ? [0.052, 0.066] : [0.165, 0.165],
    light: DAY.dusk,
    farC: [X, -20],
    farH: 60,
    nearC: [X, s.tz - 0.8],
    nearH: tall ? 6 : 8.4,
    grid: [X, -30, 125, 0.84],
    planA: -1,
    planB: -1,
    posA: [0, 0, 1, 0],
    posB: [0, 0, 1, 0],
    fillA: 0,
    fillB: 0,
    split: 1e3,
    carve: [-60, -60, 0.8],
    wordA: 'tel',
    wordB: 'tel',
    rectA: [X, s.tz, s.TW, s.TH],
    wind: [0.86, 0.51],
    gust: 0,
    veil: 1,
    ridges: 0,
    l1: [0, 1, -1e5, 0],
    l2: [0, 1, -1e5, 0],
    shadeK: 1,
    calm: [X, 3, 9, 7],
    damp: [0.7, 0.6, 0.62],
    dust: 0,
    dustBox: [X, 0, 14, 16],
  };
}

function state(now) {
  const t = now - began,
    water = underwater();
  if (water && water.only) return { only: true, water };
  if (swim ? water && water.up > 0 : sy + vh > M.deep.bottom - 2)
    return { ...beach(t, water ? water.up : 1), water: water && !water.gone ? water : null };
  let u = arrive(M.intro);
  for (const m of M.sys) u += arrive(m);
  const p = pose(Math.min(P.length - 1.0001, u)),
    down = arrive(M.deep) * 2.5,
    open = still ? 1 : smooth(0.15, 3.4, t);
  const z = p.at[2],
    k = clamp(Math.floor((z - (centre(0) - HALF)) / (HALF * 2)), 0, SYSTEMS.length - 1),
    upper = z < centre(k) - 1 && k > 0,
    A = upper ? k - 1 : k,
    B = A + 1 < SYSTEMS.length ? A + 1 : -1;
  // sunrise: the shadow of the next dune slides off the name
  const start = 1 - clamp(u),
    dark = (1 - open) * start,
    line = (e, push) => {
      const c = Math.cos(e[2]),
        s = Math.sin(e[2]);
      return [c, s, e[0] * c + e[1] * s + push * dark, p.wob];
    };
  const h = P[0],
    carve = [-60, -60, u < 1.6 ? 1 : 0];
  let gust = 0;
  if (wipe) {
    const f = clamp((now - wipe.t) / 3.6),
      R = h.TW * 0.5 + h.TH * 0.5 + 3.6;
    carve[0] = lerp(-R, R, f * 1.25);
    carve[1] = lerp(-R, R, f * 1.25 - 0.25);
    gust = Math.sin(Math.PI * clamp(f * 1.05));
  }
  const light = mixDay(DAY.dawn, DAY.noon, p.day),
    alivee = still ? 0 : 1;
  return {
    u,
    water: water && !water.gone ? water : null,
    fov: p.fov,
    eye: [
      p.eye[0] + lean[0] * 0.35 * alivee,
      p.eye[1] + Math.sin(t * 0.35) * 0.04 * alivee + lean[1] * 0.12 * alivee,
      p.eye[2] + down,
    ],
    at: [p.at[0] + lean[0] * 0.12 * alivee, p.at[1], p.at[2] + down],
    sun: dir(p.az, p.el - 6 * (1 - open) * start),
    light: { ...light, exp: light.exp * lerp(0.72, 1, open) },
    farC: p.farC,
    farH: p.farH,
    nearC: p.nearC,
    nearH: p.nearH,
    grid: p.grid,
    planA: u > 0.25 ? A : -1,
    planB: u > 0.25 ? B : -1,
    posA: [0, centre(A), HALF, 0],
    posB: [0, centre(Math.max(B, 0)), HALF, 0],
    fillA: fills(A),
    fillB: B >= 0 ? fills(B) : 0,
    split: centre(A) + HALF,
    carve,
    wordA: 'en',
    wordB: 'en',
    rectA: [0, h.tz, h.TW, h.TH],
    wind: [0.86, 0.51],
    gust,
    veil: lerp(0.35, 1, smooth(0, 1.6, still ? 9 : t)),
    ridges: p.ridges,
    fog: lerp(10, 25, p.day),
    top: (smooth(1.2, 1.9, u) * 72) / lvh,
    l1: line(p.l1, 15),
    l2: line(p.l2, 26),
    shadeK: p.k,
    calm: tall ? [0, 0, 0, 0] : [p.l2[0] - 5.2, p.at[2], 5.2, 9],
    damp: [0.62, 0.5, 0.5],
    dust: still ? 0 : p.dust,
    dustBox: [0, -4, 14, 16],
  };
}

// ---------------------------------------------------------------------------
// The school keeps to whatever part of the window has no text
// ---------------------------------------------------------------------------
let swamAt = 0;
function swimWith(w, now, dt) {
  const moved = clamp(sy - swamAt, -vh, vh);
  swamAt = sy;
  const quote = (M.quote.top + M.quote.bottom) / 2 - sy,
    exp = M.exp.top - sy;
  let home;
  if (w.up > 0 || w.rise > 0.55)
    home = { x: vw * 0.5, y: Math.max(vh * 0.52, w.line + vh * 0.34), r: Math.min(vw, vh) * 0.19 };
  else if (quote > -vh * 0.05)
    home = {
      x: vw * (tall ? 0.74 : 0.78),
      y: tall ? Math.max(quote - M.quote.h * 0.5 + 58, w.line + 60) : clamp(quote, vh * 0.3, vh * 0.74),
      r: tall ? 46 : Math.min(vw, vh) * 0.17,
    };
  else if (!tall && exp < vh * 0.8)
    home = { x: vw * 0.885, y: clamp(exp + vh * 0.2, vh * 0.45, vh * 0.6), r: vw * 0.075 };
  else home = { x: vw * 1.3 + 60, y: vh * 0.4, r: 70 };
  return school.step(dt, now, home, moved, cursor && now - cursor.t < 1.4 ? cursor : null);
}

// ---------------------------------------------------------------------------
// The header follows the scene, and so does the browser's own bar on phones
// ---------------------------------------------------------------------------
const header = $('header');
let tone = '',
  bar = '',
  theme = '';
const teal = (d) => {
  const a = [12, 92, 105],
    b = [5, 36, 44];
  return a.map((v, i) => Math.round(lerp(v, b[i], d))).join();
};
const passing = [$('.hero .shade'), $('.intro .shade'), ...$$('.panel')];
function chrome() {
  const under = header.offsetHeight - 14;
  for (const e of passing) {
    const r = e.getBoundingClientRect();
    if (r.bottom > -40 && r.top < vh) e.style.setProperty('--cut', `${Math.max(-60, under - r.top).toFixed(0)}px`);
  }
  const y = scrollY + 34,
    w = swim ? underwater() : null;
  let t = 'ink',
    b = '',
    c = '#d99a78';
  if (y > M.deep.top && (w ? w.up <= 0 || w.line < 30 : y < M.deep.bottom) && !(w && w.gone)) {
    t = 'white';
    b = 'deep';
    const under = w
      ? teal(w.d0)
      : getComputedStyle($$('.band').find((e) => e.getBoundingClientRect().bottom > 34) || part.deep)
          .backgroundColor.match(/[\d.]+/g)
          .slice(0, 3)
          .join();
    c = `rgb(${under})`;
    root.style.setProperty('--bar', `rgba(${under},.996)`);
  } else if (y > M.deep.top) c = '#e9666a';
  else if (root.classList.contains('flat')) {
    if (y > M.intro.top) {
      t = 'white';
      b = 'shade';
      c = '#3b1a12';
    }
  } else if (tall) {
    const inPanel = M.sys.some((m) => y > m.top + vh * share - 16 && y < m.bottom);
    if (inPanel) {
      t = 'white';
      b = 'shade';
      c = '#3b1a12';
    } else if (y > M.intro.top) c = '#eda95f';
  } else if (y > M.intro.top - vh * 0.35) {
    t = 'split';
    c = '#6e4024';
  }
  if (t !== tone) body.dataset.tone = tone = t;
  if (b !== bar) body.dataset.bar = bar = b;
  if (c !== theme) themeColor.content = theme = c;
}

// ---------------------------------------------------------------------------
// The loop
// ---------------------------------------------------------------------------
function frame(ms) {
  requestAnimationFrame(frame);
  if (!alive || document.hidden) {
    last = ms;
    return;
  }
  if (rescale) {
    scale = rescale;
    rescale = 0;
    measure();
  }
  const now = ms / 1000,
    dt = Math.min(0.1, (ms - last) / 1000),
    jump = Math.abs(Y - sy) > vh * 2.4;
  last = ms;
  sy = still || jump || Math.abs(Y - sy) < 0.3 ? Y : sy + (Y - sy) * (1 - Math.exp(-dt * 6.5));
  if (!swim && sy > M.deep.top + 40 && sy + vh < M.deep.bottom - 4) {
    if (sy !== lastDrawn) chrome();
    lastDrawn = sy;
    labelBox.style.visibility = 'hidden';
    return;
  }
  if (sy !== lastDrawn) chrome();
  if (still && sy === lastDrawn && drawn > 3 && !finger) return;
  lastDrawn = sy;
  labelBox.style.visibility = '';
  workOff(now);
  // every few seconds the wind changes the word, while the opening is on screen
  if (!still && sy < vh * 0.7 && queue.length > 1) {
    if (!wipe && now - turn.t > (turn.n || guest ? 6.5 : 9))
      wipe = { t: now, a: queue[turn.n % queue.length], b: queue[(turn.n + 1) % queue.length] };
    if (wipe && now - wipe.t > 3.6) {
      wipe = null;
      turn.n++;
      turn.t = now;
    }
  }
  const S = state(now);
  if (S.sea) run('number');
  else if (S.u > 0.8) run('names');
  if (!S.sea && !S.only) {
    S.wordA = wipe ? wipe.a : queue[turn.n % queue.length];
    S.wordB = wipe ? wipe.b : S.wordA;
  }
  if (finger) stamp(S);
  if (S.water && school) S.water.fish = swimWith(S.water, now, dt);
  W.draw(S, still ? 4 : now - began);
  placeLabels(S);
  surfaceTalk(S);
  drawn++;
  if (drawn < 3) began = turn.t = now;
  if (drawn === 2) {
    canvas.classList.add('on');
    root.classList.add('live');
  }
  pace(dt);
}

// stay smooth: settle on the sharpest picture this device can hold
let load = 16,
  watched = 0,
  calm = 0,
  raises = 0,
  before = 0,
  light = small,
  capped = false;
function pace(dt) {
  load += (dt * 1000 - load) * 0.1;
  if (capped || drawn < 8 || ++watched < 16) return;
  if (load > 24 && scale > 0.55) {
    // no gain from a smaller picture means the browser itself runs at 30 frames, as in low power mode
    if (before && load < 36 && Math.abs(load - before) < 2.5) {
      capped = true;
      rescale = 1;
      return;
    }
    before = load;
    rescale = Math.max(0.55, scale * Math.sqrt(17 / load));
    watched = calm = 0;
  } else if (load > 30 && !light) {
    light = true;
    W.lighter(LIGHT);
    watched = 0;
  } else if (load < 17.6 && scale < 1 && raises < 2 && ++calm > 240) {
    raises++;
    rescale = Math.min(1, scale * 1.15);
    watched = calm = 0;
  }
}

// the words appear as the water drains off them
let clip = '';
function surfaceTalk(S) {
  if (!swim) return;
  const up = clamp((sy - M.sea.top) / M.rise),
    line = S.water ? S.water.line : 1e4,
    next =
      up >= 0.66 || (S.sea && line > lvh)
        ? 'none'
        : `inset(0 0 calc(100% - ${Math.max(0, up > 0 ? line + 5 : 0).toFixed(1)}px) 0)`;
  if (next !== clip) {
    talk.style.clipPath = clip = next;
    chrome();
  }
}

// ---------------------------------------------------------------------------
// Drawing in the sand
// ---------------------------------------------------------------------------
function stamp(S) {
  const f = finger;
  finger = null;
  if (S.only) return;
  W.camera(S);
  const g = W.ground(f.x / vw, f.y / lvh, 0);
  if (!g) {
    lastPt = null;
    return;
  }
  const r = S.sea ? 0.13 : S.u < 0.6 ? 0.19 : 0.24,
    len = lastPt ? Math.hypot(g[0] - lastPt[0], g[1] - lastPt[1]) : 0;
  if (lastPt && len > 0.01 && len < 6) {
    W.stamp = [...lastPt, ...g, r];
    inked += len;
    if (inked > 3) $('#hint').classList.add('off');
  }
  lastPt = g;
}
const onSand = (e) => !(e.target.closest && e.target.closest('.deep,header,a,.panel'));
addEventListener(
  'pointermove',
  (e) => {
    lean = [lerp(lean[0], (e.clientX / vw) * 2 - 1, 0.08), lerp(lean[1], (e.clientY / vh) * 2 - 1, 0.08)];
    cursor = { x: e.clientX, y: e.clientY, t: performance.now() / 1000 };
    if (e.pointerType === 'touch') return;
    if (onSand(e)) finger = { x: e.clientX, y: e.clientY };
    else lastPt = null;
  },
  { passive: true },
);
addEventListener(
  'touchstart',
  () => {
    lastPt = null;
  },
  { passive: true },
);
addEventListener(
  'touchmove',
  (e) => {
    const t = e.touches[0];
    cursor = { x: t.clientX, y: t.clientY, t: performance.now() / 1000 };
    if (onSand(e)) finger = { x: t.clientX, y: t.clientY };
  },
  { passive: true },
);
document.addEventListener('mouseleave', () => {
  lastPt = null;
});
talk.addEventListener('focusin', () => {
  if (swim && scrollY < M.sea.top + M.rise * 0.66) $('#contact').scrollIntoView();
});

addEventListener(
  'scroll',
  () => {
    Y = scrollY;
    lastPt = null;
    if (!alive) chrome();
  },
  { passive: true },
);
let resizing;
addEventListener('resize', () => {
  clearTimeout(resizing);
  const w = innerWidth;
  resizing = setTimeout(() => {
    if (touch && w === vw && Math.abs(innerHeight - vh) < 140) return;
    measure();
    chrome();
  }, 120);
});

// ---------------------------------------------------------------------------
// Start, or fall back to a still page
// ---------------------------------------------------------------------------
function flat(why) {
  root.classList.add('flat');
  root.classList.remove('swim');
  swim = alive = false;
  talk.style.clipPath = '';
  console.info('Showing the still version:', why);
  measure();
  goToHash();
  chrome();
}

// a link to a section, such as /#contact, has to land there after the page has taken its final height
function goToHash() {
  const target = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (target) target.scrollIntoView();
}

async function start() {
  swim = !still && !params.has('flat');
  root.classList.toggle('swim', swim);
  measure();
  goToHash();
  chrome();
  try {
    if (params.has('flat')) throw new Error('asked for');
    W = new World(canvas, { ...Q, keep: params.has('shot') });
    W.landJS = land;
    await Promise.all([
      W.ready(),
      document.fonts.load('900 60px Kufam', 'HAMZA+0123'),
      document.fonts.load('600 15px Kufam', 'Node'),
      document.fonts.load('500 13px Onest', 'and'),
      isArabic(guest) && document.fonts.load('900 60px KufamAr', guest),
    ]);
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      W = null;
      flat('graphics reset');
    });
    // a phone can drop the scene while the tab sleeps: load it again once when it comes back
    canvas.addEventListener('webglcontextrestored', () => {
      try {
        if (sessionStorage.getItem('reloaded')) return;
        sessionStorage.setItem('reloaded', '1');
        location.reload();
      } catch {
        /* the still version stays */
      }
    });
    if (swim) school = new School(small ? 34 : 58, small ? 9 : 12);
    // the first channel starts at a spring
    plans = SYSTEMS.map((s, i) =>
      buildPlan(i ? s : { ...s, nodes: s.nodes.map((n) => (n.id === 'in' ? { ...n, z: -11.5, r: 0.85 } : n)) }, HALF),
    );
    makeLabels();
    measure();
    chrome();
    began = turn.t = performance.now() / 1000;
    last = performance.now();
    alive = true;
    requestAnimationFrame(frame);
  } catch (e) {
    W = null;
    flat(e.message);
  }
}
start();
document.fonts.ready.then(() => {
  measure();
  chrome();
});
addEventListener('load', () => {
  measure();
  chrome();
});

// photograph exact moments while testing: /?shot, then __site.shot(scrollPosition, seconds)
if (params.has('shot')) {
  document.head.insertAdjacentHTML('beforeend', '<style>*{transition:none!important}</style>');
  window.__site = {
    get W() {
      return W;
    },
    get M() {
      return M;
    },
    get P() {
      return P;
    },
    get school() {
      return school;
    },
    reseat() {
      seatKey = '';
      seat();
    },
    jobs: () => [...jobs.keys()].forEach(run),
    shot(y, t, word) {
      alive = false;
      [...jobs.keys()].forEach(run);
      scrollTo(0, y);
      Y = sy = scrollY;
      chrome();
      began = 0;
      wipe = null;
      const S = state(t);
      if (word && !S.only) S.wordA = S.wordB = word;
      if (S.water && school) {
        swamAt = sy;
        school.placed = false;
        for (let i = 0; i < 240; i++) S.water.fish = swimWith(S.water, t + i / 60, 1 / 60);
      }
      W.dirty.det = true;
      W.draw(S, t);
      placeLabels(S);
      surfaceTalk(S);
      canvas.classList.add('on');
      W.gl.finish();
      return W.gl.getError();
    },
    wipe(t, f, a, b) {
      alive = false;
      Y = sy = scrollY;
      began = 0;
      wipe = { t: t - f * 3.6, a, b };
      const S = state(t);
      S.wordA = a;
      S.wordB = b;
      W.dirty.det = true;
      W.draw(S, t);
      placeLabels(S);
      wipe = null;
      W.gl.finish();
    },
  };
}
