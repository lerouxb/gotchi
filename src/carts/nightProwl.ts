import type { Cart, CartAPI, GfxAPI } from "../types";

const start = 72,
  gate = 8;
const dirs = [-9, 1, 9, -1];
function step(p: number, d: number) {
  const q = p + d;
  return q < 0 || q >= 81 || Math.abs((q % 9) - (p % 9)) > 1 ? -1 : q;
}

type Yard = {
  tiles: string[];
  guards: { pos: number; facing: number }[];
};

export function beams(yard: Yard, turn: number) {
  const lit = new Set<number>();
  for (const { pos, facing } of yard.guards) {
    const d = dirs[(facing + turn) % 4]!;
    for (let p = step(pos, d); p >= 0; p = step(p, d)) {
      if ("#GZ%E".includes(yard.tiles[p]!)) break;
      lit.add(p);
    }
  }
  return lit;
}

export function generateYard(rand: () => number, level: number, day = 0): Yard {
  // The host resets its seed on retry, so vary every placement by UTC day.
  const pick = (n: number) => (Math.floor(rand() * n) + day) % n;
  const tiles = Array<string>(81).fill(".");
  const yard: Yard = { tiles, guards: [] };
  const route = [start];
  for (let half = 0; half < 2; half++) {
    const moves = [-9, -9, -9, -9, 1, 1, 1, 1];
    while (moves.length) {
      const i = pick(moves.length);
      route.push(route.at(-1)! + moves.splice(i, 1)[0]!);
    }
  }
  tiles[40] = "K";
  tiles[gate] = "E";
  const free = tiles.map((_, p) => p).filter((p) => !route.includes(p));
  function place(tile: string) {
    const p = free.splice(pick(free.length), 1)[0]!;
    tiles[p] = tile;
    return p;
  }
  for (let i = 0; i < 12; i++) place("#");
  for (let i = 0; i < 4; i++) place("%");
  for (let i = 0; i < level; i++) {
    const dog = place("Z");
    for (const d of dirs) {
      const p = step(dog, d);
      const index = free.indexOf(p);
      if (index >= 0) {
        free.splice(index, 1);
        tiles[p] = "!";
      }
    }
  }
  // Keep a walkable route even without a power. X can wait out a beam.
  for (let i = 0; i < level + 1; i++) {
    const pos = place("G");
    yard.guards.push({ pos, facing: pick(4) });
    const cycle = dirs.map((_, t) => beams(yard, t));
    let turn = 0;
    for (const p of route.slice(1)) {
      while (turn < 30 && cycle[turn % 4]!.has(p)) turn++;
      turn++;
    }
    if (turn > 30) {
      yard.guards.pop();
      tiles[pos] = ".";
    }
  }
  // Put loot one step off the route so walls cannot seal it away.
  const loot = free.filter((p) =>
    dirs.some((d) => route.includes(step(p, d)) && step(p, d) !== gate),
  );
  for (let i = 0; i < 3 && loot.length; i++) {
    const p = loot.splice(pick(loot.length), 1)[0]!;
    tiles[p] = "*";
  }
  return yard;
}

function key(g: GfxAPI, x: number, y: number) {
  g.circle(x + 3, y + 4, 3);
  g.rect(x + 5, y + 4, 7, 2, 1, true);
  g.line(x + 8, y + 6, x + 8, y + 8);
  g.line(x + 11, y + 6, x + 11, y + 8);
}

