import type { Bit, Cart, CartAPI, GfxAPI } from "../types";

const width = 21,
  height = 6,
  days = 30,
  start = width * 2;
const regions = ["MEADOW", "PINES", "SALT FEN", "RED MESA", "PASS", "CLOUDS"];
const col = (p: number) => p % width;
const row = (p: number) => Math.floor(p / width);
const region = (day: number) => Math.floor(day / 5);
const steps = [1, -width, width, -1];
const adjacent = (a: number, b: number) =>
  Math.abs(col(a) - col(b)) + Math.abs(row(a) - row(b)) === 1;

function distances(open: Set<number>, goal: number, stop = -1) {
  const queue = [goal];
  const dist = Array<number>(width * height).fill(Infinity);
  dist[goal] = 0;
  for (const p of queue) {
    for (const d of steps) {
      const next = p + d;
      if (
        next === stop ||
        !open.has(next) ||
        !adjacent(p, next) ||
        dist[next] !== Infinity
      )
        continue;
      dist[next] = dist[p]! + 1;
      queue.push(next);
    }
  }
  return dist;
}

// The low bits scatter obstacles. Carve a connected crossing through every column.
export function trail(plan: number[], day: number) {
  const open = new Set([start, start + width]);
  const rolls = plan.slice(day * width, (day + 1) * width);
  const rivers = new Set([4 + (rolls[0]! % 5)]);
  if (region(day) !== 3) rivers.add(12 + (rolls[1]! % 5));
  if (region(day) === 2) rivers.add(10);
  let y = row(start);
  for (let x = 0; x < width; x++) {
    const roll = rolls[x]!;
    if (!rivers.has(x)) {
      for (let j = 0; j < height; j++)
        if (roll & (1 << j)) open.add(x + j * width);
      const next =
        x === 0
          ? y
          : Math.min(height - 1, Math.max(0, y + ((roll >> 6) % 5) - 2));
      for (let j = Math.min(y, next); j <= Math.max(y, next); j++)
        open.add(x + j * width);
      y = next;
    }
    open.add(x + y * width);
  }
  const camp = width - 1 + y * width;
  const home = distances(open, start, camp),
    end = distances(open, camp);
  const via = (p: number) => home[p]! + end[p]!;
  const sites = [...open].filter(
    (p) =>
      col(p) >= 4 &&
      col(p) <= 16 &&
      !rivers.has(col(p)) &&
      Number.isFinite(via(p)),
  );
  const detours = sites.filter(
    (p) => via(p) > end[start]! && via(p) <= end[start]! + 10,
  );
  const choices = detours.length ? detours : sites;
  const page = choices[rolls[2]! % choices.length]!;
  const light = via(page) + 7 - region(day);
  return {
    open,
    rivers,
    camp,
    page,
    light,
    scent: distances(open, page, camp),
  };
}
type Trail = ReturnType<typeof trail>;

type Walk = {
  trip: number;
  plan: number[];
  day: number;
  pos: number;
  pet: number;
  moves: number;
  sniff: boolean;
  pages: number;
  sunsets: number;
};
function fresh(api: CartAPI, trip: number): Walk {
  const size = width * days;
  for (let i = 0; i < trip * size; i++) api.rand();
  const plan = Array.from({ length: size }, () =>
    Math.floor(api.rand() * 65536),
  );
  return {
    trip,
    plan,
    day: 0,
    pos: start,
    pet: start + width,
    moves: 0,
    sniff: false,
    pages: 0,
    sunsets: 0,
  };
}
const has = (bits: number, d: number) => !!(bits & (1 << d));
const total = (bits: number) => bits.toString(2).replaceAll("0", "").length;
const finalScore = (s: Walk) => days + total(s.pages) + total(s.sunsets);
function restore(raw?: string | null): Walk | undefined {
  if (!raw) return;
  try {
    const s = JSON.parse(raw);
    const bounded = (v: number, max: number) =>
      Number.isInteger(v) && v >= 0 && v <= max;
    if (
      !bounded(s.day, days - 1) ||
      !bounded(s.trip, 127) ||
      !Array.isArray(s.plan) ||
      s.plan.length !== days * width ||
      !s.plan.every((n: number) => bounded(n, 65535)) ||
      !bounded(s.moves, Number.MAX_SAFE_INTEGER) ||
      typeof s.sniff !== "boolean" ||
      !bounded(s.pages, 2 ** (s.day + 1) - 1) ||
      !bounded(s.sunsets, 2 ** (s.day + 1) - 1)
    )
      return;
    const t = trail(s.plan, s.day);
    if (
      !t.open.has(s.pos) ||
      !t.open.has(s.pet) ||
      !adjacent(s.pos, s.pet) ||
      (!Number.isFinite(t.scent[s.pos]) && s.pos !== t.camp) ||
      (s.pos === t.page && !has(s.pages, s.day)) ||
      has(s.sunsets, s.day) !== (s.pos === t.camp && s.moves <= t.light)
    )
      return;
    return s;
  } catch {
    return;
  }
}

