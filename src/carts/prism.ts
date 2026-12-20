import type { Cart, GfxAPI } from "../types";

// Tile numbers run left to right, eight per row. Bit i sets the slope of mirror i.
const boards = [
  { mirrors: [28, 12], gems: [15], start: 2, par: 1, linked: false },
  {
    mirrors: [28, 20, 23, 54],
    gems: [55, 31],
    start: 15,
    par: 2,
    linked: false,
  },
  {
    mirrors: [26, 10, 36, 31, 13, 45],
    gems: [40, 11, 25],
    start: 7,
    par: 3,
    linked: false,
  },
  {
    mirrors: [26, 52, 28, 13, 10, 29],
    gems: [31, 30],
    start: 25,
    par: 3,
    linked: true,
  },
  {
    mirrors: [27, 51, 38, 41, 54, 9, 6, 46],
    gems: [8, 25, 33],
    start: 17,
    par: 4,
    linked: true,
  },
  {
    mirrors: [26, 4, 17, 44, 5, 18, 46, 1, 48, 38],
    gems: [54, 36, 12],
    start: 596,
    par: 5,
    linked: true,
  },
  {
    mirrors: [25, 29, 14, 54, 20, 2, 38, 53, 49, 35, 30, 44],
    gems: [43, 37, 50, 45],
    start: 689,
    par: 6,
    linked: true,
  },
  {
    mirrors: [28, 41, 21, 9, 15, 49, 34, 53, 22, 45, 12, 23, 46, 13],
    gems: [55, 26, 37, 44],
    start: 8285,
    par: 7,
    linked: true,
  },
];
const px = (p: number) => 15 + (p % 8) * 14,
  py = (p: number) => 21 + Math.floor(p / 8) * 14;
const adjacent = (a: number, b: number) =>
  Math.abs((a % 8) - (b % 8)) +
    Math.abs(Math.floor(a / 8) - Math.floor(b / 8)) ===
  1;
