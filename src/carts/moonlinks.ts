import type { Cart, GfxAPI } from "../types";

type Point = [number, number];
const holes: { wind: number; land: Point[]; pond?: Point; cup: number }[] = [
  {
    wind: 0,
    land: [
      [0, 100],
      [32, 100],
      [67, 90],
      [127, 90],
    ],
    cup: 104,
  },
  {
    wind: 0.018,
    land: [
      [0, 84],
      [31, 84],
      [53, 106],
      [81, 106],
      [93, 101],
      [127, 101],
    ],
    pond: [40, 75],
    cup: 111,
  },
  {
    wind: -0.014,
    land: [
      [0, 105],
      [29, 105],
      [48, 71],
      [60, 71],
      [89, 95],
      [127, 95],
    ],
    cup: 100,
  },
  {
    wind: 0.024,
    land: [
      [0, 95],
      [27, 95],
      [43, 119],
      [57, 119],
      [73, 84],
      [127, 84],
    ],
    pond: [35, 65],
    cup: 89,
  },
  {
    wind: -0.025,
    land: [
      [0, 102],
      [30, 102],
      [56, 66],
      [74, 66],
      [93, 80],
      [127, 80],
    ],
    cup: 112,
  },
  {
    wind: 0.015,
    land: [
      [0, 82],
      [25, 82],
      [40, 101],
      [65, 101],
      [83, 73],
      [127, 73],
    ],
    pond: [32, 60],
    cup: 98,
  },
];
function height(points: Point[], x: number) {
  for (let i = 1; i < points.length; i++) {
    const [b, h] = points[i]!,
      [a, k] = points[i - 1]!;
    if (x <= b) return k + ((h - k) * (x - a)) / (b - a);
  }
  return points.at(-1)![1];
}
function sky(g: GfxAPI, level: number) {
  g.clear(1);
  for (let i = 0; i < 80; i++) {
    const x = (i * 67 + level * 21) % 128,
      y = 14 + ((i * i) % 59);
    g.pset(x, y, 0);
    if (i % 11 === 0) {
      g.line(x - 1, y, x + 1, y, 0);
      g.line(x, y - 1, x, y + 1, 0);
    }
  }
  const x = 88 - level * 7;
  g.circle(x, 39, 19, 0, true);
  for (const [dx, dy, r] of [
    [-8, -6, 5],
    [6, 9, 4],
    [12, -2, 2],
    [-9, 7, 2],
  ] as const) {
    g.circle(x + dx, 39 + dy, r);
    g.circle(x + dx + 1, 38 + dy, r, 0, true);
  }
  g.line(x - 24, 48, x + 27, 30);
  g.line(x - 25, 46, x + 26, 28, 0);
  for (let i = 0; i < 128; i++) {
    const ridge =
      71 + Math.round(Math.sin(i * 0.08 + level) * 8 + Math.cos(i * 0.19) * 4);
    for (let j = ridge; j < 120; j++) if ((i + j) % 4 === 0) g.pset(i, j, 0);
  }
}
const cart: Cart = {
  meta: {
    id: "moonlinks",
    title: "Moon Links",
    version: 1,
    author: "ai-steered",
  },
  create() {
    let level = 0,
      x = 15,
      y = 98,
      vx = 0,
      vy = 0,
      angle = 40,
      dir = 1,
      power = 0,
      t = 0,
      shots = 0,
      score = 0,
      rest = 0;
    let flying = false,
      charge = false,
      splash = 0,
      won = 0,
      origin: Point = [x, y];
    const trail: Point[] = [];
    const hole = () => holes[level]!;
    function launch() {
      const rad = (angle * Math.PI) / 180;
      vx = dir * Math.cos(rad) * power;
      vy = -Math.sin(rad) * power;
      shots++;
      origin = [x, y];
      charge = false;
      flying = true;
      rest = 0;
      trail.length = 0;
    }
    return {
      menuPages: [
        {
          label: "HOW TO",
          draw(g) {
            g.text("MOON GOLF", 10, 4, 1, 2);
            g.text("UP DOWN  AIM", 5, 26);
            g.text("LEFT RIGHT  FACE", 5, 39);
            g.text("HOLD A FOR POWER", 5, 54);
            g.text("RELEASE TO SWING", 5, 68);
            g.text("B LOW PUTT", 5, 84);
            g.text("6 HOLES  8 SHOTS EACH", 1, 101);
          },
        },
        {
          label: "CADDY",
          draw(g) {
            g.owner(51, 4, 2);
            g.text("WATCH THE WIND.", 5, 40);
            g.text("TRY A SOFT SHOT", 5, 54);
            g.text("CLOSE TO THE CUP.", 5, 68);
            g.text("WATER COSTS A SHOT.", 5, 87);
          },
        },
      ],
      init(api) {
        api.setScore(0);
      },
      update(api) {
        t++;
        const { up, down, left, right, a, b } = api.input;
        const { cup, wind, land, pond } = hole();
        if (won) {
          if (--won) return;
          if (++level === holes.length) {
            api.gameOver(score);
            return;
          }
          x = 15;
          y = height(hole().land, x) - 2;
          dir = 1;
          angle = 40;
          shots = 0;
          power = 0;
          return;
        }
        if (splash) {
          if (--splash) return;
          [x, y] = origin;
        }
        if (!flying) {
          if (shots >= 8) {
            api.gameOver(score);
            return;
          }
          if (left.pressed) dir = -1;
          if (right.pressed) dir = 1;
          if (b.pressed) {
            angle = angle === 0 ? 40 : 0;
            api.beep(300, 45);
          }
          angle = Math.max(
            0,
            Math.min(
              80,
              angle +
                2 *
                  (Number(up.held || up.pressed) -
                    Number(down.held || down.pressed)),
            ),
          );
          if (a.pressed) {
            charge = true;
            power = 0.45;
          }
          if (charge) {
            if (!a.held) {
              launch();
              api.sound({
                frequency: 360,
                endFrequency: 950,
                duration: 90,
                decay: 70,
              });
            } else power = Math.min(5.2, power + 0.115);
          }
          return;
        }
        trail.push([x, y]);
        if (trail.length > 14) trail.shift();
        if (y < height(land, x) - 2.5) vx += wind;
        vy += 0.18;
        // Substeps keep a fast ball from skipping the lip or a steep bank.
        for (let i = 0; i < 4; i++) {
          x += vx / 4;
          y += vy / 4;
          if (x <= 2 || x >= 125) {
            x = Math.max(2, Math.min(125, x));
            vx *= -0.48;
          }
          if (y < 15) {
            y = 15;
            vy = Math.abs(vy) * 0.55;
          }
          if (
            pond &&
            x >= pond[0] &&
            x <= pond[1] &&
            y >= height(land, pond[0]) - 2
          ) {
            splash = 25;
            flying = false;
            api.sound({ waveform: "noise", duration: 225, decay: 210 });
            return;
          }
          const ground = height(land, x) - 2;
          if (y >= ground) {
            if (Math.abs(x - cup) < 4 && Math.abs(vx) < 2.9) {
              x = cup;
              y = ground + 2;
              won = 60;
              flying = false;
              score += (9 - shots) * 50;
              api.setScore(score);
              api.play([
                [659, 80],
                [784, 80],
                [988, 80],
                [1318, 200],
              ]);
              api.vibrate(45);
              return;
            }
            y = ground;
            const slope = (height(land, x + 1) - height(land, x - 1)) / 2;
            if (vy > 1.1) {
              vy *= -0.42;
              vx *= 0.8;
              api.beep(320, 35);
            } else {
              vy = 0;
              vx *= 0.968;
            }
            vx += slope * 0.05;
          }
        }
        rest++;
        if (
          (Math.abs(vx) < 0.11 &&
            Math.abs(vy) < 0.3 &&
            y >= height(land, x) - 2.1) ||
          rest >= 220
        ) {
          flying = false;
          y = height(land, x) - 2;
          dir = x > cup ? -1 : 1;
          if (Math.abs(x - cup) < 26) angle = 0;
        }
      },
      draw(g) {
        const { land, pond, cup, wind } = hole();
        sky(g, level);
        for (let j = 0; j < 128; j++) {
          const top = Math.round(height(land, j));
          g.line(j, top - 2, j, 127);
          g.line(j, top, j, 127, 0);
          if (j % 3 === 0) g.pset(j, top + 3);
          if (j % 7 === 0) g.pset(j, top + 5);
        }
        if (pond) {
          const surface = Math.round(height(land, pond[0]));
          for (let j = pond[0]; j <= pond[1]; j++) {
            g.line(j, surface, j, 127);
            for (let r = surface + 2; r < 128; r += 5)
              if ((j + r + Math.floor(t / 3)) % 9 < 5) g.pset(j, r, 0);
          }
        }
        const cy = height(land, cup);
        g.rect(cup - 3, cy, 7, 3, 1, true);
        g.rect(cup, cy - 24, 2, 24, 0, true);
        for (let i = 0; i < 9; i++)
          g.line(
            cup + 1,
            cy - 24 + i,
            cup + 12 - Math.abs(4 - i) * 2,
            cy - 24 + i,
            0,
          );
        if (!flying && !won && !splash) {
          const side = x < 12 ? -1 : 1;
          g.pet(x - side * 9 - 6, y - 8, 1, 0);
          const rad = (angle * Math.PI) / 180;
          for (let i = 6; i < 29; i += 5) {
            const ax = x + dir * i * Math.cos(rad),
              ay = y - i * Math.sin(rad);
            g.circle(ax, ay, 1);
            g.pset(ax, ay, 0);
          }
        }
        if (flying)
          for (const [i, [tx, ty]] of trail.entries())
            if (i % 2 === 0) g.pset(tx, ty, 0);
        if (splash) {
          for (let i = -3; i <= 3; i++)
            g.circle(
              x + (i * (26 - splash)) / 4,
              y - Math.sin(splash / 8) * (14 - Math.abs(i) * 2),
              1,
              0,
              true,
            );
        } else {
          g.circle(x, y, 3, 1, true);
          g.circle(x, y, 2, 0, true);
        }
        g.rect(0, 0, 128, 13, 1, true);
        g.text(level + 1 + "/6", 2, 3, 0);
        g.text("SHOT " + shots, 27, 3, 0);
        g.text(wind === 0 ? "CALM" : wind > 0 ? "WIND >" : "WIND <", 83, 3, 0);
        g.rect(0, 114, 128, 14, 1, true);
        if (charge || flying) {
          g.text("POWER", 3, 118, 0);
          g.rect(36, 117, 89, 8, 0);
          g.rect(38, 119, Math.floor((power / 5.2) * 85), 4, 0, true);
        } else
          g.text(
            splash
              ? "SPLASH!"
              : (angle === 0 ? "PUTT" : "AIM " + angle) + "   HOLD A",
            5,
            118,
            0,
          );
        if (won) {
          g.rect(5, 42, 118, 35, 1, true);
          g.rect(7, 44, 114, 31, 0);
          const msg =
            level === 5
              ? "TOUR DONE"
              : shots === 1
                ? "ACE!"
                : "HOLE IN " + shots;
          g.text(msg, 65 - 6 * msg.length, 52, 0, 2);
        }
      },
    };
  },
};
export default cart;
