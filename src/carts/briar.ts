import type { Cart, GfxAPI, Bit } from "../types";

// One tile is 16 pixels. Positions refer to ground contacts, not sprite centres.
const valley = [
  "###########################",
  "###...####...~~~...###...##",
  "##.*...##....~~~....##.*..#",
  "#.....##..o..~~~..o.##....#",
  "###bb###.##..~~~....###bb##",
  "##.......##..~~~.s...##...#",
  "#..s..o......===..........#",
  "#......##....~~~..##..s...#",
  "####..####..~~~~~..##..####",
  "###b..b##..~~###~~..b..b###",
  "##......#..##H..##..#....##",
  "#..o.s.....#.....#.....o..#",
  "#...###......@......###...#",
  "##..###..o.......o..###..##",
  "##...b....##...##....b...##",
  "###.....####.s.####.....###",
  "#...~~~~~~~~...~~~~~~~~...#",
  "#...===.s...........===...#",
  "#..o.~~~~~~~...~~~~~~~.o..#",
  "##......##..bbb..##......##",
  "###.s.......b*b.......s.###",
  "####...###..bbb..###...####",
  "###########################",
];
type Point = { x: number; y: number };
const center = (i: number) => 16 * i + 8;
const tile = (n: number) => Math.floor(n / 16);
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
function locate(mark: string) {
  const points: Point[] = [];
  valley.forEach((row, j) =>
    [...row].forEach((c, i) => {
      if (c === mark) points.push({ x: center(i), y: center(j) });
    }),
  );
  return points;
}
const home = locate("H")[0]!,
  start = locate("@")[0]!;
const clamp = (v: number, limit: number) => Math.max(0, Math.min(v, limit));

function stamp(g: GfxAPI, x: number, y: number, rows: string[], flip = 1) {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++)
      if (row[i] !== ".") g.pset(x + i * flip, y + j, row[i] === "#" ? 1 : 0);
  });
}
const pine = [
  ".......##.......",
  "......#--#......",
  ".....#----#.....",
  "....#---#--#....",
  "...#--#--###....",
  "..#----##--##...",
  "..###------###..",
  "...#---#-####...",
  "..#--##----###..",
  ".#-------#--###.",
  ".###--#----####.",
  "..#-##---##-##..",
  ".#-----#---####.",
  "#--#----####-###",
  "###--###########",
  "..####-##-####..",
  "......#-##......",
  "....###-####....",
];
const rock = [
  "....#######...",
  "..##-------#..",
  ".#------##--#.",
  "#-----##--#-#.",
  "#----#--#--###",
  "#---#-#--#####",
  ".############.",
];
const briar = [
  "..#....#...#..",
  ".###..###.###.",
  "##--##--##--##",
  ".#---##----##.",
  "..##--#--###..",
  "###-##-##--###",
  ".##---#---###.",
  "..###-#-###...",
  "..##########..",
];
const bell = [
  ".......##.......",
  "......#--#......",
  "....###--###....",
  "..##---##---##..",
  "##---##--##---##",
  "################",
  ".#-#..####..#-#.",
  ".###.#----#.###.",
  ".#-#.#-#--#.#-#.",
  ".#-#.#-#--#.#-#.",
  ".####------####.",
  ".#-##########-#.",
  ".#-#...##...#-#.",
  ".###........###.",
  "##-##......##-##",
  "################",
];
function shadow(g: GfxAPI, x: number, y: number, w: number) {
  for (let i = -w; i <= w; i += 2) {
    g.pset(x + i, y);
    if (Math.abs(i) < w) g.pset(x + i + 1, y + 1);
  }
}
function star(g: GfxAPI, x: number, y: number, r: number, color: Bit = 1) {
  g.line(x - r, y, x + r, y, color);
  g.line(x, y - r, x, y + r, color);
}
function ground(
  g: GfxAPI,
  c: string,
  x: number,
  y: number,
  seed: number,
  t: number,
) {
  if (c === "~") {
    g.rect(x, y, 16, 16, 1, true);
    for (let i = 0; i < 3; i++) {
      const u = x + ((seed + 9 * i + Math.floor(t / 6)) % 11),
        v = y + 2 + 5 * i;
      g.line(u, v, u + 3, v, 0);
      g.pset(u + 4, v - 1, 0);
    }
  } else if (c === "=") {
    for (let i = 0; i < 16; i += 4) {
      g.rect(x + i, y, 5, 16);
      g.pset(x + i + 2, y + 2);
      g.pset(x + i + 2, y + 13);
    }
  } else if (seed % 5 === 0) {
    const u = x + 4 + (seed % 9),
      v = y + 4 + (seed % 7);
    star(g, u, v, 2);
    g.pset(u, v, 0);
    g.line(u, v + 3, u + 2, v + 5);
    g.pset(u - 1, v + 4);
  } else if (seed % 3 === 0) {
    const u = x + 3 + (seed % 8),
      v = y + 3 + (seed % 9);
    g.line(u, v, u + 1, v + 2);
    g.line(u + 3, v + 2, u + 4, v - 1);
    g.pset(u + 6, v + 1);
  } else {
    g.pset(x + (seed % 15), y + (seed % 13));
    g.pset(x + 1 + (seed % 15), y + (seed % 13));
  }
}