// Gran's field book, in walking order.
const notes = [
  ["I LEFT THE GATE", "OPEN FOR YOU.", "MIND THE GEESE."],
  ["ONE DANDELION", "PER WISH. I USED", "A WHOLE FIELD."],
  ["THE OLD MILL TURNS", "WITHOUT WIND WHEN", "THE SWALLOWS LAND."],
  ["UNDER THIS BRIDGE", "A LITTLE DOG ONCE", "DECIDED I WAS HIS."],
  ["I CALLED HIM BOOT.", "HE ATE THE LEFT ONE", "WHILE I SLEPT."],
  ["PINES ARE GOOD", "COMPANY. THEY KNOW", "WHEN TO BE QUIET."],
  ["BOOT FOUND A PATH", "BETWEEN TWO ROOTS.", "I HAD TO CRAWL."],
  ["LIGHTNING LIT AN", "OLD OAK. I BORROWED", "A FLAME FOR TEA."],
  ["RAIN ALL DAY.", "FOUR WET PAWS ON", "THE DRY HALF OF ME."],
  ["ON THE LAST TREE", "I CARVED A MOUNTAIN.", "BOOT SIGNED BELOW."],
  ["THE REEDS WHISTLE", "THROUGH THE HOLES", "THE BEETLES MADE."],
  ["WHITE BIRDS STOOD", "IN THEIR OWN STARS", "AT LOW TIDE."],
  ["THE BOATMAN TOOK", "ONE SONG AS FARE.", "WE PAID IN HOWLS."],
  ["I FOUND A SHELL", "THIS FAR INLAND.", "THE SEA WAS HERE."],
  ["BOOT BURIED A BONE", "IN THE SALT. A GIFT", "FOR THE NEXT DOG."],
  ["THE RED CLIFFS", "TURN PURPLE IN", "THE LAST LIGHT."],
  ["OUR ECHO CAME BACK", "WITH AN EXTRA BARK.", "WE WAITED FOR IT."],
  ["A LIZARD SLEPT", "IN MY HAT. WE MADE", "A LITTLE SHADE."],
  ["I DREW THE PEAK", "AT BREAKFAST. IT", "GREW BEFORE TEA."],
  ["A TIGER MOTH RODE", "ON MY PACK ALL DAY.", "NO TICKET."],
  ["THE FIRST SNOW", "CAUGHT IN HIS EARS.", "HE COULD HEAR IT."],
  ["WE MET OUR OWN", "FOOTPRINTS COMING", "THE OTHER WAY."],
  ["I KNITTED BOOT", "FOUR TINY SOCKS.", "THREE STILL LOST."],
  ["TONIGHT THE MOON", "SITS IN THE PASS", "LIKE A SILVER COIN."],
  ["I CAN SEE OUR", "VILLAGE. ONE LIGHT", "IS STILL ON."],
  ["WE CROSSED THE", "CLOUD LINE AT DAWN.", "THE SEA IS BACK."],
  ["BOOT TRIED TO SWIM", "IN IT. HE CAME OUT", "SMELLING OF RAIN."],
  ["I PUT A STONE", "ON THE CAIRN FOR", "EACH OF US."],
  ["THE PEAK IS ONLY", "BIG ENOUGH FOR TWO.", "LUCKY US."],
  ["I LEFT THE LAST", "LINE FOR YOU.", "WHAT CAN YOU SEE?"],
];

type Mode =
  "title" | "reset" | "intro" | "walk" | "map" | "note" | "camp" | "summit";
