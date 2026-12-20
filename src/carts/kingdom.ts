import type { Cart, CartAPI, GfxAPI, Bit } from "../types";

const plots = [
  "Meadow",
  "Castle",
  "Forest",
  "Cottage",
  "Farm",
  "Fishery",
  "Mill",
  "Sawmill",
  "Garden",
] as const;
type Plot = (typeof plots)[number];
const prices: Record<Plot, number> = {
  Meadow: 0,
  Castle: 0,
  Forest: 3,
  Cottage: 4,
  Farm: 3,
  Fishery: 5,
  Mill: 6,
  Sawmill: 4,
  Garden: 4,
};
const buildings: Plot[] = [
  "Farm",
  "Cottage",
  "Fishery",
  "Mill",
  "Sawmill",
  "Garden",
  "Forest",
];
const seasons = ["Spring", "Summer", "Autumn", "Winter"];
const policies = ["Steady", "Logging", "Feast"] as const;
type Realm = {
  tiles: Plot[];
  people: number;
  wood: number;
  food: number;
  joy: number;
  turn: number;
  free: boolean;
  cursor: number;
};
const col = (i: number) => i % 5,
  row = (i: number) => Math.floor(i / 5);
const coast = (i: number) =>
  col(i) === 0 || row(i) === 0 || col(i) === 4 || row(i) === 4;
const neighbors = (i: number) =>
  [i - 5, i - 1, i + 1, i + 5].filter(
    (n) => n >= 0 && n < 25 && Math.abs(col(n) - col(i)) <= 1,
  );
const cap = (n: number, limit = 99) => Math.max(0, Math.min(limit, n));

export function settlement(): Realm {
  const tiles = Array<Plot>(25).fill("Meadow");
  for (const i of [1, 2, 5, 9, 15, 20, 23]) tiles[i] = "Forest";
  tiles[12] = "Castle";
  tiles[11] = "Cottage";
  tiles[8] = "Farm";
  return {
    tiles,
    people: 3,
    wood: 10,
    food: 10,
    joy: 6,
    turn: 0,
    free: false,
    cursor: 13,
  };
}
function restore(raw: string | null): Realm | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    if (
      !Array.isArray(v.tiles) ||
      v.tiles.length !== 25 ||
      v.tiles[12] !== "Castle" ||
      !v.tiles.every(
        (p: Plot, i: number) =>
          plots.includes(p) &&
          (p !== "Castle" || i === 12) &&
          (p !== "Fishery" || coast(i)),
      )
    )
      return null;
    const valid = (n: number, min: number, max: number) =>
      Number.isInteger(n) && n >= min && n <= max;
    if (
      !valid(v.people, 2, 99) ||
      !valid(v.food, 0, 99) ||
      !valid(v.wood, 0, 99) ||
      !valid(v.joy, 0, 10) ||
      !valid(v.cursor, 0, 24) ||
      typeof v.free !== "boolean" ||
      !valid(v.turn, v.free ? 16 : 0, v.free ? Number.MAX_SAFE_INTEGER : 16)
    )
      return null;
    return v;
  } catch {
    return null;
  }
}
function near(s: Realm, i: number, p: Plot) {
  return neighbors(i).filter((n) => s.tiles[n] === p).length;
}
function beds(s: Realm) {
  return 2 + 3 * s.tiles.filter((p) => p === "Cottage").length;
}
function yieldAt(s: Realm, i: number, p: Plot) {
  if (p === "Farm") return s.turn % 4 === 3 ? 0 : 3 + 2 * near(s, i, "Mill");
  if (p === "Fishery") return 2;
  if (p === "Sawmill") return near(s, i, "Forest");
  if (p === "Garden") return Number(near(s, i, "Cottage") > 0);
  return 0;
}
// The council preview and the actual harvest use the same calculation.
export function forecast(s: Realm, policy: number) {
  let food = s.food - s.people,
    wood = s.wood + 1,
    joy = s.joy,
    people = s.people;
  for (const [i, p] of s.tiles.entries()) {
    const n = yieldAt(s, i, p);
    if (p === "Farm" || p === "Fishery") food += n;
    if (p === "Garden") joy += n;
    if (p === "Sawmill") wood += n;
  }
  if (policy === 1) {
    wood += 3;
    joy -= 2;
  }
  if (policy === 2) {
    food -= 4;
    joy += 2;
  }
  if (s.turn % 4 === 3) joy--;
  if (s.people >= 9) joy--;
  const hungry = food < 0;
  if (hungry) joy -= 3;
  joy = cap(joy, 10);
  if (hungry || joy <= 1 || people > beds(s)) people = Math.max(2, people - 1);
  else if (joy >= 5 && people < beds(s) && food >= 3) people++;
  return {
    ...s,
    turn: s.turn + 1,
    wood: cap(wood),
    food: cap(food),
    people,
    joy,
    hungry,
  };
}
const rank = (s: Realm) => s.people * 50 + s.joy * 30 + s.food + s.wood;
const won = (s: Realm) => s.people >= 12 && s.joy >= 8;

