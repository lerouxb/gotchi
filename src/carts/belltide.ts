import type { Cart, GfxAPI, CartAPI } from "../types";

// 8 x 7 rooms. The two sets of tidal tiles exchange places when the bell rings.
const rooms = [
  [
    "########",
    "#..#..E#",
    "#..#...#",
    "#..~..##",
    "#..#...#",
    "#P.#...#",
    "########",
  ],
  [
    "########",
    "#.....E#",
    "#..##..#",
    "#..C.O.#",
    "#..##..#",
    "#P.....#",
    "########",
  ],
  [
    "########",
    "#..#..E#",
    "#..#=#=#",
    "#.C~.O.#",
    "#..#...#",
    "#P.#...#",
    "########",
  ],
  [
    "########",
    "#..#..E#",
    "#.O#...#",
    "#.C~.C.#",
    "#..#=O.#",
    "#P.#...#",
    "########",
  ],
  [
    "########",
    "#...#OE#",
    "#.C.~..#",
    "#.#.#C.#",
    "#P.C#..#",
    "#O..=O.#",
    "########",
  ],
  [
    "########",
    "#O.~..E#",
    "#.C#.#.#",
    "#..=C.O#",
    "#.##C~##",
    "#P....O#",
    "########",
  ],
];
// Each puzzle starts at low tide. Offsets are in row-major tile order.
type State = { pos: number; boxes: number[]; high: boolean };
function tile(room: string[], p: number) {
  return room[Math.floor(p / 8)]?.[p % 8] ?? "#";
}
function water(ch: string, high: boolean) {
  return high ? ch === "=" : ch === "~";
}
function solved(s: State, room: string[]) {
  return s.boxes.every((p) => tile(room, p) === "O");
}
function move(room: string[], s: State, delta: number): State | undefined {
  if (delta === 0) {
    if ([s.pos, ...s.boxes].some((p) => water(tile(room, p), !s.high))) return;
    return { ...s, high: !s.high };
  }
  const blocked = (p: number) =>
    tile(room, p) === "#" ||
    water(tile(room, p), s.high) ||
    (tile(room, p) === "E" && !solved(s, room));
  const next = s.pos + delta;
  if (blocked(next)) return;
  const boxes = s.boxes.slice(),
    index = boxes.indexOf(next);
  if (index >= 0) {
    const dest = next + delta;
    if (blocked(dest) || boxes.includes(dest) || tile(room, dest) === "E")
      return;
    boxes[index] = dest;
  }
  return { pos: next, boxes, high: s.high };
}
function initial(room: string[]): State {
  const cells = room.join("").split("");
  return {
    pos: cells.indexOf("P"),
    high: false,
    boxes: cells.flatMap((c, i) => (c === "C" ? [i] : [])),
  };
}

function bell(g: GfxAPI, x: number, y: number) {
  g.circle(x, y - 6, 2, 1, true);
  g.circle(x, y, 5, 1, true);
  g.rect(x - 5, y, 11, 5, 1, true);
  g.rect(x - 7, y + 4, 15, 2, 1, true);
  g.circle(x, y + 7, 1, 1, true);
  g.line(x - 2, y - 2, x - 2, y + 1, 0);
}
function wall(g: GfxAPI, x: number, y: number) {
  g.rect(x, y, 15, 15, 1, true);
  g.line(x, y + 6, x + 14, y + 6, 0);
  g.line(x + 3, y, x + 3, y + 5, 0);
  g.line(x + 11, y + 7, x + 11, y + 14, 0);
  g.line(x, y + 14, x + 14, y + 14, 0);
}
function box(g: GfxAPI, x: number, y: number, on: boolean) {
  g.rect(x - 6, y - 6, 13, 13, 0, true);
  g.rect(x - 6, y - 6, 13, 13, 1, on);
  if (on) {
    g.line(x - 4, y, x - 1, y + 3, 0);
    g.line(x - 1, y + 3, x + 4, y - 3, 0);
  } else {
    g.line(x - 4, y - 4, x + 4, y + 4);
    g.line(x - 4, y + 4, x + 4, y - 4);
  }
}
function crossing(g: GfxAPI, tick: number, petCalled: boolean) {
  // The beacon gives way to a constellation if the pet calls the boat.
  g.rect(0, 0, 128, 76, 1, true);
  g.circle(100, 19, 12, 0, true);
  g.circle(105, 15, 10, 1, true);
  for (let i = 0; i < 17; i++) g.pset((i * 37) % 125, 3 + ((i * 19) % 28), 0);
  if (petCalled) {
    g.pet(10, 8, 2, 0);
    for (let i = 0; i < 4; i++) g.circle(6 + i * 11, 30 + (i % 2), 1, 0, true);
  } else {
    const tower = 9 - Math.min(20, Math.floor(tick / 8));
    g.rect(tower, 26, 8, 31, 0, true);
    g.rect(tower - 2, 23, 12, 6, 0, true);
    for (let i = 0; i < 4; i++)
      g.line(tower - 1 + i, 21 - i, tower + 8 - i, 21 - i, 0);
    if (tick % 48 < 24) g.line(tower + 13, 26, tower + 34, 22, 0);
  }
  const x = 27 + Math.min(17, Math.floor(tick / 4)),
    y = 58 + Math.round(1.5 * Math.sin(tick / 7));
  g.owner(x + 8, y - 26, 2, 0);
  g.pet(x + 41, y - 18, 2, 0);
  for (let row = 0; row < 9; row++)
    g.line(x + row, y + row, x + 74 - row, y + row, 0);
  for (let i = 0; i < 5; i++) g.rect(x + 16 + 10 * i, y + 3, 4, 2, 1, true);
  for (let i = 0; i < 9; i++) {
    const wave = ((i * 41 + 140 - (tick % 140)) % 140) - 10;
    g.line(wave, 68 + (i % 3) * 3, wave + 9, 68 + (i % 3) * 3, 0);
  }
  g.text(petCalled ? "THE STARS ANSWER." : "THE BEACON ANSWERS.", 7, 82);
  g.text(petCalled ? "A NEW ISLAND AWAITS." : "TWO TICKETS HOME.", 5, 95);
  g.text("Z FINISH", 41, 114);
}

