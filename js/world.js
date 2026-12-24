import * as G from './glsl.js';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  x = clamp((x - a) / (b - a));
  return x * x * (3 - 2 * x);
};

// ---------- small matrix kit (column major)
const persp = (fov, asp, n, f) => {
  const t = 1 / Math.tan(fov / 2);
  return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0];
};
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => {
  const l = Math.hypot(...a) || 1;
  return a.map((v) => v / l);
};
const look = (e, c, up = [0, 1, 0]) => {
  const z = norm(sub(e, c)),
    x = norm(cross(up, z)),
    y = cross(z, x);
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1];
};
const mul = (a, b) => {
  const o = new Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
  return o;
};
const inv = (m) => {
  const o = new Array(16),
    A = (i) => m[i];
  const b00 = A(0) * A(5) - A(1) * A(4),
    b01 = A(0) * A(6) - A(2) * A(4),
    b02 = A(0) * A(7) - A(3) * A(4),
    b03 = A(1) * A(6) - A(2) * A(5),
    b04 = A(1) * A(7) - A(3) * A(5),
    b05 = A(2) * A(7) - A(3) * A(6),
    b06 = A(8) * A(13) - A(9) * A(12),
    b07 = A(8) * A(14) - A(10) * A(12),
    b08 = A(8) * A(15) - A(11) * A(12),
    b09 = A(9) * A(14) - A(10) * A(13),
    b10 = A(9) * A(15) - A(11) * A(13),
    b11 = A(10) * A(15) - A(11) * A(14);
  const d = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
  o[0] = (A(5) * b11 - A(6) * b10 + A(7) * b09) * d;
  o[1] = (A(2) * b10 - A(1) * b11 - A(3) * b09) * d;
  o[2] = (A(13) * b05 - A(14) * b04 + A(15) * b03) * d;
  o[3] = (A(10) * b04 - A(9) * b05 - A(11) * b03) * d;
  o[4] = (A(6) * b08 - A(4) * b11 - A(7) * b07) * d;
  o[5] = (A(0) * b11 - A(2) * b08 + A(3) * b07) * d;
  o[6] = (A(14) * b02 - A(12) * b05 - A(15) * b01) * d;
  o[7] = (A(8) * b05 - A(10) * b02 + A(11) * b01) * d;
  o[8] = (A(4) * b10 - A(5) * b08 + A(7) * b06) * d;
  o[9] = (A(1) * b08 - A(0) * b10 - A(3) * b06) * d;
  o[10] = (A(12) * b04 - A(13) * b02 + A(15) * b00) * d;
  o[11] = (A(9) * b02 - A(8) * b04 - A(11) * b00) * d;
  o[12] = (A(5) * b07 - A(4) * b09 - A(6) * b06) * d;
  o[13] = (A(0) * b09 - A(1) * b07 + A(2) * b06) * d;
  o[14] = (A(13) * b01 - A(12) * b03 - A(14) * b00) * d;
  o[15] = (A(8) * b03 - A(9) * b01 + A(10) * b00) * d;
  return o;
};

// ---------- light through the day: sunrise in the desert, noon over the channels, sunset at the sea
export const DAY = {
  dawn: {
    sunC: [3.3, 1.92, 1.05],
    skyC: [0.3, 0.33, 0.56],
    bounce: [0.26, 0.12, 0.1],
    haze: [1.62, 0.86, 0.56],
    zen: [0.26, 0.74, 0.8],
    sandA: [0.7, 0.225, 0.052],
    sandB: [0.8, 0.315, 0.095],
    exp: 0.92,
  },
  noon: {
    sunC: [3.15, 2.22, 1.42],
    skyC: [0.36, 0.44, 0.58],
    bounce: [0.3, 0.16, 0.11],
    haze: [1.5, 0.92, 0.62],
    zen: [0.24, 0.7, 0.8],
    sandA: [0.7, 0.245, 0.062],
    sandB: [0.8, 0.335, 0.108],
    exp: 0.94,
  },
};
// colours that are shown directly are given as the colour you want to see
export const seen = (hex, k = 1) =>
  [1, 3, 5].map((i) => -Math.log(1 - Math.min(0.985, Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2))) * k);
