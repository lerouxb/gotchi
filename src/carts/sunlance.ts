import type { Cart, CartAPI, GfxAPI } from "../types";

type Point = { x: number; y: number };
type Enemy = Point & {
  lane: number;
  kind: number;
  age: number;
  hp: number;
  flash: number;
};
type Bullet = Point & { dx: number; dy: number };
type Blast = Point & { age: number };
const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v));
const sprites = [
  [
    "#....#....#",
    "##..###..##",
    ".#########.",
    ".##..#..##.",
    "..#######..",
    "...#...#...",
    "....#.#....",
  ],
  [
    "...#...#...",
    ".#..###..#.",
    "###..#..###",
    ".#########.",
    "..##...##..",
    "...#####...",
    ".....#.....",
    ".....#.....",
  ],
  [
    "..##...##...##..",
    ".##############.",
    "###..######..###",
    "##.###....###.##",
    "##.##..##..##.##",
    ".####.####.####.",
    "..###......###..",
    "..##.######.##..",
    "...#..####..#...",
    ".......##.......",
  ],
  [
    "......#......",
    ".....###.....",
    ".....#.#.....",
    "..#..#.#..#..",
    "..#.#####.#..",
    "..###...###..",
    ".####.#.####.",
    "#####...#####",
    "##.#######.##",
    "#..##...##..#",
    "...##...##...",
  ],
];
function ship(g: GfxAPI, index: number, x: number, y: number, scale = 1) {
  const rows = sprites[index]!;
  const u = Math.round(x) - Math.floor((rows[0]!.length * scale) / 2),
    v = Math.round(y) - Math.floor((rows.length * scale) / 2);
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++)
      if (row[i] === "#")
        g.rect(u + i * scale, v + j * scale, scale, scale, 0, true);
  });
}
function orbit(g: GfxAPI, t: number) {
  g.clear(1);
  for (let i = 0; i < 54; i++) {
    const x = (i * 79 + 19) % 128,
      y = (i * 53 + Math.floor(t / (1 + (i % 3)))) % 128;
    g.pset(x, y, 0);
    if (i % 9 === 0) g.pset(x, y - 1, 0);
  }
  // Passing docking gantries on the edge of the flight path.
  for (const side of [0, 1]) {
    const edge = (x: number) => (side ? 127 - x : x);
    for (let i = -1; i < 3; i++) {
      const y = i * 64 + (t % 64);
      g.line(edge(1), y, edge(1), y + 53, 0);
      g.line(edge(1), y + 4, edge(6), y + 9, 0);
      g.line(edge(6), y + 9, edge(6), y + 25, 0);
      g.line(edge(6), y + 25, edge(1), y + 30, 0);
      for (let j = 11; j < 25; j += 4)
        g.line(edge(2), y + j, edge(4), y + j - 2, 0);
    }
  }
}
const cart: Cart = {
  meta: { id: "sunlance", title: "Sunlance", author: "ai-raw", version: 1 },
  create() {
    let title = false,
      t = 0,
      sector = 1,
      age = 0,
      x = 64,
      y = 106,
      hull = 3,
      inv = 0,
      score = 0,
      charge = 100,
      beam = 0,
      pulse = 0,
      armed = true,
      gun = 0,
      end = 0,
      clear = 0;
    let enemies: Enemy[] = [],
      bullets: Bullet[] = [],
      shots: Point[] = [],
      blasts: Blast[] = [];
    // Port turret, starboard turret, shielded reactor.
    let armor = [12, 12, 24],
      bx = 64,
      by = -20;
    const exposed = () => !armor[0] && !armor[1];
    const partX = (i: number) => bx + [-25, 25, 0][i]!;
    function burst(p: Point) {
      blasts.push({ x: p.x, y: p.y, age: 0 });
    }
    function fire(p: Point, count: number, aim = true) {
      const angle = aim ? Math.atan2(x - p.x, y - p.y) : 0;
      const speed = 1.35 + Math.min(5, sector - 1) * 0.14;
      for (let i = 0; i < count; i++) {
        const a = angle + (i - (count - 1) / 2) * 0.35;
        bullets.push({
          x: p.x,
          y: p.y,
          dx: Math.sin(a) * speed,
          dy: Math.cos(a) * speed,
        });
      }
    }
    function hit(api: CartAPI) {
      if (inv || end) return;
      hull--;
      inv = 56;
      burst({ x, y });
      api.sound({ waveform: "noise", duration: 225, decay: 180 });
      api.vibrate([55, 24, 44]);
      if (!hull) end = 27;
    }
    function points(api: CartAPI, n: number) {
      score += n;
      api.setScore(score);
    }
    function waves() {
      const wave = Math.floor((age - 1) / 120),
        beat = (age - 1) % 120;
      const kind = (wave + sector - 1) % 3;
      const add = (lane: number) =>
        enemies.push({
          x: lane,
          lane,
          y: 6,
          kind,
          age: 0,
          hp: [2, 1, 6][kind]!,
          flash: 0,
        });
      if (kind === 0 && beat === 0)
        for (let i = 0; i < 5; i++) add(20 + i * 22);
      if (kind === 1 && beat < 84 && beat % 14 === 0)
        add(beat % 28 === 0 ? 19 : 109);
      if (kind === 2 && beat === 0) {
        add(32);
        add(96);
      }
    }
    function carrier(api: CartAPI) {
      const a = age - 840;
      bx = 64 + Math.round(23 * Math.sin(a / 32));
      by = Math.min(34, a - 20);
      if (a < 54) return;
      for (let i = 0; i < 2; i++)
        if (armor[i] && (a + i * 24) % 48 === 0)
          fire({ x: partX(i), y: by + 7 }, 3);
      if (exposed() && a % 32 === 0)
        fire({ x: bx, y: by + 8 }, 5, a % 64 === 0);
      if (Math.abs(y - by) < 10 && Math.abs(x - bx) < 32) hit(api);
    }
    return {
      animatedTitle: true,
      handlesGameButton: true,
      init(api, showTitle = false) {
        title = showTitle;
        api.setScore(0);
      },
      update(api) {
        t++;
        const { up, down, left, right, a, b, gameMenu } = api.input;
        if (title) {
          if (a.pressed) title = false;
          return;
        }
        blasts = blasts.filter((p) => ++p.age < 15);
        if (end) {
          if (!--end) api.gameOver(score);
          return;
        }
        if (clear) {
          if (clear % 6 === 0)
            burst({
              x: bx + 24 * Math.sin(clear),
              y: by + 6 * Math.cos(clear),
            });
          if (!--clear) {
            age = 0;
            sector++;
            armor = [12, 12, 24];
            armed = true;
            pulse = 0;
            charge = 100;
            hull = Math.min(3, hull + 1);
          }
          return;
        }
        age++;
        if (inv) inv--;
        if (gun) gun--;
        if (beam) beam--;
        if (pulse) pulse--;
        const dx =
          Number(right.held || right.pressed) -
          Number(left.held || left.pressed);
        const dy =
          Number(down.held || down.pressed) - Number(up.held || up.pressed);
        const speed = (beam ? 1.65 : 2.55) / (dx && dy ? Math.SQRT2 : 1);
        x = clamp(x + dx * speed, 9, 119);
        y = clamp(y + dy * speed, 23, 119);
        if (gameMenu.pressed && armed) {
          armed = false;
          pulse = 23;
          inv = Math.max(inv, 28);
          api.sound({
            frequency: 230,
            endFrequency: 1800,
            duration: 320,
            decay: 200,
          });
          api.vibrate(45);
        }
        if (!beam) charge = Math.min(100, charge + 0.38);
        if (b.pressed && charge >= 100) {
          beam = 30;
          charge = 0;
          api.sound({
            frequency: 1568,
            endFrequency: 140,
            duration: 630,
            decay: 470,
            duty: 0.125,
          });
          api.vibrate(28);
        }
        if (!gun && !beam && (a.held || a.pressed)) {
          shots.push({ x, y: y - 6 });
          gun = 4;
          if (!pulse && t % 8 < 4)
            api.sound({
              frequency: 1250,
              endFrequency: 530,
              duration: 50,
              volume: 1,
              decay: 44,
            });
        }
        if (age <= 720) waves();
        if (age === 780)
          api.play([
            [660, 120],
            [0, 70],
            [660, 120],
          ]);
        if (age > 840) carrier(api);
        for (const e of enemies) {
          e.age++;
          if (e.flash) e.flash--;
          const n = e.age;
          if (e.kind === 0) {
            e.x = e.lane + 12 * Math.sin(n / 15);
            e.y += 0.97;
            if (n === 52) fire(e, 1);
          }
          if (e.kind === 1) {
            e.x = e.lane + Math.sign(64 - e.lane) * n * 0.85;
            e.y += 1.46;
            if (n === 38) fire(e, 1);
          }
          if (e.kind === 2) {
            e.x = e.lane + 14 * Math.sin(n / 18);
            e.y += n < 38 || n > 105 ? 1 : 0.12;
            if (n === 43 || n === 93) fire(e, 3);
          }
          if (Math.abs(x - e.x) < 7 && Math.abs(y - e.y) < 7) hit(api);
        }
        for (const p of bullets) {
          p.x += p.dx;
          p.y += p.dy;
          if (!pulse && Math.hypot(p.x - x, p.y - y) < 4.2) hit(api);
        }
        bullets = bullets.filter(
          (p) => !pulse && p.y < 131 && p.y > 8 && p.x > -3 && p.x < 131,
        );
        if (end) return;
        for (const p of shots) p.y -= 5;
        // Consume a bolt only once. The beam passes through a whole column.
        function damage(u: number, v: number, r: number) {
          let amount = Number(beam > 0 && v < y && Math.abs(x - u) <= r + 3);
          for (const shot of shots)
            if (
              shot.y > 0 &&
              Math.abs(shot.y - v) <= r &&
              Math.abs(shot.x - u) <= r
            ) {
              shot.y = -10;
              amount++;
            }
          return amount;
        }
        for (const e of enemies) {
          const d = damage(e.x, e.y, e.kind === 2 ? 8 : 6);
          if (!d) continue;
          e.hp -= d;
          e.flash = 2;
          if (e.hp <= 0) {
            points(api, [30, 20, 100][e.kind]!);
            burst(e);
            charge = Math.min(100, charge + 9);
            if (!beam)
              api.sound({
                waveform: "noise",
                duration: 75,
                volume: 2,
                decay: 65,
              });
          }
        }
        enemies = enemies.filter((e) => e.hp > 0 && e.y < 136);
        if (age > 840 && by >= 18) {
          for (let i = 0; i < 3; i++) {
            if (!armor[i]) continue;
            const u = partX(i),
              d = damage(u, by, 9);
            if (!d) continue;
            if (i === 2 && !exposed()) continue;
            armor[i] = Math.max(0, armor[i]! - d);
            if (!armor[i]) {
              burst({ x: u, y: by });
              points(api, i === 2 ? 1000 : 250);
              api.vibrate(45);
              if (i === 2) {
                clear = 58;
                shots = [];
                bullets = [];
                beam = 0;
                api.play([
                  [523, 110],
                  [659, 110],
                  [784, 110],
                  [1047, 350],
                ]);
              } else
                api.sound({ waveform: "noise", duration: 180, decay: 150 });
            }
          }
        }
        shots = shots.filter((p) => p.y > 9);
      },

      draw(g) {
        orbit(g, t);
        if (title) {
          for (let i = 0; i < 5; i++) {
            const r = 28 - i * 4;
            g.circle(64, 46, r, 0);
          }
          for (let i = 0; i < 5; i++) g.rect(30, 47 + 4 * i, 68, 2, 1, true);
          g.circle(64, 53, 18, 1, true);
          ship(g, 3, 64, 52, 3);
          for (const d of [-1, 1]) {
            ship(g, 0, 64 + 43 * d, 32 + 3 * Math.sin(t / 10));
            ship(g, 1, 64 + 33 * d, 59 - 3 * Math.sin(t / 10));
            g.line(64 + d * 6, 69, 64 + d * 6, 72 + (t % 4), 0);
          }
          g.rect(8, 1, 112, 18, 1, true);
          g.text("SUNLANCE", 17, 3, 0, 2);
          g.rect(7, 77, 114, 50, 1, true);
          g.text("Z FIRE    X BEAM", 17, 80, 0);
          g.text("Q PULSE  1/SECTOR", 14, 91, 0);
          g.rect(12, 104, 104, 21, 0, true);
          g.text("Z START", 23, 108, 1, 2);
          return;
        }
        if (age > 840 && !clear) {
          g.rect(bx - 25, by - 5, 51, 10, 0, true);
          for (const d of [-1, 1]) {
            for (let j = 0; j < 4; j++)
              g.line(
                bx + 12 * d,
                by - 4 + 2 * j,
                bx + 19 * d,
                by - 4 + 2 * j,
                1,
              );
          }
          for (let i = 0; i < 3; i++) {
            const hp = armor[i]!,
              u = partX(i);
            if (!hp) continue;
            if (i < 2) {
              g.rect(u - 7, by - 8, 15, 17, 0, true);
              g.rect(u - 6, by - 7, 13, 15, 1);
              g.rect(u - 2, by + 5, 5, 8, 0, true);
              for (let j = -1; j < 2; j++)
                g.line(u - 3, by + j * 3, u + 3, by + j * 3, 1);
            } else {
              g.circle(u, by, 11, 0, true);
              g.circle(u, by, 9, 1);
              if (exposed()) {
                g.circle(u, by, 6, 1, true);
                g.circle(u + Math.sign(x - u) * 2, by, 3, 0, true);
              } else {
                g.rect(u - 4, by - 2, 9, 7, 1, true);
                g.rect(u - 3, by - 6, 7, 5, 1);
                g.line(u, by, u, by + 2, 0);
              }
            }
            g.rect(u - 7, by - 15, 15, 3, 1, true);
            g.line(
              u - 6,
              by - 14,
              u - 6 + Math.ceil(hp / (i === 2 ? 2 : 1)),
              by - 14,
              0,
            );
          }
        }
        for (const e of enemies) {
          if (e.flash) g.circle(e.x, e.y, 5, 0, true);
          else ship(g, e.kind, e.x, e.y);
        }
        for (const p of shots) g.rect(p.x - 1, p.y - 2, 2, 5, 0, true);
        if (beam) {
          g.rect(x - 4, 10, 9, y - 12, 0, true);
          g.rect(x - 2, 10, 5, y - 12, 1, true);
          for (let i = 0; i < y - 16; i += 9)
            g.rect(x - 1, y - 7 - i - (t % 9), 3, 4, 0, true);
        }
        if (pulse) g.circle(x, y, (24 - pulse) * 6, 0);
        if (!end) {
          g.circle(x, y, 7, 1, true);
          if (!inv || inv % 6 < 4) ship(g, 3, x, y);
          else g.circle(x, y, 6, 0);
          for (const d of [-2, 2])
            g.line(x + d, y + 6, x + d, y + 7 + (t % 3), 0);
        }
        for (const p of blasts) {
          const r = 2 + p.age * 0.85;
          if (p.age < 7) g.circle(p.x, p.y, r, 0, p.age < 3);
          for (let j = 0; j < 9; j++) {
            const a = j * 2.4;
            g.line(
              p.x + r * Math.sin(a),
              p.y + r * Math.cos(a),
              p.x + (r + 3) * Math.sin(a),
              p.y + (r + 3) * Math.cos(a),
              0,
            );
          }
        }
        for (const b of bullets) {
          g.circle(b.x, b.y, 3, 1, true);
          g.circle(b.x, b.y, 2, 0, true);
          g.pset(b.x, b.y, 1);
        }
        if ((age > 780 && age <= 840) || clear || age < 32) {
          const label = clear
            ? "CLEAR!"
            : age > 780
              ? "CARRIER"
              : "SECTOR " + sector;
          g.rect(6, 54, 116, 22, 1, true);
          g.text(label, 65 - label.length * 6, 58, 0, 2);
        }
        g.rect(0, 0, 128, 11, 1, true);
        g.line(0, 10, 127, 10, 0);
        g.text(String(score).padStart(5, "0"), 2, 1, 0);
        for (let i = 0; i < hull; i++) {
          const u = 49 + i * 8;
          for (let j = 0; j < 3; j++)
            g.line(u - j, 2 + 2 * j, u + j, 2 + 2 * j, 0);
        }
        if (armed) g.text("Q", 76, 1, 0);
        g.rect(88, 1, 38, 7, 0);
        if (charge >= 100) {
          g.rect(88, 1, 38, 7, 0, true);
          g.text("X", 104, 1, 1);
        } else g.rect(90, 3, Math.floor(charge * 0.34), 3, 0, true);
      },
    };
  },
};
export default cart;
