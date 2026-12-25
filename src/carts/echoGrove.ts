import type { Bit, Cart, CartAPI, GfxAPI, Note } from "../types";

// Clockwise from the canopy. Each call has a distinct contour as well as a pitch.
const animals = [
  {
    name: "OWL",
    x: 64,
    y: 32,
    call: [
      [1047, 110],
      [784, 150],
    ],
    mask: [65, 99, 127, 93, 85, 127, 62, 54, 28],
  },
  {
    name: "WREN",
    x: 104,
    y: 64,
    call: [
      [1319, 55],
      [1568, 55],
      [2093, 90],
    ],
    mask: [0, 12, 30, 26, 63, 126, 60, 24, 20],
  },
  {
    name: "FROG",
    x: 64,
    y: 94,
    call: [
      {
        frequency: 659,
        endFrequency: 330,
        duration: 210,
        duty: 0.25,
        decay: 80,
      },
    ],
    mask: [0, 34, 119, 85, 127, 99, 62, 93, 119],
  },
  {
    name: "FOX",
    x: 24,
    y: 64,
    call: [
      { frequency: 784, endFrequency: 1175, duration: 150, duty: 0.125 },
      [1175, 50],
    ],
    mask: [65, 99, 119, 127, 93, 62, 28, 8, 0],
  },
] satisfies {
  name: string;
  x: number;
  y: number;
  call: Note[];
  mask: number[];
}[];
const keys = ["up", "right", "down", "left"] as const;
function center(g: GfxAPI, s: string, y: number, color: Bit = 1, size = 1) {
  g.text(s, 64 - s.length * 3 * size, y, color, size);
}
function band(g: GfxAPI, s: string, y: number) {
  g.rect(0, y, 128, 12, 1, true);
  center(g, s, y + 2, 0);
}
function arrow(g: GfxAPI, x: number, y: number, d: number, c: Bit) {
  const dx = [0, 1, 0, -1][d]!,
    dy = [-1, 0, 1, 0][d]!;
  g.line(x - dx * 3, y - dy * 3, x + dx * 3, y + dy * 3, c);
  for (const s of [-1, 1])
    g.line(x + dx * 3, y + dy * 3, x + dy * 3 * s, y + dx * 3 * s, c);
}
function scene(g: GfxAPI, t: number, active: number, pulse: number) {
  // Tree silhouettes frame a clearing, leaving open space around the four perches.
  for (const side of [-1, 1]) {
    for (const i of [0, 1, 2]) {
      const x = side < 0 ? 3 + i * 11 : 124 - i * 11;
      for (const base of [43, 114]) {
        const height = 26 - i * 5;
        for (let j = 0; j < height; j++) {
          const w = Math.floor(j * 0.26) + (j % 6 === 0 ? 1 : 0);
          g.line(x - w, base - height + j, x + w, base - height + j);
          if (j % 6 === 1)
            g.line(x - w, base - height + j, x, base - height + j - 1, 0);
        }
        g.rect(x - 1, base, 3, 3, 1, true);
      }
    }
  }
  for (let i = 0; i < 32; i++) {
    const x = (i * 41 + 9) % 126,
      y = 15 + ((i * 19) % 97);
    if (Math.abs(x - 64) < 19 || Math.abs(y - 64) < 18) continue;
    g.pset(x, y);
    if ((t + i * 7) % 60 < 10) {
      g.line(x - 1, y, x + 1, y);
      g.line(x, y - 1, x, y + 1);
    }
  }
  const bounce =
    pulse > 0 ? Math.round(Math.sin((Math.PI * pulse) / 12) * 3) : 0;
  animals.forEach(({ x, y, mask }, i) => {
    const lit = active === i;
    const ink = lit ? 0 : 1;
    if (lit) {
      g.circle(x, y, 16, 1, true);
      for (const s of [-1, 1]) {
        const u = x + 18 * s,
          v = y - 6 - bounce;
        g.rect(u - 1, v, 4, 3, 1, true);
        g.line(u + 2, v, u + 2, v - 6);
        g.line(u + 2, v - 6, u + 4, v - 5);
      }
    }
    const top = y - 10 - (lit ? bounce : Math.floor((t + i * 17) / 29) % 2);
    mask.forEach((row, j) => {
      for (let k = 0; k < 7; k++)
        if (row & (64 >> k))
          g.rect(x - 7 + k * 2, top + 2 * j, 2, 2, ink, true);
    });
    if (i === 1) {
      g.line(x + 4, top + 7, x + 9, top + 7, ink);
      g.line(x - 4, top + 10, x - 10, top + 6 - bounce * Number(lit), ink);
    }
    if (i === 2 && lit) g.circle(x, top + 11, 3, 0, true);
    if (i === 0 && lit)
      for (const d of [-1, 1])
        g.line(x + 5 * d, top + 10, x + 11 * d, top + 8 - bounce, 0);
    if (i === 3 && lit) g.circle(x, top + 12, 2, 0, true);
    g.line(x - 10, y + 8, x + 9, y + 8, ink);
    const ax = x + (i % 2 === 0 ? 12 : 0),
      ay = y + (i % 2 === 0 ? 0 : 12);
    g.circle(ax, ay, 5, lit ? 0 : 1, true);
    arrow(g, ax, ay, i, lit ? 1 : 0);
  });
  g.pet(58, 60 - bounce);
}
type Mode = "title" | "watch" | "repeat" | "miss" | "clear" | "end";
const cart: Cart = {
  meta: { id: "echo-grove", title: "Echo Grove", author: "ai-raw", version: 1 },
  create() {
    let mode: Mode = "title",
      reverse = false,
      guide = false,
      replayed = false;
    let tick = 0,
      pulse = 0,
      active = -1,
      lives = 3,
      index = 0,
      wait = 0,
      score = 0,
      run = 0;
    const tune: number[] = [];
    const points = () =>
      tune.length * (reverse ? 20 : 10) + (replayed ? 0 : 10);
    const target = () => tune[reverse ? tune.length - index - 1 : index]!;
    function sing(api: CartAPI, i: number) {
      active = i;
      pulse = 12;
      api.play(animals[i]!.call);
    }
    function append(api: CartAPI) {
      // Allow double notes but never bury a change in a long string of repeats.
      const last = tune.at(-1);
      const avoid =
        last !== undefined && (tune.length === 1 || last === tune.at(-2));
      const n = Math.floor(api.rand() * (avoid ? 3 : 4));
      tune.push(avoid && n >= last ? n + 1 : n);
    }
    function listen() {
      mode = "watch";
      wait = 10;
      index = 0;
      active = -1;
      pulse = 0;
    }
    function next(api: CartAPI) {
      append(api);
      replayed = false;
      listen();
    }
    return {
      handlesGameButton: true,
      menuPages: [
        {
          label: "HOW TO",
          draw(g) {
            [
              "ECHO GROVE",
              "WATCH THE ANIMALS.",
              "PLAY THEIR CALLS",
              "WITH THE ARROWS.",
              "X REPLAYS ONCE.",
              "Q FOR PRACTICE.",
              "REVERSE GOES FROM",
              "LAST CALL TO FIRST.",
            ].forEach((s, i) => g.text(s, 4, 4 + 14 * i));
          },
        },
      ],
      init(api) {
        const n = Number(api.load?.());
        run = Number.isSafeInteger(n) && n > 0 ? n : 0;
        api.setScore(0);
      },
      update(api) {
        const k = api.input;
        if (k.gameMenu.pressed || (guide && (k.a.pressed || k.b.pressed))) {
          const options = guide && k.a.pressed;
          guide = !guide;
          active = -1;
          pulse = 0;
          if (!guide && mode === "watch") listen();
          if (options) api.openGameMenu();
          return;
        }
        tick++;
        if (pulse && !--pulse) active = -1;
        const d = keys.findIndex((key) => k[key].pressed);
        if (guide) {
          if (d >= 0) sing(api, d);
          return;
        }
        switch (mode) {
          case "title":
            if (k.left.pressed || k.right.pressed) reverse = !reverse;
            if (k.a.pressed) {
              for (let i = 0; i < run % 1024; i++) api.rand();
              api.save?.(String(run + 1));
              append(api);
              append(api);
              next(api);
            }
            break;
          case "watch":
            if (--wait === 0) {
              if (index === tune.length) {
                mode = "repeat";
                index = 0;
              } else {
                sing(api, tune[index++]!);
                wait = 26 - tune.length;
              }
            }
            break;
          case "repeat":
            if (k.b.pressed && !replayed) {
              replayed = true;
              listen();
              return;
            }
            if (d < 0) return;
            if (d !== target()) {
              lives--;
              mode = "miss";
              wait = 36;
              active = target();
              pulse = 12;
              api.vibrate(65);
              api.sound({
                frequency: 360,
                endFrequency: 145,
                duration: 210,
                decay: 70,
              });
            } else {
              sing(api, d);
              if (++index === tune.length) {
                score += points();
                api.setScore(score);
                mode = "clear";
                wait = 32;
              }
            }
            break;
          case "miss":
            if (!--wait) {
              if (!lives) mode = "end";
              else listen();
            }
            break;
          case "clear":
            if (wait === 19)
              api.play([
                [784, 55],
                [1047, 65],
                [1568, 100],
              ]);
            if (!--wait) {
              if (tune.length === 10) mode = "end";
              else next(api);
            }
            break;
          case "end":
            if (k.a.pressed) api.gameOver(score);
            break;
        }
      },
      draw(g) {
        g.clear();
        if (guide) {
          band(g, active < 0 ? "TRY THE ARROWS" : animals[active]!.name, 0);
          scene(g, tick, active, pulse);
          band(g, "Z OPTIONS  X BACK", 116);
          return;
        }
        if (mode === "title" || mode === "end") {
          band(
            g,
            mode === "title"
              ? reverse
                ? "< REVERSE >"
                : "< NORMAL >"
              : lives
                ? "GROVE IN HARMONY"
                : "NIGHT FALLS",
            0,
          );
          scene(g, tick, -1, 0);
          g.rect(39, 51, 50, 27, 0, true);
          if (mode === "title") {
            g.rect(33, 46, 62, 36, 0, true);
            center(g, "ECHO", 48, 1, 2);
            center(g, "GROVE", 66, 1, 2);
            band(g, "Z START   Q PRACTICE", 116);
          } else {
            center(g, "SCORE", 54);
            center(g, String(score), 67);
            band(g, "Z FINISH", 116);
          }
          return;
        }
        scene(g, tick, active, pulse);
        band(g, "", 0);
        for (let i = 0; i < lives; i++) {
          const x = 3 + i * 9;
          g.rect(x, 3, 7, 3, 0, true);
          g.pset(x + 3, 3, 1);
          for (let j = 0; j < 3; j++)
            g.line(x + j + 1, 6 + j, x + 5 - j, 6 + j, 0);
        }
        center(
          g,
          mode === "watch"
            ? "WATCH"
            : mode === "miss"
              ? "OOPS"
              : mode === "clear"
                ? "GOOD!"
                : reverse
                  ? "REVERSE"
                  : "REPEAT",
          2,
          0,
        );
        g.text(tune.length + "/10", 97, 2, 0);
        for (let i = 0; i < tune.length; i++)
          g.rect(65 - tune.length * 3 + i * 6, 110, 4, 4, 1, i < index);
        if (mode === "watch")
          band(g, active < 0 ? "LISTEN" : animals[active]!.name, 116);
        if (mode === "clear") band(g, "+" + points() + " POINTS", 116);
        if (mode === "miss") band(g, "WANTED " + animals[target()]!.name, 116);
        if (mode === "repeat")
          band(g, replayed ? "USE ARROWS" : "USE ARROWS  X REPLAY", 116);
      },
    };
  },
};
export default cart;