DAY.dusk = {
  sunC: [3.3, 1.3, 0.55],
  skyC: [0.62, 0.3, 0.38],
  bounce: [0.26, 0.1, 0.11],
  haze: seen('#f58a5c'),
  zen: seen('#d9566a'),
  sandA: [0.6, 0.215, 0.085],
  sandB: [0.7, 0.3, 0.13],
  exp: 1,
};
export const mixDay = (a, b, t) => {
  const o = {};
  for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].map((v, i) => lerp(v, b[k][i], t)) : lerp(a[k], b[k], t);
  return o;
};

// ---------- signed distance field of a word, so letters can be cut with real slopes
const INF = 1e20;
function edt(data, w, h, f, v, z) {
  const one = (off, stride, n) => {
    v[0] = 0;
    z[0] = -INF;
    z[1] = INF;
    f[0] = data[off];
    for (let q = 1, k = 0, s = 0; q < n; q++) {
      f[q] = data[off + q * stride];
      const q2 = q * q;
      do {
        const r = v[k];
        s = (f[q] - f[r] + q2 - r * r) / (q - r) / 2;
      } while (s <= z[k] && --k > -1);
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = INF;
    }
    for (let q = 0, k = 0; q < n; q++) {
      while (z[k + 1] < q) k++;
      const r = v[k];
      data[off + q * stride] = f[r] + (q - r) * (q - r);
    }
  };
  for (let x = 0; x < w; x++) one(x, w, h);
  for (let y = 0; y < h; y++) one(y * w, 1, w);
}
export function wordField(
  lines,
  {
    width,
    height,
    res = 1024,
    stretch = 1.6,
    font = 'Kufam',
    weight = 900,
    rtl = false,
    gap = 1.02,
    track = 0.05,
    align = 'center',
    fit = 1,
    lift = 0,
  },
) {
  const w = res,
    h = Math.round((res * height) / width),
    c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#fff';
  x.textAlign = 'center';
  x.textBaseline = 'alphabetic';
  x.direction = rtl ? 'rtl' : 'ltr';
  const pad = w * 0.05,
    probe = 200;
  x.font = `${weight} ${probe}px ${font}`;
  let size = Infinity,
    asc = 0,
    desc = 0;
  const wide = (l, s) =>
    rtl ? x.measureText(l).width : [...l].reduce((a, ch) => a + x.measureText(ch).width + track * s, -track * s);
  for (const l of lines) {
    const m = x.measureText(l);
    size = Math.min(size, (probe * (w - 2 * pad)) / wide(l, probe));
    asc = Math.max(asc, m.actualBoundingBoxAscent / probe);
    desc = Math.max(desc, m.actualBoundingBoxDescent / probe);
  }
  const line = (asc + desc) * gap,
    total = asc + desc + line * (lines.length - 1);
  size = Math.min(size, (h * fit - pad * 0.9) / (total * stretch));
  x.setTransform(1, 0, 0, stretch, w / 2, h * (0.5 - lift));
  x.font = `${weight} ${size}px ${font}`;
  lines.forEach((l, i) => {
    const y = (-total / 2 + asc + i * line) * size,
      W = wide(l, size);
    let X = align === 'left' ? -w / 2 + pad : -W / 2;
    if (rtl) {
      x.textAlign = align === 'left' ? 'left' : 'center';
      x.fillText(l, align === 'left' ? X : 0, y);
      return;
    }
    x.textAlign = 'left';
    for (const ch of l) {
      x.fillText(ch, X, y);
      X += x.measureText(ch).width + track * size;
    }
  });
  const a = x.getImageData(0, 0, w, h).data,
    n = w * h,
    out = new Float64Array(n),
    inn = new Float64Array(n),
    L = Math.max(w, h);
  for (let i = 0; i < n; i++) {
    const t = a[i * 4 + 3] / 255;
    if (t === 0) {
      out[i] = INF;
      inn[i] = 0;
    } else if (t === 1) {
      out[i] = 0;
      inn[i] = INF;
    } else {
      const d = 0.5 - t;
      out[i] = d > 0 ? d * d : 0;
      inn[i] = d < 0 ? d * d : 0;
    }
  }
  const f = new Float64Array(L),
    v = new Uint16Array(L),
    z = new Float64Array(L + 1);
  edt(out, w, h, f, v, z);
  edt(inn, w, h, f, v, z);
  const px = width / w,
    r = new Uint8Array(n);
  for (let i = 0; i < n; i++) r[i] = clamp(0.5 - ((Math.sqrt(out[i]) - Math.sqrt(inn[i])) * px) / 1.6) * 255;
  return { data: r, w, h };
}

