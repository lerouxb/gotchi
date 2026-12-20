import type { Cart, GfxAPI, CartAPI } from "../types";

// One-way ledges. The post office opens after all three letters are found.
type Ledge = [
  x: number,
  top: number,
  width: number,
  feature?: "mail" | "bug" | "flag" | "spring" | "office",
];
const islands: { name: string; ledges: Ledge[] }[] = [
  {
    name: "MOSS BAY",
    ledges: [
      [0, 101, 82],
      [94, 87, 46, "mail"],
      [152, 102, 70, "bug"],
      [234, 80, 54, "flag"],
      [298, 62, 48, "mail"],
      [367, 90, 66, "bug"],
      [448, 75, 46, "mail"],
      [509, 95, 80, "office"],
    ],
  },
  {
    name: "KITE HILL",
    ledges: [
      [0, 103, 63],
      [76, 85, 54, "bug"],
      [148, 99, 36, "spring"],
      [210, 59, 46, "mail"],
      [270, 83, 60, "flag"],
      [350, 100, 64, "bug"],
      [425, 75, 45, "mail"],
      [486, 99, 46, "spring"],
      [569, 60, 48, "mail"],
      [650, 83, 66, "office"],
    ],
  },
  {
    name: "SKY PORT",
    ledges: [
      [0, 97, 62],
      [78, 76, 45, "mail"],
      [145, 95, 63, "bug"],
      [222, 70, 43],
      [280, 98, 39, "spring"],
      [362, 61, 46, "mail"],
      [440, 85, 48, "flag"],
      [504, 101, 57, "bug"],
      [575, 80, 38],
      [631, 103, 38, "spring"],
      [718, 62, 51, "mail"],
      [798, 85, 59, "bug"],
      [872, 67, 72, "office"],
    ],
  },
];

function envelope(g: GfxAPI, x: number, y: number) {
  g.rect(x - 6, y - 4, 13, 9, 0, true);
  g.rect(x - 6, y - 4, 13, 9);
  g.line(x - 6, y - 4, x, y + 1);
  g.line(x, y + 1, x + 6, y - 4);
}
function cloud(g: GfxAPI, x: number, y: number) {
  for (const [offset, height, r] of [
    [5, 3, 4],
    [12, 5, 6],
    [19, 3, 4],
  ] as const)
    g.circle(x + offset, y - height, r, 0, true);
  for (const [offset, height, r] of [
    [5, 3, 4],
    [12, 5, 6],
    [19, 3, 4],
  ] as const)
    g.circle(x + offset, y - height, r);
  g.rect(x + 2, y - 4, 21, 6, 0, true);
  g.line(x + 1, y, x + 23, y);
  g.line(x + 6, y + 3, x + 12, y + 3);
}
function scenery(g: GfxAPI, cam: number, tick: number, level: number) {
  const drift = Math.floor(cam / 6 + tick / 16);
  // Each island has a different horizon. Leave the jump path mostly clear.
  if (level === 2) {
    g.circle(100, 33, 12, 1, true);
    g.circle(105, 29, 10, 0, true);
    for (let i = 0; i < 13; i++) {
      const x = (i * 41 + 128 - (drift % 128)) % 128,
        y = 20 + ((i * 17) % 36);
      g.pset(x, y);
      if ((Math.floor(tick / 14) + i) % 5 === 0) {
        g.line(x - 1, y, x + 1, y);
        g.line(x, y - 2, x, y + 2);
      }
    }
  } else {
    const sx = 87 - Math.floor(cam / 14);
    g.circle(sx, 35, 10);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      g.line(
        sx + 13 * Math.cos(a),
        35 + 13 * Math.sin(a),
        sx + 16 * Math.cos(a),
        35 + 16 * Math.sin(a),
      );
    }
    for (let i = 0; i < 3; i++)
      cloud(g, ((i * 62 + 212 - (drift % 186)) % 186) - 27, 35 + (i % 3) * 9);
  }
  for (let i = -1; i < 5; i++) {
    const x = i * 40 - (Math.floor(cam / 3) % 40);
    const peak = level === 1 ? 89 : 103;
    g.line(x, 122, x + 20, peak);
    g.line(x + 20, peak, x + 40, 122);
    if (level === 1) {
      g.line(x + 15, peak + 8, x + 19, peak + 5);
      g.line(x + 19, peak + 5, x + 22, peak + 8);
    }
    if (level === 2) {
      g.rect(x, 108, 11, 16, 1, true);
      g.rect(x + 3, 111, 2, 3, 0, true);
      g.rect(x + 6, 115, 2, 3, 0, true);
      g.line(x + 4, 108, x + 4, 99);
    }
  }
  for (let i = 0; i < 128; i += 8) {
    const y = 122 + Math.round(Math.sin(tick / 8 + i / 9) * 2);
    g.rect(i, y, 6, 2, 1, true);
  }
}
function bug(g: GfxAPI, x: number, y: number, t: number) {
  g.circle(x, y - 5, 5, 1, true);
  g.line(x - 6, y - 12, x - 2, y - 9);
  g.line(x + 6, y - 12, x + 2, y - 9);
  g.rect(x - 3, y - 6, 7, 2, 0, true);
  g.pset(x, y - 5);
  g.line(x - 3, y - 2, x - 5 - (t % 12 < 6 ? 1 : 0), y - 1);
  g.line(x + 3, y - 2, x + 5, y - 1);
}
function office(g: GfxAPI, x: number, y: number, open: boolean) {
  g.rect(x - 13, y - 23, 27, 23, 0, true);
  g.rect(x - 13, y - 23, 27, 23);
  for (let i = 0; i < 9; i++)
    g.line(x - 16 + i, y - 23 - i, x + 16 - i, y - 23 - i);
  envelope(g, x, y - 19);
  g.rect(x - 6, y - 12, 13, 12, 1, open);
  if (!open) g.line(x - 6, y - 12, x + 6, y - 1);
}