function drawIsland(
  g: GfxAPI,
  tiles: Plot[],
  t: number,
  winter: boolean,
  selected: number,
  shift = 0,
) {
  const X = (i: number) => 64 + 12 * (col(i) - row(i)),
    Y = (i: number) => 59 + 7 * (col(i) + row(i) - 4) + shift;
  const box = (x: number, y: number, w: number, h: number, c: Bit = 1) =>
    g.rect(x, y, w, h, c, true);
  const dot = (x: number, y: number, r: number, c: Bit = 1) =>
    g.circle(x, y, r, c, true);
  const line = g.line;
  const order = tiles.map((_, i) => i).sort((a, b) => Y(a) - Y(b));
  // Tide lines, gulls and a little sailboat.
  for (let i = 0; i < 55; i++) {
    const x = ((i * 47 + Math.floor(t / (3 + (i % 4)))) % 134) - 4,
      y = 16 + ((i * 31) % 87);
    line(x, y, x + (i % 5), y, 0);
  }
  const boat = 9 + Math.round(9 * Math.sin(t / 65)),
    sea = 83 + Math.round(Math.sin(t / 7));
  box(boat, sea, 14, 2, 0);
  box(boat + 2, sea + 2, 10, 1, 0);
  line(boat + 6, sea - 11, boat + 6, sea, 0);
  for (let j = 0; j < 7; j++)
    line(boat + 8, sea - 9 + j, boat + 8 + j * 0.8, sea - 9 + j, 0);
  for (let j = 0; j < 2; j++) {
    const x = 89 + j * 13 + Math.round(Math.sin(t / 39) * 5),
      y = 20 + j * 4;
    for (const d of [-1, 1])
      line(x, y, x + 3 * d, y - 1 - Math.round(Math.sin(t / 4 + j)), 0);
  }
  // Cliff faces, surf and turf.
  for (let i = 0; i < 6; i++)
    for (let d = -1; d <= 1; d += 2) {
      line(64 + d * 60, 60 + i + shift, 64, 95 + i + shift, i === 5 ? 0 : 1);
    }
  for (let x = 5; x < 124; x++) {
    const y = 95 + shift - Math.round((Math.abs(x - 64) * 7) / 12);
    if (x % 4 === 0) line(x, y, x, y + 2, 0);
    if ((x + Math.floor(t / 4)) % 9 < 4) g.pset(x, y + 7, 0);
  }
  for (let j = -35; j <= 35; j++) {
    const w = Math.round(((35 - Math.abs(j)) * 12) / 7);
    line(64 - w, 59 + j + shift, 64 + w, 59 + j + shift, 0);
  }
  function tree(x: number, y: number, h: number) {
    box(x - 1, y - 4, 2, 5);
    for (let j = 0; j < h; j++) {
      const a = Math.floor(j * 0.38) + (j % 4 === 3 ? 1 : 0);
      line(x - a, y - h - 2 + j, x + a, y - h - 2 + j);
      if ((winter && j % 4 === 1) || j % 6 === 4)
        line(x - a, y - h - 2 + j, x - 1, y - h - 2 + j, 0);
    }
  }
  function tower(x: number, y: number, h: number) {
    box(x - 4, y - h, 9, h);
    box(x - 3, y - h + 2, 4, h - 3, 0);
    for (let j = -4; j <= 4; j += 3) box(x + j, y - h - 2, 2, 3);
    box(x - 2, y - h + 4, 2, 3);
    g.pset(x + 2, y - h + 4, 0);
  }
  function house(x: number, y: number, lodge: boolean) {
    box(x - 7, y - 8, 15, 9);
    box(x - 6, y - 7, 8, 7, 0);
    box(x - 4, y - 4, 3, 5);
    box(x + 4, y - 6, 2, 3, 0);
    for (let j = 0; j < 7; j++) {
      line(x - 3 - j, y - 13 + j, x + 5 + j * 0.55, y - 13 + j);
      line(x - 3 - j * 0.7, y - 12 + j, x - 3 + j * 0.7, y - 12 + j, 0);
    }
    box(x - 4, y - 9, 2, 2);
    if (lodge) {
      for (let j = 0; j < 3; j++) {
        dot(x + 2 + 3 * j, y + 1, 2);
        g.pset(x + 2 + 3 * j, y + 1, 0);
      }
    } else {
      box(x + 3, y - 16, 2, 5);
      for (let j = 0; j < 3; j++) {
        const v = (Math.floor(t / 5) + 3 * j) % 10;
        g.pset(x + 4 + Math.round(Math.sin(v)), y - 16 - v);
      }
    }
  }
  for (const i of order) {
    const x = X(i),
      y = Y(i),
      p = tiles[i]!;
    for (const d of [-1, 1])
      for (let j = 0; j < 12; j += 4) g.pset(x + d * j, y - 7 + (j * 7) / 12);
    switch (p) {
      case "Meadow":
        if (!winter) {
          g.pset(x - 4, y);
          g.pset(x - 3, y + 1);
          g.pset(x + 3, y - 2);
        }
        break;
      case "Castle":
        tower(x, y, 18);
        line(x, y - 17, x, y - 27);
        for (let j = 0; j < 8; j++)
          line(
            x + j,
            y - 27 + Math.sin(j / 2 + t / 7),
            x + j,
            y - 22 - (j % 3) + Math.sin(j / 2 + t / 7),
          );
        tower(x - 7, y + 2, 13);
        tower(x + 7, y + 2, 13);
        box(x - 4, y - 6, 9, 10);
        dot(x, y - 2, 3, 0);
        box(x - 3, y - 2, 7, 6, 0);
        box(x - 1, y - 2, 3, 6);
        break;
      case "Forest":
        tree(x - 4, y, 12);
        tree(x + 4, y + 2, 10);
        tree(x, y + 4, 9);
        break;
      case "Cottage":
      case "Sawmill":
        house(x, y + 2, p === "Sawmill");
        break;
      case "Farm":
        for (let j = 0; j < 5; j++) {
          const a = x - 9 + j * 2,
            b = y - j + 1;
          line(a, b, a + 9, b + 5);
          if (!winter)
            for (let k = 0; k < 4; k++)
              line(a + k * 2, b + k, a + k * 2, b + k - 2);
        }
        if (!winter) {
          box(x, y - 10, 1, 9);
          line(x - 3, y - 6, x + 4, y - 6);
          box(x - 2, y - 10, 5, 2);
        }
        break;
      case "Mill": {
        tower(x, y + 3, 14);
        dot(x, y - 10, 5);
        const a = t / 17;
        for (let j = 0; j < 4; j++) {
          const dx = Math.cos(a + (j * Math.PI) / 2),
            dy = Math.sin(a + (j * Math.PI) / 2);
          for (let k = 1; k <= 10; k++)
            dot(x + dx * k, y - 10 + dy * k, k > 4 ? 1 : 0, k < 5 ? 0 : 1);
          line(x + dx * 4, y - 10 + dy * 4, x + dx * 9, y - 10 + dy * 9, 0);
        }
        dot(x, y - 10, 2);
        g.pset(x, y - 10, 0);
        break;
      }
      case "Garden":
        dot(x, y, 5);
        dot(x, y - 1, 4, 0);
        box(x - 1, y - 7, 2, 8);
        for (let j = -1; j <= 1; j++)
          dot(x + j * 5, y - 7 + Math.abs(j) * 3, 2);
        g.pset(x, y - 7, 0);
        break;
      case "Fishery":
        for (let j = 0; j < 5; j++)
          line(x - 8 + j * 2, y + 2 - j, x + j * 2, y + 6 - j);
        line(x - 3, y - 11, x - 3, y + 3);
        line(x - 3, y - 11, x + 7, y - 6);
        line(x + 7, y - 6, x + 7, y);
        for (let j = 0; j < 4; j++)
          line(x - 2 + j * 2, y - 8 + j, x + 6, y - 1 + j * 0.5);
        break;
    }
  }
  // Walkers run errands between the keep and occupied plots.
  const homes = order.filter((i) => tiles[i] === "Cottage");
  homes.forEach((i, j) => {
    const phase = (t + j * 49) % 180;
    if (phase >= 136) return;
    const u = 1 - Math.abs(phase - 68) / 68;
    const x = Math.round(64 + (X(i) - 64) * u),
      y = Math.round(Y(12) + 6 + (Y(i) - Y(12)) * u);
    box(x - 1, y - 4, 3, 2, 0);
    box(x - 1, y - 5, 3, 2);
    box(x - 1, y - 2, 3, 2);
    g.pset(x + (Math.floor(t / 5) % 2 ? 1 : -1), y);
  });
  if (winter)
    for (let i = 0; i < 48; i++)
      g.pset(
        (i * 37 + Math.floor(t / 5)) % 128,
        14 + ((i * 17 + Math.floor(t / 2)) % 87),
        0,
      );
  if (selected >= 0) {
    const x = X(selected),
      y = Y(selected),
      h =
        tiles[selected] === "Castle"
          ? 20
          : tiles[selected] === "Meadow"
            ? 4
            : 12;
    // A double outline stays visible over light grass and dark roofs.
    for (const d of [-1, 1]) {
      for (const k of [-1, 1]) {
        const len = k === 1 || h === 4 ? 12 : 5;
        for (let j = -1; j <= 1; j++) {
          line(
            x + d * 12,
            y + j,
            x + d * (12 - len),
            y + (k * len * 7) / 12 + j,
            j === 0 ? 1 : 0,
          );
        }
      }
    }
    const top = Math.max(14, y - h - 10 + Math.round(1.5 * Math.sin(t / 5)));
    for (let j = 0; j < 9; j++) {
      const w = Math.min(6, 8 - j);
      line(x - w, top + j, x + w, top + j, 0);
      if (j && w > 1) line(x - w + 1, top + j, x + w - 1, top + j, 1);
    }
  }
}
type Mode =
  | "title"
  | "island"
  | "build"
  | "clear"
  | "council"
  | "goal"
  | "reset"
  | "result";