function create() {
  let s: Walk,
    t: Trail,
    mode: Mode = "title";
  let lastSave: string | null | undefined;
  let saved = false,
    conflict = false,
    failed = false,
    warned = false,
    frame = 0,
    repeat = 0,
    selected = 0;
  let back: Mode = "walk";
  function persist(api: CartAPI) {
    if (conflict) return;
    const current = api.load?.();
    if (api.load && current !== lastSave) {
      failed = true;
      conflict = !!restore(current);
      return;
    }
    const raw = JSON.stringify(s);
    failed = !api.save?.(raw);
    if (!failed) {
      lastSave = raw;
      warned = false;
    }
  }
  function startDay() {
    t = trail(s.plan, s.day);
    repeat = 0;
    mode = s.pos === t.camp ? "camp" : "walk";
  }
  function begin(api: CartAPI) {
    s = fresh(api, saved ? (s.trip + 1) % 128 : 0);
    startDay();
    mode = "intro";
    persist(api);
  }
  function move(api: CartAPI, d: number) {
    const next = s.pos + d;
    if (!t.open.has(next) || !adjacent(s.pos, next)) return;
    s.pet = s.pos;
    s.pos = next;
    s.moves++;
    if (next === t.page && !has(s.pages, s.day)) {
      s.pages |= 1 << s.day;
      selected = s.day;
      mode = "note";
      api.beep(910, 110);
    } else if (next === t.camp) {
      if (s.moves <= t.light) s.sunsets |= 1 << s.day;
      mode = "camp";
      api.beep(630, 150);
    } else if (s.moves === t.light) api.beep(230, 100);
    persist(api);
  }
  return {
    init(api: CartAPI) {
      lastSave = api.load?.();
      const data = restore(lastSave);
      if (data) {
        s = data;
        saved = true;
      }
    },
    menuPages: [
      {
        label: "TRAIL",
        draw(g: GfxAPI) {
          lines(
            g,
            [
              "REACH THE EAST FLAG.",
              "ARROWS WALK. HOLD",
              "TO KEEP MOVING.",
              "CROSS ON BRIDGES.",
              "Z MAP AND FIELD BOOK",
              "X PET FINDS A PAGE",
              "FOR 2 LIGHT. YOU CAN",
              "WALK AFTER DARK.",
            ],
            6,
            13,
          );
        },
      },
      {
        label: "JOURNEY",
        draw(g: GfxAPI) {
          lines(
            g,
            [
              "30 HIKES. NO CLOCK.",
              "EACH STEP USES LIGHT.",
              "GAIN 1 PER CAMP.",
              "+1 FOR A FOUND PAGE.",
              "+1 BY SUNDOWN.",
              "SAVES EACH STEP.",
              "RESTART RETURNS TO",
              "YOUR TITLE SCREEN.",
            ],
            6,
            13,
          );
        },
      },
    ],
    update(api: CartAPI) {
      frame++;
      const { left, right, up, down, a, b } = api.input;
      if (failed && !warned) {
        if (a.pressed && conflict) {
          const raw = api.load?.();
          const data = restore(raw);
          if (data) {
            s = data;
            lastSave = raw;
            failed = conflict = false;
            startDay();
          } else conflict = false;
        } else if (a.pressed) persist(api);
        else if (b.pressed) warned = true;
        return;
      }
      if (mode === "title") {
        if (a.pressed) {
          if (saved) startDay();
          else begin(api);
        } else if (b.pressed && saved) mode = "reset";
        return;
      }
      if (mode === "reset") {
        if (b.pressed) mode = "title";
        else if (a.pressed) begin(api);
        return;
      }
      if (mode === "intro" || mode === "note") {
        if (a.pressed || b.pressed) mode = "walk";
        return;
      }
      if (mode === "map") {
        if (b.pressed || a.pressed) mode = back;
        else if (right.pressed || left.pressed) {
          const size = s.day + 2;
          selected = (selected + size + (right.pressed ? 1 : -1)) % size;
        }
        return;
      }
      if (mode === "summit") {
        if (a.pressed) {
          const score = finalScore(s);
          api.setScore(score);
          api.gameOver(score);
        }
        return;
      }
      if (mode === "camp") {
        if (a.pressed) {
          if (s.day === days - 1) mode = "summit";
          else {
            s.day++;
            s.pos = start;
            s.pet = start + width;
            s.moves = 0;
            s.sniff = false;
            startDay();
            persist(api);
          }
          return;
        }
      } else {
        if (b.pressed && !s.sniff && !has(s.pages, s.day)) {
          s.sniff = true;
          s.moves += 2;
          api.beep(750, 65);
          persist(api);
          return;
        }
        const keys = [right, up, down, left];
        let dir = keys.findIndex((k) => k.pressed);
        if (dir === -1) dir = keys.findIndex((k) => k.held);
        if (dir === -1) repeat = 0;
        else if (!repeat || keys[dir]!.pressed) {
          repeat = 6;
          move(api, steps[dir]!);
          return;
        } else repeat--;
      }
      if (mode === "camp" ? b.pressed : a.pressed) {
        back = mode;
        selected = s.day + 1;
        mode = "map";
      }
    },
    drawResult(g: GfxAPI) {
      band(g, "THE LONG WALK", 0);
      vista(g, 5, 12, 41, false, 0);
      g.owner(27, 55, 2);
      g.pet(76, 63, 2);
      for (let i = 0; i < 4; i++)
        g.rect(57 + i * 2, 77 - i * 4, 15 - i * 3, 3, 1, true);
      center(g, total(s.pages) + " PAGES  " + total(s.sunsets) + " SUNS", 84);
      center(g, "SCORE " + finalScore(s) + "/90", 99);
      band(g, "Z TITLE    X LIBRARY");
    },
    draw(g: GfxAPI) {
      if (conflict && !warned) {
        lines(
          g,
          [
            "SAVE CHANGED",
            "RELOAD THE SAVED",
            "WALK OR KEEP THIS",
            "ONE UNSAVED.",
            "Z RELOAD",
            "X PLAY UNSAVED",
          ],
          20,
          15,
        );
      } else if (failed && !warned) {
        lines(
          g,
          [
            "COULD NOT SAVE",
            "KEEP THIS GAME OPEN",
            "TO RETRY THE SAVE.",
            "Z RETRY",
            "X PLAY UNSAVED",
          ],
          28,
          15,
        );
      } else if (mode === "title") {
        cover(g, saved ? s : undefined);
      } else if (mode === "reset") {
        lines(
          g,
          [
            "START A NEW WALK?",
            "THIS REPLACES YOUR",
            "SAVED TRAIL AND",
            "FIELD BOOK.",
            "X KEEP    Z NEW",
          ],
          28,
          15,
        );
      } else if (mode === "intro") {
        vista(g, 0, 0, 46, false, 0);
        lines(
          g,
          [
            "GRAN LEFT US A MAP",
            "TO A SEA ABOVE THE",
            "CLOUDS. FIND HER",
            "PAGES ON THE WAY.",
          ],
          55,
          12,
        );
        band(g, "Z BEGIN   Q GUIDE");
      } else if (mode === "note" || (mode === "map" && selected <= s.day)) {
        page(g, selected, has(s.pages, selected));
        band(g, mode === "note" ? "Z BACK TO THE TRAIL" : "L/R BROWSE  X BACK");
      } else if (mode === "map") {
        map(g, s, t);
      } else if (mode === "camp") {
        camp(g, s, frame, failed);
      } else if (mode === "summit") {
        vista(g, 5, 0, 53, false, 0);
        lines(
          g,
          [
            "TWO MORE STONES",
            "ON THE CAIRN.",
            "BELOW US THE CLOUDS",
            "ROLL IN LIKE WAVES.",
          ],
          60,
          12,
        );
        band(g, "Z FINISH");
      } else walk(g, s, t, frame, failed);
    },
  };
}
const cart: Cart = {
  meta: { id: "longwalk", title: "Long Walk", author: "ai-raw", version: 1 },
  create,
};
export default cart;

