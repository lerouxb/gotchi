import type { Cart, CartAPI, GfxAPI } from "../types";

// + splits the ball, W extends the bat, * blasts neighbours, # takes two hits.
const stages = [
  ["...ooo...", ".oo+ooWo.", "ooo***ooo", ".ooooooo.", "..oo.oo.."],
  [
    "o...#...o",
    "oo..o..oo",
    "o*o...o*o",
    "oooWo+ooo",
    ".oo###oo.",
    "..ooooo..",
  ],
  [
    "###...###",
    "#Wooooo+#",
    "oo*o.o*oo",
    ".o..#..o.",
    ".o*ooo*o.",
    "..#o+o#..",
    "...ooo...",
  ],
  [
    "o.o.#.o.o",
    ".#o#*#o#.",
    "o.+oooW.o",
    ".#o#*#o#.",
    "o.o...o.o",
    "##.o+o.##",
    "o*oo.oo*o",
  ],
  [
    "#..###..#",
    "o#..*..#o",
    "o+#ooo#Wo",
    ".o*###*o.",
    "..oo+oo..",
    ".#o...o#.",
    "#*oo#oo*#",
    "...oWo...",
  ],
];
type Ball = { x: number; y: number; vx: number; vy: number };
type Drop = { x: number; y: number; type: string };
const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));
const bx = (i: number) => 6 + (i % 9) * 13,
  by = (i: number) => 18 + Math.floor(i / 9) * 8;
const batY = 117,
  radius = 2;
