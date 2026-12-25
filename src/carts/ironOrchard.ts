import type { Cart, CartAPI, GfxAPI } from "../types";

// T fruit trees, + brick, # steel, ~ water, E sentry, P player.
const fields = [
  {
    name: "CIDER ROW",
    rows: [
      "###############",
      "#E..TT...TT..E#",
      "#.#....E....#.#",
      "#...++...++...#",
      "#TT...#.#...TT#",
      "#...T.....T...#",
      "#.##...+...##.#",
      "#...T.....T...#",
      "#.T..++..+..T.#",
      "#..\\......./..#",
      "#T...T.P.T...T#",
      "#..T.......T..#",
      "###############",
    ],
  },
  {
    name: "MILL POND",
    rows: [
      "###############",
      "#..E..T.T..E..#",
      "#.++..#.#..++.#",
      "#T...~~.~~...T#",
      "#../.~~.~~.\\..#",
      "#E.#...+...#.E#",
      "#..+.TT.TT.+..#",
      "##...~~.~~...##",
      "#T.T.~~.~~.T.T#",
      "#..+...P...+..#",
      "#.##..T.T..##.#",
      "#....T...T....#",
      "###############",
    ],
  },
  {
    name: "LAST PRESS",
    rows: [
      "###############",
      "#E..#..E..#..E#",
      "#.T...+++...T.#",
      "#../.......\\..#",
      "###.+.###.+.###",
      "#T..+..P..+..T#",
      "#.T.#.T.T.#.T.#",
      "#../.......\\..#",
      "#.~~..+++..~~.#",
      "#.~~.#...#.~~.#",
      "#E...T.#.T...E#",
      "#..T.......T..#",
      "###############",
    ],
  },
];
const dirs = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;
const center = (i: number) => i * 16 + 8;
const tile = (n: number) => Math.floor(n / 16);
const clamp = (v: number, max: number) => Math.min(max, Math.max(0, v));
type Point = { x: number; y: number };
function tank(x: number, y: number, enemy: boolean) {
  return {
    x,
    y,
    enemy,
    dir: enemy ? 2 : 0,
    aim: enemy ? 2 : 0,
    reload: enemy ? 36 : 0,
    warning: 0,
    tread: 0,
    hp: enemy ? 1 : 4,
  };
}
type Tank = ReturnType<typeof tank>;
type Shell = Point & { dir: number; enemy: boolean; bounced: boolean };
type Spark = Point & { vx: number; vy: number; life: number };
const tree = [
  ".....#####.....",
  "...##--####....",
  "..#--#--#--##..",
  ".#--##-###--##.",
  "##-#--###-#-###",
  "#-##--##--#####",
  "##-#####--##-##",
  ".###-#########.",
  ".######--#####.",
  "...#######-##..",
  ".....#-##......",
  ".....#-##......",
  "....##-###.....",
  "...##----##....",
];
function terrain(
  g: GfxAPI,
  c: string,
  x: number,
  y: number,
  t: number,
  seed: number,
) {
  if (c === "T") {
    tree.forEach((row, j) => {
      for (let i = 0; i < row.length; i++)
        if (row[i] === "#") g.pset(x + i, y + j);
    });
  } else if (c === "/" || c === "\\") {
    for (let i = 0; i < 16; i++) {
      const j = c === "/" ? 15 - i : i;
      g.rect(x + i - 1, y + j - 1, 3, 3, 1, true);
    }
    for (let i = 2; i < 14; i++) g.pset(x + i, y + (c === "/" ? 15 - i : i), 0);
  } else if (c === "#") {
    g.rect(x, y, 16, 16, 1, true);
    g.rect(x + 1, y + 1, 13, 13, 0);
    g.line(x + 3, y + 3, x + 11, y + 3, 0);
    g.line(x + 3, y + 3, x + 3, y + 10, 0);
    g.line(x + 9, y + 8, x + 6, y + 11, 0);
    g.line(x + 11, y + 9, x + 9, y + 11, 0);
  } else if (c === "+") {
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 16; i++)
        if ((i + j * 4) % 8 !== 7)
          g.line(x + i, y + j * 4, x + i, y + j * 4 + 2);
  } else if (c === "~") {
    for (let j = 1; j < 16; j += 4)
      for (let i = 0; i < 16; i++) {
        const a = (i + j + Math.floor(t / 5)) % 8;
        g.pset(x + i, y + j + (a < 4 ? 0 : 1));
        if (a === 0) g.pset(x + i, y + j + 2);
      }
  } else {
    const u = x + (seed % 11),
      v = y + (seed % 13);
    g.pset(u, v);
    g.pset(u + 2, v + 1);
    if (seed % 4 === 0) g.line(u + 3, v + 1, u + 4, v - 1);
  }
}
function vehicle(g: GfxAPI, v: Tank, x: number, y: number, t: number) {
  const horizontal = v.dir % 2;
  g.rect(x - 6, y - 6, 13, 13, 0, true);
  for (const s of [-1, 1]) {
    const r = 5 * s;
    if (horizontal) g.rect(x - 6, y + r - 1, 13, 3, 1, true);
    else g.rect(x + r - 1, y - 6, 3, 13, 1, true);
    for (let i = -5 + (Math.floor(v.tread) % 3); i <= 5; i += 3)
      if (horizontal) g.pset(x + i, y + r, 0);
      else g.pset(x + r, y + i, 0);
  }
  g.rect(x - 4, y - 4, 9, 9, 1, true);
  g.rect(x - 3, y - 3, 7, 7, 0);
  if (!v.enemy) g.rect(x - 2, y - 2, 5, 5, 0, true);
  const [dx, dy] = dirs[v.aim]!;
  for (const s of [-1, 0, 1])
    g.line(
      x + dx * 3 + s * dy,
      y + dy * 3 + s * dx,
      x + dx * 9 + s * dy,
      y + dy * 9 + s * dx,
    );
  if (v.enemy) {
    g.line(x - 1, y - 1, x + 1, y + 1, 0);
    g.line(x - 1, y + 1, x + 1, y - 1, 0);
  } else {
    g.line(x - 1, y, x + 1, y);
    g.line(x, y - 1, x, y + 1);
  }
  if (v.reload > 8 && !v.enemy)
    g.circle(x + dx * 11, y + dy * 11, v.reload - 8, 1, true);
  if (v.warning && t % 6 < 4) {
    g.rect(x - 3, y - 17, 7, 9, 1, true);
    g.text("!", x - 2, y - 16, 0);
  }
}