function center(g: GfxAPI, text: string, y: number, ink: Bit = 1, scale = 1) {
  g.text(text, 64 - text.length * 3 * scale, y, ink, scale);
}
function band(g: GfxAPI, text: string, y = 116) {
  g.rect(0, y, 128, 12, 1, true);
  center(g, text, y + 2, 0);
}
function lines(g: GfxAPI, text: string[], y: number, step: number) {
  text.forEach((s, i) => center(g, s, y + i * step));
}
function pine(g: GfxAPI, x: number, y: number, h: number, ink: Bit = 1) {
  g.line(x, y - h, x, y, ink);
  for (let j = 1; j < h - 1; j++) {
    const w = Math.floor(j * 0.42) + (j % 3 === 0 ? 1 : 0);
    g.line(x - w, y - h + j, x + w, y - h + j, ink);
  }
}
// The summit grows above the nearer ridges over the six regions.
function vista(
  g: GfxAPI,
  r: number,
  top: number,
  h: number,
  night: boolean,
  shift: number,
) {
  const bottom = top + h - 1;
  const sky = night ? 1 : 0,
    ink = night ? 0 : 1;
  g.rect(0, top, 128, h, sky, true);
  const sun = top + Math.floor(h * 0.34);
  g.circle(25, sun, Math.floor(h / 5), ink, true);
  if (night) {
    g.circle(28, sun - 2, Math.floor(h / 5) - 1, 1, true);
    for (let i = 0; i < 29; i++)
      g.pset((i * 37) % 128, top + 2 + ((i * 13) % Math.floor(h * 0.58)), 0);
  } else {
    for (const x of [6, 40, 105]) {
      const y = top + 5 + (x % 7);
      g.line(x, y, x + 12, y);
      g.line(x + 4, y - 2, x + 9, y - 2);
    }
  }
  const peak = 85 - Math.floor(shift / 2);
  for (let x = 0; x < 128; x++) {
    const d = x - peak,
      jag = Math.round(Math.sin(x * 0.72) + Math.sin(x * 0.31));
    const high =
      top +
      Math.floor(h * (0.34 - r * 0.055)) +
      Math.floor(Math.abs(d) * 0.76) +
      jag;
    const ridge =
      bottom -
      Math.floor(h * 0.29 + Math.sin((x + shift) * 0.13) * h * 0.09) -
      jag;
    const y = Math.min(ridge, high);
    g.line(x, y, x, bottom, ink);
    if (high < ridge) {
      const snow = d < 0 ? Math.floor(h * 0.18) + jag * 2 : 2 + (x % 4);
      g.line(x, y + 1, x, Math.min(bottom, y + snow), sky);
      if (d > 0 && x % 3 === 0) g.pset(x, y + snow + 2, sky);
    }
    const hill =
      bottom -
      3 -
      Math.round(h * 0.09 * (1 + Math.cos((x + shift * 2) * 0.09)));
    g.line(x, hill, x, bottom, sky);
    if (x % 2 === 0) g.pset(x, hill + 1, ink);
  }
  for (let i = 0; i < 15; i++) {
    const x = (i * 23 + 137 - shift * 2) % 137;
    if (r === 0 || r === 1)
      pine(g, x, bottom, 4 + ((i * 5) % (r === 1 ? 12 : 7)), ink);
    else if (r === 2) g.line(x, bottom - 2, x + 4, bottom - 2, ink);
    else if (r === 3)
      g.rect(x, bottom - 3 - (i % 6), 4 + (i % 5), 4 + (i % 6), ink, true);
    else if (r === 4) g.line(x - 5, bottom, x, bottom - 5, ink);
    else g.circle(x, bottom - 4, 2 + (i % 3), ink);
  }
  g.line(0, bottom, 127, bottom, ink);
}
function cover(g: GfxAPI, s?: Walk) {
  vista(g, s ? region(s.day) : 5, 0, 50, false, 0);
  g.owner(10, 51, 2);
  g.pet(99, 59, 2);
  g.text("THE", 55, 63);
  center(g, "LONG WALK", 81, 1, 2);
  center(
    g,
    s ? "DAY " + (s.day + 1) + "    X NEW" : "30 DAYS TO THE PEAK",
    101,
  );
  band(g, s ? "Z RESUME" : "Z SET OUT");
}
function camp(g: GfxAPI, s: Walk, frame: number, failed: boolean) {
  const last = s.day === days - 1;
  band(g, last ? "THE SUMMIT" : "CAMP " + (s.day + 1) + "/30", 0);
  vista(g, region(s.day), 12, 47, true, col(s.pos));
  for (let j = 0; j <= 20; j++) {
    g.line(37 - j, 48 + j, 54 + j, 48 + j);
    g.line(
      37 - Math.floor(j * 0.6),
      48 + j,
      37 + Math.floor(j * 0.6),
      48 + j,
      0,
    );
  }
  g.line(37, 48, 37, 68);
  g.pet(77, 61);
  g.line(93, 70, 105, 68);
  g.line(93, 68, 105, 70);
  for (let x = -4; x <= 4; x++)
    g.line(
      99 + x,
      66,
      99 + x,
      60 + Math.abs(x) + Math.floor(Math.sin(frame / 5 + x) * 2),
    );
  center(g, has(s.pages, s.day) ? "PAGE FOUND" : "PAGE MISSED", 79);
  center(g, has(s.sunsets, s.day) ? "BY SUNDOWN" : "UNDER THE STARS", 91);
  center(
    g,
    (failed ? "UNSAVED  " : "SAVED  ") + total(s.pages) + "/30 PAGES",
    103,
  );
  band(g, last ? "Z SUMMIT    X BOOK" : "Z NEXT DAY   X BOOK");
}
function page(g: GfxAPI, d: number, found: boolean) {
  band(g, "GRAN / PAGE " + (d + 1), 0);
  vista(g, region(d), 14, 37, false, (d % 5) * 4);
  center(g, regions[region(d)]!, 57);
  g.line(7, 68, 120, 68);
  if (found) lines(g, notes[d]!, 75, 12);
  else center(g, "A MISSING LEAF", 87);
}
function map(g: GfxAPI, s: Walk, t: Trail) {
  band(g, "DAY " + (s.day + 1) + " / " + regions[region(s.day)], 0);
  const loc = (p: number) => [4 + col(p) * 6, 22 + row(p) * 6] as const;
  g.rect(0, 18, 128, 38, 1, true);
  for (const p of t.open) {
    const [x, y] = loc(p);
    g.rect(x - 3, y - 3, 6, 6, 0, true);
  }
  const [x, y] = loc(t.camp);
  if (s.pos !== t.camp) g.text(">", x - 2, y - 3);
  if (s.sniff && !has(s.pages, s.day)) {
    const [px, py] = loc(t.page);
    g.rect(px - 2, py - 2, 5, 5);
  }
  g.circle(...loc(s.pos), 2, 1, true);
  center(g, "DOT YOU     > CAMP", 62);
  center(g, total(s.pages) + " PAGES  " + total(s.sunsets) + " SUNS", 78);
  center(g, "< FIELD BOOK >", 99);
  band(g, "L/R PAGES   X BACK");
}
function rock(g: GfxAPI, x: number, y: number, ink: Bit) {
  for (let j = 0; j < 8; j++) {
    const w = Math.min(5, 2 + j);
    g.line(x - w, y + j - 4, x + w, y + j - 4, ink);
  }
  g.line(x - 3, y, x - 1, y - 3, ink ? 0 : 1);
  g.line(x, y - 2, x + 2, y - 2, ink ? 0 : 1);
}
function obstacle(g: GfxAPI, x: number, y: number, r: number, ink: Bit) {
  if (r === 0) {
    g.circle(x, y - 1, 5, ink, true);
    g.line(x, y + 3, x, y + 5, ink);
    g.line(x - 3, y - 2, x - 1, y - 4, ink ? 0 : 1);
  } else if (r === 1) pine(g, x, y + 5, 11, ink);
  else if (r === 2) {
    for (const i of [-3, 0, 3]) {
      g.line(x + i, y + 3, x + i, y - 4 + Math.abs(i), ink);
      g.rect(x + i - 1, y - 5 + Math.abs(i), 3, 4, ink, true);
    }
    g.line(x - 5, y + 4, x + 5, y + 4, ink);
  } else if (r === 3) {
    g.rect(x - 1, y - 5, 3, 11, ink, true);
    g.rect(x - 5, y - 2, 2, 5, ink, true);
    g.line(x - 5, y + 2, x, y + 2, ink);
    g.line(x, y, x + 4, y, ink);
    g.rect(x + 3, y - 4, 2, 5, ink, true);
  } else if (r === 4) rock(g, x, y, ink);
  else {
    for (let i = 0; i < 10; i++) {
      const w = Math.floor(i * 0.55);
      g.line(x - w, y - 5 + i, x + w, y - 5 + i, ink);
    }
    g.line(x - 2, y, x, y - 3, ink ? 0 : 1);
  }
}
function walk(g: GfxAPI, s: Walk, t: Trail, frame: number, failed: boolean) {
  const r = region(s.day),
    left = Math.max(0, Math.min(width - 9, col(s.pos) - 3));
  const remaining = t.light - s.moves,
    night = remaining <= 0;
  const ink = night ? 0 : 1,
    paper = night ? 1 : 0;
  const looking = !has(s.pages, s.day) && s.sniff;
  band(
    g,
    "D" +
      (s.day + 1) +
      " " +
      (failed ? "UNSAVED" : regions[r]) +
      " " +
      (night ? "NIGHT" : "SUN " + remaining),
    0,
  );
  vista(g, r, 12, 29, night, left);
  g.rect(0, 41, 128, 74, paper, true);
  const xAt = (p: number) => 8 + (col(p) - left) * 14;
  const yAt = (p: number) => 47 + row(p) * 12;
  for (let i = left; i < left + 9; i++)
    for (let j = 0; j < height; j++) {
      const p = i + j * width,
        x = xAt(p),
        y = yAt(p);
      if (t.rivers.has(i)) {
        if (t.open.has(p)) {
          for (const d of [-4, 4]) g.line(x - 7, y + d, x + 7, y + d, ink);
          for (let z = -6; z <= 6; z += 3)
            g.line(x + z, y - 3, x + z, y + 3, ink);
        } else {
          g.rect(x - 6, y - 6, 13, 12, ink, true);
          for (const a of [-4, 2]) {
            const u = x - 5 + ((Math.floor(frame / 9) + j) % 4);
            g.line(u, y + a, u + 3, y + a + 1, paper);
            g.line(u + 3, y + a + 1, u + 7, y + a, paper);
          }
        }
      } else if (!t.open.has(p)) obstacle(g, x, y, r, ink);
      else {
        g.pset(x, y, ink);
        if ((p + s.day) % 7 === 0) g.pset(x + 2, y - 1, ink);
      }
    }
  let buddy = s.pet;
  if (looking) {
    let p = s.pos;
    while (t.scent[p]! > 0) {
      const d = steps.find(
        (d) => adjacent(p, p + d) && t.scent[p + d] === t.scent[p]! - 1,
      );
      if (!d) break;
      if (p === s.pos && p + d !== t.page) buddy = p + d;
      p += d;
      const x = xAt(p),
        y = yAt(p);
      g.rect(x - 3, y - 3, 7, 7, paper, true);
      g.circle(x, y, 2, ink, true);
    }
  }
  if (!has(s.pages, s.day)) {
    const x = xAt(t.page),
      y = yAt(t.page);
    g.rect(x - 4, y - 5, 9, 11, paper, true);
    g.rect(x - 4, y - 5, 9, 11, ink);
    for (const d of [-2, 0, 2]) g.line(x - 2, y + d, x + 2, y + d, ink);
  }
  const x = xAt(t.camp),
    y = yAt(t.camp);
  g.line(x - 3, y - 5, x - 3, y + 5, ink);
  for (let j = 0; j < 6; j++)
    g.line(x - 3, y - 5 + j, x + 4 - Math.abs(j - 2) * 2, y - 5 + j, ink);
  const px = xAt(buddy),
    py = yAt(buddy);
  g.rect(px - 6, py - 5, 13, 11, paper, true);
  g.pet(px - 6, py - 4, 1, ink);
  const ox = xAt(s.pos),
    oy = yAt(s.pos);
  g.rect(ox - 6, oy - 6, 13, 13, paper, true);
  g.owner(ox - 6, oy - 6, 1, ink);
  if (x > 127) g.text(">", 121, 18, ink);
  band(
    g,
    looking
      ? t.scent[s.pos] === 1
        ? "STEP ON PAGE  Z MAP"
        : "FOLLOW PET    Z MAP"
      : has(s.pages, s.day)
        ? "TO THE FLAG   Z MAP"
        : "X SNIFF -2   Z MAP",
  );
}
