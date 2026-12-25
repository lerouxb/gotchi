import type { Cart, CartAPI, GfxAPI } from "../types";

const W = 7,
  H = 12;
const offsets = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const;
function tile(g: GfxAPI, x: number, y: number, n: number) {
  g.rect(x, y, 9, 9, 1, true);
  if (n === 1) g.circle(x + 4, y + 4, 3, 0, true);
  if (n === 2)
    for (let i = -3; i <= 3; i++) {
      const w = 3 - Math.abs(i);
      g.line(x + 4 - w, y + 4 + i, x + 4 + w, y + 4 + i, 0);
    }
  if (n === 3) {
    g.rect(x + 1, y + 1, 7, 7, 0, true);
    g.rect(x + 3, y + 1, 3, 7, 1, true);
    g.rect(x + 1, y + 3, 7, 3, 1, true);
  }
  if (n === 4)
    for (let i = 1; i <= 7; i++) {
      g.pset(x + i, y + i, 0);
      g.pset(x + i, y + 8 - i, 0);
    }
}
// Each cell belongs to at most one orthogonally connected group.
export function matches(board: readonly number[]) {
  const seen = new Set<number>(),
    out: number[] = [];
  board.forEach((value, i) => {
    if (!value || seen.has(i)) return;
    const group = [i];
    seen.add(i);
    for (const p of group)
      for (const [dx, dy] of offsets) {
        const x = (p % W) + dx,
          q = p + dx + dy * W;
        if (x >= 0 && x < W && board[q] === value && !seen.has(q)) {
          group.push(q);
          seen.add(q);
        }
      }
    if (group.length >= 4) out.push(...group);
  });
  return out;
}
type Pair = [number, number];
const cart: Cart = {
  meta: { id: "cascade", title: "Cascade", author: "ai-raw", version: 1 },
  create() {
    const field = Array<number>(W * H).fill(0);
    let pair: Pair = [1, 2],
      next: Pair = [3, 4],
      x = 3,
      y = 0,
      dir = 0;
    let score = 0,
      chain = 0,
      best = 0,
      cleared = 0,
      fall = 0,
      repeat = 0,
      flash = 0,
      started = false;
    let popping: number[] = [],
      settling = false;
    const level = () => 1 + Math.floor(cleared / 16);
    function roll(api: CartAPI): Pair {
      return [1 + Math.floor(api.rand() * 4), 1 + Math.floor(api.rand() * 4)];
    }
    function points(a = x, b = y, d = dir) {
      const [dx, dy] = offsets[d]!;
      return [
        [a, b],
        [a + dx, b + dy],
      ] as const;
    }
    function fits(a: number, b: number, d = dir) {
      return points(a, b, d).every(
        ([i, j]) => i >= 0 && i < W && j >= 0 && j < H && !field[j * W + i],
      );
    }
    function lock(api: CartAPI) {
      points().forEach(([i, j], k) => (field[j * W + i] = pair[k]!));
      settling = true;
      chain = 0;
      api.beep(270, 30);
    }
    function settle(api: CartAPI) {
      if (flash) {
        if (!--flash) {
          for (const i of popping) field[i] = 0;
          cleared += popping.length;
          score += 10 * popping.length * chain * chain;
          api.setScore(score);
          popping = [];
        }
        return;
      }
      let moved = false;
      for (let i = field.length - W - 1; i >= 0; i--)
        if (field[i] && !field[i + W]) {
          field[i + W] = field[i]!;
          field[i] = 0;
          moved = true;
        }
      if (moved) return;
      popping = matches(field);
      if (popping.length) {
        flash = 9;
        chain++;
        best = Math.max(best, chain);
        api.play([
          [550 + 110 * chain, 65],
          [825 + 165 * chain, 105],
        ]);
        api.vibrate(24);
        return;
      }
      settling = false;
      x = 3;
      y = dir = fall = repeat = 0;
      pair = next;
      next = roll(api);
      if (!fits(x, y)) api.gameOver(score);
    }
    return {
      menuPages: [
        {
          label: "HOW TO",
          draw(g) {
            [
              "CASCADE",
              "JOIN 4 LIKE MARKS",
              "ACROSS OR DOWN.",
              "Z TURNS. X DROPS.",
              "DOWN FALLS FASTER.",
              "UP SWAPS THE PAIR.",
              "CHAIN CLEARS SCORE",
              "A SQUARED BONUS.",
            ].forEach((s, i) => g.text(s, 4, 4 + 14 * i));
          },
        },
        {
          label: "STATS",
          draw(g) {
            g.text("CLEARED " + cleared, 6, 16);
            g.text("BEST CHAIN " + best, 6, 36);
            g.text("SCORE " + score, 6, 56);
          },
        },
      ],
      init(api) {
        const seed = Number(api.load?.());
        const run = Number.isSafeInteger(seed) && seed > 0 ? seed : 0;
        for (let i = 0; i < run % 1024; i++) api.rand();
        api.save?.(String(run + 1));
        pair = roll(api);
        next = roll(api);
        api.setScore(0);
      },
      update(api) {
        if (settling) {
          settle(api);
          return;
        }
        const k = api.input;
        started = true;
        const dx =
          Number(k.right.held || k.right.pressed) -
          Number(k.left.held || k.left.pressed);
        if (!dx || k.left.pressed || k.right.pressed) repeat = 0;
        if (
          dx &&
          (repeat === 0 || (repeat >= 7 && repeat % 2 === 1)) &&
          fits(x + dx, y)
        )
          x += dx;
        if (dx) repeat++;
        if (k.a.pressed) {
          const d = (dir + 1) % 4;
          for (const [u, v] of [
            [0, 0],
            [-1, 0],
            [1, 0],
            [0, 1],
            [0, -1],
          ] as const)
            if (fits(x + u, y + v, d)) {
              x += u;
              y += v;
              dir = d;
              api.beep(620, 28);
              break;
            }
        }
        if (k.up.pressed) pair = [pair[1], pair[0]];
        if (k.b.pressed) {
          while (fits(x, y + 1)) y++;
          lock(api);
        } else if (
          ++fall >= Math.max(4, 26 - level() * 2) ||
          k.down.pressed ||
          (k.down.held && fall >= 2)
        ) {
          fall = 0;
          if (fits(x, y + 1)) y++;
          else lock(api);
        }
      },
      draw(g) {
        g.clear();
        g.rect(1, 1, 76, 126);
        g.rect(2, 2, 74, 124);
        for (let i = 0; i < field.length; i++) {
          const u = 5 + 10 * (i % W),
            v = 4 + 10 * Math.floor(i / W);
          if (field[i]) {
            if (popping.includes(i) && flash % 4 < 2) g.rect(u, v, 9, 9);
            else tile(g, u, v, field[i]!);
          } else g.pset(u + 4, v + 4);
        }
        if (!settling) {
          let drop = y;
          while (fits(x, drop + 1)) drop++;
          for (const [i, j] of points(x, drop))
            g.rect(6 + i * 10, 5 + j * 10, 7, 7);
          points().forEach(([i, j], k) =>
            tile(g, 5 + i * 10, 4 + j * 10, pair[k]!),
          );
        }
        g.rect(80, 1, 48, 13, 1, true);
        g.text("CASCADE", 83, 4, 0);
        g.text("NEXT", 92, 19);
        tile(g, 93, 30, next[0]);
        tile(g, 105, 30, next[1]);
        g.text("SCORE", 89, 46);
        g.text(String(score).padStart(6, "0"), 86, 57);
        g.text("LV " + level(), 90, 72);
        if (chain) {
          g.text("CHAIN", 89, 88);
          g.text("X" + chain, 92, 101, 1, 2);
        } else {
          g.pet(91, 86, 2);
          g.text("4 TO", 92, 108);
          g.text("CLEAR", 89, 118);
        }
        if (!started) {
          g.rect(5, 36, 69, 55, 0, true);
          g.rect(5, 36, 69, 55);
          ["MATCH FOUR", "Z TURN", "X DROP", "UP SWAP"].forEach((s, i) =>
            g.text(s, 10, 42 + 12 * i),
          );
        }
      },
    };
  },
};
export default cart;
