import type { Cart, CartAPI, GfxAPI, Bit } from "../types";

type Fish = { x: number; y: number; v: number; kind: number; phase: number };
const species = ["DART", "PUFFER", "LANTERN", "RIBBON"];
const price = [60, 110, 180, 250];
function fish(g: GfxAPI, f: Fish, t: number) {
  const { x, y, v, kind } = f;
  const d = Math.sign(v),
    tail = Math.round(Math.sin(t * 0.38 + f.phase) * 2);
  const ink: Bit = y > 79 ? 0 : 1,
    paper = ink ? 0 : 1;
  const r = [4, 6, 6, 4][kind]!;
  if (kind === 3) {
    for (let j = 20; j > 2; j--) {
      const h = y + Math.sin(j * 0.42 + t * 0.24) * j * 0.26;
      g.rect(x - j * d, h - 2, 2, 4, ink, true);
      g.pset(x - j * d, h, paper);
    }
  } else {
    for (let j = 0; j < 5; j++)
      g.line(x - d * (r + j), y - j + tail, x - d * (r + j), y + j + tail, ink);
  }
  if (kind === 1)
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      g.line(x, y, x + 8 * Math.cos(a), y + 8 * Math.sin(a), ink);
    }
  if (kind === 2) {
    g.line(x, y - 5, x + 4 * d, y - 10, ink);
    g.line(x + 4 * d, y - 10, x + 8 * d, y - 9, ink);
    g.circle(x + 8 * d, y - 8, 2, ink, true);
  }
  g.circle(x, y, r, ink, true);
  g.circle(x + 2 * d, y - 1, 1, paper, true);
  if (kind === 1)
    for (let i = -1; i <= 1; i++) g.pset(x - 3 * d, y + i * 2, paper);
  if (kind === 0) g.line(x - 2 * d, y + 1, x, y + 1, paper);
}
function seascape(g: GfxAPI, t: number) {
  g.circle(104, 14, 9, 1, true);
  for (let j = 0; j < 3; j++) g.line(94, 16 + j * 3, 114, 16 + j * 3, 0);
  for (let i = 0; i < 128; i++) {
    const wave = Math.round(Math.sin(i / 6 + t * 0.14) * 1.5);
    g.pset(i, 29 + wave);
    if ((i + (t % 19)) % 19 < 8) g.pset(i, 33 + wave);
    for (let y = 70; y <= 84; y++)
      if ((i * 3 + y * 5) % 13 < y - 70) g.pset(i, y);
    g.line(i, 85, i, 127);
    const top = 117 + Math.round(4 * Math.sin(i / 11) + 2 * Math.cos(i / 4));
    if (i % 2 === 0) g.pset(i, top, 0);
  }
  for (let i = 0; i < 9; i++) {
    const x = (i * 41) % 128;
    for (let k = 0; k < 8 + (i % 4) * 4; k++)
      g.pset(x + Math.sin(t / 12 + k / 4) * 2, 119 - k, 0);
    const y = 114 - ((t / 3 + i * 37) % 77);
    g.circle(x + 2 * Math.cos(t / 15 + i), y, i % 2, y > 79 ? 0 : 1);
  }
}
const cart: Cart = {
  meta: { id: "inkbay", title: "Ink Bay", author: "ai-steered", version: 1 },
  create() {
    let t = 0,
      x = 57,
      y = 49,
      tension = 0,
      fight = 0,
      score = 0,
      report = 0,
      award = "",
      count = 0;
    let hooked: Fish | undefined;
    const seen = new Set<number>(),
      shoal: Fish[] = [];
    function spawn(api: CartAPI, i: number) {
      const kind = i % 4;
      return {
        kind,
        x: 12 + api.rand() * 100,
        y: [43, 61, 92, 105][kind]!,
        v: (api.rand() > 0.5 ? 1 : -1) * [0.9, 0.55, 0.44, 0.7][kind]!,
        phase: api.rand() * 6,
      };
    }
    return {
      menuPages: [
        {
          label: "HOW TO",
          draw(g) {
            g.text("GO FISH", 20, 4, 1, 2);
            g.text("D-PAD MOVES THE LURE", 3, 26);
            g.text("TOUCH A FISH TO HOOK", 3, 40);
            g.text("HOLD A TO REEL IN.", 3, 57);
            g.text("LET GO WHEN IT PULLS", 3, 71);
            g.text("B CUTS THE LINE.", 3, 86);
            g.text("LAND ALL 4 FOR BONUS", 3, 101);
          },
        },
        {
          label: "FISH LOG",
          draw(g) {
            species.forEach((s, i) => {
              g.text(seen.has(i) ? "+" : "-", 4, i * 26 + 6, 1, 2);
              g.text(s, 20, i * 26 + 6, 1, 2);
              g.text(String(price[i]), 102, i * 26 + 9);
            });
          },
        },
      ],
      init(api) {
        api.setScore(0);
        for (let i = 0; i < 7; i++) shoal.push(spawn(api, i));
      },
      update(api) {
        t++;
        if (t >= 2250) {
          api.gameOver(score);
          return;
        }
        if (report) report--;
        const { up, down, left, right, a, b } = api.input;
        for (const f of shoal) {
          if (f === hooked) continue;
          f.x += f.v;
          if (f.x > 120 || f.x < 8) f.v *= -1;
          f.y = [43, 61, 92, 105][f.kind]! + Math.sin(t / 17 + f.phase) * 4;
        }
        if (!hooked) {
          x = Math.max(
            9,
            Math.min(
              119,
              x +
                2 *
                  (Number(right.held || right.pressed) -
                    Number(left.held || left.pressed)),
            ),
          );
          y = Math.max(
            35,
            Math.min(
              110,
              y +
                2 *
                  (Number(down.held || down.pressed) -
                    Number(up.held || up.pressed)),
            ),
          );
          if (!report)
            hooked = shoal.find(
              (f) => Math.abs(f.x - x) < 7 && Math.abs(f.y - y) < 6,
            );
          if (hooked) {
            fight = 0;
            tension = 16;
            api.vibrate(45);
            api.play([
              [550, 60],
              [880, 120],
            ]);
          }
          return;
        }
        fight++;
        const kind = hooked.kind;
        const pull = fight % 45 >= 28;
        x = Math.min(116, Math.max(12, x + Math.sin(fight / 10) * 0.9));
        if (a.held || a.pressed) {
          y -= pull ? 0.45 : 1.55;
          tension += pull ? 6 + kind : 1 + kind * 0.32;
          if (fight % 5 === 0) api.beep(200 + (fight % 30) * 8, 22);
        } else {
          tension = Math.max(0, tension - (pull ? 3 : 5));
          y = Math.min(110, y + (pull ? 0.52 : 0.16));
        }
        hooked.x = x;
        hooked.y = y;
        if (tension >= 100 || b.pressed || y <= 29) {
          if (tension >= 100 || b.pressed) {
            award = b.pressed ? "RELEASED" : "LINE SNAP";
            api.sound({
              frequency: 380,
              endFrequency: 80,
              duration: 190,
              decay: 120,
            });
            api.vibrate(80);
          } else {
            count++;
            const fresh = !seen.has(kind);
            seen.add(kind);
            const value = price[kind]! + (fresh && seen.size === 4 ? 500 : 0);
            score += value;
            api.setScore(score);
            award = species[kind] + " +" + value;
            api.play([
              [523, 80],
              [659, 80],
              [880, 130],
            ]);
          }
          const index = shoal.indexOf(hooked);
          shoal[index] = spawn(api, index);
          hooked = undefined;
          report = 37;
          y = 36;
        }
      },
      draw(g) {
        seascape(g, t);
        const by = 25 + Math.round(Math.sin(t / 7));
        const bx = Math.max(17, Math.min(94, x - 16));
        g.pet(bx - 6, by - 9);
        for (let j = 0; j < 5; j++)
          g.line(bx - 13 + j, by + j, bx + 13 - j, by + j);
        g.line(bx + 7, by, bx + 16, by - 12);
        g.line(bx + 16, by - 12, x, Math.min(y, 78));
        if (y > 78) g.line(x, 78, x, y, 0);
        for (const f of shoal) if (f !== hooked) fish(g, f, t);
        if (hooked) {
          fish(g, hooked, t);
          if (fight % 45 >= 28) g.text("!", x + 9, y - 9, y > 79 ? 0 : 1, 2);
        } else {
          const c = y > 79 ? 0 : 1;
          g.circle(x, y, 5, c);
          g.circle(x, y, 3, c ? 0 : 1, true);
          g.circle(x, y, 1, c, true);
        }
        g.rect(0, 0, 85, 11, 0, true);
        g.text(Math.ceil((2250 - t) / 30) + "S", 2, 2);
        g.text("FISH " + count, 33, 2);
        g.rect(0, 115, 128, 13, 1, true);
        if (hooked) {
          g.text(fight % 45 >= 28 ? "LET GO" : "HOLD A", 3, 118, 0);
          g.rect(44, 117, 81, 9, 0);
          g.rect(46, 119, Math.floor(tension * 0.77), 5, 0, true);
          g.line(107, 116, 107, 126, 0);
        } else
          g.text(
            report ? award : "MOVE LURE    " + seen.size + "/4",
            9,
            118,
            0,
          );
      },
    };
  },
};
export default cart;