function brick(g: GfxAPI, x: number, y: number, c: string) {
  g.rect(x, y, 12, 7, 1, true);
  if (c === "o") {
    g.line(x + 1, y + 1, x + 9, y + 1, 0);
    g.line(x + 1, y + 1, x + 1, y + 4, 0);
  } else if (c === "#") {
    for (let j = 1; j < 10; j += 3) g.line(x + j, y + 5, x + j + 2, y + 1, 0);
  } else if (c === "*") {
    g.circle(x + 5, y + 3, 2, 0);
    g.pset(x + 8, y + 1, 0);
  } else if (c === "+") {
    g.line(x + 3, y + 3, x + 7, y + 3, 0);
    g.line(x + 5, y + 1, x + 5, y + 5, 0);
  } else {
    g.line(x + 2, y + 3, x + 9, y + 3, 0);
    g.line(x + 2, y + 1, x + 2, y + 5, 0);
    g.line(x + 9, y + 1, x + 9, y + 5, 0);
  }
}
function banner(g: GfxAPI, s: string, y: number) {
  g.rect(3, y, 122, 13, 0, true);
  g.rect(4, y + 1, 120, 11, 1, true);
  g.text(s, 64 - s.length * 3, y + 3, 0);
}
const cart: Cart = {
  meta: { id: "ricochet", title: "Ricochet", version: 1, author: "ai-raw" },
  create() {
    let level = 0,
      lives = 3,
      score = 0,
      streak = 0,
      best = 0,
      returns = 0,
      focus = 60,
      bat = 64,
      aim = 1,
      wide = 0;
    let waiting = true,
      delay = 0,
      slow = false;
    let wall: string[] = [],
      balls: Ball[] = [],
      drops: Drop[] = [],
      dust: { x: number; y: number; vx: number; vy: number; life: number }[] =
        [];
    const half = () => (wide ? 20 : 12);
    function serve() {
      waiting = true;
      balls = [];
      drops = [];
      focus = 60;
      bat = 64;
      aim = 1;
      streak = returns = wide = 0;
      slow = false;
    }
    function stage() {
      wall = stages[level]!.join("").split("");
      dust = [];
      serve();
    }
    function strike(api: CartAPI, i: number) {
      const kind = wall[i]!;
      if (kind === ".") return;
      if (kind === "#") {
        wall[i] = "o";
        api.beep(270, 40);
        return;
      }
      wall[i] = ".";
      streak++;
      best = Math.max(best, streak);
      score += 10 * Math.min(streak, 8);
      api.setScore(score);
      const x = bx(i) + 6,
        y = by(i) + 3;
      for (let j = 0; j < 6; j++)
        dust.push({
          x,
          y,
          vx: ((j % 3) - 1) * 1.5,
          vy: Math.floor(j / 3) * 2 - 1.6,
          life: 8,
        });
      if (kind === "W" || kind === "+") drops.push({ x, y, type: kind });
      api.beep(520 + Math.min(streak, 10) * 86, 48);
      if (kind === "*") {
        for (let j = 0; j < wall.length; j++)
          if (
            Math.abs((j % 9) - (i % 9)) <= 1 &&
            Math.abs(Math.floor(j / 9) - Math.floor(i / 9)) <= 1
          )
            strike(api, j);
        api.sound({ waveform: "noise", duration: 110, decay: 100 });
        api.vibrate(32);
      }
    }
    function advance(api: CartAPI, b: Ball) {
      const speed =
        (2.65 + level * 0.24 + Math.min(returns, 10) * 0.08) *
        (slow ? 0.48 : 1);
      // Subpixel steps bound penetration even at full speed. Direction is a unit vector.
      const steps = Math.ceil(speed);
      for (let j = 0; j < steps; j++) {
        const ox = b.x,
          oy = b.y;
        b.x += (b.vx * speed) / steps;
        b.y += (b.vy * speed) / steps;
        if (b.x < 5 || b.x > 122) {
          b.x = clamp(b.x, 5, 122);
          b.vx = -b.vx;
        }
        if (b.y < 15) {
          b.y = 15;
          b.vy = Math.abs(b.vy);
        }
        if (b.y > 130) return false;
        if (
          b.vy > 0 &&
          oy + radius <= batY &&
          b.y + radius >= batY &&
          Math.abs(b.x - bat) <= half() + 1
        ) {
          const side = clamp((b.x - bat) / half(), -1, 1);
          b.vx = Math.sin(side * 1.12);
          if (Math.abs(b.vx) < 0.12) b.vx = b.vx < 0 ? -0.12 : 0.12;
          b.vy = -Math.sqrt(1 - b.vx * b.vx);
          b.y = batY - radius;
          returns++;
          focus = Math.min(60, focus + 12);
          streak = 0;
          api.beep(390, 40);
        }
        for (let i = 0; i < wall.length; i++) {
          if (wall[i] === ".") continue;
          const left = bx(i) - radius,
            right = bx(i) + 11 + radius,
            top = by(i) - radius,
            bottom = by(i) + 6 + radius;
          if (b.x < left || b.x > right || b.y < top || b.y > bottom) continue;
          if (ox < left || ox > right) {
            b.vx = -b.vx;
            b.x = ox;
          } else {
            b.vy = -b.vy;
            b.y = oy;
          }
          strike(api, i);
          break;
        }
      }
      return true;
    }
    function catchDrop(api: CartAPI, d: Drop) {
      if (d.type === "W") wide = 360;
      else {
        const first = balls[0]!;
        for (const sign of [-1, 1])
          if (balls.length < 4)
            balls.push({ x: bat, y: batY - 3, vx: 0.6 * sign, vy: -0.8 });
        if (first.vy > 0) first.vy = -first.vy;
      }
      api.play([
        [880, 50],
        [1320, 90],
      ]);
    }
    return {
      menuPages: [
        {
          label: "HOW TO",
          draw(g) {
            [
              "RICOCHET",
              "LEFT RIGHT MOVE BAT",
              "Z LAUNCH. X AIM.",
              "HOLD X TO SLOW TIME.",
              "RETURNS ADD CHARGE.",
              "HIT NEAR AN EDGE",
              "TO ANGLE A RETURN.",
              "CLEAR FIVE WALLS.",
            ].forEach((s, i) => g.text(s, 4, 4 + i * 14));
          },
        },
        {
          label: "BLOCKS",
          draw(g) {
            ["PLAIN", "TWO HITS", "BLAST", "MULTIBALL", "WIDE BAT"].forEach(
              (s, i) => {
                brick(g, 6, 6 + i * 17, "o#*+W"[i]!);
                g.text(s, 24, 6 + i * 17);
              },
            );
            g.text("BEST CHAIN " + best, 6, 95);
          },
        },
      ],
      init(api) {
        stage();
        api.setScore(0);
      },
      update(api) {
        const k = api.input;
        dust = dust.filter((p) => {
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.19;
          return --p.life > 0;
        });
        if (delay) {
          if (!--delay) {
            if (!lives || level === stages.length - 1) api.gameOver(score);
            else {
              level++;
              stage();
            }
          }
          return;
        }
        if (wide) wide--;
        const move =
          Number(k.right.held || k.right.pressed) -
          Number(k.left.held || k.left.pressed);
        bat = clamp(bat + move * 4, 3 + half(), 124 - half());
        if (waiting) {
          if (k.b.pressed) aim = aim === 2 ? -2 : aim === -1 ? 1 : aim + 1;
          if (k.a.pressed) {
            waiting = false;
            balls.push({
              x: bat,
              y: batY - 3,
              vx: Math.sin(aim * 0.36),
              vy: -Math.cos(aim * 0.36),
            });
            api.beep(670, 45);
          }
          return;
        }
        slow = k.b.held && focus > 0;
        if (slow) focus--;
        balls = balls.filter((b) => advance(api, b));
        if (wall.every((c) => c === ".")) {
          delay = 48;
          score += 100 * lives;
          api.setScore(score);
          api.play([
            [523, 80],
            [659, 80],
            [784, 80],
            [1047, 200],
          ]);
          return;
        }
        if (!balls.length) {
          lives--;
          api.play([
            [330, 90],
            [196, 180],
          ]);
          api.vibrate(65);
          if (lives) serve();
          else delay = 38;
          return;
        }
        drops = drops.filter((d) => {
          d.y += slow ? 0.8 : 1.55;
          if (Math.abs(d.y - batY) < 3 && Math.abs(d.x - bat) <= half() + 2) {
            catchDrop(api, d);
            return false;
          }
          return d.y < 126;
        });
      },
      draw(g) {
        g.clear();
        g.rect(0, 0, 128, 12, 1, true);
        g.text(String(score).padStart(6, "0"), 3, 2, 0);
        g.text("X" + Math.min(8, Math.max(1, streak)), 47, 2, 0);
        g.text(level + 1 + "/5", 71, 2, 0);
        for (let i = 0; i < lives; i++) g.circle(103 + 8 * i, 5, 2, 0, true);
        for (const x of [1, 126]) {
          g.line(x, 12, x, 121);
          for (let y = 14; y < 122; y += 6) g.pset(x + (x === 1 ? 1 : -1), y);
        }
        wall.forEach((c, i) => {
          if (c !== ".") brick(g, bx(i), by(i), c);
        });
        for (const p of dust) g.rect(p.x, p.y, 2, 2, 1, true);
        for (const d of drops) {
          g.rect(d.x - 4, d.y - 4, 9, 9, 1, true);
          g.text(d.type, d.x - 2, d.y - 3, 0);
        }
        if (waiting) {
          banner(g, "Z LAUNCH   X AIM", 84);
          for (let i = 4; i < 17; i += 4)
            g.pset(
              bat + Math.sin(aim * 0.36) * i,
              batY - 3 - Math.cos(aim * 0.36) * i,
            );
          g.circle(bat, batY - 3, 2, 1, true);
        }
        for (const b of balls) {
          g.line(b.x, b.y, b.x - b.vx * 5, b.y - b.vy * 5);
          g.circle(b.x, b.y, 2, 1, true);
          g.pset(b.x, b.y, 0);
        }
        g.rect(bat - half(), batY, half() * 2 + 1, 5, 1, true);
        g.line(bat - half() + 3, batY + 2, bat + half() - 3, batY + 2, 0);
        g.rect(32, 124, 64, 4);
        g.rect(34, 125, focus, 2, 1, true);
        if (slow) g.text("SLOW", 3, 121);
        if (delay)
          banner(
            g,
            !lives
              ? "OUT OF BALLS"
              : level === 4
                ? "ALL CLEAR!"
                : "WALL CLEAR!",
            82,
          );
      },
    };
  },
};
export default cart;
