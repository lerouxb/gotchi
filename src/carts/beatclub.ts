import type { Cart, GfxAPI } from "../types";

const songs = [
  { name: "SOUNDCHECK", step: 16, chart: "A.A.A.A.B.B.B.B.A.B.A.B.A.A.B.B." },
  { name: "NIGHT BUS", step: 12, chart: "A.B.AA..B.A.BB..A.A.B.A.BB.A.AB." },
  {
    name: "ENCORE",
    step: 10,
    chart: "AB.A.BA.AA.B.AB.B.AA.BB.AB.B.AA.B.A.B.A.BB.AA.B.",
  },
];
const notes = [262, 330, 392, 523, 494, 392, 330, 294];
function stage(
  g: GfxAPI,
  beat: number,
  bounce: number,
  drum: string,
  combo: number,
) {
  g.rect(0, 0, 128, 65, 1, true);
  for (let i = 0; i < 2; i++) {
    const x = i ? 110 : 3;
    g.rect(x, 25, 15, 34, 0);
    g.circle(x + 7, 34, 4, 0);
    g.circle(x + 7, 48, 5, 0);
    g.circle(x + 7, 48, beat % 2 ? 2 : 3, 0, true);
    for (let j = 0; j < 12; j++) {
      const target = (beat % 4) * 7 + 25 + i * 45;
      g.line(i ? 111 + j : 5 + j, 1, target + j * 2, 39, 0);
      if (j % 2 === 0) g.line(i ? 111 + j : 5 + j, 1, target + j * 2, 39);
    }
  }
  g.rect(18, 33, 92, 28, 1, true);
  for (let i = 0; i < 12; i++) {
    const h = (i * 17 + beat * 11) % 16;
    g.rect(i * 7 + 23, 54 - h, 4, h, 0, true);
  }
  g.rect(28, 23, 29, 30, 1, true);
  g.owner(30, 26 + bounce, 2, 0);
  g.rect(65, 25, 41, 30, 1, true);
  g.pet(66, 27 + bounce, 3, 0);
  for (const [x, k] of [
    [37, "B"],
    [88, "A"],
  ] as const) {
    const y = drum === k ? 52 : 49;
    g.rect(x - 17, y, 35, 13, 0, true);
    g.rect(x - 15, y + 3, 31, 9, 1, true);
    for (let j = -12; j <= 12; j += 6)
      g.line(x + j, y + 3, x + j + 4, y + 11, 0);
    g.line(x - 12, y, x - 20, drum === k ? y - 2 : y - 13, 0);
    g.line(x + 12, y, x + 20, drum === k ? y - 2 : y - 13, 0);
  }
  g.rect(26, 3, 76, 15, 1, true);
  g.text("CHAIN " + combo, 40, 7, 0);
}
const cart: Cart = {
  meta: {
    id: "beatclub",
    title: "Beat Club",
    author: "ai-raw",
    version: 1,
  },
  create() {
    let level = 0,
      tick = -58,
      cursor = 0,
      combo = 0,
      best = 0,
      score = 0,
      flash = 0,
      word = "",
      drum = "",
      ready = true,
      done = false;
    const song = () => songs[level]!;
    function skipRests() {
      while (song().chart[cursor] === ".") cursor++;
    }
    return {
      menuPages: [
        {
          label: "HOW TO",
          draw(g) {
            g.text("PLAY Z X", 14, 6, 1, 2);
            g.text("AS NOTES CROSS THE", 6, 32);
            g.text("LEFT RING. X ON TOP", 6, 46);
            g.text("AND Z BELOW.", 6, 60);
            g.text("HIT NEAR THE CENTRE", 6, 80);
            g.text("TO BUILD A CHAIN.", 6, 94);
          },
        },
      ],
      init(api) {
        api.setScore(0);
      },
      update(api) {
        const { a, b } = api.input;
        if (ready) {
          if (!a.pressed) return;
          if (done) {
            api.gameOver(score);
            return;
          }
          ready = false;
          tick = -58;
          cursor = 0;
          combo = 0;
          flash = 0;
          drum = "";
          api.beep(392, 60);
          return;
        }
        const { step, chart } = song();
        tick++;
        if (flash) flash--;
        if (tick % (step * 2) === 0)
          api.sound({
            frequency: 120,
            endFrequency: 55,
            duration: 65,
            decay: 55,
            volume: 2,
          });
        const offset = tick - cursor * step;
        if (cursor < chart.length && offset > 4) {
          word = "MISS";
          flash = 9;
          combo = 0;
          drum = "";
          cursor++;
          skipRests();
        } else if (a.pressed || b.pressed) {
          drum = a.pressed ? "A" : "B";
          flash = 9;
          if (
            Math.abs(offset) <= 4 &&
            chart[cursor] === drum &&
            !(a.pressed && b.pressed)
          ) {
            const perfect = Math.abs(offset) <= 2;
            best = Math.max(best, ++combo);
            score += (perfect ? 50 : 25) + Math.min(10, combo) * 2;
            api.setScore(score);
            word = perfect ? "PERFECT" : "GOOD";
            api.sound({
              frequency:
                notes[Math.floor(cursor / 2) % 8]! * (drum === "A" ? 2 : 1),
              duty: 0.25,
              duration: 140,
              decay: 95,
            });
            cursor++;
            skipRests();
          } else {
            word = "MISS";
            combo = 0;
            api.sound({ waveform: "noise", duration: 75, decay: 70 });
            if (Math.abs(offset) <= 4) {
              cursor++;
              skipRests();
            }
          }
        }
        if (tick > step * chart.length + 15) {
          ready = true;
          done = level === songs.length - 1;
          if (!done) level++;
          api.play([
            [392, 100],
            [494, 100],
            [587, 210],
          ]);
        }
      },
      draw(g) {
        const { chart, step, name } = song();
        const beat = 8 + Math.floor(tick / step);
        stage(g, beat, Math.abs(beat % 2) * 2, flash > 5 ? drum : "", combo);
        if (ready) {
          const label = done ? "SHOW OVER" : name;
          g.text(label, 65 - label.length * 6, 70, 1, 2);
          g.text(done ? "BEST CHAIN " + best : "X HIGH    Z LOW", 18, 92);
          g.rect(10, 105, 108, 20, 1, true);
          g.text(done ? "Z FINISH" : "Z START", done ? 17 : 23, 108, 0, 2);
          return;
        }
        if (flash) g.text(word, 44, 67);
        else g.text(level + 1 + "/3", 56, 67);
        g.rect(2, 69, 36, 3);
        g.rect(
          3,
          70,
          Math.floor((Math.max(0, tick) * 34) / (chart.length * step)),
          1,
          1,
          true,
        );
        const points = String(score);
        g.text(points, 126 - 6 * points.length, 67);
        for (const [key, y] of [
          ["B", 87],
          ["A", 113],
        ] as const) {
          g.text(key === "A" ? "Z" : "X", 2, y - 7, 1, 2);
          g.line(16, y, 127, y);
          g.circle(31, y, 10, 0, true);
          g.circle(31, y, 10);
          if (flash > 5 && drum === key) g.circle(31, y, 7, 1, true);
        }
        for (let i = cursor; i < chart.length; i++) {
          const x = 31 + (i * step - tick) * 2;
          if (x > 135) break;
          if (chart[i] === ".") continue;
          const y = chart[i] === "B" ? 87 : 113;
          g.circle(x, y, 7, 1, true);
          g.text(chart[i] === "A" ? "Z" : "X", x - 2, y - 3, 0);
        }
      },
    };
  },
};
export default cart;