const face = [
  "..#########..",
  ".#---------#.",
  "#-----------#",
  "#-----------#",
  "#-----------#",
  "#-----------#",
  ".##-------##.",
  "...#######...",
];
const profile = [
  "..#######....",
  ".#-------#...",
  "#---------#..",
  "#----------#.",
  "#----------##",
  "#-----------#",
  ".##-------##.",
  "...#######...",
];
// Eight poses from contact through passing and lift to opposite contact.
// The scarf and ears lag the feet by one phase.
function hero(
  g: GfxAPI,
  x: number,
  y: number,
  dx: number,
  dy: number,
  phase: number,
  running: boolean,
  t: number,
  swing: number,
) {
  const moving = phase >= 0,
    k = moving ? phase : 0,
    side = dx !== 0,
    dir = dx || 1;
  const step = moving ? [0, 1, 2, 1, 0, -1, -2, -1][k]! : 0;
  const rise = moving ? [0, 1, 1, 0, 0, 1, 1, 0][k]! * (running ? 2 : 1) : 0;
  const flutter = moving
    ? [0, 0, 1, 2, 1, 0, -1, -1][k]!
    : Math.floor(t / 22) % 2;
  const lean = side && running ? dir * 2 : 0;
  const body = y - 8 - rise,
    head = body - 8 + (moving ? 0 : Math.floor(t / 36) % 2);
  const hx = x + lean + (side ? dir : 0);
  // A pale rim keeps the silhouette readable against dark foliage.
  g.rect(hx - 7, head, 15, 8, 0, true);
  g.rect(hx - 5, head - 1, 11, 10, 0, true);
  g.rect(x - 5, body, 11, 6, 0, true);
  shadow(g, x, y + 1, 6);
  // Streamer, with a bright stitched edge.
  const trail = running ? 13 : moving ? 9 : 6;
  for (let i = trail; i >= 0; i--) {
    const u = x - dir * (3 + i),
      v =
        body +
        Math.round(
          (i / trail) * (running ? -2 : 3) +
            Math.sin(i * 0.48 - t * 0.38) * (moving ? 1.4 : 0.4),
        );
    g.rect(u, v - 1, 2, 4, 1, true);
    g.pset(u, v, 0);
  }
  for (const s of [-1, 1]) {
    const foot =
      x + (side ? s * (moving ? step * (running ? 3 : 2) : 2) : s * 2);
    const lift = moving
      ? s === (k < 4 ? 1 : -1)
        ? [0, 2, 3, 2][k % 4]!
        : 0
      : 0;
    const floor = y - lift - (running ? rise : 0);
    g.line(x + s, body + 3, foot, floor - 1);
    g.rect(foot - 1, floor - 2, 3, 3, 1, true);
    g.pset(foot + (side ? dir : 0), floor - 1, 0);
  }
  g.rect(x - 4, body, 9, 5, 1, true);
  g.line(x - 3, body + 1, x + 3, body + 1, 0);
  for (const s of [-1, 1]) {
    const hand = x + (side ? -s * step * 2 : s * 5),
      v = body + 3 + (side ? -Math.max(0, -s * step * dir) : s * step);
    g.rect(hand - 1, v - 1, 3, 3, 1, true);
    g.pset(hand, v, 0);
  }
  if (dy < 0 || side) {
    const tx = x - (side ? 5 * dir : 0),
      ty = body + 4;
    if (g.petKind === "BUNNY") {
      g.circle(tx, ty, 2, 1, true);
      g.circle(tx, ty, 1, 0, true);
    } else {
      const end = tx - dir * (g.petKind === "CAT" ? 4 : 2);
      g.line(tx, ty, end, ty - 1);
      g.line(end, ty - 1, end, ty - 3 - flutter);
      g.pset(end + dir, ty - 3 - flutter);
    }
  }
  stamp(g, hx - 6 * dir, head, side ? profile : face, dir);
  for (const s of [-1, 1]) {
    const u = hx + s * (side ? 2 : 4) - (side ? dir * 2 : 0);
    if (g.petKind === "BUNNY") {
      const bend = (running ? 3 : 1) + flutter;
      for (let i = 0; i < 6; i++) {
        const a = u - Math.round((i * bend) / 5) * dir;
        g.rect(a - 1, head - i, 3, 2, 1, true);
        if (i < 5) g.pset(a, head - i, 0);
      }
    } else if (g.petKind === "DOG") {
      if (!side || s === -dir)
        stamp(g, u - 2, head - 1 - flutter, [
          ".###.",
          "#####",
          "##-##",
          "##-##",
          "#####",
          ".###.",
        ]);
    } else {
      stamp(
        g,
        u - 2 * s,
        head - 2 + (flutter === 2 ? 1 : 0),
        ["...##", "..#-#", ".#--#", "#---#"],
        s,
      );
    }
  }
  if (dy >= 0) {
    const blink = t % 115 >= 111;
    for (const s of side ? [1] : [-1, 1])
      g.rect(hx + 3 * s * dir, head + 3, 1, blink ? 1 : 2, 1, true);
    g.pset(hx + (side ? 6 * dir : 0), head + 5);
  } else g.line(hx - 3, head + 6, hx + 3, head + 6);
  if (swing > 0) {
    const angle = Math.atan2(dy, dx) + (5 - swing) * 0.31;
    const blade = (r: number, a = angle) =>
      [
        x + Math.round(Math.cos(a) * r),
        body + Math.round(Math.sin(a) * r),
      ] as const;
    for (let j = 1; j <= 6; j++) g.pset(...blade(21, angle - j * 0.13));
    const [u, v] = blade(5),
      [a, b] = blade(22);
    for (const d of [-1, 1]) {
      g.line(u + d, v, a + d, b);
      g.line(u, v + d, a, b + d);
    }
    g.line(u, v, a, b, 0);
    g.line(...blade(9, angle - 0.34), ...blade(9, angle + 0.34));
    star(g, a, b, 2);
  }
}