function trace(board: (typeof boards)[number], bits: number) {
  const path: number[] = [];
  let p = 24,
    d = 1;
  while (p >= 0 && p < 56) {
    path.push(p);
    const i = board.mirrors.indexOf(p);
    if (i !== -1) {
      const sign = bits & (1 << i) ? 1 : -1;
      d = sign * (Math.abs(d) === 1 ? d * 8 : d / 8);
    }
    if ((d === 1 && p % 8 === 7) || (d === -1 && p % 8 === 0)) break;
    p += d;
  }
  return { tiles: path, exit: d };
}
function crystal(g: GfxAPI, x: number, y: number, lit: boolean) {
  for (let dy = -6; dy <= 6; dy++) {
    const w = Math.round((6 - Math.abs(dy)) * 0.8);
    g.line(x - w, y + dy, x + w, y + dy, lit ? 0 : 1);
    g.pset(x - w, y + dy, 0);
    g.pset(x + w, y + dy, 0);
  }
  if (lit) g.line(x - 2, y, x, y - 3);
}
const cart: Cart = {
  meta: { id: "prism", title: "Prism", author: "ai-steered", version: 1 },
  create() {
    let level = 0,
      board = boards[0]!,
      bits = board.start,
      pos = 12,
      t = 0,
      score = 0,
      clear = 0,
      delay = 0,
      notice = true;
    let path = trace(board, bits);
    const history: { bits: number; pos: number }[] = [];
    const affected = (p: number) =>
      p === pos || (board.linked && adjacent(pos, p));
    return {
      menuPages: [
        {
          label: "HOW TO",
          draw(g) {
            g.text("LIGHT ALL", 10, 6, 1, 2);
            g.text("ROUTE ONE BEAM", 5, 30);
            g.text("THROUGH EVERY GEM.", 5, 43);
            g.text("A TURN", 5, 60, 1, 2);
            g.text("B UNDO", 5, 79, 1, 2);
            g.text("NO TIME LIMIT", 5, 101);
          },
        },
        {
          label: "LINKS",
          draw(g) {
            g.text("BOARD 4+", 9, 5, 1, 2);
            g.text("ADJACENT MIRRORS", 4, 32);
            g.text("TURN TOGETHER.", 4, 46);
            g.text("LOOK FOR THE DOTS.", 4, 60);
            g.text("DIAGONALS DO NOT", 4, 78);
            g.text("COUNT.", 4, 91);
          },
        },
      ],
      init(api) {
        api.setScore(0);
      },
      update(api) {
        t++;
        const { up, down, left, right, a, b } = api.input;
        if (notice) {
          if (a.pressed) notice = false;
          return;
        }
        if (clear) {
          if (!a.pressed) return;
          if (level === boards.length - 1) {
            api.gameOver(score);
            return;
          }
          board = boards[++level]!;
          pos = board.mirrors[0]!;
          bits = board.start;
          clear = 0;
          history.length = 0;
          path = trace(board, bits);
          notice = level === 3;
          return;
        }
        if (b.pressed) {
          const prior = history.pop();
          if (prior) {
            bits = prior.bits;
            pos = prior.pos;
            api.beep(310, 55);
          }
        } else if (a.pressed) {
          if (!board.mirrors.includes(pos)) {
            api.beep(115, 45);
            return;
          }
          history.push({ bits, pos });
          board.mirrors.forEach((m, i) => {
            if (affected(m)) bits ^= 1 << i;
          });
          api.beep(660, 65);
        } else {
          if ([up, down, left, right].some((k) => k.pressed)) delay = 0;
          if (delay) {
            delay--;
            return;
          }
          const x = pos % 8,
            y = Math.floor(pos / 8);
          const dx =
            Number(right.pressed || right.held) -
            Number(left.pressed || left.held);
          const dy =
            Number(down.pressed || down.held) - Number(up.pressed || up.held);
          if (dx || dy) {
            pos = ((x + dx + 8) % 8) + 8 * ((y + dy + 7) % 7);
            delay = 5;
          }
          return;
        }
        path = trace(board, bits);
        if (board.gems.every((p) => path.tiles.includes(p))) {
          clear = Math.max(50, 300 - 20 * (history.length - board.par));
          score += clear;
          api.setScore(score);
          api.play([
            [523, 80],
            [659, 80],
            [784, 80],
            [1046, 240],
          ]);
          api.vibrate(45);
        }
      },
      draw(g) {
        g.clear(1);
        if (notice) {
          g.text(level ? "LINKED" : "PRISM", level ? 29 : 35, 6, 0, 2);
          if (!level) {
            for (let i = 0; i < 5; i++) {
              const y = 43 + Math.round(6 * Math.sin(t / 9 + i));
              crystal(g, 20 + i * 22, y, true);
            }
            g.text("LIGHT EVERY GEM", 19, 66, 0);
            g.text("A TURN    B UNDO", 16, 83, 0);
          } else {
            g.text("TURN A MIRROR AND", 9, 36, 0);
            g.text("ITS NEIGHBOURS", 9, 50, 0);
            g.text("TURN TOO.", 9, 64, 0);
            g.text("DOTS SHOW THE LINK", 9, 85, 0);
          }
          g.text("A START", 23, 105, 0, 2);
          return;
        }
        g.text(level + 1 + "/8", 4, 3, 0);
        g.text("PAR " + board.par, 40, 3, 0);
        g.text("TURN " + history.length, 79, 3, 0);
        for (let i = 0; i < 56; i++) g.pset(px(i), py(i), 0);
        for (let i = 0; i < 5; i++) g.line(5 - i, 63 - i, 5 - i, 63 + i, 0);
        g.line(5, 63, 15, 63, 0);
        const end = path.tiles[path.tiles.length - 1]!;
        g.line(
          px(end),
          py(end),
          px(end) + (path.exit % 8) * 14,
          py(end) + Math.trunc(path.exit / 8) * 7,
          0,
        );
        path.tiles.forEach((p, i) => {
          if (i === 0) return;
          const last = path.tiles[i - 1]!;
          g.line(px(last), py(last), px(p), py(p), 0);
          const k = (t % 12) / 12;
          g.circle(
            px(last) + (px(p) - px(last)) * k,
            py(last) + (py(p) - py(last)) * k,
            1,
            0,
            true,
          );
        });
        board.mirrors.forEach((m, i) => {
          const x = px(m),
            y = py(m),
            s = bits & (1 << i) ? 1 : -1;
          for (let j = -1; j <= 1; j++)
            g.line(x - 4, y - s * 4 + j, x + 4, y + s * 4 + j, 0);
          if (
            board.linked &&
            board.mirrors.includes(pos) &&
            m !== pos &&
            affected(m)
          )
            g.circle(x + 4, y - 4 * s, 1, 0, true);
        });
        for (const p of board.gems)
          crystal(g, px(p), py(p), path.tiles.includes(p));
        if (!clear) {
          g.rect(px(pos) - 6, py(pos) - 6, 13, 13, 0);
          if (t % 24 < 14) g.rect(px(pos) - 7, py(pos) - 7, 15, 15, 0);
          g.text(
            board.linked ? "LINKED A FLIP B UNDO" : "A FLIP   B UNDO",
            board.linked ? 4 : 18,
            118,
            0,
          );
        } else {
          g.rect(0, 113, 128, 15, 0, true);
          g.text(
            "+" + clear + "   A " + (level === 7 ? "FINISH" : "NEXT"),
            12,
            117,
          );
        }
      },
    };
  },
};
export default cart;