// ---------- a system described as nodes and edges becomes channels and pools
export function buildPlan(spec, half) {
  const N = Object.fromEntries(spec.nodes.map((n) => [n.id, { r: 1, ...n, t: Infinity }])),
    segs = [],
    segT = [];
  const curve = (e) => {
    const a = N[e[0]],
      b = N[e[1]],
      o = e[2] || {},
      k = o.k ?? 0.55;
    let c1, c2;
    const dx = b.x - a.x,
      dz = b.z - a.z;
    if (o.axis === 'x') {
      c1 = [a.x + dx * k, a.z];
      c2 = [b.x - dx * k, b.z];
    } else if (o.axis === 'xz') {
      c1 = [a.x + dx * k * 1.3, a.z];
      c2 = [b.x, b.z - dz * k * 1.3];
    } else if (o.axis === 'zx') {
      c1 = [a.x, a.z + dz * k * 1.3];
      c2 = [b.x - dx * k * 1.3, b.z];
    } else {
      c1 = [a.x, a.z + dz * k];
      c2 = [b.x, b.z - dz * k];
    }
    const P = [],
      n = o.n || (o.axis ? 9 : 5);
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        u = 1 - t;
      P.push([
        u * u * u * a.x + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * b.x,
        u * u * u * a.z + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * b.z,
      ]);
    }
    let L = 0;
    const S = [0];
    for (let i = 1; i <= n; i++) {
      L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
      S.push(L);
    }
    return { P, S, L, w: o.w || 0.3 };
  };
  const E = spec.edges.map((e) => ({ a: e[0], b: e[1], ...curve(e) }));
  spec.nodes.forEach((n) => {
    if (n.src) N[n.id].t = n.src === true ? 0 : n.src;
  });
  for (let pass = 0; pass < 12; pass++)
    for (const e of E) {
      const s = N[e.a].t;
      if (s < Infinity) {
        const st = s + (N[e.a].r > 0.01 ? 1.2 : 0);
        N[e.b].t = Math.min(N[e.b].t, st + e.L);
      }
    }
  let max = 0;
  for (const e of E) max = Math.max(max, N[e.a].t + 1.2 + e.L);
  for (const k in N) max = Math.max(max, N[k].t + 1);
  for (const e of E) {
    const st = N[e.a].t + (N[e.a].r > 0.01 ? 1.2 : 0);
    for (let i = 1; i < e.P.length; i++) {
      segs.push(...e.P[i - 1], ...e.P[i]);
      segT.push((st + e.S[i - 1]) / max, (st + e.S[i]) / max, e.w, 0);
    }
  }
  const pools = [];
  spec.nodes.forEach((n) => {
    const m = N[n.id];
    if (m.r > 0.01) pools.push(m.x, m.z, m.r, m.t / max);
    m.T = m.t / max;
  });
  return {
    segs: new Float32Array(segs),
    segT: new Float32Array(segT),
    ns: segT.length / 4,
    pools: new Float32Array(pools),
    np: pools.length / 4,
    nodes: N,
    half,
  };
}