const cart: Cart = {
  meta: {
    id: "nightprowl",
    title: "Night Prowl",
    author: "ai-raw",
    version: 1,
  },
  create() {
    let yard: Yard,
      lit: Set<number>,
      day = 0,
      level = 1,
      pos = start,
      turn = 0,
      score = 0;
    let phase: "title" | "hunt" | "pick" = "hunt",
      hasKey = false,
      quiet = false,
      power = 0; // 0 ready, positive steps remaining, -1 spent.
    let result = "";
    function enter(api: CartAPI) {
      if (level === 1) day = api.utcDay ?? 0;
      yard = generateYard(() => api.rand(), level, day);
      pos = start;
      turn = 0;
      hasKey = false;
      power = 0;
      lit = beams(yard, turn);
      phase = "hunt";
    }
    function finish(api: CartAPI, reason: string) {
      result = reason;
      api.vibrate(reason === "HOME!" ? 40 : 150);
      api.beep(reason === "HOME!" ? 980 : 110, 190);
      api.gameOver(score);
    }
    return {
      menuPages: [
        {
          label: "HOW TO",
          draw(g) {
            g.text("HOW TO", 4, 3, 1, 2);
            [
              "3 YARDS TO GET HOME",
              "TAKE KEY TO DOOR",
              "STARS ARE EXTRA",
              "30 TURNS PER YARD",
              "STRIPES GET YOU!",
              "X HIDE FOR A TURN",
              "GUARDS TURN RIGHT",
              "BUSHES STOP LIGHT",
            ].forEach((s, i) => g.text(s, 4, 24 + i * 11));
          },
        },
        {
          label: "TRICKS",
          draw(g) {
            g.text("Z TRICK", 4, 3, 1, 2);
            [
              "ONCE PER YARD",
              "SHADE: 3 SAFE STEPS",
              "THROUGH LIGHT",
              "PAWS: 8 QUIET STEPS",
              "OVER ! FLOORBOARDS",
              "OTHERWISE ! WAKES",
              "THE DOG. RUN OVER!",
              "X WAIT COSTS A TURN",
            ].forEach((s, i) => g.text(s, 4, 24 + i * 11));
          },
        },
      ],
      init(api, showTitle) {
        if (showTitle) phase = "title";
        else enter(api);
      },
      update(api) {
        const { a, b, left, right, up, down } = api.input;
        if (phase === "title") {
          if (a.pressed) enter(api);
          return;
        }
        if (phase === "pick") {
          if (up.pressed || down.pressed) quiet = !quiet;
          if (a.pressed) enter(api);
          return;
        }
        if (a.pressed && power === 0) {
          power = quiet ? 8 : 3;
          api.beep(820, 60);
          return;
        }
        const d = up.pressed
          ? -9
          : right.pressed
            ? 1
            : down.pressed
              ? 9
              : left.pressed
                ? -1
                : 0;
        if (!d && !b.pressed) return;
        if (d) {
          const next = step(pos, d);
          const tile = yard.tiles[next];
          if (!tile || "#GZ".includes(tile) || (tile === "E" && !hasKey)) {
            api.beep(160, 40);
            return;
          }
          if (lit.has(next) && (quiet || power <= 0))
            return finish(api, "SPOTTED");
          if (tile === "!" && (!quiet || power <= 0))
            return finish(api, "DOG BARKS");
          pos = next;
          if (power > 0) power = power === 1 ? -1 : power - 1;
          if (tile === "K" || tile === "*") {
            if (tile === "K") hasKey = true;
            yard.tiles[pos] = ".";
            score += tile === "K" ? 10 : 25;
            api.setScore(score);
            api.beep(1050, 90);
          } else api.beep(320, 20);
        }
        turn++;
        if (pos === gate) {
          score += 50 + 30 - turn;
          api.setScore(score);
          if (level === 3) return finish(api, "HOME!");
          level++;
          phase = "pick";
          api.beep(760, 120);
        } else if (turn === 30) return finish(api, "SUNRISE");
        else lit = beams(yard, turn);
      },
      drawResult(g) {
        g.text(result, 5, 6, 1, 2);
        if (result === "HOME!") {
          g.owner(15, 22, 3);
          g.pet(74, 34, 3);
          g.text("YOU: IS THAT MY KEY?", 4, 65);
          g.text(g.petKind + ": WHAT KEY?", 4, 77);
        } else {
          g.pet(45, 30, 3);
          g.text("YARD " + level + " OF 3", 30, 70);
        }
        g.text("SCORE " + score, 34, 94);
        g.text("Z RETRY   X LIBRARY", 7, 116);
      },
      draw(g) {
        if (phase === "title") {
          g.rect(0, 0, 128, 67, 1, true);
          g.circle(97, 18, 12, 0, true);
          g.circle(92, 14, 11, 1, true);
          for (const p of [8, 74, 117]) g.text("*", p, (p % 23) + 5, 0);
          g.pet(38, 31, 4, 0);
          g.text("NIGHT", 14, 10, 0, 2);
          g.text("PROWL", 34, 72, 1, 2);
          g.text("KEY THEN DOOR", 25, 88);
          g.text("AVOID STRIPES AND !", 7, 98);
          g.text("Z START", 22, 111, 1, 2);
          return;
        }
        if (phase === "pick") {
          g.text("YARD " + level, 28, 6, 1, 2);
          g.text("CHOOSE YOUR Z TRICK", 7, 31);
          g.text("SHADE", 24, 48, 1, 2);
          g.text("3 STEPS IN LIGHT", 24, 65);
          g.text("PAWS", 24, 82, 1, 2);
          g.text("8 STEPS OVER !", 24, 99);
          g.text(">", 6, quiet ? 82 : 48, 1, 2);
          g.text("UP/DOWN    Z TAKE", 11, 118);
          return;
        }
        g.rect(0, 0, 128, 10, 1, true);
        g.text("Y" + level + " T" + (30 - turn), 2, 1, 0);
        g.text(hasKey ? "KEY" : "---", 50, 1, 0);
        g.text(
          "Z " +
            (quiet ? "PAWS" : "SHADE") +
            " " +
            (power < 0 ? "-" : power || "+"),
          73,
          1,
          0,
        );
        for (let p = 0; p < 81; p++) {
          const x = 5 + (p % 9) * 13,
            y = 11 + Math.floor(p / 9) * 13;
          const tile = yard.tiles[p];
          if (tile === "#") {
            g.rect(x, y, 13, 12, 1, true);
            g.line(x, y + 5, x + 12, y + 5, 0);
            g.line(x + 4, y, x + 4, y + 4, 0);
            g.line(x + 9, y + 6, x + 9, y + 11, 0);
          } else if (tile === "G") {
            const guard = yard.guards.find((v) => v.pos === p)!;
            const dir = (guard.facing + turn) % 4;
            g.circle(x + 6, y + 6, 5, 1, true);
            const dx = [0, 1, 0, -1][dir]!,
              dy = [-1, 0, 1, 0][dir]!;
            g.circle(x + 6 + dx, y + 6 + dy, 3, 0, true);
            g.circle(x + 6 + dx * 2, y + 6 + dy * 2, 1, 1, true);
          } else if (p === pos) g.pet(x, y + 2);
          else {
            if (lit.has(p)) {
              for (let i = 0; i <= 12; i += 4) {
                g.line(x, y + i, x + i, y);
                g.line(x + i, y + 12, x + 12, y + i);
              }
              if (tile !== ".") g.rect(x + 2, y + 2, 9, 9, 0, true);
            }
            if (tile === "K") key(g, x, y + 1);
            else if (tile === "E") {
              g.rect(x + 1, y, 11, 13, 1, hasKey);
              g.text(hasKey ? ">" : "X", x + 4, y + 3, hasKey ? 0 : 1);
            } else if (tile === "%") {
              for (const i of [3, 6, 9])
                g.circle(x + i, y + (i === 6 ? 5 : 8), 3, 1, true);
              g.line(x + 3, y + 8, x + 8, y + 5, 0);
            } else if (tile === "Z") {
              g.rect(x + 1, y + 7, 10, 5, 1, true);
              g.rect(x, y + 4, 3, 5, 1, true);
              g.text("Z", x + 7, y);
              g.pset(x + 3, y + 8, 0);
            } else if (tile === "!") g.text("!", x + 4, y + 3);
            else if (tile === "*") g.text("*", x + 4, y + 3);
            else if (!lit.has(p)) g.pset(x + 6, y + 6);
          }
        }
      },
    };
  },
};
export default cart;