function create() {
  let realm = settlement(),
    saved = false,
    mode: Mode = "title",
    t = 0,
    index = 0,
    policy = 0,
    repeat = 0;
  let alert = "",
    timer = 0,
    failed = false;
  const demo = settlement().tiles;
  demo[6] = "Mill";
  demo[14] = "Cottage";
  demo[16] = "Garden";
  demo[18] = "Farm";
  demo[21] = "Fishery";
  demo[7] = "Cottage";
  function toast(s: string) {
    alert = s;
    timer = 45;
  }
  function persist(api: CartAPI) {
    api.setScore(rank(realm));
    failed = !api.save?.(JSON.stringify(realm));
    if (!failed) saved = true;
  }
  function init(api: CartAPI) {
    const existing = restore(api.load?.() ?? null);
    if (existing) {
      realm = existing;
      saved = true;
    }
    api.setScore(rank(realm));
  }
  function open() {
    mode = realm.turn === 16 && !realm.free ? "result" : "island";
  }
  function update(api: CartAPI) {
    t++;
    if (timer) timer--;
    const { up, down, left, right, a, b } = api.input;
    const dx = Number(right.pressed) - Number(left.pressed),
      dy = Number(down.pressed) - Number(up.pressed),
      move = dx || dy;
    const i = realm.cursor,
      p = realm.tiles[i]!;
    if (b.pressed) {
      timer = 0;
      if (mode === "island") {
        policy = 0;
        mode = "council";
      } else if (mode === "title") {
        if (saved) mode = "reset";
      } else if (mode === "reset") mode = "title";
      else if (mode === "result") {
        realm.free = true;
        persist(api);
        mode = "island";
      } else mode = "island";
      return;
    }
    switch (mode) {
      case "title":
        if (a.pressed) {
          open();
          if (!saved) mode = "goal";
        }
        break;
      case "reset":
        if (a.pressed) {
          realm = settlement();
          mode = "goal";
          persist(api);
        }
        break;
      case "goal":
        if (a.pressed) {
          mode = "island";
          if (!saved) persist(api);
        }
        break;
      case "island": {
        if (a.pressed) {
          timer = 0;
          index = 0;
          mode = p === "Meadow" ? "build" : p === "Castle" ? "goal" : "clear";
          return;
        }
        const keys = [up, down, left, right];
        let dir = keys.findIndex((k) => k.pressed);
        if (dir === -1) {
          dir = keys.findIndex((k) => k.held);
          if (dir === -1) {
            repeat = 0;
            return;
          }
          if (repeat) {
            repeat--;
            return;
          }
        }
        const next = i + [-5, 5, -1, 1][dir]!;
        if (neighbors(i).includes(next)) {
          realm.cursor = next;
          timer = 0;
          api.beep(390, 24);
        }
        repeat = 6;
        break;
      }
      case "build": {
        if (move) {
          index = (index + move + buildings.length) % buildings.length;
          timer = 0;
          api.beep(460, 30);
        }
        if (!a.pressed) break;
        const plot = buildings[index]!;
        if (plot === "Fishery" && !coast(i)) {
          toast("Needs coast");
          break;
        }
        if (prices[plot] > realm.wood) {
          toast("Need more wood");
          break;
        }
        realm.wood -= prices[plot];
        realm.tiles[i] = plot;
        mode = "island";
        timer = 0;
        api.vibrate(24);
        api.play([
          [440, 60],
          [660, 90],
        ]);
        persist(api);
        break;
      }
      case "clear":
        if (a.pressed) {
          realm.tiles[i] = "Meadow";
          realm.wood = cap(realm.wood + (p === "Forest" ? 2 : 1));
          mode = "island";
          api.sound({ waveform: "noise", duration: 95, decay: 90 });
          persist(api);
        }
        break;
      case "council": {
        if (move) {
          policy = (policy + move + 3) % 3;
          api.beep(550, 35);
        }
        if (!a.pressed) break;
        const { hungry, ...next } = forecast(realm, policy);
        toast(
          hungry
            ? "Food shortage"
            : next.people > realm.people
              ? "New villager!"
              : next.people < realm.people
                ? "Villager left"
                : seasons[next.turn % 4]!,
        );
        realm = next;
        open();
        persist(api);
        api.play([
          [330, 65],
          [494, 65],
          [659, 140],
        ]);
        break;
      }
      case "result":
        if (a.pressed) api.gameOver(rank(realm));
        break;
    }
  }
  function describe(i: number, p: Plot) {
    const n = yieldAt(realm, i, p);
    switch (p) {
      case "Castle":
        return "A Royal charter";
      case "Meadow":
        return "A Build";
      case "Forest":
        return "A Chop +2 wood";
      case "Farm":
        return realm.turn % 4 === 3
          ? "Dormant in winter"
          : "+" + n + " food / season";
      case "Cottage":
        return "+3 beds";
      case "Sawmill":
        return "+" + n + " wood / season";
      case "Garden":
        return n ? "+1 joy / season" : "Needs cottage";
      case "Fishery":
        return coast(i) ? "+2 food year round" : "Coast only";
      case "Mill":
        return near(realm, i, "Farm") + " farms +2 each";
    }
  }
  function draw(g: GfxAPI) {
    g.clear(1);
    const center = (s: string, y: number, c: Bit = 0, k = 1) =>
      g.text(s, Math.round(64 - 3 * s.length * k), y, c, k);
    const bar = (y: number, h: number, c: Bit = 0) =>
      g.rect(0, y, 128, h, c, true);
    const season = seasons[realm.turn % 4]!,
      year = Math.floor(realm.turn / 4) + 1;
    const i = realm.cursor,
      p = realm.tiles[i]!;
    if (mode === "title" || mode === "result") {
      drawIsland(
        g,
        mode === "title" && !saved ? demo : realm.tiles,
        t,
        false,
        -1,
        4,
      );
      bar(0, 26, 1);
      if (mode === "title") {
        center("Little", 1);
        center("Kingdom", 10, 0, 2);
        bar(102, 26, 1);
        center(saved ? "A Resume" : "A Settle", 104, 0, 2);
        if (saved) center("B New island", 120);
      } else {
        center(won(realm) ? "Golden age" : "Year four", 1, 0, 2);
        center("Score " + rank(realm), 17);
        bar(102, 26, 1);
        center(realm.people + " folk  " + realm.joy + " joy", 104);
        center("A End   B Continue", 117);
      }
      return;
    }
    if (mode === "reset" || mode === "goal") {
      g.pet(8, 6, 2, 0);
      g.owner(96, 2, 2, 0);
      center(mode === "reset" ? "Reset?" : "Charter", 10);
      bar(30, 1);
      const lines =
        mode === "reset"
          ? ["Replace this island?", "Your old kingdom", "will be lost."]
          : [
              "End year 4 with",
              "12 folk and 8 joy.",
              "Build on meadows.",
              "B opens council.",
              "Each vote advances",
              "one season.",
            ];
      lines.forEach((s, j) => center(s, 35 + j * 12));
      bar(111, 17);
      center(mode === "reset" ? "A Replace   B Back" : "A To island", 116, 1);
      return;
    }
    if (mode === "council") {
      const next = forecast(realm, policy);
      bar(0, 14);
      center(season + "  Y" + year, 4, 1);
      center("< " + policies[policy] + " >", 19);
      center(
        ["Normal harvest", "+3 wood  -2 joy", "-4 food  +2 joy"][policy]!,
        31,
      );
      const stat = (label: string, v: number, n: number, y: number) => {
        g.text(label, 5, y, 0);
        g.text(String(v), 53, y, 0);
        g.text(">", 76, y, 0);
        g.text(String(n), 94, y, 0);
      };
      stat("Food", realm.food, next.food, 45);
      stat("Wood", realm.wood, next.wood, 56);
      stat("Joy", realm.joy, next.joy, 67);
      stat("Folk", realm.people, next.people, 78);
      center(
        next.hungry
          ? "Food shortage!"
          : realm.people > beds(realm)
            ? "Not enough beds"
            : realm.people === beds(realm)
              ? "Build more homes"
              : "Beds " + realm.people + "/" + beds(realm),
        94,
      );
      bar(110, 18);
      center("A Vote    B Back", 115, 1);
      return;
    }
    const building = mode === "build";
    const preview = building ? [...realm.tiles] : realm.tiles;
    if (building) preview[i] = buildings[index]!;
    drawIsland(g, preview, t, realm.turn % 4 === 3, i);
    bar(0, 13);
    // Head, wheat, log and heart.
    for (const [j, n] of [
      realm.people,
      realm.food,
      realm.wood,
      realm.joy,
    ].entries()) {
      const x = 6 + j * 32;
      g.text(String(n), x + 6, 3);
      if (j === 0) {
        g.circle(x, 4, 2, 1, true);
        g.rect(x - 3, 8, 7, 3, 1, true);
      }
      if (j === 1) {
        g.line(x, 2, x, 10);
        for (const d of [-1, 1])
          for (let k = 0; k < 3; k++)
            g.line(x, 5 + 2 * k, x + 3 * d, 3 + 2 * k);
      }
      if (j === 2) {
        g.circle(x - 1, 7, 3);
        g.pset(x - 1, 7);
        g.line(x - 2, 4, x + 2, 1);
        g.line(x + 2, 8, x + 4, 6);
        g.line(x + 2, 1, x + 4, 3);
        g.line(x + 4, 3, x + 4, 6);
      }
      if (j === 3) {
        g.circle(x - 2, 5, 2, 1, true);
        g.circle(x + 2, 5, 2, 1, true);
        for (let k = 0; k < 5; k++) g.line(x - k, 10 - k, x + k, 10 - k);
      }
    }
    bar(102, 26, 1);
    if (building) {
      const plot = buildings[index]!;
      center("< " + plot + " " + prices[plot] + " wood >", 104);
      center(timer ? alert : describe(i, plot), 117);
    } else if (mode === "clear") {
      bar(89, 39, 1);
      center(p === "Forest" ? "Feeds sawmills" : describe(i, p), 91);
      center(p + "  " + (p === "Forest" ? "+2" : "+1") + " wood", 104);
      center(p === "Forest" ? "A Chop   B Back" : "A Remove  B Back", 117);
    } else {
      center(timer ? alert : season + " " + year + " / " + p, 104);
      center(
        failed
          ? "Save failed"
          : p === "Meadow"
            ? "A Build    B Vote"
            : p === "Castle"
              ? "A Goal     B Vote"
              : p === "Forest"
                ? "A Chop     B Vote"
                : "A Info     B Vote",
        117,
      );
    }
  }
  function page(label: string, lines: string[]) {
    return {
      label,
      draw(g: GfxAPI) {
        lines.forEach((s, i) => g.text(s, 4, 4 + 12 * i));
      },
    };
  }
  return {
    menuPages: [
      page("How to", [
        "Move to a meadow.",
        "A build. Pick with",
        "arrows. A confirms.",
        "B cancels.",
        "B on island: vote.",
        "Choose a policy.",
        "A ends the season.",
        "Castle shows goal.",
        "Saves after changes.",
      ]),
      page("Harvest", [
        "Folk eat 1 each.",
        "Farm: 3 except in",
        "winter. Each mill",
        "next door adds 2.",
        "Fishery: 2 always.",
        "Castle: 1 wood.",
        "Sawmill: 1 wood per",
        "adjacent forest.",
        "Chop trees for 2.",
      ]),
      page("Growth", [
        "3 spare food plus",
        "5 joy and a bed",
        "attract a villager.",
        "Hunger costs 3 joy.",
        "Winter and 9+ folk",
        "each cost 1 joy.",
        "Gardens by homes",
        "give 1 joy. Aim for",
        "12 folk and 8 joy.",
      ]),
    ],
    init,
    draw,
    update,
  };
}
const cart: Cart = {
  meta: {
    id: "little-kingdom",
    title: "Kingdom",
    author: "ai-steered",
    version: 1,
  },
  create,
};
export default cart;
