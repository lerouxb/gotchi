import type { Cart, CartAPI, GfxAPI, Bit } from "../types";

// Grid coordinates run east and south. Water beyond the chart is open sea.
const island = [
  "~~~~~~~~~~~~~~~~~~~",
  "~~~.F.~~~~~~..L.~~~",
  "~~.....~~~~~..^.~~~",
  "~~^...^~~~~~~==~~~~",
  "~~~===~~...~~..C.~~",
  "~~..^~~..T..~....~~",
  "~~....~.....~^..~~~",
  "~.P...~.^.^.~~=~~~~",
  "~..^.~...|.S.~=~.W~",
  "~~...~~..|..~~=...~",
  "~~~..~~^.|.^~.==..~",
  "~~^..~~..|.....^~~~",
  "~~.N.....|.^.~~~~~~",
  "~~~..~~B.|..^.~~~~~",
  "~~~~~~~..|.D..~~~~~",
  "~~~~~~~~~|~~~~~~~~~",
  "~~~~~~~~~|~~~~~~~~~",
  "~~~~~~~~~~~~~~~~~~~",
];
const cave = [
  "###########",
  "#..J#..O..#",
  "#.#.#.###.#",
  "#.#...#...#",
  "#.#####.#.#",
  "#...1...#.#",
  "###.#.###.#",
  "#X..#...2.#",
  "#.#####.#.#",
  "#...3...#.#",
  "#########E#",
];
const dx = [0, 1, 0, -1],
  dz = [-1, 0, 1, 0],
  compass = ["N", "E", "S", "W"];
const labels: Record<string, string> = {
  B: "Boat shed",
  N: "Tide lock",
  D: "Tide board",
  W: "Wreck",
  C: "Sea cave",
  S: "Trapdoor",
  T: "Light tower",
  L: "Lookout",
  P: "Sun shrine",
  F: "Sun stone",
  E: "Cave mouth",
  X: "Hatch",
  J: "Journal",
  O: "Oil tank",
  "1": "Valve I",
  "2": "Valve II",
  "3": "Valve III",
};
const start = () => ({
  x: 9,
  z: 16,
  d: 0,
  under: false,
  lamp: false,
  boots: false,
  rope: false,
  tide: false,
  rune: false,
  prism: false,
  oil: false,
  hatch: false,
  notes: 0,
  valves: 0,
  view: false,
  lit: false,
  seen: [] as number[],
});
type State = ReturnType<typeof start>;
const tile = (under: boolean, x: number, z: number) =>
  (under ? cave : island)[z]?.[x] ?? (under ? "#" : "~");
