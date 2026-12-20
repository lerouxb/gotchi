import type { Cart, CartAPI, GfxAPI } from "../types";

type Point = [number, number];
type Ball = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  orbit: number;
  trail: Point[];
  idle: number;
};
const ball = (x: number, y: number, vx: number, vy: number): Ball => ({
  x,
  y,
  vx,
  vy,
  orbit: 0,
  trail: [],
  idle: 0,
});
const planets: Point[] = [
  [33, 42],
  [84, 42],
  [58, 67],
];
const rim: Point[] = [
  [30, 144],
  [4, 124],
  [4, 32],
  [7, 20],
  [14, 11],
  [24, 5],
  [37, 3],
  [88, 3],
  [101, 6],
  [112, 12],
  [121, 23],
  [125, 37],
  [125, 170],
];
const steps = 10,
  rest = 0.49,
  raised = -0.54,
  base = 144;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(x, b));
function bat(i: number, angle: number) {
  const sign = i === 0 ? 1 : -1,
    x = 58 - sign * 28;
  return { x, dx: sign * 22 * Math.cos(angle), dy: 22 * Math.sin(angle), sign };
}
// A moving capsule. Project onto its centre line and reflect in the
// surface's frame of reference, including the angular speed at contact.
function bounce(
  b: Ball,
  x: number,
  y: number,
  dx: number,
  dy: number,
  r: number,
  e: number,
  omega = 0,
  kick = 0,
) {
  const f = clamp(
    ((b.x - x) * dx + (b.y - y) * dy) / (dx * dx + dy * dy || 1),
    0,
    1,
  );
  let nx = b.x - x - f * dx,
    ny = b.y - y - f * dy;
  const limit = r + 3;
  if (nx * nx + ny * ny >= limit * limit) return false;
  const d = Math.hypot(nx, ny);
  if (!d) return false;
  nx /= d;
  ny /= d;
  b.x += nx * (limit - d);
  b.y += ny * (limit - d);
  const speed = (b.vx + omega * dy * f) * nx + (b.vy - omega * dx * f) * ny;
  if (speed >= 0) return false;
  const impulse = Math.max(kick, -speed * e) - speed;
  b.vx += nx * impulse;
  b.vy += ny * impulse;
  return true;
}
function orbitPoint(u: number): Point {
  return [58 - 47 * Math.cos(Math.PI * u), 55 - 43 * Math.sin(Math.PI * u)];
}

