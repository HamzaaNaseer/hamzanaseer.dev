// A school of fish that follows the reader down through the water, keeps to the empty
// side of the page and scatters from the cursor. Positions are in CSS pixels.
const random = (i) => {
  const v = Math.sin(i * 127.1 + 3.7) * 43758.5453;
  return v - Math.floor(v);
};
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

export class School {
  constructor(count, size) {
    this.data = new Float32Array(count * 8);
    this.fish = Array.from({ length: count }, (_, i) => {
      const depth = i / count; // drawn back to front
      return {
        x: 0,
        y: 0,
        vx: -60,
        vy: 0,
        angle: Math.PI,
        depth,
        size: size * (0.72 + 0.56 * depth),
        tail: random(i) * 6.28,
        own: random(i + 50) * 6.28,
        glow: 0,
        fear: 0,
      };
    });
    this.placed = false;
  }

  // home: { x, y, r } is where the school wants to be. scrolled: how far the page moved since the last step.
  step(dt, time, home, scrolled, pointer) {
    const { fish } = this;
    if (!this.placed) {
      fish.forEach((f, i) => {
        f.x = home.x + (random(i + 7) - 0.5) * home.r * 2;
        f.y = home.y + (random(i + 23) - 0.5) * home.r * 1.4;
      });
      this.placed = true;
    }
    for (const f of fish) f.y -= scrolled * (0.62 + 0.3 * f.depth);

    fish.forEach((f, i) => {
      let ax = 0,
        ay = 0,
        n = 0,
        mvx = 0,
        mvy = 0,
        mx = 0,
        my = 0;
      const own = f.size * 1.75;
      for (const o of fish) {
        if (o === f) continue;
        const dx = o.x - f.x,
          dy = (o.y - f.y) * 1.5,
          d2 = dx * dx + dy * dy;
        if (d2 > 6400) continue;
        n++;
        mvx += o.vx;
        mvy += o.vy;
        mx += dx;
        my += dy;
        if (d2 < own * own) {
          const d = Math.sqrt(d2) + 0.01,
            push = (own - d) * 22;
          ax -= (dx / d) * push;
          ay -= (dy / d) * push;
        }
      }
      if (n) {
        ax += (mvx / n - f.vx) * 1.9 + (mx / n) * 0.8;
        ay += (mvy / n - f.vy) * 1.9 + (my / n) * 0.6;
      }

      // circle slowly around home, hurry when left behind
      const hx = home.x - f.x,
        hy = home.y - f.y,
        away = Math.hypot(hx, hy * 1.35) + 1,
        pull = clamp((away - home.r) / home.r, -0.7, 3) * 135;
      ax += (hx / away) * pull - (hy / away) * 60;
      ay += (hy / away) * pull + (hx / away) * 34;
      ax += Math.sin(time * 0.8 + f.own * 3) * 18;
      ay += Math.cos(time * 1.1 + f.own * 5) * 14 - f.vy * 0.8;

      f.fear = Math.max(0, f.fear - dt * 1.1);
      if (pointer) {
        const dx = f.x - pointer.x,
          dy = f.y - pointer.y,
          d = Math.hypot(dx, dy) + 0.01;
        if (d < 150) {
          const k = (150 - d) / 150;
          ax += (dx / d) * k * 2600;
          ay += (dy / d) * k * 2200;
          f.fear = Math.max(f.fear, k);
        }
      }

      f.vx += ax * dt;
      f.vy += ay * dt;
      const speed = Math.hypot(f.vx, f.vy) + 0.01,
        top = 86 + clamp((away - home.r * 1.6) / 500) * 420 + f.fear * 260,
        want = clamp(speed, 36, top);
      f.vx *= want / speed;
      f.vy *= want / speed;
      f.x += f.vx * dt;
      f.y += f.vy * dt;

      // a turning fish catches the light
      const angle = Math.atan2(f.vy, f.vx);
      let turn = angle - f.angle;
      turn -= Math.round(turn / 6.2832) * 6.2832;
      f.angle += turn * Math.min(1, dt * 9);
      f.glow += (clamp(Math.abs(turn) * 2.2 + 0.42 * Math.sin(time * 0.7 + f.own) ** 8) - f.glow) * Math.min(1, dt * 4);
      f.tail += dt * (4 + want * 0.075);
      this.data.set([f.x, f.y, f.angle, f.size, f.tail, f.glow, 0.62 + 0.38 * f.depth, 0], i * 8);
    });
    return this.data;
  }
}