function height(under: boolean, x: number, z: number) {
  if (under) return tile(true, x, z) === "#" ? 1.8 : 0;
  const ch = tile(false, x, z);
  if (ch === "~") return -0.31;
  if (ch === "=") return -0.1;
  if ((x <= 5 && z <= 10) || (x >= 12 && z <= 2)) return 1.15;
  return 0;
}
function restore(raw: string | null) {
  if (!raw) return;
  try {
    const v = JSON.parse(raw);
    if (
      !v ||
      Object.entries(start()).some(([k, value]) => typeof value !== typeof v[k])
    )
      return;
    if (
      ![v.x, v.z, v.d, v.valves, v.notes].every(Number.isInteger) ||
      v.d < 0 ||
      v.d > 3 ||
      v.valves < 0 ||
      v.valves > 7 ||
      v.notes < 0 ||
      v.notes > 7
    )
      return;
    if (
      !Array.isArray(v.seen) ||
      v.seen.length > cave.length * cave[0]!.length ||
      !v.seen.every((n: number) => Number.isInteger(n) && n >= 0 && n < 121)
    )
      return;
    if (
      !".|=123".includes(tile(v.under, v.x, v.z)) ||
      (v.under && !v.lamp) ||
      (v.view && v.under)
    )
      return;
    return v as State;
  } catch {
    return;
  }
}
const bit = (n: number) => n as Bit;
const pattern = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function ink(x: number, y: number, shade: number): Bit {
  return shade > pattern[(x & 3) + 4 * (y & 3)]! ? 1 : 0;
}
const sizes: Record<string, number> = {
  T: 4.9,
  B: 1.55,
  N: 1.55,
  W: 1.9,
  S: 0.62,
  P: 1.8,
  F: 1.3,
  D: 1,
  C: 1.8,
  L: 1.6,
  "^": 2.1,
  X: 1.3,
  E: 1.5,
  J: 0.8,
  O: 1.1,
};
function paint(ch: string) {
  // Transparent one-bit cutouts in world space. A pale rim keeps silhouettes
  // legible against cliff faces and the unlit interior of the caves.
  const w = 41,
    h = ch === "T" ? 92 : 42,
    data = new Int8Array(w * h).fill(-1);
  function put(x: number, y: number, c = 1) {
    const u = Math.round(x) + 20,
      v = h - 1 - Math.round(y);
    if (u >= 0 && v >= 0 && u < w && v < h) data[v * w + u] = c;
  }
  function rect(x: number, y: number, a: number, b: number, c = 1) {
    for (let i = 0; i < a; i++)
      for (let j = 0; j < b; j++) put(x + i, y + j, c);
  }
  function disc(x: number, y: number, r: number, c = 1) {
    for (let i = -r; i <= r; i++)
      for (let j = -r; j <= r; j++)
        if (i * i + j * j <= r * r) put(x + i, y + j, c);
  }
  if (ch === "T") {
    for (let j = 0; j < 68; j++) {
      const r = 15 - Math.floor(j / 10);
      rect(-r, j, r * 2 + 1, 1);
      if (j < 23 || (j >= 35 && j < 54)) rect(-r + 2, j, 2 * r - 6, 1, 0);
      if (j % 6 === 0) rect(-r + 2, j, 4, 1);
      if (j % 5 === 1) put(4, j);
    }
    rect(-4, 0, 9, 13);
    disc(0, 12, 4);
    put(2, 7, 0);
    for (const y of [16, 41, 49]) rect(-2, y, 4, 4);
    rect(-14, 65, 29, 3);
    rect(-14, 72, 29, 1);
    for (let i = -14; i <= 14; i += 4) rect(i, 67, 1, 6);
    rect(-8, 67, 17, 14);
    rect(-6, 69, 13, 10, 0);
    for (let i = -4; i <= 4; i += 4) rect(i, 69, 1, 10);
    for (let i = 0; i < 8; i++) rect(-10 + i, 80 + i, 21 - i * 2, 1);
    rect(0, 87, 1, 5);
  } else if (ch === "^") {
    rect(-2, 0, 5, 19);
    for (let j = 0; j < 36; j++) {
      const r = Math.floor(j * 0.39 * (0.8 + 0.2 * Math.sin(j * 0.68)));
      rect(-r, 40 - j, 2 * r + 1, 1);
      if (j % 3 === 0) rect(-r, 40 - j, Math.floor(r * 0.6), 1, 0);
    }
  } else if (ch === "B" || ch === "N") {
    rect(-18, 0, 37, 23);
    rect(-16, 1, 31, 20, 0);
    rect(-16, 22, 6, 13);
    for (let j = 0; j < 17; j++) {
      rect(-20 + j, 22 + j, 41 - 2 * j, 1);
      rect(-15 + j, 22 + j, 31 - 2 * j, 1, 0);
    }
    rect(-4, 0, 9, 17);
    put(2, 7, 0);
    disc(0, 25, 4);
    disc(0, 25, 2, 0);
    for (const x of [-13, 7]) {
      rect(x, 8, 7, 8);
      rect(x + 3, 8, 1, 8, 0);
      rect(x, 12, 7, 1, 0);
    }
    if (ch === "N") {
      disc(0, 25, 6);
      rect(-1, 20, 2, 10, 0);
      rect(-5, 25, 11, 2, 0);
    }
  } else if (ch === "C" || ch === "E") {
    disc(0, 18, 18);
    rect(-19, 0, 39, 20);
    for (let y = 2; y < 35; y += 5)
      for (let x = -18; x < 19; x += 6)
        if (Math.hypot(x, y - 17) < 18) rect(x, y, 4, 1, 0);
    disc(0, 16, 13);
    rect(-13, 0, 27, 17);
    disc(0, 15, 11, ch === "C" ? 0 : 1);
    rect(-11, 1, 23, 14, ch === "C" ? 0 : 1);
    if (ch === "C") {
      disc(0, 14, 10);
      rect(-10, 0, 21, 15);
    }
  } else if (ch === "W") {
    for (let j = 0; j < 11; j++) rect(-13 - j / 2, j, 27 + j, 1);
    for (let j = 0; j < 40; j++) rect(-3 + j / 6, j, 2, 1);
    for (let j = 0; j < 21; j++)
      rect(4, 13 + j, 14 - Math.floor(j * 0.62), 1, j % 7 === 0 ? 1 : 0);
    rect(-13, 21, 27, 2);
    rect(-12, 5, 24, 1, 0);
    rect(2, 36, 9, 4);
  } else if (ch === "P" || ch === "L" || ch === "F") {
    rect(-15, 0, 31, 3);
    rect(-12, 3, 25, 3);
    for (const i of [-10, 6]) {
      rect(i, 6, 5, 24);
      rect(i + 1, 7, 1, 21, 0);
    }
    rect(-15, 30, 31, 4);
    for (let i = 0; i < 6; i++) rect(-12 + 2 * i, 34 + i, 25 - i * 4, 1);
    if (ch === "P") {
      disc(0, 18, 6);
      disc(0, 18, 4, 0);
      disc(0, 18, 2);
    } else if (ch === "F") {
      disc(0, 19, 4);
      for (let i = 0; i < 8; i++)
        put(Math.cos(i * 0.785) * 6, 19 + Math.sin(i * 0.785) * 6);
    } else {
      rect(-5, 8, 11, 13);
      rect(-4, 10, 9, 10, 0);
      for (let y = 12; y <= 18; y += 3) rect(-3, y, 6, 1);
    }
  } else if (ch === "O") {
    rect(-11, 1, 23, 31);
    rect(-9, 2, 16, 29, 0);
    for (const y of [3, 14, 26, 32]) rect(-12, y, 25, 3);
    rect(-6, 35, 6, 4);
  } else if (ch === "S" || ch === "X") {
    rect(-18, 0, 37, 30);
    rect(-15, 2, 31, 25, 0);
    for (let i = -12; i <= 12; i += 6) rect(i, 2, 2, 25);
    rect(-17, 11, 35, 4);
    disc(0, 17, 4);
  } else {
    rect(-2, 0, 5, 24);
    rect(-18, 16, 37, 23);
    rect(-16, 18, 33, 19, 0);
    for (let j = 0; j < 3; j++) rect(-11, 22 + j * 5, 21 - j * 3, 2);
  }
  const out = data.slice();
  for (let i = 0; i < data.length; i++)
    if (data[i] === 1)
      for (const d of [-w, w, -1, 1])
        if (out[i + d] === -1 && Math.abs((i % w) - ((i + d) % w)) < 2)
          out[i + d] = 0;
  return { w, h, data: out };
}
const art = new Map(Object.keys(sizes).map((k) => [k, paint(k)]));
type Camera = { x: number; z: number; angle: number; y: number };
function landscape(
  g: GfxAPI,
  s: State,
  c: Camera,
  t: number,
  depth: Float32Array,
) {
  const sin = Math.sin(c.angle),
    cos = Math.cos(c.angle),
    focal = 77,
    horizon = s.view ? 31 : 60;
  const sun = 64 + Math.sin(-0.42 - c.angle) * 125;
  const sky = s.under ? 1 : 0;
  g.clear(bit(sky));
  depth.fill(Infinity);
  if (!s.under) {
    // Silhouette of the mainland, moving clouds and the evening sun.
    for (let x = 0; x < 128; x++) {
      const a = c.angle + Math.atan((x - 64) / focal);
      const ridge = Math.floor(
        5 + 3 * Math.sin(a * 7) + 2 * Math.sin(a * 18) + Math.cos(a * 35),
      );
      for (let y = 0; y < horizon; y++) {
        if (y >= horizon - ridge) {
          g.pset(x, y, ink(x, y, 10));
          continue;
        }
        const dy = y - horizon + 24;
        if (Math.cos(-0.42 - c.angle) > 0 && (x - sun) ** 2 + dy * dy < 130) {
          if (y % 4 === 0 && dy > 1) g.pset(x, y);
          continue;
        }
        const cloud =
          Math.sin(a * 8 + t / 290) +
          Math.cos(a * 23 + t / 160) +
          Math.sin(a * 37 + t / 180);
        if (Math.abs(y - 21) < cloud * 1.7 + 1 || Math.abs(y - 38) < cloud + 1)
          continue;
        if (y < horizon - 33) g.pset(x, y, ink(x, y, y < horizon - 41 ? 6 : 3));
      }
    }
    for (let i = 0; i < 3; i++) {
      const a = 0.23 + i * 0.11 - c.angle + 0.14 * Math.sin(t / 65);
      if (Math.cos(a) < 0) continue;
      const x = 64 + Math.round(95 * Math.sin(a)),
        y = horizon - 22 - i * 4;
      for (const d of [-1, 1])
        g.line(x, y, x + d * 3, y - 1 - Math.round(Math.sin(t / 4 + i)));
    }
  }
  // Trace one ray per column. Project each crossed tile's floor and
  // exposed cliff face independently so the view works from above too.
  for (let x = 0; x < 128; x++) {
    const k = (x - 64) / focal,
      rx = sin + k * cos,
      rz = -cos + k * sin;
    let ix = Math.floor(c.x),
      iz = Math.floor(c.z);
    const sx = rx >= 0 ? 1 : -1,
      sz = rz >= 0 ? 1 : -1;
    const ax = 1 / Math.max(1e-8, Math.abs(rx)),
      az = 1 / Math.max(1e-8, Math.abs(rz));
    let tx = ax * (rx > 0 ? ix + 1 - c.x : c.x - ix),
      tz = az * (rz > 0 ? iz + 1 - c.z : c.z - iz);
    let entry = 0.01,
      prior = height(s.under, ix, iz),
      side = false;
    for (let j = 0; j < 52; j++) {
      const out = Math.min(tx, tz),
        h = height(s.under, ix, iz),
        ch = tile(s.under, ix, iz);
      const bottom = horizon + ((c.y - h) * focal) / entry;
      if (h > prior) {
        const u = side ? c.z + entry * rz : c.x + entry * rx;
        for (
          let y = Math.max(0, Math.ceil(bottom));
          y < Math.min(128, horizon + ((c.y - prior) * focal) / entry);
          y++
        ) {
          const id = y * 128 + x;
          if (depth[id]! <= entry) continue;
          const v = ((horizon - y) * entry) / focal + c.y;
          const row = Math.floor(v * 6 + Math.sin(7 * u) * 0.12);
          const crack =
            (Math.floor(u * 32 + row * 5) & 15) === 0 ||
            Math.floor(v * 40 + Math.sin(7 * u)) % 7 === 0;
          const dark = s.under
            ? Math.min(15, 4 + entry * 2 + Math.abs(x - 64) * 0.05)
            : side
              ? 10
              : 5;
          g.pset(x, y, crack ? 1 : ink(x, y, dark));
          depth[id] = entry;
        }
      }
      if (h < c.y) {
        const top = horizon + ((c.y - h) * focal) / out;
        for (
          let y = Math.max(0, Math.ceil(top));
          y < Math.min(128, bottom);
          y++
        ) {
          const id = y * 128 + x,
            d = ((c.y - h) * focal) / (y - horizon);
          if (d >= depth[id]!) continue;
          const u = c.x + d * rx,
            v = c.z + d * rz;
          let shade = 0;
          if (ch === "~" || ch === "=") {
            const wave =
              (Math.floor((x + Math.sin(y * 73) * 37 + t * 0.45) / 9) +
                y * 29) %
              7;
            shade = ch === "=" ? 5 : 12;
            if (
              wave === 0 ||
              (y % 8 === 0 && wave < 3) ||
              (Math.abs(x - sun) < 12 && y % 3 === 0)
            )
              shade = 0;
            if (ch === "=" && y % 8 === 2) shade = 13;
          } else if (ch === "|") {
            const edge = Math.abs(u - ix - 0.5);
            if (
              edge > 0.44 ||
              Math.floor(v * 48) % 8 === 0 ||
              (edge > 0.36 && Math.floor(v * 24) % 4 === 1)
            )
              shade = 16;
            else if (
              edge > 0.4 ||
              Math.floor(u * 70 + Math.sin(22 * v)) % 13 === 0
            )
              shade = 7;
          } else {
            const r = (Math.floor(u * 16) * 37 + Math.floor(v * 16) * 17) & 63;
            if (s.under)
              shade = Math.min(15, 2 + d * 2 + Math.abs(x - 64) * 0.05);
            else shade = h > 0 ? 4 : 1;
            if (r < 3 || r === 12) shade = 13;
            if (
              "123".includes(ch) &&
              Math.hypot(u - ix - 0.5, v - iz - 0.5) < 0.34
            )
              shade = s.valves & (1 << (Number(ch) - 1)) ? 6 : 15;
          }
          g.pset(x, y, ink(x, y, shade));
          depth[id] = d;
        }
      }
      if (ch === "#" || entry > 32) break;
      prior = h;
      side = tx < tz;
      if (side) {
        ix += sx;
        entry = tx;
        tx += ax;
      } else {
        iz += sz;
        entry = tz;
        tz += az;
      }
    }
    if (!s.under)
      for (let y = horizon; y <= horizon + 12; y++)
        if (depth[y * 128 + x] === Infinity) g.pset(x, y, ink(x, y, 11));
  }
  const area = s.under ? cave : island;
  for (let j = 0; j < area.length; j++)
    for (let i = 0; i < area[j]!.length; i++) {
      const ch = area[j]![i]!,
        sprite = art.get(ch);
      if (!sprite || (ch === "T" && s.view)) continue;
      const a = i + 0.5 - c.x,
        b = j + 0.5 - c.z,
        d = a * sin - b * cos;
      if (d < 0.08) continue;
      const mid = 64 + ((a * cos + b * sin) * focal) / d;
      const base = horizon + ((c.y - height(s.under, i, j)) * focal) / d;
      // Frame smaller landmarks when you step up to their interaction tile.
      const projected = (sizes[ch]! * focal) / d;
      const scale =
        (ch === "T" || ch === "^" ? projected : Math.min(projected, 96)) /
        sprite.h;
      const left = mid - (sprite.w * scale) / 2;
      for (
        let x = Math.max(0, Math.ceil(left));
        x < Math.min(128, left + sprite.w * scale);
        x++
      ) {
        const col = Math.floor((x - left) / scale);
        for (
          let y = Math.max(0, Math.ceil(base - sprite.h * scale));
          y < Math.min(128, base);
          y++
        ) {
          const id = y * 128 + x;
          if (depth[id]! < d - 0.01) continue;
          const pixel =
            sprite.data[
              col + Math.floor(sprite.h - (base - y) / scale) * sprite.w
            ];
          if (pixel === 1 || pixel === 0) {
            g.pset(x, y, pixel);
            depth[id] = d;
          }
        }
      }
    }
  if (s.boots && !s.under && !s.lit && !s.view) {
    // Brief squalls sweep across the tidal flats.
    if (t % 2400 < 230)
      for (let i = 0; i < 58; i++) {
        const y = (i * 17 + t * 4) % 128,
          x = (i * 43 + 128 - (t % 128)) % 128;
        g.line(x, y, x - 1, y + 4, ink(x, y, 8));
      }
  }
  if (s.view) {
    for (let x = 0; x < 128; x += 22) g.rect(x, 89, 3, 39, 1, true);
    g.rect(0, 87, 128, 5, 1, true);
    g.line(0, 89, 127, 89, 0);
    g.rect(0, 108, 128, 3, 1, true);
  }
}
type Mode =
  | "title"
  | "walk"
  | "map"
  | "log"
  | "story"
  | "lock"
  | "sun"
  | "lens"
  | "end"
  | "reset";