const belltide: Cart = {
  meta: {
    id: "belltide",
    title: "Bell Tide",
    version: 1,
    author: "ai-raw",
  },
  create() {
    let level = 0,
      state = initial(rooms[0]!),
      points = 0,
      turns = 0;
    let phase: "intro" | "room" | "between" | "choice" | "ending" = "intro";
    let speaker = 0,
      repeat = 0,
      last = 0,
      warning = 0,
      ripple = 0,
      steps = 0,
      sailing = 0;
    let history: State[] = [];
    const room = () => rooms[level]!;
    function enter() {
      state = initial(room());
      history = [];
      turns = repeat = last = warning = ripple = steps = 0;
      phase = "room";
    }
    function ring(api: CartAPI) {
      api.play([
        [784, 90],
        { frequency: 1175, duration: 350, decay: 340, vibrato: 5, volume: 2 },
      ]);
      ripple = 8;
    }
    return {
      menuPages: [
        {
          label: "HOW TO",
          draw(g) {
            g.text("Z RING", 4, 4, 1, 2);
            g.text("X UNDO", 4, 23, 1, 2);
            g.text("RING ON DRY LAND.", 4, 46);
            g.text("WATER AND PLANKS", 4, 58);
            g.text("SWAP WITH THE TIDE.", 4, 70);
            g.text("PUSH BOXES TO RINGS", 4, 87);
            g.text("THEN TAKE THE DOOR.", 4, 99);
          },
        },
        {
          label: "SYMBOLS",
          draw(g) {
            box(g, 13, 12, false);
            g.text("PUSH", 30, 6, 1, 2);
            g.circle(13, 38, 5);
            g.text("TARGET", 30, 32, 1, 2);
            box(g, 13, 63, true);
            g.text("DOCKED", 30, 57, 1, 2);
            g.rect(7, 81, 13, 15);
            g.text(">", 11, 85);
            g.text("EXIT", 30, 82, 1, 2);
          },
        },
      ],
      init(api) {
        api.setScore(0);
      },
      update(api) {
        const { up, down, left, right, a, b } = api.input;
        if (phase === "intro" || phase === "between") {
          if (a.pressed) {
            enter();
            api.beep(520, 65);
          }
          return;
        }
        if (phase === "choice") {
          if (left.pressed || right.pressed || up.pressed || down.pressed)
            speaker = 1 - speaker;
          if (a.pressed) {
            phase = "ending";
            // Pier Bell's ferryman remembers who called him.
            api.remember?.("ferry", speaker ? "pet" : "you");
            ring(api);
          }
          return;
        }
        if (phase === "ending") {
          sailing++;
          if (a.pressed) api.gameOver(points);
          return;
        }
        if (warning) warning--;
        if (ripple) ripple--;
        if (b.pressed) {
          const prev = history.pop();
          if (prev) {
            state = prev;
            turns--;
            warning = ripple = 0;
            api.beep(300, 45);
          }
          return;
        }
        let delta = 0;
        if (!a.pressed) {
          const dirs = [up, down, left, right];
          let index = dirs.findIndex((k) => k.pressed);
          if (index === -1) index = dirs.findIndex((k) => k.held);
          if (index === -1) {
            last = 0;
            return;
          }
          delta = [-8, 8, -1, 1][index]!;
          if (delta === last && !dirs[index]!.pressed && --repeat > 0) return;
          repeat = delta === last ? 5 : 9;
          last = delta;
        }
        const next = move(room(), state, delta);
        if (!next) {
          if (!delta) {
            warning = 33;
            api.beep(130, 100);
          }
          return;
        }
        warning = 0;
        history.push(state);
        steps++;
        turns++;
        if (!delta) ring(api);
        else if (state.boxes.includes(next.pos)) {
          if (tile(room(), next.pos + delta) === "O") {
            api.play([
              [554, 55],
              [830, 105],
            ]);
            api.vibrate(35);
          } else
            api.sound({
              waveform: "noise",
              duration: 60,
              decay: 60,
              volume: 1,
            });
        }
        state = next;
        if (tile(room(), state.pos) === "E") {
          points += Math.max(50, 300 - steps * 3);
          api.setScore(points);
          api.play([
            [523, 90],
            [784, 90],
            [1046, 240],
          ]);
          if (level === rooms.length - 1) phase = "choice";
          else {
            level++;
            phase = "between";
          }
        }
      },
      draw(g) {
        if (phase === "intro" || phase === "between") {
          const lines = [
            ["A BELL UNDER", "THE PIER...", "RING IT TO", "TURN THE TIDE."],
            ["THE GATE HAS", "A ROUND SEAL.", "PUSH THE BOX", "ONTO THE RING."],
            ["THE FERRY!", "I CAN HEAR IT.", "CLEAR THE", "BRIDGE FIRST."],
            ["TWO SEALS.", "ONE BELL.", "X CAN UNDO", "ANY MOVE."],
            ["A LIGHT IN", "THE FOG!", "LEAVE SPACE", "TO PUSH."],
            ["ONE LAST", "LOCK.", "WHO WILL CALL", "THE FERRY?"],
          ][level]!;
          g.rect(0, 0, 128, 19, 1, true);
          g.text("BELL TIDE", 11, 3, 0, 2);
          if (level % 2) g.pet(5, 32, 2);
          else g.owner(5, 26, 2);
          bell(g, 18, 72);
          lines.forEach((s, i) =>
            g.text(s, 37, 29 + i * 13 + (i >= 2 ? 8 : 0)),
          );
          g.line(4, 93, 123, 93);
          g.text("Z ENTER", 23, 103, 1, 2);
          return;
        }
        if (phase === "ending") return crossing(g, sailing, speaker === 1);
        if (phase === "choice") {
          g.text("THE FERRY", 11, 6, 1, 2);
          g.owner(14, 32, 3);
          g.pet(75, 44, 3);
          g.rect(7 + speaker * 61, 27, 52, 49);
          g.text("WHO CALLS?", 5, 82, 1, 2);
          g.text("< YOU    PET >", 23, 102);
          g.text("Z CHOOSE", 41, 116);
          return;
        }
        const grid = room(),
          open = solved(state, grid);
        g.text(level + 1 + "/6", 4, 2);
        g.text(state.high ? "HIGH" : "LOW", 35, 2);
        g.text("MOVES " + turns, 70, 2);
        for (let i = 0; i < 56; i++) {
          const ch = tile(grid, i),
            x = 11 + (i % 8) * 15,
            y = 19 + Math.floor(i / 8) * 15;
          if (ch === "#") {
            wall(g, x - 7, y - 7);
            continue;
          }
          if (water(ch, state.high)) {
            g.rect(x - 7, y - 7, 15, 15, 1, true);
            for (let j = -4; j <= 4; j += 4) {
              g.line(x - 6, y + j, x - 3, y + j - 2, 0);
              g.line(x - 3, y + j - 2, x, y + j, 0);
              g.line(x, y + j, x + 4, y + j - 2, 0);
            }
          } else if (ch === "=" || ch === "~") {
            for (let j = -6; j <= 6; j += 4) g.line(x + j, y - 6, x + j, y + 6);
          } else if (ch === "O") g.circle(x, y, 5);
          else if (ch === "E") {
            g.rect(x - 6, y - 7, 13, 15, 1, !open);
            if (open) g.text(">", x - 2, y - 3);
            else {
              g.circle(x, y - 2, 2, 0);
              g.rect(x - 3, y, 7, 5, 0, true);
            }
          }
          if (state.boxes.includes(i)) box(g, x, y, ch === "O");
          if (state.pos === i) {
            g.rect(x - 6, y - 5, 13, 10, 0, true);
            g.pet(x - 6, y - 4);
            if (ripple) g.circle(x, y, 15 - ripple);
          }
        }
        g.text(
          warning
            ? "CLEAR THE BRIDGE"
            : open
              ? "Z RING   X UNDO   >"
              : "PUSH X TO O   X UNDO",
          4,
          120,
        );
      },
    };
  },
};
export default belltide;