const cart: Cart = {
  meta: { id: "iron-orchard", title: "Orchard", version: 1, author: "ai-raw" },
  create() {
    let level = 0,
      t = 0,
      score = 0,
      hurt = 0,
      clear = 0,
      chart = false;
    let cells: string[][] = [],
      me = tank(0, 0, false),
      bots: Tank[] = [],
      shots: Shell[] = [],
      sparks: Spark[] = [];
    function load() {
      cells = fields[level]!.rows.map((row) => [...row]);
      bots = [];
      shots = [];
      sparks = [];
      hurt = 0;
      clear = 0;
      cells.forEach((row, j) =>
        row.forEach((c, i) => {
          if (c === "E") bots.push(tank(center(i), center(j), true));
          if (c === "P") me = tank(center(i), center(j), false);
        }),
      );
    }
    const at = (x: number, y: number) => cells[tile(y)]?.[tile(x)] ?? "#";
    const solid = (x: number, y: number) => "#/\\T+".includes(at(x, y));
    function burst(p: Point, count: number) {
      for (let i = 0; i < count; i++) {
        const a = (i * 2 * Math.PI) / count,
          r = 1 + (i % 3);
        sparks.push({
          x: p.x,
          y: p.y,
          vx: Math.cos(a) * r,
          vy: Math.sin(a) * r,
          life: 5 + (i % 6),
        });
      }
    }
    function drive(v: Tank, d: number, speed: number) {
      v.dir = d;
      const [dx, dy] = dirs[d]!;
      const x = v.x + dx * speed,
        y = v.y + dy * speed;
      for (const i of [-6, 6])
        for (const j of [-6, 6])
          if ("#/\\T+~".includes(at(x + i, y + j))) return;
      if (
        [me, ...bots].some(
          (other) =>
            other !== v &&
            Math.abs(other.x - x) < 13 &&
            Math.abs(other.y - y) < 13,
        )
      )
        return;
      v.x = x;
      v.y = y;
      v.tread += speed;
    }
    function fire(api: CartAPI, v: Tank) {
      shots.push({
        x: v.x,
        y: v.y,
        dir: v.aim,
        enemy: v.enemy,
        bounced: false,
      });
      v.reload = v.enemy ? 54 - level * 6 : 12;
      api.sound({
        frequency: v.enemy ? 350 : 540,
        endFrequency: 80,
        volume: v.enemy ? 2 : 4,
        duration: 95,
        decay: 80,
      });
    }
    // Flood open lanes from the player. Enemies choose a turn only at tile centres.
    function routes() {
      const dist = cells.map((row) => row.map(() => Infinity));
      const queue = [[tile(me.x), tile(me.y)] as const];
      dist[tile(me.y)]![tile(me.x)] = 0;
      for (const [x, y] of queue)
        for (const [dx, dy] of dirs) {
          const i = x + dx,
            j = y + dy;
          if (
            dist[j]?.[i] !== Infinity ||
            "#/\\T+~".includes(at(center(i), center(j)))
          )
            continue;
          dist[j]![i] = dist[y]![x]! + 1;
          queue.push([i, j]);
        }
      return dist;
    }
    function hunt(api: CartAPI, v: Tank, dist: number[][]) {
      if (v.reload) v.reload--;
      if (v.warning) {
        if (!--v.warning) fire(api, v);
        return;
      }
      const dx = me.x - v.x,
        dy = me.y - v.y;
      if (
        Math.min(Math.abs(dx), Math.abs(dy)) <= 6 &&
        Math.max(Math.abs(dx), Math.abs(dy)) <= 65
      ) {
        const d =
          Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0;
        const [u, w] = dirs[d]!;
        let open = true;
        for (let r = 7; r < Math.max(Math.abs(dx), Math.abs(dy)); r += 4)
          if (solid(v.x + r * u, v.y + r * w)) open = false;
        if (open) {
          v.aim = d;
          if (!v.reload) v.warning = 16 - level * 2;
          return;
        }
      }
      if (v.x % 16 === 8 && v.y % 16 === 8) {
        let best = Infinity;
        dirs.forEach(([u, w], i) => {
          const cost = dist[tile(v.y) + w]?.[tile(v.x) + u] ?? Infinity;
          if (cost < best) {
            best = cost;
            v.dir = i;
          }
        });
      }
      v.aim = v.dir;
      if (t % 3 !== 0 || level === 2) drive(v, v.dir, 1);
    }
    function shell(api: CartAPI, s: Shell) {
      for (let step = 0; step < (s.enemy ? 2 : 4); step++) {
        const [dx, dy] = dirs[s.dir]!;
        const x = s.x + dx,
          y = s.y + dy,
          c = at(x, y);
        // Reflect at the actual diagonal so an off-centre shot exits offset.
        if (
          (c === "/" && (x % 16) + (y % 16) === 15) ||
          (c === "\\" && x % 16 === y % 16)
        ) {
          if (s.bounced) return false;
          s.x = x;
          s.y = y;
          s.bounced = true;
          s.dir = s.dir ^ (c === "/" ? 1 : 3);
          burst(s, 4);
          api.beep(1260, 30);
          continue;
        }
        if (c === "#") {
          burst(s, 4);
          if (s.bounced) return false;
          s.bounced = true;
          s.dir = (s.dir + 2) % 4;
          api.beep(1260, 30);
          continue;
        }
        if (c === "T" || c === "+") {
          cells[tile(y)]![tile(x)] = ".";
          burst({ x: center(tile(x)), y: center(tile(y)) }, 12);
          api.sound({ waveform: "noise", duration: 100, decay: 95, volume: 2 });
          return false;
        }
        s.x = x;
        s.y = y;
        for (const v of s.enemy ? [me] : bots) {
          if (v.hp <= 0 || Math.abs(x - v.x) > 6 || Math.abs(y - v.y) > 6)
            continue;
          if (!v.enemy && hurt) return false;
          v.hp--;
          burst(v, 18);
          api.sound({ waveform: "noise", duration: 200, decay: 190 });
          api.vibrate(v.enemy ? 35 : 85);
          if (v.enemy) {
            score += s.bounced ? 200 : 100;
            api.setScore(score);
          } else hurt = 42;
          return false;
        }
      }
      return true;
    }

    function drawMap(g: GfxAPI) {
      g.clear();
      g.text(fields[level]!.name, 3, 2);
      g.text("X" + bots.length, 109, 2);
      cells.forEach((row, j) =>
        row.forEach((c, i) => {
          const x = 11 + i * 7,
            y = 12 + j * 7;
          if (c === "#") g.rect(x, y, 7, 7, 1, true);
          if (c === "T" || c === "+") g.rect(x + 1, y + 1, 5, 5);
          if (c === "~") g.line(x, y + 3, x + 5, y + 3);
          if (c === "/") g.line(x, y + 6, x + 6, y);
          if (c === "\\") g.line(x, y, x + 6, y + 6);
        }),
      );
      for (const v of [me, ...bots]) {
        const x = 11 + Math.floor((v.x * 7) / 16),
          y = 12 + Math.floor((v.y * 7) / 16);
        if (v.enemy) {
          g.line(x - 2, y - 2, x + 2, y + 2);
          g.line(x - 2, y + 2, x + 2, y - 2);
        } else {
          g.circle(x, y, 3);
          g.pset(x, y);
        }
      }
      g.text("O YOU    X ENEMY", 15, 106);
      g.rect(0, 116, 128, 12, 1, true);
      g.text("Z OPTIONS   X BACK", 10, 118, 0);
    }
    return {
      handlesGameButton: true,
      menuPages: [
        {
          label: "HOW TO",
          draw(g) {
            g.clear();
            [
              "IRON ORCHARD",
              "D-PAD DRIVE + AIM",
              "Z FIRE   HOLD X LOCK",
              "Q FOR RADAR",
              "CUT TREES + BRICK",
              "BANK OFF STEEL",
              "DOUBLE FOR BANKS",
              "CLEAR 3 FIELDS",
            ].forEach((line, i) => g.text(line, 3, 3 + i * 14));
          },
        },
      ],
      init(api) {
        load();
        api.setScore(0);
      },
      update(api) {
        const pad = api.input;
        if (pad.gameMenu.pressed) {
          chart = !chart;
          return;
        }
        if (chart) {
          if (pad.b.pressed) chart = false;
          else if (pad.a.pressed) {
            chart = false;
            api.openGameMenu();
          }
          return;
        }
        t++;
        sparks = sparks.filter((p) => {
          p.x += p.vx;
          p.y += p.vy;
          p.vx *= 0.82;
          p.vy *= 0.82;
          return --p.life > 0;
        });
        if (clear) {
          if (--clear === 0) {
            if (!me.hp || level === fields.length - 1) api.gameOver(score);
            else {
              level++;
              load();
            }
          }
          return;
        }
        if (hurt) hurt--;
        if (me.reload) me.reload--;
        const buttons = [pad.up, pad.right, pad.down, pad.left];
        let d = buttons.findIndex((b) => b.pressed);
        if (d < 0) d = buttons.findIndex((b) => b.held);
        if (d >= 0) {
          if (!pad.b.held) me.aim = d;
          drive(me, d, 2);
        }
        if (!me.reload && (pad.a.held || pad.a.pressed)) fire(api, me);
        const dist = routes();
        for (const v of bots) hunt(api, v, dist);
        shots = shots.filter((s) => shell(api, s));
        bots = bots.filter((v) => v.hp);
        if (!me.hp || !bots.length) {
          clear = 50;
          if (me.hp) {
            score += me.hp * 25;
            api.setScore(score);
            api.play([
              [550, 80],
              [740, 80],
              [1100, 220],
            ]);
          }
        }
      },
      draw(g) {
        if (chart) {
          drawMap(g);
          return;
        }
        g.clear();
        const camX = clamp(me.x - 64, 112),
          camY = clamp(me.y - 70, 80);
        cells.forEach((row, j) =>
          row.forEach((c, i) => {
            const x = i * 16 - camX,
              y = j * 16 - camY;
            if (x > -16 && x < 128 && y > -16 && y < 128)
              terrain(g, c, x, y, t, i * 13 + j * 23);
          }),
        );
        for (const v of bots) {
          const x = v.x - camX,
            y = v.y - camY;
          vehicle(g, v, x, y, t);
          if (v.warning) {
            const [dx, dy] = dirs[v.aim]!;
            for (let i = 12; i < 65; i += 5) g.pset(x + i * dx, y + i * dy);
          }
        }
        if (me.hp && hurt % 6 < 4) vehicle(g, me, me.x - camX, me.y - camY, t);
        for (const s of shots) {
          const x = s.x - camX,
            y = s.y - camY;
          g.circle(x, y, 2, 1, true);
          if (s.enemy) g.pset(x, y, 0);
          const [u, v] = dirs[s.dir]!;
          g.line(x - 3 * u, y - 3 * v, x - 5 * u, y - 5 * v);
        }
        for (const p of sparks) {
          const x = p.x - camX,
            y = p.y - camY;
          g.rect(x - 1, y - 1, 4, 4, 0, true);
          g.rect(x, y, p.life > 3 ? 2 : 1, 2, 1, true);
        }
        g.rect(0, 0, 128, 12, 1, true);
        for (let i = 0; i < 4; i++) g.rect(3 + i * 7, 3, 5, 6, 0, i < me.hp);
        g.text("F" + (level + 1) + "  X" + bots.length, 40, 2, 0);
        g.text(String(score).padStart(4, "0"), 101, 2, 0);
        if (!t || clear) {
          const label = !t
            ? "IRON ORCHARD"
            : !me.hp
              ? "TANK LOST"
              : level === 2
                ? "ORCHARD SAFE"
                : "FIELD CLEAR";
          g.rect(5, 35, 118, 31, 0, true);
          g.rect(6, 36, 116, 29, 1, true);
          g.rect(8, 38, 112, 25);
          g.text(label, 64 - label.length * 3, 41, 0);
          const hint = !t
            ? "Z FIRE  X AIM LOCK"
            : !me.hp || level === 2
              ? "SCORE " + score
              : fields[level + 1]!.name;
          g.text(hint, 64 - hint.length * 3, 53, 0);
        }
      },
    };
  },
};
export default cart;