// ---------- renderer
export class World {
  constructor(canvas, q) {
    const gl = canvas.getContext('webgl2', {
      antialias: q.aa !== false,
      alpha: false,
      depth: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: !!q.keep,
    });
    if (!gl) throw new Error('no webgl2');
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float'))
      throw new Error('no float targets');
    gl.getExtension('OES_texture_float_linear');
    gl.getExtension('EXT_float_blend');
    this.gl = gl;
    this.canvas = canvas;
    this.q = q;
    this.par = gl.getExtension('KHR_parallel_shader_compile');
    this.P = {};
    this.wf = [0, 0, 0, 0];
    this.wn = [0, 0, 0, 0];
    this.wp = null;
    this.plans = [];
    this.planTex = [];
    this.dirty = { base: true, det: true, sh: true };
    this.key = '';
    this.trailUntil = -1;
    this.stamp = null;
    this.empty = gl.createVertexArray();
    const add = (n, vs, fs) => {
      const p = gl.createProgram(),
        s = (t, src) => {
          const o = gl.createShader(t);
          gl.shaderSource(o, src);
          gl.compileShader(o);
          gl.attachShader(p, o);
          return o;
        };
      p.v = s(gl.VERTEX_SHADER, vs);
      p.f = s(gl.FRAGMENT_SHADER, fs);
      gl.linkProgram(p);
      this.P[n] = p;
    };
    add('ripple', G.QUAD_VS, G.RIPPLE_FS);
    add('base', G.QUAD_VS, G.BASE_FS);
    add('plan', G.QUAD_VS, G.PLAN_FS);
    add('trail', G.QUAD_VS, G.TRAIL_FS);
    add('detail', G.QUAD_VS, G.DETAIL_FS);
    add('shadow', G.QUAD_VS, G.SHADOW_FS);
    add('sky', G.QUAD_VS, G.SKY_FS);
    add('land', G.LAND_VS, G.LAND_FS);
    add('dust', G.DUST_VS, G.DUST_FS);
    const sea = (s) => s.replace('#version 300 es', '#version 300 es\n#define SEA');
    add('deep', G.QUAD_VS, G.DEEP_FS);
    add('fish', G.FISH_VS, G.FISH_FS);
    add('skySea', G.QUAD_VS, sea(G.SKY_FS));
    add('landSea', sea(G.LAND_VS), sea(G.LAND_FS));
  }
  // The opening needs nine programs. The water and the beach finish compiling while the visitor reads.
  async ready() {
    const opening = ['ripple', 'base', 'plan', 'trail', 'detail', 'shadow', 'sky', 'land', 'dust'];
    const first = this.par ? opening : Object.keys(this.P);
    this.later = Object.keys(this.P).filter((name) => !first.includes(name));
    for (let i = 0; i < 900 && first.some((name) => !this.compiled(name)); i++)
      await new Promise((r) => setTimeout(r, 16));
    first.forEach((name) => this.finish(name));
    this.init();
  }
  compiled(name) {
    return !this.par || this.gl.getProgramParameter(this.P[name], this.par.COMPLETION_STATUS_KHR);
  }
  finish(name) {
    const gl = this.gl,
      p = this.P[name];
    if (p.u) return;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const log = [gl.getShaderInfoLog(p.v), gl.getShaderInfoLog(p.f), gl.getProgramInfoLog(p)];
      throw new Error(name + ': ' + log.filter(Boolean).join(' '));
    }
    p.u = {};
    const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const a = gl.getActiveUniform(p, i);
      p.u[a.name.replace('[0]', '')] = { l: gl.getUniformLocation(p, a.name), t: a.type, n: a.size };
    }
  }
  tex(w, h, i, f, t, o = {}) {
    const gl = this.gl,
      x = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, x);
    if (o.data) gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, f, t, o.data || null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const wr = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
    if (o.data && o.mip) gl.generateMipmap(gl.TEXTURE_2D);
    return x;
  }
  rt(w, h, kind = 'half', o = {}) {
    const gl = this.gl,
      F = {
        half: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT],
        r16: [gl.R16F, gl.RED, gl.HALF_FLOAT],
        r8: [gl.R8, gl.RED, gl.UNSIGNED_BYTE],
        u8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE],
      }[kind];
    const t = this.tex(w, h, ...F, o),
      f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    if (kind === 'r16' && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      return this.rt(w, h, 'half', o);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { t, f, w, h, mip: o.mip };
  }
  use(n, U, T = {}) {
    this.finish(n);
    const gl = this.gl,
      p = this.P[n];
    gl.useProgram(p);
    for (const k in U) {
      const u = p.u[k];
      if (!u) continue;
      const v = U[k];
      switch (u.t) {
        case gl.FLOAT:
          gl.uniform1f(u.l, v);
          break;
        case gl.INT:
          gl.uniform1i(u.l, v);
          break;
        case gl.FLOAT_VEC2:
          gl.uniform2fv(u.l, v);
          break;
        case gl.FLOAT_VEC3:
          gl.uniform3fv(u.l, v);
          break;
        case gl.FLOAT_VEC4:
          gl.uniform4fv(u.l, v);
          break;
        case gl.FLOAT_MAT4:
          gl.uniformMatrix4fv(u.l, false, v);
      }
    }
    let i = 0;
    for (const k in T) {
      const u = p.u[k];
      if (!u) continue;
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, T[k]);
      gl.uniform1i(u.l, i++);
    }
  }
  pass(n, target, U, T) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.f);
    gl.viewport(0, 0, target.w, target.h);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    this.use(n, U, T);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (target.mip) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, target.t);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
  }
  buffers() {
    const q = this.q;
    this.base = this.rt(q.far, q.far);
    this.det = this.rt(q.near, q.near, 'half', { mip: true });
    this.sN = this.rt(q.shN, q.shN, 'r8');
    this.sF = this.rt(q.shF, q.shF, 'r8');
    this.trail = [this.rt(q.trail, q.trail, 'r16'), this.rt(q.trail, q.trail, 'r16')];
  }
  // smaller height maps and shadows, for devices that cannot keep up
  lighter(sizes) {
    for (const t of [this.base, this.det, this.sN, this.sF, ...this.trail]) {
      this.gl.deleteTexture(t.t);
      this.gl.deleteFramebuffer(t.f);
    }
    this.q = { ...this.q, ...sizes };
    this.buffers();
    this.wf = [0, 0, 0, 0];
    this.wn = [0, 0, 0, 0];
    this.wp = null;
    this.key = '';
    this.dirty = { base: true, det: true, sh: true, far: true };
    this.setPlans(this.plans);
  }
  init() {
    const gl = this.gl,
      q = this.q;
    this.ripple = this.rt(1024, 1024, 'u8', { repeat: true, mip: true });
    this.pass('ripple', this.ripple, {});
    const an = gl.getExtension('EXT_texture_filter_anisotropic');
    if (an) {
      gl.bindTexture(gl.TEXTURE_2D, this.ripple.t);
      gl.texParameterf(
        gl.TEXTURE_2D,
        an.TEXTURE_MAX_ANISOTROPY_EXT,
        Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)),
      );
    }
    this.buffers();
    this.blank = this.tex(1, 1, gl.R8, gl.RED, gl.UNSIGNED_BYTE, { data: new Uint8Array([0]) });
    this.words = {};
    const n = q.grid,
      v = new Float32Array((n + 1) * (n + 1) * 2),
      ix = new Uint32Array(n * n * 6);
    let k = 0;
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        v[k++] = (i / n) * 2 - 1;
        v[k++] = (j / n) * 2 - 1;
      }
    k = 0;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const a = j * (n + 1) + i,
          b = a + 1,
          c = a + n + 1,
          d = c + 1;
        ix[k++] = a;
        ix[k++] = c;
        ix[k++] = b;
        ix[k++] = b;
        ix[k++] = c;
        ix[k++] = d;
      }
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    const vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
    this.count = ix.length;
    this.school = gl.createVertexArray();
    gl.bindVertexArray(this.school);
    this.fb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.fb);
    for (const i of [0, 1]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.bindVertexArray(null);
  }
  word(name, field) {
    const gl = this.gl;
    if (this.words[name]) gl.deleteTexture(this.words[name]);
    this.words[name] = this.tex(field.w, field.h, gl.R8, gl.RED, gl.UNSIGNED_BYTE, { data: field.data });
    this.dirty.det = true;
  }
  setPlans(list) {
    this.plans = list;
    this.planTex.forEach((t) => {
      if (t) {
        this.gl.deleteTexture(t.t);
        this.gl.deleteFramebuffer(t.f);
      }
    });
    this.planTex = list.map(() => null);
    this.dirty.det = true;
  }
  plan(i) {
    if (i < 0 || i >= this.plans.length) return null;
    if (!this.planTex[i]) {
      const p = this.plans[i],
        t = this.rt(this.q.plan, this.q.plan, 'half');
      const lb = new Float32Array(48);
      lb.set((p.labels || []).slice(0, 48));
      const sg = new Float32Array(84 * 4),
        st = new Float32Array(84 * 4),
        po = new Float32Array(12 * 4);
      sg.set(p.segs.subarray(0, 336));
      st.set(p.segT.subarray(0, 336));
      po.set(p.pools.subarray(0, 48));
      this.pass('plan', t, {
        uSeg: sg,
        uSegT: st,
        uNS: Math.min(84, p.ns),
        uPool: po,
        uNP: Math.min(12, p.np),
        uHalf: p.half,
        uLab: lb,
        uNL: Math.min(12, (p.labels || []).length / 4),
      });
      this.planTex[i] = t;
    }
    return this.planTex[i];
  }
  resize(w, h) {
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }
  camera(S) {
    const asp = this.canvas.width / this.canvas.height;
    this.vp = mul(persp(S.fov, asp, 0.1, 220), look(S.eye, S.at));
    this.ivp = inv(this.vp);
    this.eye = S.eye;
  }
  project(x, y, z) {
    const m = this.vp,
      w = m[3] * x + m[7] * y + m[11] * z + m[15];
    return [
      ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w) * 0.5 + 0.5,
      0.5 - ((m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * 0.5,
      w,
    ];
  }
  // where a screen point touches the ground (close enough for drawing)
  ground(nx, ny, y0 = 0) {
    const m = this.ivp,
      a = nx * 2 - 1,
      b = 1 - ny * 2,
      w = m[3] * a + m[7] * b + m[11] + m[15],
      p = [
        (m[0] * a + m[4] * b + m[8] + m[12]) / w,
        (m[1] * a + m[5] * b + m[9] + m[13]) / w,
        (m[2] * a + m[6] * b + m[10] + m[14]) / w,
      ],
      d = sub(p, this.eye);
    if (d[1] > -1e-3) return null;
    let t = (y0 - this.eye[1]) / d[1];
    let x = this.eye[0] + d[0] * t,
      z = this.eye[2] + d[2] * t;
    for (let i = 0; i < 6; i++) {
      const h = this.height(x, z);
      t = (h - this.eye[1]) / d[1];
      x = lerp(x, this.eye[0] + d[0] * t, 0.6);
      z = lerp(z, this.eye[2] + d[2] * t, 0.6);
    }
    return [x, z];
  }
  height(x, z) {
    return this.landJS ? this.landJS(x, z) : 0;
  }
  // everything below the waterline, drawn over the scene (or alone when nothing else shows)
  water(w, time) {
    const gl = this.gl,
      R = [this.canvas.width, this.canvas.height],
      U = {
        uS: w.size,
        uR: R,
        uTime: time,
        uPage: w.page,
        uLine: w.line,
        uD0: w.d0,
        uD1: w.d1,
        uDusk: w.dusk,
        uHead: w.head,
      };
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, R[0], R[1]);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.use('deep', U);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (w.fish) {
      gl.bindVertexArray(this.school);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.fb);
      gl.bufferData(gl.ARRAY_BUFFER, w.fish, gl.DYNAMIC_DRAW);
      this.use('fish', U);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, w.fish.length / 8);
    }
    gl.disable(gl.BLEND);
  }
  draw(S, time) {
    if (this.later.length && this.compiled(this.later[0])) this.finish(this.later.shift());
    if (S.only) {
      this.water(S.water, time);
      return;
    }
    this.scene(S, time);
    if (S.water) this.water(S.water, time);
  }
  scene(S, time) {
    const gl = this.gl,
      q = this.q,
      D = this.dirty;
    this.camera(S);
    // windows follow the view, snapped to whole texels so nothing swims
    const snap = (c, half, n) => {
        const t = (2 * half) / n;
        return [Math.round(c[0] / t) * t, Math.round(c[1] / t) * t, half, t];
      },
      same = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
    const wf = snap(S.farC, S.farH, q.far),
      wn = snap(S.nearC, S.nearH, q.near);
    if (!same(wf, this.wf)) {
      this.wf = wf;
      D.base = true;
    }
    const moved = !same(wn, this.wn);
    if (moved) {
      this.wn = wn;
      D.det = true;
    }
    if (D.base) {
      this.pass('base', this.base, { uW: this.wf });
      D.sh = true;
      D.base = false;
      D.far = true;
    }
    // finger trail
    if (this.stamp || moved || time < this.trailUntil) {
      const prev = this.wp || wn;
      const s = this.stamp;
      if (s) this.trailUntil = time + 26;
      const heal = time < this.trailUntil ? Math.pow(0.9982, (time - (this.tt || time)) * 60) : 1;
      this.tt = time;
      this.pass(
        'trail',
        this.trail[1],
        {
          uW: wn,
          uWp: prev,
          uSegm: s ? [s[0], s[1], s[2], s[3]] : [0, 0, 0, 0],
          uOn: s ? 1 : 0,
          uHeal: heal,
          uRad: s ? s[4] : 0.2,
        },
        { tPrev: this.trail[0].t },
      );
      this.trail.reverse();
      this.wp = wn;
      this.stamp = null;
      D.det = true;
    }
    const A = this.plan(S.planA),
      B = this.plan(S.planB);
    const key = [
      S.planA,
      S.planB,
      S.fillA.toFixed(4),
      S.fillB.toFixed(4),
      S.carve.map((v) => v.toFixed(3)),
      S.wordA,
      S.wordB,
    ].join();
    if (key !== this.key) {
      this.key = key;
      D.det = true;
    }
    const W = (n) => this.words[n] || { t: 0 },
      wa = this.words[S.wordA] || this.blank,
      wb = this.words[S.wordB] || this.blank;
    if (D.det) {
      this.pass(
        'detail',
        this.det,
        {
          uW: this.wn,
          uPlanA: S.posA,
          uPlanB: S.posB,
          uPlanOn: [A ? 1 : 0, B ? 1 : 0],
          uTxt: S.rectA,
          uTxtB: S.rectB || S.rectA,
          uCarve: S.carve,
          uFillA: S.fillA,
          uFillB: S.fillB,
          uWind: S.wind,
        },
        { tPlanA: A ? A.t : this.blank, tPlanB: B ? B.t : this.blank, tTrail: this.trail[0].t, tTextA: wa, tTextB: wb },
      );
      D.det = false;
      D.sh = true;
    }
    const sk = S.sun.map((v) => v.toFixed(4)).join();
    if (sk !== this.sk) {
      this.sk = sk;
      D.sh = true;
      D.far = true;
    }
    if (D.sh) {
      const U = { uWF: this.wf, uWN: this.wn, uSun: S.sun },
        T = { tBase: this.base.t, tDet: this.det.t };
      if (D.far) {
        this.pass('shadow', this.sF, { ...U, uW: this.wf, uSteps: 34, uNear: 0, uGrow: 1.16, uStart: 0.12 }, T);
        D.far = false;
      }
      this.pass('shadow', this.sN, { ...U, uW: this.wn, uSteps: q.steps, uNear: 1, uGrow: 1.2, uStart: 0.018 }, T);
      D.sh = false;
    }
    // picture
    const L = S.light,
      com = {
        uEye: S.eye,
        uSun: S.sun,
        uDisc: S.disc || S.sun,
        uSunC: L.sunC,
        uSkyC: L.skyC,
        uBounce: L.bounce,
        uHaze: L.haze,
        uZen: L.zen,
        uSandA: L.sandA,
        uSandB: L.sandB,
        uExp: L.exp,
        uTime: time,
        uVeil: S.veil,
        uWind: S.wind,
        uGust: S.gust,
      };
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    this.use(S.sea ? 'skySea' : 'sky', {
      ...com,
      uInv: this.ivp,
      uFar: S.sea ? 0 : S.ridges,
      uFount: S.fount || [0, 0.2],
      uSunN: S.sea
        ? (() => {
            const D = S.disc,
              p = this.project(S.eye[0] + D[0] * 90, S.eye[1] + D[1] * 90, S.eye[2] + D[2] * 90);
            return [p[0] * 2 - 1, 1 - p[1] * 2, this.canvas.width / this.canvas.height, S.sunR || 0.17];
          })()
        : [0, 0, 1, 0],
    });
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    this.use(
      S.sea ? 'landSea' : 'land',
      {
        ...com,
        uVP: this.vp,
        uGrid: S.grid,
        uWF: this.wf,
        uWN: this.wn,
        uFillA: S.fillA,
        uFillB: S.fillB,
        uSplit: S.split,
        uL1: S.l1,
        uL2: S.l2,
        uFog: S.fog ?? 10,
        uDrift: S.dust,
        uTop: S.top ? [S.top * this.canvas.height, this.canvas.height] : [0, 0],
        uCalm: S.calm,
        uDamp: S.damp,
        uShadeK: S.shadeK ?? 1,
      },
      { tBase: this.base.t, tDet: this.det.t, tSN: this.sN.t, tSF: this.sF.t, tRip: this.ripple.t },
    );
    gl.bindVertexArray(this.vao);
    gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_INT, 0);
    if (S.dust > 0) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      this.use(
        'dust',
        { ...com, uVP: this.vp, uBox: S.dustBox, uWF: this.wf, uPx: 1 / this.canvas.height },
        { tBase: this.base.t },
      );
      gl.bindVertexArray(this.empty);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(q.dust * S.dust));
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
  }
}