const cart: Cart = {
  meta: { id: "briar", title: "BRIAR VALE", version: 1, author: "ai-steered" },
  create() {
    const world = valley.map((row) => [...row]);
    const at = (i: number, j: number) => world[j]?.[i] ?? "#";
    const player = { ...start };
    let bugs = locate("*"),
      foes = locate("s").map((p, i) => ({
        ...p,
        origin: p.x,
        offset: i * 17,
        hop: 0,
      }));
    let t = 0,
      dx = 0,
      dy = 1,
      stride = 0,
      moving = false,
      running = false,
      swing = 0,
      hurt = 0,
      hp = 3,
      score = 0,
      win = 0,
      notice = 0;
    let motes: {
      x: number;
      y: number;
      vx: number;
      vy: number;
      life: number;
    }[] = [];
    function burst(p: Point, count: number) {
      for (let i = 0; i < count; i++) {
        const a = (i * 2 * Math.PI) / count;
        motes.push({
          x: p.x,
          y: p.y - 4,
          vx: Math.cos(a) * 1.6,
          vy: Math.sin(a) - 1,
          life: 10,
        });
      }
    }
    function hit(p: Point) {
      const x = p.x - player.x,
        y = p.y - player.y;
      return x * dx + y * dy >= 0 && Math.hypot(x, y) <= 24;
    }
    function free(x: number, y: number) {
      for (const u of [x - 4, x + 4])
        for (const v of [y - 3, y + 3])
          if ("#~obH".includes(at(tile(u), tile(v)))) return false;
      return true;
    }
    function map(g: GfxAPI) {
      g.clear();
      g.text("BRIAR VALE", 34, 3);
      world.forEach((row, j) =>
        row.forEach((c, i) => {
          const x = 10 + i * 4,
            y = 14 + j * 4;
          if ("#~o".includes(c)) g.rect(x, y, 4, 4, 1, true);
          if (c === "~") g.pset(x + 1, y + 1, 0);
          if (c === "b") g.rect(x + 1, y + 1, 2, 2);
        }),
      );
      const pin = (p: Point) =>
        [10 + Math.round(p.x / 4), 14 + Math.round(p.y / 4)] as const;
      for (const bug of bugs) star(g, ...pin(bug), 3);
      g.rect(10 + tile(home.x) * 4, 14 + tile(home.y) * 4, 5, 5);
      g.circle(...pin(player), 3);
      g.pset(...pin(player));
    }
    function banner(g: GfxAPI, a: string, b: string) {
      g.rect(2, 98, 124, 29, 0, true);
      g.rect(3, 99, 122, 27, 1, true);
      g.rect(5, 101, 118, 23);
      g.text(a, Math.round(65 - a.length * 3), 104, 0);
      g.text(b, Math.round(65 - b.length * 3), 115, 0);
    }
    return {
      menuPages: [
        { label: "MAP", draw: map },
        {
          label: "QUEST",
          draw(g) {
            g.clear();
            [
              "BRIAR VALE",
              "* FIND 3 FIREFLIES",
              "O YOU    BOX BELL",
              "RETURN TO THE BELL",
              "A CUT VINES + FOES",
              "B HOLD TO RUN",
            ].forEach((line, i) => g.text(line, 7, 5 + i * 18));
          },
        },
      ],
      init(api) {
        api.setScore(0);
      },
      update(api, dt) {
        t++;
        if (win) {
          if (++win === 90) api.gameOver(score);
          return;
        }
        const input = api.input;
        const active = (key: keyof typeof input) =>
          Number(input[key].held || input[key].pressed);
        const ax = active("right") - active("left"),
          ay = active("down") - active("up");
        if (hurt) hurt--;
        if (notice) notice--;
        if (swing) swing--;
        if (!swing && (ax || ay)) {
          dx = ax;
          dy = ax ? 0 : ay;
        }
        if (input.a.pressed && !swing) {
          swing = 9;
          api.sound({ waveform: "noise", duration: 95, decay: 90, volume: 2 });
        }
        motes = motes.filter((m) => {
          m.x += m.vx;
          m.y += m.vy;
          m.vy += 0.17;
          return --m.life > 0;
        });
        if (swing >= 3 && swing <= 7) {
          for (let j = tile(player.y) - 2; j <= tile(player.y) + 2; j++)
            for (let i = tile(player.x) - 2; i <= tile(player.x) + 2; i++) {
              const p = { x: center(i), y: center(j) };
              if (at(i, j) === "b" && hit(p)) {
                world[j]![i] = ".";
                burst(p, 7);
              }
            }
          foes = foes.filter((f) => {
            if (!hit(f)) return true;
            burst(f, 10);
            score += 10;
            api.setScore(score);
            api.beep(340, 55);
            return false;
          });
        }
        const before = { ...player };
        running = input.b.held && !swing;
        const speed =
          ((swing ? 24 : running ? 84 : 48) * dt) / (Math.hypot(ax, ay) || 1);
        if (free(player.x + speed * ax, player.y)) player.x += speed * ax;
        if (free(player.x, player.y + speed * ay)) player.y += speed * ay;
        const travel = distance(player, before);
        moving = travel > 0;
        running = running && moving;
        if (moving) {
          const old = stride;
          stride += travel / (running ? 24 : 18);
          if (running && Math.floor(old * 2) !== Math.floor(stride * 2)) {
            motes.push({
              x: player.x - ax * 4,
              y: player.y,
              vx: -ax * 0.6,
              vy: -0.45,
              life: 7,
            });
          }
        } else stride = 0;
        for (const f of foes) {
          const beat = (t + f.offset) % 72;
          const progress = clamp((beat % 36) / 21, 1);
          f.hop = Math.round(7 * Math.sin(Math.PI * progress));
          const target =
            f.origin + 12 * (beat < 36 ? 1 : -1) * (2 * progress - 1);
          if (free(target, f.y)) f.x = target;
          if (!hurt && distance(player, f) < 11) {
            hurt = 48;
            hp--;
            api.vibrate(45);
            api.sound({ frequency: 270, endFrequency: 80, duration: 160 });
            for (let i = 0; i < 10; i++) {
              const d = distance(player, f) || 1;
              const x = player.x + (player.x - f.x) / d,
                y = player.y + (player.y - f.y) / d;
              if (free(x, y)) {
                player.x = x;
                player.y = y;
              }
            }
            if (!hp) {
              api.gameOver(score);
              return;
            }
          }
        }
        bugs = bugs.filter((p) => {
          if (distance(p, player) > 11) return true;
          score += 100;
          api.setScore(score);
          burst(p, 12);
          api.play([
            [880, 70],
            [1320, 100],
            [1760, 140],
          ]);
          notice = 55;
          return false;
        });
        if (!bugs.length && distance(player, home) < 18) {
          win = 1;
          score += hp * 50;
          api.setScore(score);
          api.play([
            [660, 120],
            [880, 120],
            [990, 120],
            [1320, 360],
          ]);
        }
      },
      draw(g) {
        g.clear();
        const camX = clamp(
          Math.round(player.x) - 64,
          valley[0]!.length * 16 - 128,
        );
        const camY =
          clamp(Math.round(player.y) - 60, valley.length * 16 - 116) - 12;
        const pos = (p: Point) =>
          [Math.round(p.x) - camX, Math.round(p.y) - camY] as const;
        for (let j = tile(camY); j <= tile(camY + 127); j++)
          for (let i = tile(camX); i <= tile(camX + 127); i++) {
            const c = at(i, j),
              x = i * 16 - camX,
              y = j * 16 - camY;
            ground(g, c, x, y, (i * 71 + j * 43 + i * j * 17) % 137, t);
          }
        for (let j = tile(camY); j <= tile(camY + 132); j++)
          for (let i = tile(camX); i <= tile(camX + 127); i++) {
            const c = at(i, j),
              x = i * 16 - camX,
              y = j * 16 - camY;
            if (c === "#") stamp(g, x, y - 3, pine);
            if (c === "o") stamp(g, x + 1, y + 4, rock);
            if (c === "b") stamp(g, x + 1, y + 4, briar);
            if (c === "H") stamp(g, x, y - 2, bell);
          }
        for (const f of foes) {
          const [x, y] = pos(f),
            v = y - f.hop;
          shadow(g, x, y, 6);
          const squash = f.hop === 0 ? 2 : 0;
          for (let i = -5 - squash; i <= 5 + squash; i++) {
            const h = Math.round(
              (8 - squash) * Math.sqrt(1 - (i / (6 + squash)) ** 2),
            );
            g.line(x + i, v - h, x + i, v);
          }
          g.line(x - 2, v - 4 + squash, x - 2, v - 2 + squash, 0);
          g.line(x + 2, v - 4 + squash, x + 2, v - 2 + squash, 0);
          g.pset(x - 3, v - 6 + squash, 0);
        }
        for (const p of bugs) {
          const [x, y] = pos(p),
            v = y - 5 + Math.round(2 * Math.sin(t * 0.17));
          shadow(g, x, y, 4);
          g.circle(x, v, 4, 1, true);
          star(g, x, v, 2, 0);
          for (const d of [-1, 1])
            g.circle(x + d * 5, v - (t % 8 < 4 ? 4 : 1), 2);
          star(g, x + 6, v + 5, 1);
        }
        for (const m of motes) g.rect(...pos(m), m.life > 5 ? 2 : 1, 1);
        const [x, y] = pos(player);
        if (!hurt || hurt % 6 < 4)
          hero(
            g,
            x,
            y,
            dx,
            dy,
            moving ? Math.floor(stride * 8) % 8 : -1,
            running,
            t,
            swing,
          );
        if (win) {
          for (let i = 0; i < 3; i++) {
            const a = (i * 2 * Math.PI) / 3 + win * 0.08;
            star(
              g,
              x + Math.round(22 * Math.cos(a)),
              y - 12 + Math.round(18 * Math.sin(a)),
              3,
            );
          }
        }
        g.rect(0, 0, 128, 12, 1, true);
        for (let i = 0; i < hp; i++)
          stamp(g, 4 + 10 * i, 3, [
            ".--.--.",
            "-------",
            "-------",
            ".-----.",
            "..---..",
            "...-...",
          ]);
        g.text(
          !bugs.length ? "TO BELL!" : notice ? "FOUND ONE!" : "BRIAR VALE",
          37,
          2,
          0,
        );
        g.text(3 - bugs.length + "/3", 108, 2, 0);
        if (!t) banner(g, "FIND 3 FIREFLIES", "A SLASH   B RUN");
        else if (win) banner(g, "THE BELL SINGS!", "VALE RESTORED");
      },
    };
  },
};
export default cart;
