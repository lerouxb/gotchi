import type { Cart, CartAPI, GfxAPI, Bit } from "../types";

const W = 29,
  H = 17;
const directions = [-W, W, -1, 1];
const col = (p: number) => p % W,
  row = (p: number) => Math.floor(p / W);
const dist = (a: number, b: number) =>
  Math.abs(col(a) - col(b)) + Math.abs(row(a) - row(b));
type Item = "key" | "stairs" | "chest" | "flask" | "gold" | "crown";
type Kind = "bat" | "slime" | "stone" | "king";
type Enemy = {
  pos: number;
  from: number;
  hp: number;
  max: number;
  kind: Kind;
  windup: boolean;
};
const names = [
  "The cellar",
  "Bat hollow",
  "Sunken hall",
  "The crypt",
  "Crown keep",
];
const kits = ["Scout", "Alchemist", "Knight"];
const thresholds = [0, 500, 1500];
const rooms = [5, 14, 23, 5 + 8 * W, 14 + 8 * W, 23 + 8 * W].map(
  (p) => p + 4 * W,
);

// Random spanning tree over six rooms, with occasional extra passages.
// All item and monster placements use distinct walkable squares.
export function generateFloor(rand: () => number, depth: number) {
  const cells = new Set<number>(),
    items = new Map<number, Item>(),
    foes: Enemy[] = [];
  const pick = <T>(a: T[]) => a[Math.floor(rand() * a.length)]!;
  const interiors = rooms.map((c) => {
    const spots: number[] = [];
    const w = pick([2, 3]),
      h = pick([2, 2, 3]);
    for (let y = -h; y <= h; y++)
      for (let x = -w; x <= w; x++) {
        const p = c + x + y * W;
        cells.add(p);
        spots.push(p);
      }
    return spots;
  });
  const edges = [
    [0, 1],
    [1, 2],
    [3, 4],
    [4, 5],
    [0, 3],
    [1, 4],
    [2, 5],
  ] as const;
  const linked = new Set([0]);
  function carve([a, b]: readonly [number, number]) {
    const start = rooms[a]!,
      end = rooms[b]!,
      step = b - a === 1 ? 1 : W;
    const offset = pick([-1, 0, 1]) * (step === 1 ? W : 1);
    for (let p = start; p <= end; p += step) cells.add(p + offset);
  }
  while (linked.size < 6) {
    const edge = pick(
      edges.filter(([a, b]) => linked.has(a) !== linked.has(b)),
    );
    carve(edge);
    linked.add(edge[0]);
    linked.add(edge[1]);
  }
  for (const edge of edges) if (rand() < 0.18) carve(edge);
  const start = rooms[0]!,
    reserved = new Set([start]);
  function place(i: number, centre = false) {
    const p = centre
      ? rooms[i]!
      : pick(interiors[i]!.filter((p) => !reserved.has(p)));
    reserved.add(p);
    return p;
  }
  const exit = place(5, true);
  items.set(exit, depth === 5 ? "crown" : "stairs");
  const order = [1, 2, 3, 4];
  const take = () => order.splice(Math.floor(rand() * order.length), 1)[0]!;
  items.set(place(take(), true), depth === 5 ? "gold" : "key");
  items.set(place(take(), true), "chest");
  items.set(place(take(), true), depth % 2 === 0 ? "flask" : "gold");
  items.set(place(take(), true), "gold");
  items.set(place(0), "gold");
  function spawn(pos: number, kind: Kind) {
    const max =
      kind === "king"
        ? 32
        : (kind === "bat" ? 2 : kind === "slime" ? 4 : 6) + depth - 1;
    foes.push({ kind, pos, from: pos, hp: max, max, windup: false });
  }
  if (depth === 5) spawn(place(5), "king");
  for (let i = 0; i < 4 + depth; i++) {
    const k = (i + 1) % 6;
    if (k === 0) continue;
    spawn(
      place(k),
      pick(depth < 2 ? ["bat", "slime"] : ["bat", "slime", "stone"]),
    );
  }
  return { cells, items, foes, start, exit };
}

