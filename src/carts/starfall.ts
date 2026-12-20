import type { Cart, GfxAPI } from "../types";
function star(g: GfxAPI, x: number, y: number) {
  for (let i = -6; i <= 6; i++) {
    const w = [6, 4, 2, 1, 1, 0, 0][Math.abs(i)]!;
    g.line(x - w, y + i, x + w, y + i);
  }
}
function rock(g: GfxAPI, x: number, y: number) {
  g.circle(x, y, 6, 1, true);
  g.circle(x - 2, y - 2, 1, 0, true);
  g.pset(x + 2, y, 0);
}

const cart: Cart = {
  meta: { id: "starfall", title: "Starfall", author: "ai-steered", version: 1 },
  create() {
    let x = 64,
      tick = 0,
      score = 0,
      lives = 3,
      hurt = 0,
      sparkle = 0;
    const drops: { x: number; y: number; bad: boolean }[] = [];
    return {
      menuPages: [
        {
          label: "HOW TO",
          draw(g) {
            g.text("<  MOVE  >", 5, 6, 1, 2);
            star(g, 14, 38);
            g.text("CATCH", 32, 31, 1, 2);
            rock(g, 14, 62);
            g.text("DODGE", 32, 55, 1, 2);
            g.text("3 LIVES", 5, 80, 1, 2);
            g.text("30 SECONDS", 5, 101);
          },
        },
      ],
      init(api) {
        api.setScore(0);
      },
      update(api) {
        const { left, right } = api.input;
        if (tick === 0) {
          api.play([
            [523, 65],
            [784, 80],
          ]);
        }
        const dir =
          Number(right.held || right.pressed) -
          Number(left.held || left.pressed);
        x = Math.min(120, Math.max(7, x + dir * 4));
        hurt = Math.max(0, hurt - 1);
        sparkle = Math.max(0, sparkle - 1);
        if (tick === 0) drops.push({ x: 64, y: 24, bad: false });
        else if (tick % (tick < 300 ? 20 : tick < 600 ? 16 : 13) === 0) {
          drops.push({
            x: 8 + Math.floor(api.rand() * 112),
            y: 24,
            bad: api.rand() < 0.45,
          });
        }
        for (const item of drops) {
          item.y += 1.8 + tick / 750;
          if (item.y >= 103 && item.y <= 116 && Math.abs(x - item.x) <= 11) {
            item.y = 140;
            if (item.bad) {
              if (hurt) continue;
              lives--;
              hurt = 24;
              api.sound({
                waveform: "noise",
                duration: 170,
                decay: 165,
                volume: 2,
              });
              api.vibrate([70, 45, 70]);
              if (!lives) break;
            } else {
              api.setScore(++score);
              sparkle = 9;
              api.sound({
                frequency: 690,
                endFrequency: 1280,
                duration: 95,
                duty: 0.25,
                decay: 60,
              });
            }
          }
        }
        for (let i = drops.length - 1; i >= 0; i--)
          if (drops[i]!.y > 128) drops.splice(i, 1);
        if (++tick >= 900 || !lives) api.gameOver(score);
      },
      draw(g) {
        if (tick === 0) {
          g.text("STARFALL", 17, 10, 1, 2);
          star(g, 14, 44);
          star(g, 106, 58);
          star(g, 35, 67);
          for (const [x, y] of [
            [25, 33],
            [85, 44],
            [115, 34],
            [12, 73],
            [92, 74],
            [50, 41],
          ] as const) {
            g.line(x - 2, y, x + 2, y);
            g.line(x, y - 2, x, y + 2);
          }
          g.pet(45, 52, 3);
          g.line(4, 79, 123, 79);
          star(g, 12, 91);
          g.text("CATCH", 22, 88);
          rock(g, 76, 91);
          g.text("DODGE", 87, 88);
          g.rect(12, 104, 104, 21, 1, true);
          g.text("A START", 23, 108, 0, 2);
          return;
        }
        g.text(String(score).padStart(2, "0"), 3, 3, 1, 2);
        for (let i = 0; i < 3; i++) g.circle(47 + 12 * i, 9, 4, 1, i < lives);
        g.text(String(Math.ceil((900 - tick) / 30)), 102, 3, 1, 2);
        g.line(0, 19, 127, 19);
        for (const item of drops)
          (item.bad ? rock : star)(g, item.x, Math.round(item.y));
        if (tick < 40) g.text("<  MOVE  >", 35, 80);
        if (hurt) g.rect(x - 9, 105, 19, 15);
        if (sparkle) g.text("+1", x - 5, 95);
        g.pet(x - 6, 110);
        g.line(0, 120, 127, 120);
        g.rect(0, 124, Math.ceil((128 * (900 - tick)) / 900), 3, 1, true);
      },
    };
  },
};
export default cart;