function create() {
  let s = start(),
    mode: Mode = "title",
    saved = false,
    failed = false,
    t = 0,
    repeat = 0,
    tween = 0;
  let focus = 0,
    logPage = 0;
  function places() {
    return [
      objective(),
      ...(s.under ? "EOXJ123" : "BDNWCLFPTS")
        .split("")
        .filter((ch) => ch !== objective()),
    ];
  }
  let heading = "",
    pages: string[] = [],
    after: Mode = "walk",
    notice = "",
    timer = 0;
  let digits = [0, 0, 0],
    cursor = 0;
  const depth = new Float32Array(128 * 128);
  const old: Camera = { x: 0, z: 0, y: 0, angle: 0 };
  function camera(): Camera {
    return {
      x: s.view ? 9.5 : s.x + 0.5,
      z: s.view ? 5.5 : s.z + 0.5,
      y: s.view ? 4.1 : height(s.under, s.x, s.z) + 0.55,
      angle: (s.d * Math.PI) / 2,
    };
  }
  function reveal() {
    if (!s.under) return;
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        const x = s.x + dx,
          z = s.z + dz,
          p = z * 11 + x;
        if (tile(true, x, z) !== "#" && !s.seen.includes(p)) s.seen.push(p);
      }
  }
  const count = () =>
    Number(!!(s.notes & 1)) + Number(!!(s.notes & 2)) + Number(!!(s.notes & 4));
  const score = () =>
    100 *
      [s.lamp, s.boots, s.rope, s.oil, s.prism, s.hatch].filter(Boolean)
        .length +
    count() * 100 +
    (s.lit ? 1000 : 0);
  function commit(api: CartAPI) {
    reveal();
    api.setScore(score());
    failed = !api.save?.(JSON.stringify(s));
    if (!failed) saved = true;
  }
  function say(name: string, lines: string[], next: Mode = "walk") {
    heading = name;
    pages = lines;
    mode = "story";
    after = next;
    timer = 0;
  }
  function hint(text: string) {
    notice = text;
    timer = 44;
  }
  function ahead() {
    return tile(s.under, s.x + dx[s.d]!, s.z + dz[s.d]!);
  }
  function at() {
    return tile(s.under, s.x, s.z);
  }
  function enter(under: boolean, x: number, z: number, d: number) {
    s.under = under;
    s.x = x;
    s.z = z;
    s.d = d;
    tween = 0;
  }
  function puzzle(kind: Mode) {
    mode = kind;
    cursor = 0;
    digits = kind === "lens" ? [1, 3, 2] : [0, 0, 0];
    timer = 0;
  }
  function act(api: CartAPI) {
    if (s.view) {
      if (s.oil && s.prism) {
        puzzle("lens");
        say(
          "Glass rings",
          [
            "Set all beams north./Each turn moves two/rings. The last is/linked to the first.",
          ],
          "lens",
        );
      } else
        say("Lantern room", [
          "The lamp needs both/prism and oil./Down to descend./B opens your chart.",
        ]);
      return;
    }
    const ch = ahead();
    if ("123".includes(at())) {
      const valve = Number(at()) - 1;
      s.valves ^= 1 << valve;
      api.sound({ frequency: 120, endFrequency: 320, duration: 160 });
      hint("Pressure " + s.valves + " / 5");
    } else
      switch (ch) {
        case "B":
          s.lamp = true;
          say("Boat shed", [
            "You take a brass/lantern. Its flame/can light the sea/caves.",
            "A note: Tide boots/in the west lock./The numbers are on/the tide board.",
          ]);
          break;
        case "D":
          s.tide = true;
          say("Tide board", [
            "High water 7 feet./Low water 2 feet./The lock wants high/then low then range.",
          ]);
          break;
        case "N":
          if (s.boots)
            say("Tide lock", ["Empty except for a/pair of dry socks."]);
          else {
            puzzle("lock");
            say(
              "Tide lock",
              [
                "High. Low. Range./Three brass wheels./See tide board by/the south pier.",
              ],
              "lock",
            );
          }
          break;
        case "W":
          s.rope = true;
          s.notes |= 1;
          say("The wreck", [
            "You coil a rope./Walk into a cliff/to climb it. You/can climb down too.",
            "Log 1. I heard a/bell under the fog./No ship should be/this near the reef.",
          ]);
          break;
        case "L":
          s.notes |= 4;
          say("Lookout", [
            "Log 3. I took the/skiff out to them./When the light goes/on we can come home.",
          ]);
          break;
        case "F":
          s.rune = true;
          say("Sun stone", [
            "The seal breaks./Three shadows read:/Sunrise. Noon due/south. Sunset.",
          ]);
          break;
        case "P":
          if (s.prism) say("Sun shrine", ["Only your reflection/remains."]);
          else if (!s.rune)
            say("Sun shrine", [
              "The stone dials are/sealed. Find their/mark on the sun/stone to the north.",
            ]);
          else {
            puzzle("sun");
            say(
              "Sun shrine",
              [
                "The compass stones/turn in your hand./A carving points to/the north sun stone.",
              ],
              "sun",
            );
          }
          break;
        case "C":
          if (!s.lamp)
            say("Black water", [
              "It is too dark./Find a light in the/boat shed.",
            ]);
          else {
            enter(true, 9, 9, 0);
            say("Sea caves", [
              "Set pressure to 5./Stand on a black/plate and press A./B charts your path.",
            ]);
          }
          break;
        case "E":
          enter(false, 15, 5, 2);
          break;
        case "J":
          s.notes |= 2;
          say("Wet journal", [
            "Log 2. I hid the/oil here. The glass/went to the shrine/above the west wall.",
          ]);
          break;
        case "X":
          s.hatch = true;
          enter(false, 10, 8, 3);
          say("Shortcut", [
            "You lift the hatch/from below. Now you/can use either exit.",
          ]);
          break;
        case "S":
          if (!s.hatch)
            say("Trapdoor", [
              "Bolted from below./A wet draught smells/of lamp oil.",
            ]);
          else enter(true, 2, 7, 1);
          break;
        case "O":
          if (s.valves !== 5 && !s.oil)
            say("Oil tank", [
              "Need pressure 5./Valve I adds 1./Valve II adds 2./Valve III adds 4.",
            ]);
          else {
            s.oil = true;
            say("Lamp oil", [
              "A flask of oil for/the beacon. The west/hatch leads back to/the tower road.",
            ]);
          }
          break;
        case "T":
          s.view = true;
          s.d = 2;
          tween = 0;
          say("Spiral stair", [
            "You climb above the/fog. Left and right/to look around./Down to descend.",
          ]);
          break;
        default:
          hint("B Chart and log");
          return;
      }
    commit(api);
    api.beep(550, 60);
  }
  function solve(api: CartAPI) {
    const code = digits.join("");
    if (mode === "lens") {
      digits[cursor] = (digits[cursor]! + 1) % 4;
      const other = (cursor + 1) % 3;
      digits[other] = (digits[other]! + 1) % 4;
      if (digits.some((n) => n !== 0)) {
        api.beep(392, 45);
        return;
      }
      s.lit = true;
      say(
        "First light",
        [
          "The lens shudders./A white line sweeps/the bay. A bell/answers in the dark.",
          count() === 3
            ? "You know the sound./The keeper steers a/skiff home with six/children aboard."
            : "A skiff appears in/the light. Someone/on the bow holds a/lantern high.",
        ],
        "end",
      );
    } else if (mode === "lock" && code === "725") {
      s.boots = true;
      say("Tide boots", [
        "You can now wade/in striped shallows./Reach the wreck or/the eastern cave.",
      ]);
    } else if (mode === "sun" && code === "123") {
      s.prism = true;
      say("Prism", [
        "You lift a cut glass/prism. A rainbow/runs down the cliff/onto the sea.",
      ]);
    } else {
      hint("Still locked");
      api.beep(105, 100);
      return;
    }
    commit(api);
    api.play([
      [392, 100],
      [494, 100],
      [587, 140],
      [784, 300],
    ]);
    api.vibrate(65);
  }
  function move(api: CartAPI, i: number) {
    const turn = i === 2 ? -1 : 1;
    Object.assign(old, camera());
    timer = 0;
    if (i >= 2) {
      s.d = (s.d + turn + 4) % 4;
      old.angle = camera().angle - (turn * Math.PI) / 2;
    } else if (s.view) {
      if (i === 0) {
        hint("Down to descend");
        return;
      }
      s.view = false;
      s.d = s.z > 5 ? 0 : s.z < 5 ? 2 : s.x < 9 ? 1 : 3;
      commit(api);
      return;
    } else {
      const x = s.x + dx[s.d]! * (i === 0 ? 1 : -1),
        z = s.z + dz[s.d]! * (i === 0 ? 1 : -1);
      const ch = tile(s.under, x, z);
      if (!".|=123".includes(ch)) {
        hint(
          labels[ch]
            ? i === 0
              ? "A " + labels[ch]
              : "Turn around"
            : ch === "~"
              ? "Deep water"
              : "Blocked",
        );
        return;
      }
      if (ch === "=" && !s.boots) {
        hint("Need tide boots");
        return;
      }
      if (
        !s.rope &&
        Math.abs(height(s.under, x, z) - height(s.under, s.x, s.z)) > 0.9
      ) {
        hint("Need climbing rope");
        return;
      }
      s.x = x;
      s.z = z;
      if ("123".includes(ch))
        hint("A " + labels[ch] + " +" + (1 << (Number(ch) - 1)));
      api.sound({
        waveform: "noise",
        duration: ch === "=" ? 100 : 45,
        decay: 40,
        volume: 1,
      });
    }
    tween = 6;
    commit(api);
  }
  function update(api: CartAPI) {
    t++;
    if (timer) timer--;
    if (tween) tween--;
    const { up, down, left, right, a, b } = api.input;
    const horizontal = Number(right.pressed) - Number(left.pressed),
      vertical = Number(up.pressed) - Number(down.pressed);
    switch (mode) {
      case "title":
        if (saved && b.pressed) mode = "reset";
        else if (a.pressed) {
          if (saved) mode = s.lit ? "end" : "walk";
          else
            say("Gull Rock", [
              "The keeper is gone./Light the tower to/guide the boats/back through fog.",
              "Start at the boat/shed west of the/pier. Look for its/door and press A.",
              "Up/down to walk./Left/right to turn./A use. B chart./Progress autosaves.",
            ]);
        }
        break;
      case "reset":
        if (b.pressed) mode = "title";
        else if (a.pressed) {
          s = start();
          commit(api);
          mode = "walk";
        }
        break;
      case "walk": {
        if (b.pressed) {
          focus = logPage = 0;
          mode = "map";
          return;
        }
        if (a.pressed) {
          timer = 0;
          act(api);
          return;
        }
        const keys = [up, down, left, right];
        let i = keys.findIndex((k) => k.pressed);
        if (i === -1) {
          i = keys.findIndex((k) => k.held);
          if (i === -1) {
            repeat = 0;
            return;
          }
          if (repeat) {
            repeat--;
            return;
          }
        }
        move(api, i);
        repeat = i >= 2 ? 12 : 7;
        break;
      }
      case "map":
      case "log":
        if (mode === "log" && vertical) logPage = 1 - logPage;
        if (mode === "map" && vertical)
          focus = (focus - vertical + places().length) % places().length;
        if (b.pressed) mode = "walk";
        else if (a.pressed || horizontal) mode = mode === "map" ? "log" : "map";
        break;
      case "story":
        if (a.pressed) {
          pages.shift();
          if (!pages.length) mode = after;
        }
        break;
      case "end":
        if (a.pressed) api.gameOver(score());
        break;
      default:
        if (b.pressed) {
          mode = "walk";
          timer = 0;
          return;
        }
        cursor = (cursor + horizontal + 3) % 3;
        if (vertical && mode !== "lens") {
          const n = mode === "lock" ? 10 : 4;
          digits[cursor] = (digits[cursor]! + vertical + n) % n;
          timer = 0;
          api.beep(320, 35);
        }
        if (a.pressed) solve(api);
    }
  }
  function objective() {
    if (s.under) return !s.oil ? "O" : !s.hatch ? "X" : "E";
    return !s.lamp
      ? "B"
      : !s.tide && !s.boots
        ? "D"
        : !s.boots
          ? "N"
          : !s.rope
            ? "W"
            : !s.oil
              ? "C"
              : !s.rune && !s.prism
                ? "F"
                : !s.prism
                  ? "P"
                  : "T";
  }
  function draw(g: GfxAPI) {
    const center = (v: string, y: number, c: Bit = 0, k = 1) =>
      g.text(v, Math.round(64 - 3 * v.length * k), y, c, k);
    const bar = (y: number, h: number, c: Bit = 1) =>
      g.rect(0, y, 128, h, c, true);
    const lines = (v: string[], y: number) =>
      v.forEach((v, i) => g.text(v, 5, y + 12 * i, 0));
    g.clear(1);
    if (mode === "map") {
      const chart = s.under ? cave : island,
        size = s.under ? 8 : 5;
      const pin = places()[focus] ?? objective();
      const mx = (x: number) =>
        Math.round(64 + (x - (chart[0]!.length - 1) / 2) * size);
      const my = (z: number) =>
        Math.round(57 + (z - (chart.length - 1) / 2) * size);
      center(
        (s.under ? "Caves" : "Island") + "   " + compass[s.d] + " facing",
        2,
      );
      let px = 0,
        py = 0;
      for (let j = 0; j < chart.length; j++)
        for (let i = 0; i < chart[j]!.length; i++) {
          const ch = chart[j]![i]!,
            x = mx(i),
            y = my(j);
          if (ch === pin) {
            px = x;
            py = y;
          }
          if (
            ch === "~" ||
            ch === "#" ||
            (s.under && !s.seen.includes(j * 11 + i))
          )
            continue;
          g.rect(x - (size >> 1), y - (size >> 1), size, size, 0, true);
          if (ch === "=") {
            g.line(x - 2, y - 1, x + 2, y - 1);
            g.line(x - 2, y + 1, x + 2, y + 1);
          } else if (ch === "^") g.text("+", x - 2, y - 3);
          else if (labels[ch]) g.rect(x - 1, y - 1, 3, 3, 1, true);
          else if (height(s.under, i, j) > 0) {
            g.pset(x - 1, y - 1);
            g.pset(x + 1, y + 1);
          }
        }
      if (t % 28 < 19) {
        g.circle(px, py, 5, 0);
        g.circle(px, py, 4);
      }
      const x = mx(s.view ? 9 : s.x),
        y = my(s.view ? 5 : s.z);
      g.circle(x, y, 5, 0, true);
      g.circle(x, y, 4, 1, true);
      for (let n = 0; n <= 4; n++)
        for (let a = -2; a <= 2; a++)
          if (Math.abs(a) <= Math.floor((4 - n) * 0.75))
            g.pset(
              x + dx[s.d]! * (n - 1) + dz[s.d]! * a,
              y + dz[s.d]! * (n - 1) - dx[s.d]! * a,
              0,
            );
      bar(104, 12, 0);
      center("+- " + labels[pin], 106, 1);
      center("A Log   B Back", 119);
      return;
    }
    if (mode === "log") {
      center("Keeper log", 3, 0, 2);
      if (logPage) {
        lines(
          [
            s.notes & 1 ? "1 Bell in the fog" : "1 Missing at wreck",
            s.notes & 1 ? "A ship by the reef." : "",
            "",
            s.notes & 2 ? "2 Oil in the cave." : "2 Missing in caves",
            s.notes & 2 ? "Glass above west." : "",
            "",
            s.notes & 4 ? "3 Skiff went out." : "3 Missing up high",
            s.notes & 4 ? "Light the way home." : "",
          ],
          23,
        );
      } else
        lines(
          [
            "Lamp " +
              (s.lamp ? "Y" : "-") +
              "  Boots " +
              (s.boots ? "Y" : "-") +
              "  " +
              count() +
              "/3",
            "Rope " + (s.rope ? "Y" : "-") + "  Prism " + (s.prism ? "Y" : "-"),
            "Oil  " + (s.oil ? "Y" : "-") + "  Hatch " + (s.hatch ? "Y" : "-"),
            s.tide ? "High 7  Low 2" : "Tides by south pier",
            s.rune ? "Rise / Noon / Set" : "Sun stone northwest",
            "Pressure " + s.valves + "/5",
            "Next: " + labels[objective()],
          ],
          24,
        );
      center("+- Logs A Map B Back", 117);
      return;
    }
    const lens = mode === "lens";
    if (lens || mode === "lock" || mode === "sun") {
      center(lens ? "Beacon" : mode === "lock" ? "Tides" : "Shrine", 5, 0, 2);
      center(
        lens
          ? "Point all north"
          : mode === "lock"
            ? "High   Low   Range"
            : "Rise   Noon   Set",
        29,
      );
      for (let i = 0; i < 3; i++) {
        const x = 24 + i * 40,
          n = digits[i]!,
          c = bit(Number(cursor === i));
        g.circle(x, 60, 18, 0);
        g.circle(x, 60, 15, 0, !!c);
        if (lens) {
          const a = dx[n]!,
            b = dz[n]!;
          for (let j = 0; j <= 5; j++)
            g.line(
              x + a * (10 - j) + b * j,
              60 + b * (10 - j) - a * j,
              x + a * (10 - j) - b * j,
              60 + b * (10 - j) + a * j,
              c,
            );
          g.line(x - a * 9, 60 - b * 9, x + a * 6, 60 + b * 6, c);
        } else
          g.text(mode === "lock" ? String(n) : compass[n]!, x - 5, 53, c, 2);
      }
      center(timer ? notice : lens ? "A turns pair" : "Up/down change", 85);
      center(
        lens
          ? "< > Pick a ring"
          : mode === "lock" && s.tide
            ? "High 7   Low 2"
            : "< > Select",
        99,
      );
      center(lens ? "B Leave" : "A Try   B Leave", 116);
      return;
    }
    const c = camera(),
      u = tween / 6;
    if (mode === "title" || mode === "end") {
      c.x = 9.5;
      c.z = 15.8;
      c.angle = 0;
      c.y = 0.62;
    } else if (tween) {
      c.x += (old.x - c.x) * u;
      c.z += (old.z - c.z) * u;
      c.angle += (old.angle - c.angle) * u;
      c.y += (old.y - c.y) * u + Math.sin(u * Math.PI) * 0.035;
    }
    landscape(g, mode === "title" || mode === "end" ? start() : s, c, t, depth);
    if (mode === "title") {
      bar(0, 20);
      center("Lighthouse", 3, 0, 2);
      bar(104, 24);
      center(saved ? "A Resume" : "A Land", 107);
      center(saved ? "B New voyage" : "Gull Rock", 118);
      return;
    }
    if (mode === "end") {
      const sweep = Math.sin(t / 24);
      for (let j = -6; j <= 6; j++) g.line(64, 35, 64 + sweep * 96, 32 + j, 0);
      g.circle(64, 35, 4, 1);
      g.circle(64, 35, 3, 0, true);
      bar(78, 50);
      center("Safe home", 82, 0, 2);
      g.owner(4, 100, 2, 0);
      g.pet(98, 105 + Number(t % 32 < 10), 2, 0);
      center("Logs " + count() + "/3", 102);
      center("A Finish", 116);
      return;
    }
    if (mode === "story" || mode === "reset") {
      bar(58, 70);
      bar(58, 13, 0);
      center(mode === "reset" ? "New voyage?" : heading, 61, 1);
      if (mode === "reset")
        lines(["Replace this save?", "A Replace", "B Cancel"], 79);
      else {
        lines(pages[0]!.split("/"), 74);
        g.text(">", 121, 117, 0);
      }
      return;
    }
    bar(0, 12);
    g.text(compass[s.d]!, 4, 2, 0);
    center(
      s.view
        ? "Gallery"
        : s.under
          ? "Sea caves"
          : height(false, s.x, s.z) > 0
            ? "Cliffs"
            : at() === "="
              ? "Shallows"
              : "Gull Rock",
      2,
    );
    g.text("B Map", 95, 2, 0);
    bar(114, 14);
    const interaction = s.view
      ? s.oil && s.prism
        ? "A Light beacon"
        : "A Check / Down exit"
      : "123".includes(at())
        ? "A " + labels[at()]
        : labels[ahead()]
          ? "A " + labels[ahead()]
          : "Up walk  < > turn";
    center(failed ? "Save failed" : timer ? notice : interaction, 117);
  }
  function page(label: string, lines: string[]) {
    return {
      label,
      draw(g: GfxAPI) {
        lines.forEach((s, i) => g.text(s, 4, 5 + 13 * i));
      },
    };
  }
  return {
    menuPages: [
      page("How to", [
        "Up/down walk.",
        "Left/right turn.",
        "Face a landmark",
        "and tap A to use.",
        "B chart. Up/down",
        "cycles destinations.",
        "A opens your log.",
        "No timer. Autosave.",
      ]),
      page("Chart", [
        "You are the arrow.",
        "Ring marks a goal.",
        "Dotted land: cliffs",
        "Stripes: shallows",
        "Black dots: sites",
        "+ marks a tree",
        "On tower: turn or",
        "down to descend.",
      ]),
      page("Gear", [
        "Walk into shallows",
        "with tide boots.",
        "Rope lets you walk",
        "up and down cliffs.",
        "Lamp lights caves.",
        "Find oil and glass",
        "for the beacon.",
        "Read all 3 logs.",
      ]),
    ],
    init(api: CartAPI) {
      const data = restore(api.load?.() ?? null);
      if (data) {
        s = data;
        saved = true;
      }
      api.setScore(score());
    },
    update,
    draw,
  };
}
const cart: Cart = {
  meta: {
    id: "lighthouse",
    title: "Lighthouse",
    author: "ai-steered",
    version: 1,
  },
  create,
};
export default cart;