type Mode = "title" | "walk" | "map" | "loot" | "lost" | "won";
function create() {
  let level: ReturnType<typeof generateFloor>,
    pos = 0,
    from = 0,
    depth = 1,
    mode: Mode = "title";
  let hp = 14,
    max = 14,
    power = 2,
    flasks = 1,
    cool = 0,
    score = 0,
    turn = 0,
    kit = 0,
    unlocked = 0,
    number = 1;
  let key = false,
    choice = 0,
    t = 0,
    motion = 0,
    repeat = 0,
    hurt = 0,
    pulse = 0,
    slash = 0,
    impact = 0;
  let text = "",
    timer = 0;
  const seen = new Set<number>();
  function note(s: string) {
    text = s;
    timer = 43;
  }
  function reveal() {
    // Remember the floor plan after the lantern moves away.
    for (let y = -3; y <= 3; y++)
      for (let x = -4; x <= 4; x++) {
        if (x * x + y * y <= 18 && col(pos) + x >= 0 && col(pos) + x < W)
          seen.add(pos + x + y * W);
      }
  }
  function enter(api: CartAPI) {
    level = generateFloor(() => api.rand(), depth);
    pos = from = level.start;
    seen.clear();
    reveal();
    key = false;
    cool = motion = hurt = pulse = slash = repeat = 0;
    mode = "walk";
    note(depth === 1 ? "Find key + stairs" : names[depth - 1]!);
    api.play([
      [262, 70],
      [392, 90],
      [523, 130],
    ]);
  }
  function points(api: CartAPI, n: number) {
    score += n;
    api.setScore(score);
  }
  function hit(api: CartAPI, e: Enemy, n: number) {
    e.hp -= n;
    if (e.hp <= 0) {
      points(api, e.kind === "king" ? 500 : 50);
      note(e.kind === "king" ? "Claim the crown" : e.kind + " +50");
      api.play([
        [494, 50],
        [740, 90],
      ]);
    } else {
      note(e.kind + " HP " + e.hp);
      api.sound({ frequency: 380, endFrequency: 90, duration: 80, decay: 75 });
    }
  }
  function enemies(api: CartAPI, burst: boolean) {
    level.foes = level.foes.filter((e) => e.hp > 0);
    // One distance field for the whole turn. Bats pursue every turn,
    // slimes hop on alternate turns and heavy foes warn before striking.
    const cost = new Map([[pos, 0]]),
      queue = [pos];
    for (const p of queue) {
      const n = cost.get(p)! + 1;
      if (n > 6) continue;
      for (const d of directions)
        if (level.cells.has(p + d) && !cost.has(p + d)) {
          cost.set(p + d, n);
          queue.push(p + d);
        }
    }
    let damage = 0;
    for (const e of level.foes) {
      e.from = e.pos;
      const range = cost.get(e.pos) ?? 99;
      if (burst && dist(pos, e.pos) <= 2) {
        e.windup = false;
        continue;
      }
      const heavy = e.kind === "king" || e.kind === "stone";
      if (e.windup) {
        if (range <= (e.kind === "king" ? 2 : 1))
          damage += e.kind === "king" ? 6 : 4;
        e.windup = false;
        continue;
      }
      if (
        range > 6 ||
        !seen.has(e.pos) ||
        (e.kind === "slime" && turn % 2 === 1)
      )
        continue;
      if (range <= (e.kind === "king" ? 2 : 1)) {
        if (heavy) e.windup = true;
        else damage += e.kind === "slime" ? 2 : depth >= 3 ? 2 : 1;
        continue;
      }
      const next = directions
        .map((d) => e.pos + d)
        .find(
          (p) =>
            cost.get(p) === range - 1 && !level.foes.some((f) => f.pos === p),
        );
      if (next !== undefined) e.pos = next;
    }
    if (damage) {
      hp = Math.max(0, hp - damage);
      hurt = 8;
      api.vibrate(55);
      api.sound({ waveform: "noise", duration: 90, decay: 75 });
      note("Ouch -" + damage + " HP");
    }
    if (level.foes.some((e) => e.windup))
      note(cool ? "Dodge the strike!" : "Dodge or pulse!");
    if (!hp) {
      mode = "lost";
      api.play([
        [294, 120],
        [220, 130],
        [147, 300],
      ]);
    }
  }
  function advance(api: CartAPI, delta: number) {
    const target = pos + delta;
    if (!level.cells.has(target)) return;
    const enemy = level.foes.find((e) => e.pos === target);
    const item = level.items.get(target);
    const burst = !delta && !cool;
    from = pos;
    motion = 4;
    if (enemy) {
      impact = target;
      slash = 6;
      hit(api, enemy, power);
    } else if (!delta) {
      if (burst) {
        pulse = 9;
        cool = 4;
        note("Pulse!");
        api.sound({
          frequency: 180,
          endFrequency: 980,
          duration: 175,
          decay: 130,
        });
        for (const e of level.foes)
          if (dist(pos, e.pos) <= 2) hit(api, e, power + 1);
      } else note("Wait");
    } else {
      if (item === "stairs" && !key) {
        note("Find the key");
        return;
      }
      if (item === "crown" && level.foes.some((e) => e.kind === "king")) {
        note("Defeat the king");
        return;
      }
      pos = target;
      reveal();
      if (item) {
        level.items.delete(pos);
        api.beep(784, 65);
        switch (item) {
          case "gold":
            points(api, 100);
            note("Treasure +100");
            break;
          case "flask":
            flasks++;
            note("Flask +1   B bag");
            break;
          case "key":
            key = true;
            points(api, 100);
            note("Key! Find stairs");
            break;
          case "chest":
            choice = 0;
            mode = "loot";
            points(api, 100);
            break;
          case "stairs":
            points(api, 200);
            depth++;
            hp = Math.min(max, hp + 1);
            enter(api);
            return;
          case "crown":
            points(api, 1000);
            mode = "won";
            api.play([
              [523, 120],
              [659, 120],
              [784, 120],
              [1046, 400],
            ]);
            return;
        }
      }
    }
    if (!burst && cool) cool--;
    turn++;
    enemies(api, burst);
  }
  function update(api: CartAPI) {
    const { up, down, left, right, a, b } = api.input;
    t++;
    if (timer) timer--;
    if (motion) motion--;
    if (hurt) hurt--;
    if (pulse) pulse--;
    if (slash) slash--;
    const dx = Number(right.pressed) - Number(left.pressed),
      dy = Number(down.pressed) - Number(up.pressed);
    switch (mode) {
      case "title":
        if (dx || ((left.held || right.held) && !repeat)) {
          number = 1 + ((number - 1 + (dx || (right.held ? 1 : -1)) + 99) % 99);
          repeat = dx ? 12 : 3;
        } else if (repeat) repeat--;
        kit = (kit + dy + unlocked + 1) % (unlocked + 1);
        if (dy && !unlocked) note("500 pts unlock kit");
        else if (dy) timer = 0;
        if (a.pressed) {
          // Leave enough draws between delves that their five floors never share a stream segment.
          for (let i = 0; i < (number - 1) * 512; i++) api.rand();
          max = hp = kit === 2 ? 10 : 14;
          power = kit === 2 ? 3 : 2;
          flasks = kit === 1 ? 3 : 1;
          if (kit === 1) max = hp = 11;
          enter(api);
        }
        return;
      case "lost":
      case "won":
        if (a.pressed) api.gameOver(score);
        return;
      case "loot":
        if (dx || dy) choice = 1 - choice;
        if (a.pressed) {
          if (!choice) {
            power++;
            note("Claws +1 attack");
          } else {
            max += 4;
            hp = Math.min(max, hp + 5);
            note("Coat +4 max HP");
          }
          api.beep(660, 95);
          mode = "walk";
        }
        return;
      case "map":
        if (b.pressed) mode = "walk";
        else if (a.pressed && flasks && hp < max) {
          flasks--;
          hp = Math.min(max, hp + 8);
          note("Flask used");
          api.play([
            [440, 60],
            [880, 120],
          ]);
          mode = "walk";
        }
        return;
      case "walk":
        if (b.pressed) {
          mode = "map";
          return;
        }
        if (a.pressed) {
          advance(api, 0);
          repeat = 7;
          return;
        }
        const dir = [up, down, left, right];
        let i = dir.findIndex((k) => k.pressed);
        if (i === -1) {
          i = dir.findIndex((k) => k.held);
          if (i === -1) {
            repeat = 0;
            return;
          }
          // Stop continuous walking on contact so only deliberate presses spend combat turns.
          if (level.foes.some((e) => e.windup || dist(e.pos, pos) <= 1)) return;
          if (repeat) {
            repeat--;
            return;
          }
        }
        advance(api, directions[i]!);
        repeat = 6;
    }
  }
  function draw(g: GfxAPI) {
    const center = (s: string, y: number, c: Bit = 0, k = 1) =>
      g.text(s, Math.round(64 - 3 * s.length * k), y, c, k);
    const fill = (x: number, y: number, w: number, h: number, c: Bit = 1) =>
      g.rect(x, y, w, h, c, true);
    g.clear(1);
    if (mode === "title" || mode === "lost" || mode === "won") {
      // Moonlit keep with a stepped bridge and drifting motes.
      for (let i = 0; i < 60; i++)
        g.pset((i * 43 + Math.floor(t / 12)) % 128, 1 + ((i * i) % 76), 0);
      g.circle(86, 32, 28, 0, true);
      for (let i = 0; i < 25; i++) g.line(85 - i, 40 + i, 85 + i, 40 + i, 1);
      for (const [x, y, w] of [
        [4, 38, 19],
        [24, 31, 16],
        [42, 21, 19],
        [59, 32, 19],
        [78, 18, 16],
        [96, 40, 22],
        [116, 27, 13],
      ] as const) {
        fill(x, y, w, 70);
        for (let j = 0; j < w - 2; j += 5) fill(x + j, y - 4, 3, 5);
        g.line(x, y, x, y + 34, 0);
        g.line(x, y, x + w - 2, y, 0);
        for (let j = 0; j < 4; j++)
          fill(x + 4 + (j % 2) * 7, y + 6 + Math.floor(j / 2) * 10, 2, 5, 0);
      }
      for (let i = 0; i < 3; i++) {
        fill(0, 49 + i * 9, 128, 8);
        g.line(0, 49 + i * 9, 127, 49 + i * 9, 0);
      }
      fill(38, 40, 52, 40);
      g.circle(64, 57, 18, 0);
      g.circle(64, 57, 16, 0, true);
      fill(48, 57, 33, 23, 0);
      g.pet(51, 55 + Number(t % 50 > 38), 2);
      fill(0, 76, 128, 52);
      if (mode === "title") {
        fill(4, 4, 68, 35);
        g.rect(5, 5, 66, 33, 0);
        g.text("Pocket", 20, 8, 0);
        g.text("Dungeon", 17, 22, 0);
        g.text("< Delve " + String(number).padStart(2, "0") + " >", 29, 80, 0);
        center(timer ? text : unlocked ? "Up/down " + kits[kit] : "Scout", 94);
        fill(11, 106, 106, 20, 0);
        center("A Start", 109, 1, 2);
      } else {
        center(mode === "won" ? "Crowned" : "Fallen", 78, 0, 2);
        center("F" + depth + "  Score " + score, 97);
        center(
          unlocked < 2 && score >= thresholds[unlocked + 1]!
            ? "Kit unlocked! A"
            : "A Finish",
          114,
        );
      }
      return;
    }
    if (mode === "map") {
      center("F" + depth + "  " + names[depth - 1], 3);
      for (const p of level.cells)
        if (seen.has(p)) {
          const x = 6 + col(p) * 4,
            y = 12 + row(p) * 4;
          fill(x, y, 4, 4, 0);
        }
      for (const [p, item] of level.items)
        if (seen.has(p)) {
          const x = 6 + col(p) * 4,
            y = 12 + row(p) * 4;
          if (item === "key" || item === "stairs" || item === "crown") {
            fill(x - 2, y - 2, 8, 9);
            g.text(
              item === "key" ? "K" : item === "stairs" ? ">" : "*",
              x,
              y - 1,
              0,
            );
          } else if (item) fill(x + 1, y + 1, 2, 2);
        }
      const mx = 6 + col(pos) * 4,
        my = 12 + row(pos) * 4;
      fill(mx - 1, my - 1, 6, 6);
      if (t % 26 < 17) g.rect(mx, my, 4, 4, 0);
      center("HP " + hp + "/" + max + "  ATK " + power, 84);
      center(
        "Flasks " +
          flasks +
          "   " +
          (depth === 5 ? "Crown" : key ? "Key yes" : "No key"),
        96,
      );
      fill(0, 109, 128, 19, 0);
      center(hp < max && flasks ? "A Heal +8   B Back" : "B Back", 115, 1);
      return;
    }
    if (mode === "loot") {
      center("Treasure", 6, 0, 2);
      g.pet(51, 29, 2, 0);
      for (let i = 0; i < 2; i++) {
        const y = 53 + i * 27,
          c = choice === i ? 1 : 0;
        g.rect(4, y, 120, 23, 0, c === 1);
        g.text(i ? "Coat   +4 max HP" : "Claws  +1 attack", 14, y + 8, c);
      }
      center("A Equip", 114);
      return;
    }
    const size = 14;
    const offset = (p: number, old: number, axis: (p: number) => number) =>
      Math.round(((axis(p) * (4 - motion) + axis(old) * motion) * size) / 4);
    const xx = 57 - offset(pos, from, col) + (hurt ? (hurt % 3) - 1 : 0),
      yy = 57 - offset(pos, from, row);
    const xOf = (p: number) => xx + size * col(p),
      yOf = (p: number) => yy + size * row(p);
    for (const p of seen) {
      if (!level.cells.has(p)) continue;
      const x = xOf(p),
        y = yOf(p);
      if (x < -15 || x > 128 || y < -15 || y > 128) continue;
      fill(x, y, 14, 14, 0);
      g.pset(x, y);
      if (p % 3 === 0) g.line(x + 3, y + 9, x + 5, y + 9);
      if (p % 7 === 1) g.line(x + 10, y + 2, x + 10, y + 3);
      if (p % 5 === 0 && !level.items.has(p)) {
        if (depth === 2) {
          g.line(x + 3, y + 1, x + 6, y + 4);
          g.line(x + 3, y + 1, x + 4, y + 6);
          g.line(x + 3, y + 1, x + 8, y + 2);
        }
        if (depth === 3) {
          g.line(x + 2, y + 7, x + 6, y + 7);
          g.line(x + 5, y + 9, x + 9, y + 9);
          g.pset(x + 8, y + 6);
        }
        if (depth === 4) {
          g.line(x + 3, y + 6, x + 8, y + 9);
          g.pset(x + 2, y + 7);
          g.pset(x + 4, y + 5);
          g.pset(x + 7, y + 10);
          g.pset(x + 9, y + 8);
        }
      }
      if (depth === 5 && col(p) % 4 === 3 && !level.cells.has(p - W)) {
        fill(x + 3, y, 8, 7);
        g.line(x + 4, y + 7, x + 9, y + 7);
        g.line(x + 5, y + 8, x + 8, y + 8);
        g.line(x + 6, y + 2, x + 6, y + 5, 0);
        g.line(x + 5, y + 3, x + 7, y + 3, 0);
      }
      if (!level.cells.has(p - W)) fill(x, y, 14, 2);
      if (!level.cells.has(p - 1)) g.line(x, y, x, y + 13);
      if (!level.cells.has(p + 1)) g.line(x + 13, y, x + 13, y + 13);
    }
    for (const p of seen) {
      if (p < 0 || p >= W * H || level.cells.has(p)) continue;
      const x = xOf(p),
        y = yOf(p);
      if (!directions.some((d) => seen.has(p + d) && level.cells.has(p + d)))
        continue;
      // Staggered masonry with a bevel and a flickering sconce.
      for (let j = 0; j < 2; j++) {
        const v = y + 7 * j;
        g.line(x, v, x + 13, v, 0);
        g.line(x + 4 + 6 * j, v, x + 4 + 6 * j, v + 5, 0);
        for (let k = 0; k < 7; k++) g.pset(x + k * 2, v + 2, 0);
        g.line(x + 6 - j * 5, v + 4, x + 8 - j * 5, v + 4, 0);
      }
      if (level.cells.has(p + W) && p % 3 === 0) {
        fill(x + 3, y + 2, 9, 12);
        g.line(x + 7, y + 6, x + 7, y + 12, 0);
        g.circle(x + 7, y + 6, 3, 0, true);
        g.line(x + 6, y + 5, x + 7 + Math.round(Math.sin(t / 3)), y + 1, 0);
        g.pset(x + 7, y + 7);
      }
    }
    for (const [p, item] of level.items)
      if (seen.has(p)) {
        const x = xOf(p),
          y = yOf(p),
          bob = Number(t % 36 < 12);
        if (item === "gold") {
          g.circle(x + 7, y + 7, 4);
          fill(x + 6, y + 5, 2, 5);
          if (bob) g.text("+", x + 9, y - 2);
        }
        if (item === "flask") {
          g.circle(x + 7, y + 9, 4);
          fill(x + 5, y + 2, 5, 4);
          fill(x + 4, y + 9, 7, 3);
          g.pset(x + 6, y + 9, 0);
        }
        if (item === "key") {
          g.circle(x + 4, y + 5 + bob, 3);
          g.line(x + 6, y + 7 + bob, x + 11, y + 12 + bob);
          g.line(x + 10, y + 11 + bob, x + 12, y + 9 + bob);
          g.pset(x + 10, y + 8 + bob);
        }
        if (item === "stairs") {
          fill(x + 1, y + 2, 12, 11);
          for (let j = 0; j < 4; j++)
            g.line(x + 3 + j * 2, y + 4 + j * 2, x + 11, y + 4 + j * 2, 0);
        }
        if (item === "chest") {
          fill(x + 1, y + 4, 12, 9);
          g.line(x + 2, y + 8, x + 11, y + 8, 0);
          fill(x + 6, y + 7, 2, 4, 0);
          g.line(x + 3, y + 5, x + 10, y + 5, 0);
        }
        if (item === "crown") {
          for (let j = 0; j < 3; j++)
            for (let k = 0; k < 6; k++)
              g.line(
                x + 2 + j * 4,
                y + 3 + k,
                x + 2 + j * 4 + k / 3,
                y + 3 + k,
              );
          fill(x + 2, y + 8, 10, 3);
        }
      }
    for (const e of level.foes)
      if (seen.has(e.pos)) {
        const x = xx + offset(e.pos, e.from, col),
          y = yy + offset(e.pos, e.from, row);
        const bob = Number(t % 30 < 12);
        fill(x + 1, y + 2, 12, 12, 0);
        if (e.kind === "bat") {
          g.circle(x + 7, y + 7, 4, 1, true);
          for (const d of [-1, 1])
            for (let i = 0; i < 4; i++)
              g.line(
                x + 7 + d * (4 + i),
                y + 5 - i + bob * 5,
                x + 7 + d * (4 + i),
                y + 9 - i + bob * 4,
              );
        } else if (e.kind === "slime") {
          g.circle(x + 7, y + 8 + bob, 5, 1, true);
          fill(x + 1, y + 9, 13, 4);
          g.line(x + 4, y + 6 + bob, x + 6, y + 4 + bob, 0);
        } else {
          fill(x + 1, y + 3, 12, 9);
          fill(x + 3, y + 12, 8, 2);
          if (e.kind === "king") {
            fill(x, y + 2, 14, 2);
            for (let j = 0; j < 3; j++) fill(x + 1 + 5 * j, y - 2, 2, 5);
            fill(x, y + 10, 2, 4);
            fill(x + 12, y + 10, 2, 4);
            g.line(x + 2, y + 5, x + 5, y + 6, 0);
            g.line(x + 11, y + 5, x + 8, y + 6, 0);
          } else {
            g.line(x + 2, y + 4, x + 6, y + 4, 0);
            fill(x + 6, y + 10, 2, 2, 0);
          }
          for (let j = 0; j < 3; j++) g.pset(x + 5 + 2 * j, y + 12, 0);
        }
        fill(x + 4, y + 7, 2, 2, 0);
        fill(x + 9, y + 7, 2, 2, 0);
        if (e.hp < e.max && e.kind !== "king") {
          fill(x + 1, y, 12, 2);
          fill(x + 2, y, Math.ceil((e.hp * 10) / e.max), 1, 0);
        }
        if (e.windup) {
          fill(x + 3, y - 12, 9, 10);
          g.text("!", x + 5, y - 11, 0);
        }
      }
    g.pet(58, 60 + Number(t % 42 < 8));
    if (pulse) {
      g.circle(64, 64, 3 * (10 - pulse));
      g.circle(64, 64, 3 * (10 - pulse) - 1, 0);
    }
    if (slash) {
      const x = xOf(impact),
        y = yOf(impact);
      g.line(x, y + 13, x + 13, y, 0);
      g.line(x, y + 12, x + 12, y);
    }
    fill(0, 0, 128, 13);
    g.text("F" + depth, 3, 3, 0);
    g.text("HP " + hp + "/" + max, 23, 3, 0);
    if (key) g.text("K", 77, 3, 0);
    if (cool) g.text("A" + cool, 89, 3, 0);
    g.text("+" + flasks, 110, 3, 0);
    fill(0, 114, 128, 14);
    const king = level.foes.find(
      (e) => e.kind === "king" && dist(e.pos, pos) <= 4,
    );
    if (king) {
      fill(0, 111, 128, 3);
      fill(2, 112, Math.ceil((124 * king.hp) / king.max), 1, 0);
    }
    center(
      timer ? text : cool ? "A Wait " + cool + "   B Map" : "A Pulse    B Map",
      117,
    );
  }

  return {
    menuPages: [
      {
        label: "How to",
        draw(g: GfxAPI) {
          [
            "Walk into enemies",
            "to hit them. They",
            "move when you do.",
            "A pulse stuns nearby",
            "foes. Four turns to",
            "recharge. A waits.",
            "B map and healing.",
            "Move off a warning!",
          ].forEach((s, i) => g.text(s, 4, 5 + i * 13));
        },
      },
      {
        label: "Quest",
        draw(g: GfxAPI) {
          [
            "Find the key then",
            "take the stairs.",
            "Stairs heal 1 HP.",
            "On floor 5 defeat",
            "the king and take",
            "the crown.",
            "Dots on your map",
            "show loot and exits.",
          ].forEach((s, i) => g.text(s, 4, 5 + i * 13));
        },
      },
      {
        label: "Kits",
        draw(g: GfxAPI) {
          [
            "Scout   14 HP  2 ATK",
            "500: Alchemist",
            "11 HP and 3 flasks",
            "1500: Knight",
            "10 HP and 3 ATK",
            "Select with up/down",
            "on the title screen.",
            "Left/right: layout.",
          ].forEach((s, i) => g.text(s, 4, 5 + i * 13));
        },
      },
    ],
    init(api: CartAPI) {
      unlocked = thresholds.filter((n) => n <= (api.bestScore ?? 0)).length - 1;
      api.setScore(0);
    },
    update,
    draw,
  };
}
const cart: Cart = {
  meta: {
    id: "pocket-dungeon",
    title: "Dungeon",
    author: "ai-steered",
    version: 1,
  },
  create,
};
export default cart;