const cart: Cart = {
  meta: { id: "pinball", title: "Pinball", version: 1, author: "ai-steered" },
  create() {
    let score = 0,
      turn = 1,
      t = 0,
      camera = 56,
      charging = false,
      power = 0,
      save = 0,
      bonus = 1;
    let message = "",
      timer = 0,
      nudge = 0,
      hit = 0,
      release = 0;
    const stroke = [0, 0],
      bats = [rest, rest],
      flash = [0, 0, 0],
      sling = [0, 0];
    let lights = 0,
      balls: Ball[] = [],
      ready = true;
    const sparks: {
      x: number;
      y: number;
      dx: number;
      dy: number;
      life: number;
    }[] = [];
    function banner(s: string) {
      message = s;
      timer = 34;
    }
    function award(api: CartAPI, n: number) {
      score += n * bonus;
      api.setScore(score);
    }
    function burst(x: number, y: number) {
      for (let i = 0; i < 8; i++)
        sparks.push({
          x,
          y,
          dx: Math.cos((i * Math.PI) / 4) * 1.8,
          dy: Math.sin((i * Math.PI) / 4) * 1.8,
          life: 8,
        });
    }
    function launch(api: CartAPI) {
      ready = false;
      charging = false;
      balls.push(ball(119, 139 + power * 0.4, 0, -8 - power * 0.105));
      save = 135;
      power = 0;
      api.sound({
        frequency: 120,
        endFrequency: 740,
        duration: 160,
        decay: 125,
      });
    }
    function collide(api: CartAPI, b: Ball, rot: number[]) {
      for (let i = 1; i < rim.length; i++) {
        const [x, y] = rim[i - 1]!,
          [a, c] = rim[i]!;
        bounce(b, x, y, a - x, c - y, 1, 0.65);
      }
      bounce(b, 112, 38, 0, 135, 1, 0.6);
      // One-way gate closes behind the plunger shot.
      if (b.vy > 0 && b.x > 111 && b.y < 38) bounce(b, 112, 38, 13, 0, 1, 0.6);
      if (b.x < 19 && b.y < 56 && b.y > 52 && b.vy < -2) {
        b.orbit = 1;
        award(api, 500);
        bonus = Math.min(5, bonus + 1);
        api.play([
          [330, 65],
          [440, 65],
          [660, 65],
          [880, 120],
        ]);
        banner("ORBIT " + bonus + "X");
        return;
      }
      bounce(b, 19, 32, 0, 23, 1, 0.65);
      for (let i = 0; i < 3; i++) {
        const [x, y] = planets[i]!;
        if (bounce(b, x, y, 0, 0, 10, 0.86, 5.25) && !flash[i]) {
          flash[i] = 7;
          lights |= 1 << i;
          award(api, 100);
          burst(x, y);
          api.beep([523, 659, 784][i]!, 65);
          api.vibrate(18);
          if (lights === 7 && balls.length > 1) {
            lights = 0;
            award(api, 1000);
            banner("JACKPOT");
            api.play([[784, 70], [1046, 70], [1568, 160]]);
          } else if (lights === 7 && !release) {
            release = 7;
            banner("MULTIBALL");
            api.play([
              [523, 80],
              [659, 80],
              [784, 80],
              [1046, 150],
            ]);
          }
        }
      }
      for (let i = 0; i < 2; i++) {
        const { x, dx, dy, sign } = bat(i, bats[i]!);
        const edge = i === 0 ? 5 : 111;
        // Slingshots. A short lower edge leaves a return channel to the pivot.
        if (
          bounce(b, edge + sign * 10, 103, sign * 17, 24, 1.5, 0.75, 4.3) &&
          !sling[i]
        ) {
          sling[i] = 6;
          award(api, 30);
          api.beep(330, 45);
        }
        bounce(b, edge + sign * 10, 103, 0, 14, 1, 0.5);
        bounce(b, edge + sign * 10, 117, sign * 17, 10, 1, 0.5);
        if (
          bounce(b, x, base, dx, dy, 2.4, 0.53, sign * rot[i]!) &&
          rot[i]! < 0 &&
          !hit
        ) {
          hit = 3;
          api.vibrate(12);
          api.sound({
            frequency: 155,
            endFrequency: 65,
            duration: 60,
            decay: 48,
          });
        }
      }
    }
    function update(api: CartAPI) {
      const { a, b, left, right, down, up } = api.input;
      t++;
      if (timer) timer--;
      if (hit) hit--;
      if (nudge) nudge--;
      for (const list of [flash, sling])
        for (let i = 0; i < list.length; i++) if (list[i]) list[i]!--;
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i]!;
        p.x += p.dx;
        p.y += p.dy;
        if (!--p.life) sparks.splice(i, 1);
      }
      if (ready) {
        if (a.pressed || down.pressed) charging = true;
        if (charging) {
          if (a.held || down.held) power = Math.min(30, power + 1);
          else launch(api);
        }
        return;
      }
      if (save) save--;
      if (release && !--release) {
        balls.push(ball(57, 15, -1, 1), ball(77, 13, 1.4, 1));
        lights = 0;
      }
      if (up.pressed && !nudge) {
        nudge = 60;
        api.vibrate(25);
        for (const p of balls)
          if (p.x < 110 && !p.orbit) {
            p.vy -= 2.2;
            p.vx += p.x < 58 ? 1.1 : -1.1;
          }
      }
      const wants = [
        left.held || left.pressed || b.held || b.pressed,
        right.held || right.pressed || a.held || a.pressed,
      ];
      // Latch a quick tap through both frames of the upward stroke.
      const rot = bats.map((angle, i) => {
        if (wants[i] && angle > rest - 0.01) stroke[i] = 2;
        const lifting = wants[i] || stroke[i]! > 0;
        if (stroke[i]) stroke[i]!--;
        return clamp((lifting ? raised : rest) - angle, -0.55, 0.29);
      });
      for (const p of balls) {
        p.trail.unshift([p.x, p.y]);
        p.trail.length = Math.min(5, p.trail.length);
      }
      for (let j = 0; j < steps; j++) {
        for (let i = 0; i < 2; i++) bats[i] = bats[i]! + rot[i]! / steps;
        for (const p of balls) {
          if (p.orbit) {
            const u = p.orbit++ / (steps * 26);
            [p.x, p.y] = orbitPoint(u);
            if (u >= 1) {
              p.orbit = 0;
              p.vx = -1.9;
              p.vy = 4.2;
            }
            continue;
          }
          p.vy += 0.138 / steps;
          const drag = Math.min(0.99975, 11 / Math.hypot(p.vx, p.vy));
          p.vx *= drag;
          p.vy *= drag;
          p.x += p.vx / steps;
          p.y += p.vy / steps;
          collide(api, p, rot);
        }
        for (let i = 0; i < balls.length; i++)
          for (let k = 0; k < i; k++) {
            const a = balls[i]!,
              b = balls[k]!;
            if (a.orbit || b.orbit) continue;
            const dx = a.x - b.x,
              dy = a.y - b.y,
              d = Math.hypot(dx, dy);
            if (d >= 6 || !d) continue;
            const nx = dx / d,
              ny = dy / d,
              v = Math.min(0, (a.vx - b.vx) * nx + (a.vy - b.vy) * ny) * 0.94;
            a.vx -= nx * v;
            a.vy -= ny * v;
            b.vx += nx * v;
            b.vy += ny * v;
            a.x += (nx * (6 - d)) / 2;
            a.y += (ny * (6 - d)) / 2;
            b.x -= (nx * (6 - d)) / 2;
            b.y -= (ny * (6 - d)) / 2;
          }
      }
      balls = balls.filter((p) => p.y < 170 && p.x > 0 && p.x < 128);
      if (!balls.length && !release) {
        if (save) {
          banner("BALL SAVE");
          launch(api);
          save = 0;
        } else {
          api.play([
            [294, 100],
            [220, 130],
            [147, 200],
          ]);
          if (turn === 3) {
            api.gameOver(score);
            return;
          }
          turn++;
          bonus = 1;
          ready = true;
          camera = 56;
          bats.fill(rest);
          stroke.fill(0);
          timer = 0;
        }
        return;
      }
      for (const p of balls) {
        // A ball resting on a raised bat is a deliberate catch.
        p.idle = Math.hypot(p.vx, p.vy) < 0.4 && p.y < 120 ? p.idle + 1 : 0;
        if (p.idle > 45) {
          p.vx = p.x < 58 ? 2 : -2;
          p.vy = -4;
          p.idle = 0;
        }
      }
      const low = Math.max(...balls.map((p) => p.y + Math.max(0, p.vy) * 3));
      camera += clamp(clamp(low - 57, 0, 56) - camera, -8, 11);
    }
    function draw(g: GfxAPI) {
      const off = 12 - Math.round(camera);
      g.clear(1);
      // Sparse stars and small cross-shaped glints behind the rails.
      for (let i = 0; i < 78; i++) {
        const x = 8 + ((i * 37) % 100),
          y = off + 6 + ((i * 73) % 144);
        g.pset(x, y, 0);
        if ((i * 71 + t) % 145 < 10) {
          g.line(x - 1, y, x + 1, y, 0);
          g.line(x, y - 1, x, y + 1, 0);
        }
      }
      for (let i = 1; i < rim.length; i++) {
        const [x, y] = rim[i - 1]!,
          [a, b] = rim[i]!;
        g.line(x, y + off, a, b + off, 0);
        g.line(
          x + (x < 60 ? -2 : 2),
          y + off - 1,
          a + (a < 60 ? -2 : 2),
          b + off - 1,
          0,
        );
      }
      g.rect(111, 38 + off, 3, 140, 0, true);
      for (let y = 47; y < 135; y += 16) {
        for (let i = 0; i < 2; i++) {
          g.line(116, y + off + i + 3, 119, y + off + i, 0);
          g.line(119, y + off + i, 122, y + off + i + 3, 0);
        }
      }
      g.line(112, 38 + off, 124, 36 + off, 0);
      g.rect(18, 32 + off, 3, 24, 0, true);
      for (let j = 0; j < 3; j++) {
        const a = off + 49 + j * 6;
        g.line(8, a + 3, 11, a, 0);
        g.line(11, a, 14, a + 3, 0);
        if (Math.floor(t / 4) % 3 === 2 - j) g.line(9, a + 3, 13, a + 3, 0);
      }
      for (let i = 0; i < 43; i++) {
        const [x, y] = orbitPoint(i / 42);
        if (i % 2 === 0) g.pset(x, y + off, 0);
        if ((i + 42 - (Math.floor(t / 2) % 42)) % 42 < 4)
          g.circle(x, y + off, 1, 0, true);
      }
      for (let i = 0; i < 3; i++) {
        const [x, y] = planets[i]!,
          cy = off + y,
          lit = !!(lights & (1 << i));
        g.circle(x, cy, 11, 1, true);
        g.circle(x, cy, 10, 0);
        if (flash[i]) g.circle(x, cy, 14 - (flash[i]! % 3), 0);
        const c = lit !== !!flash[i] ? 0 : 1;
        g.circle(x, cy, 8, c, true);
        g.circle(x, cy, 8, 0);
        const ink = c ? 0 : 1;
        g.circle(x, cy, 4, ink, true);
        g.pset(x - 2, cy - 2, c);
        g.pset(x - 1, cy - 2, c);
        g.line(x - 12, cy + 4, x + 12, cy - 4, 0);
        g.line(x - 6, cy + 3, x + 6, cy - 1, c);
      }
      // Companion in a capsule with a striped planetary ring.
      const y = off + 102;
      g.circle(58, y, 15, 1, true);
      g.circle(58, y, 14, 0);
      g.line(48, y - 6, 52, y - 10, 0);
      g.pet(52, y - 5 + Number(t % 48 > 36), 1, 0);
      for (let i = 0; i < 3; i++)
        g.line(38, y + 10 + i, 78, y - 2 + i, i === 1 ? 0 : 1);
      g.line(38, y + 11, 44, y + 6, 0);
      g.line(78, y - 1, 72, y - 3, 0);
      for (let i = 0; i < 2; i++) {
        const { x, dx, dy, sign } = bat(i, bats[i]!);
        const edge = i === 0 ? 5 : 111;
        const sx = edge + sign * 10;
        for (let j = 0; j <= 16; j++) {
          const a = 103 + (24 * j) / 17,
            b = 117 + (10 * j) / 17;
          g.line(
            sx + j * sign,
            a + off,
            sx + j * sign,
            b + off,
            sling[i] || j % 3 === 0 ? 0 : 1,
          );
        }
        g.line(sx, 103 + off, sx + 17 * sign, 127 + off, 0);
        g.line(sx, 117 + off, sx + 17 * sign, 127 + off, 0);
        for (let j = 0; j < 3; j++) {
          const cy = off + 72 + 8 * j;
          g.circle(edge + sign * 6, cy, 2, 0, !!(lights & (1 << j)));
        }
        for (let k = 0; k < 23; k++)
          g.circle(
            x + (dx * k) / 22,
            base + off + (dy * k) / 22,
            k < 7 ? 3 : 2,
            0,
            true,
          );
        g.line(x, base + off, x + dx * 0.87, base + off + dy * 0.87);
        g.circle(x, base + off, 1, 1, true);
        for (let j = 0; j < 7; j++) {
          const a = off + 149 + j * 3;
          g.line(edge + sign * 2, a, edge + sign * (25 - j * 2), a, 0);
        }
      }
      if (save && t % 10 < 7) g.line(46, off + 161, 70, off + 161, 0);
      const plunger = off + 143 + Math.round(0.4 * power);
      g.rect(115, plunger, 9, 3, 0, true);
      for (let i = 0; i < 6; i++)
        g.line(116, plunger + 3 + i * 4, 122, plunger + 5 + i * 4, 0);
      for (const p of sparks) g.pset(p.x, p.y + off, 0);
      function marble(x: number, y: number) {
        g.circle(x, y, 5, 1, true);
        g.circle(x, y, 3, 0, true);
        g.line(x + 1, y + 1, x + 2, y - 1);
        g.pset(x, y + 2);
      }
      if (ready) {
        marble(119, plunger - 4);
        g.rect(11, y - 26, 95, 51, 1, true);
        g.rect(12, y - 25, 93, 49, 0);
        g.text("Pinball", 17, y - 20, 0, 2);
        if (!charging) {
          g.text("Hold A to pull", 17, y - 2, 0);
          g.text("Left + A flip", 20, y + 11, 0);
        } else {
          g.rect(18, y - 1, 80, 10, 0);
          g.rect(20, y + 1, Math.round((power * 76) / 30), 6, 0, true);
          g.text("Release", 38, y + 13, 0);
        }
      }
      for (const p of balls) {
        p.trail.forEach(([x, y], j) => g.circle(x, y + off, j < 2 ? 2 : 1, 0));
        marble(p.x, p.y + off);
        if (p.y + off < 13) {
          g.line(p.x - 3, 17, p.x, 14, 0);
          g.line(p.x, 14, p.x + 3, 17, 0);
        }
      }
      g.rect(0, 0, 128, 12, 0, true);
      g.text(String(score).padStart(6, "0"), 3, 2);
      if (timer) g.text(message, 126 - message.length * 6, 2);
      else {
        for (let i = 0; i < 3; i++)
          g.circle(51 + i * 9, 5, 3, 1, !!(lights & (1 << i)));
        g.text(bonus + "X", 79, 2);
        g.text("B " + turn, 106, 2);
      }
    }
    return {
      menuPages: [
        {
          label: "How to",
          draw(g) {
            g.text("Pinball", 23, 5, 1, 2);
            [
              "Hold A then release",
              "to launch.",
              "Left or B flips L.",
              "Right or A flips R.",
              "Up nudges the ball.",
              "Three balls per run.",
            ].forEach((s, i) => g.text(s, 4, 29 + i * 13));
          },
        },
        {
          label: "Orbits",
          draw(g) {
            g.text("Orbits", 29, 5, 1, 2);
            [
              "Light 3 planets for",
              "multiball. Repeat",
              "during multiball",
              "for a jackpot!",
              "Left ramp: 2X to 5X",
              "Line lit: ball save.",
            ].forEach((s, i) => g.text(s, 4, 29 + i * 13));
          },
        },
      ],
      init(api) {
        api.setScore(0);
      },
      update,
      draw,
    };
  },
};
export default cart;