const windpost: Cart = {
  meta: { id: "windpost", title: "Windpost", author: "ai-steered", version: 1 },
  create() {
    let level = 0,
      tick = 0,
      lives = 4,
      score = 0,
      x = 20,
      y = 101,
      vy = 0,
      grace = 4,
      buffer = 0;
    let checkpoint = 0,
      invincible = 0,
      miss = 0,
      burst = 0,
      finish = 0,
      gliding = false,
      running = false;
    const mail = new Set<number>(),
      defeated = new Set<number>();
    const island = () => islands[level]!;
    function respawn() {
      const [start, top, width] = island().ledges[checkpoint]!;
      x = checkpoint ? start + width / 2 : 20;
      y = top;
      vy = 0;
      grace = 4;
      buffer = 0;
      invincible = 24;
      miss = burst = 0;
      gliding = running = false;
    }
    function enemyX([start, , w]: Ledge) {
      const range = w - 16;
      return start + 8 + Math.abs((tick % (2 * range)) - range);
    }
    function hurt(api: CartAPI) {
      api.sound({
        frequency: 230,
        endFrequency: 60,
        duration: 280,
        decay: 110,
      });
      api.vibrate(90);
      if (--lives === 0) {
        api.gameOver(score);
        return;
      }
      respawn();
    }
    return {
      menuPages: [
        {
          label: "HOW TO",
          draw(g) {
            g.text("A JUMP", 5, 4, 1, 2);
            g.text("B GLIDE", 5, 24, 1, 2);
            g.text("HOLD B IN THE AIR", 5, 45);
            envelope(g, 12, 64);
            g.text("GET ALL 3", 25, 60);
            bug(g, 12, 88, 0);
            g.text("BOUNCE ON BUGS", 25, 79);
            g.text("REACH THE POST OFFICE", 1, 100);
          },
        },
        {
          label: "ROUTE",
          draw(g) {
            g.text("POST RUN", 12, 5, 1, 2);
            islands.forEach(({ name }, i) =>
              g.text((level === i ? "> " : "  ") + name, 3, 33 + i * 25, 1, 2),
            );
          },
        },
      ],
      init(api) {
        api.setScore(0);
      },
      update(api) {
        const { left, right, a, b } = api.input;
        if (finish) {
          if (--finish > 0) return;
          if (level === islands.length - 1) {
            api.gameOver(score);
            return;
          }
          level++;
          checkpoint = 0;
          mail.clear();
          defeated.clear();
          tick = 0;
          respawn();
          return;
        }
        tick++;
        if (invincible) invincible--;
        if (miss) miss--;
        if (burst) burst--;
        const ledges = island().ledges,
          end = ledges.at(-1)!;
        if (a.pressed) buffer = 4;
        if (buffer && grace) {
          vy = -5.35;
          buffer = grace = 0;
          api.sound({
            frequency: 320,
            endFrequency: 820,
            duration: 100,
            duty: 0.25,
            decay: 50,
          });
        }
        if (buffer) buffer--;
        if (grace) grace--;
        const dir =
          Number(right.held || right.pressed) -
          Number(left.held || left.pressed);
        running = dir !== 0;
        x = Math.max(6, Math.min(end[0] + end[2] - 6, x + dir * 2));
        const previous = y;
        vy += 0.36;
        gliding = b.held && vy > 0 && !grace;
        vy = Math.min(vy, gliding ? 1 : 6);
        y += vy;
        if (y > 140) {
          hurt(api);
          return;
        }
        for (const [index, ledge] of ledges.entries()) {
          const [start, top, width, kind] = ledge;
          if (x < start - 4 || x > start + width + 4) continue;
          const mid = start + width / 2;
          if (previous <= top && y >= top && vy >= 0) {
            y = top;
            vy = 0;
            grace = 4;
            gliding = false;
            if (kind === "spring" && Math.abs(mid - x) < 11) {
              vy = -6.6;
              grace = 0;
              api.sound({
                frequency: 210,
                endFrequency: 1050,
                duration: 180,
                vibrato: 50,
              });
            }
            if (kind === "flag" && checkpoint !== index) {
              checkpoint = index;
              api.beep(990, 80);
            }
          }
          if (
            kind === "bug" &&
            !defeated.has(index) &&
            Math.abs(enemyX(ledge) - x) < 10 &&
            y >= top - 10 &&
            y < top + 8
          ) {
            if (previous <= top - 8 && vy >= 0) {
              defeated.add(index);
              y = top - 10;
              vy = -4.5;
              grace = 0;
              score += 25;
              api.setScore(score);
              api.beep(250, 70);
            } else if (!invincible) {
              hurt(api);
              return;
            }
          }
          if (
            kind === "mail" &&
            !mail.has(index) &&
            Math.abs(mid - x) < 11 &&
            y >= top - 18 &&
            y <= top + 3
          ) {
            mail.add(index);
            score += 100;
            api.setScore(score);
            burst = 10;
            api.play([
              [740, 55],
              [988, 90],
            ]);
          }
          if (kind === "office" && Math.abs(x - mid) < 9 && y === top) {
            if (mail.size < 3) miss = 20;
            else {
              score += 200 + (level === 2 ? lives * 50 : 0);
              api.setScore(score);
              finish = 65;
              api.play([
                [523, 100],
                [659, 100],
                [784, 100],
                [1046, 300],
              ]);
            }
          }
        }
      },
      draw(g) {
        const ledges = island().ledges,
          end = ledges.at(-1)!;
        const cam = Math.max(
          0,
          Math.min(Math.round(x) - 43, end[0] + end[2] - 128),
        );
        scenery(g, cam, tick, level);
        for (const [i, l] of ledges.entries()) {
          const [start, top, w, kind] = l,
            px = start - cam,
            m = Math.round(px + w / 2);
          if (px > 128 || px + w < 0) continue;
          g.rect(px, top, w, 9, 1, true);
          g.line(px + 1, top + 3, px + w - 2, top + 3, 0);
          for (let j = 3; j < w - 2; j += 7)
            g.line(px + j, top + 5, px + j - 2, top + 7, 0);
          if (!kind || kind === "mail") {
            for (const ax of [px + 4, px + w - 7]) {
              g.line(ax, top, ax - 2, top - 3);
              g.line(ax, top, ax + 2, top - 4);
            }
          }
          if (kind === "flag") {
            g.rect(m, top - 29, 2, 29, 1, true);
            g.rect(m + 2, top - 29, 13, 9, 1, checkpoint === i);
          }
          if (kind === "mail" && !mail.has(i))
            envelope(g, m, top - 11 + Math.round(Math.sin(tick / 6)));
          if (kind === "bug" && !defeated.has(i))
            bug(g, enemyX(l) - cam, top, tick);
          if (kind === "spring") {
            g.rect(m - 10, top - 4, 21, 4, 1, true);
            for (let j = 0; j < 3; j++) {
              g.line(m - 5, top - 7 - j, m, top - 12 - j);
              g.line(m, top - 12 - j, m + 5, top - 7 - j);
            }
          }
          if (kind === "office") office(g, m, top, mail.size === 3);
        }
        const px = Math.round(x) - cam,
          py = Math.round(y);
        if (gliding && py > 37) {
          g.line(px - 10, py - 16, px + 10, py - 16);
          for (let i = -9; i <= 9; i++)
            g.line(px + i, py - 16, px + i, py - 20 + Math.floor((i * i) / 20));
          g.line(px, py - 16, px, py - 9);
          g.line(px - 4, py - 19, px - 6, py - 17, 0);
          g.line(px + 4, py - 19, px + 6, py - 17, 0);
        }
        const hop = running && grace && tick % 8 < 4 ? 1 : 0;
        g.rect(px - 7, py - 10 - hop, 15, 10 + hop, 0, true);
        g.pet(px - 6, py - 9 - hop);
        if (hop) g.line(px + 2, py - 1, px + 4, py - 1);
        if (invincible && tick % 8 < 4) g.rect(px - 8, py - 11, 17, 12);
        if (burst) g.text("+100", Math.min(px - 5, 103), py - 23);
        g.rect(0, 0, 128, 15, 1, true);
        g.text(level + 1 + "/3", 3, 4, 0);
        envelope(g, 41, 7);
        g.text(mail.size + "/3", 51, 4, 0);
        g.text("HP " + lives, 98, 4, 0);
        if (tick < 80 && x < 48 && level === 0 && grace) {
          g.rect(5, 47, 104, 28, 0, true);
          g.rect(5, 47, 104, 28);
          g.text("A JUMP   B GLIDE", 10, 52);
          g.text("GET 3 LETTERS  >", 10, 63);
        }
        if (miss) {
          g.rect(4, 27, 120, 17, 1, true);
          g.text("< FIND MAIL", 30, 32, 0);
        }
        if (finish) {
          g.rect(4, 32, 120, 63, 0, true);
          g.rect(4, 32, 120, 63);
          g.owner(51, 37, 2);
          g.text(level === 2 ? "ALL HOME!" : "DELIVERED", 11, 68, 1, 2);
          g.text(
            level === 2 ? "ROUTE COMPLETE" : islands[level + 1]!.name,
            24,
            85,
          );
        }
      },
    };
  },
};
export default windpost;
