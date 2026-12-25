import type { Cart, CartAPI, GfxAPI, Bit } from "../types";

// Reels use the same strips for animation and for sampling stops.
const strips = [
  [0, 1, 0, 2, 3, 0, 1, 3],
  [1, 2, 0, 3, 1, 2, 0, 1],
  [3, 0, 2, 1, 0, 3, 2, 0],
];
const symbols = [
  [
    ".........##",
    "........###",
    ".......####",
    "......####.",
    "#....####..",
    "##..####...",
    "###.###....",
    ".#####.....",
    "..###......",
    ".##.##.....",
    "##...##....",
  ],
  [
    ".....#.....",
    "..#######..",
    "###########",
    "##...#...##",
    "##...#...##",
    ".##..#..##.",
    ".##..#..##.",
    "..##.#.##..",
    "...#####...",
    "....###....",
    ".....#.....",
  ],
  [
    "...........",
    ".###...###.",
    "#####.#####",
    "##-########",
    "#--########",
    "###########",
    ".#########.",
    "..#######..",
    "...#####...",
    "....###....",
    ".....#.....",
  ],
  [
    ".....####..",
    "....####...",
    "...####....",
    "..####.....",
    ".#########.",
    "....#####..",
    "....####...",
    "...####....",
    "...###.....",
    "..##.......",
    ".#.........",
  ],
];
const foes = [
  {
    name: "MOTH",
    hp: 16,
    hits: [3, 5, 6],
    mask: [
      ".......#",
      "..#...#.",
      "..##.#..",
      "...#####",
      "..######",
      "..##..##",
      "...#.###",
      "....####",
      ".....##.",
      "....#..#",
    ],
  },
  {
    name: "GOLEM",
    hp: 23,
    hits: [5, 5, 8],
    mask: [
      "..######",
      ".#..####",
      "##.#####",
      "##......",
      "###..###",
      "########",
      ".##.##.#",
      ".#######",
      "..##.#.#",
      ".###.#.#",
    ],
  },
  {
    name: "WRAITH",
    hp: 30,
    hits: [6, 8, 7],
    mask: [
      "......##",
      "....####",
      "...##.##",
      "..##.###",
      "..######",
      ".###..##",
      ".####..#",
      "########",
      "##.##.##",
      "#..#..#.",
    ],
  },
  {
    name: "HYDRA",
    hp: 32,
    hits: [8, 7, 10],
    mask: [
      "#....#..",
      "##..##..",
      ".#####..",
      "##..###.",
      "#######.",
      "..#..##.",
      "....###.",
      "...##..#",
      "..######",
      ".#######",
    ],
  },
  {
    name: "CROWN",
    hp: 44,
    hits: [8, 11, 9, 13],
    mask: [
      "#......#",
      "##..#.##",
      ".######.",
      ".#..####",
      ".#######",
      "###..###",
      ".######.",
      ".#.##.##",
      "..######",
      "...#.#.#",
    ],
  },
];
const relics = [
  ["FANG", "+1 PER BLADE"],
  ["SHELL", "+1 PER SHIELD"],
  ["SPARK", "START WITH 1 BOLT"],
  ["THORNS", "BLOCK ALSO HITS"],
  ["VIAL", "HEALS ALSO HIT"],
  ["STORM", "BURST DEALS 16"],
  ["RUBY", "+6 MAX HP AND HEAL"],
  ["ECHO", "+4 HIT ON A PAIR"],
  ["CLOAK", "BLOCK 2 EACH TURN"],
  ["RAGE", "+5 HIT AT 8 HP"],
  ["CLOVER", "EXTRA RESPIN"],
] as const;
const center = (g: GfxAPI, s: string, y: number, c: Bit = 1, size = 1) =>
  g.text(s, 64 - Math.floor(s.length * 3 * size), y, c, size);
function bar(g: GfxAPI, s: string, y = 116) {
  g.rect(0, y, 128, 12, 1, true);
  center(g, s, y + 2, 0);
}
function icon(
  g: GfxAPI,
  id: number,
  x: number,
  y: number,
  scale: number,
  color: Bit = 1,
  clip = 128,
) {
  symbols[id]!.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      if (row[i] !== "#") continue;
      const top = y + j * scale;
      for (let k = 0; k < scale; k++)
        if (clip === 128 || Math.abs(top + k - clip) < 14)
          g.line(
            x + i * scale,
            top + k,
            x + (i + 1) * scale - 1,
            top + k,
            color,
          );
    }
  });
}
function scene(g: GfxAPI, room: number, t: number, impact: number) {
  const x = 64 + (impact > 9 ? Math.round(Math.sin(t * 3) * 3) : 0);
  const y = 21 + Math.round(Math.sin(t / 6) * 2) + (impact === 7 ? 3 : 0);
  // Vault, torch brackets and animated wings.
  for (const d of [-1, 1]) {
    const u = 64 + 54 * d;
    for (let i = 0; i < 4; i++) g.rect(u - 7, 13 + 10 * i, 15, 9);
    g.rect(u - 10, 49, 21, 4, 1, true);
    g.line(u, 41, u - 11 * d, 34);
    g.rect(u - 11 * d - 3, 32, 7, 3, 1, true);
    for (let i = -2; i <= 2; i++)
      g.line(
        u - 11 * d + i,
        31,
        u - 11 * d + i,
        24 + Math.abs(i) * 2 + Math.round(2 * Math.sin(t * 0.6 + i)),
      );
    for (let i = 0; i < 3; i++)
      g.line(u - 9 * d, 14 + i * 3, u - 22 * d, 26 + i * 3);
    if (room === 0 || room === 4) {
      const tip = y + Math.round(5 * Math.sin(t * 0.39));
      for (let i = 0; i < 10; i++)
        g.line(x + d * 7, y + 6 + i, x + d * (25 - i), tip + i * 2);
      for (let i = 0; i < 3; i++)
        g.line(
          x + d * 13,
          y + 8 + i * 2,
          x + d * (23 - i * 2),
          tip + 4 + i * 4,
          0,
        );
    }
  }
  for (let i = 0; i < 23; i++) g.pset(42 + i * 2, 48 + (i % 3));
  foes[room]!.mask.forEach((row, j) => {
    for (let i = 0; i < 8; i++)
      if (row[i] === "#") {
        g.rect(x - 16 + i * 2, y + 2 * j, 2, 2, 1, true);
        g.rect(x + 14 - i * 2, y + 2 * j, 2, 2, 1, true);
      }
  });
  if (impact > 9)
    for (let i = 0; i < 4; i++)
      g.line(x - 16 + i, y + 22, x + 13 + i, y - 4, i === 2 ? 0 : 1);
}

type Phase = "title" | "spin" | "choose" | "strike" | "loot" | "end";
const cart: Cart = {
  meta: { id: "hexwheel", title: "Hexwheel", version: 1, author: "ai-raw" },
  create() {
    let phase: Phase = "title",
      room = 0,
      hp = 18,
      maxHP = 18,
      enemy = foes[0]!.hp,
      turn = 0,
      charge = 0,
      score = 0;
    let tick = 0,
      timer = 0,
      cursor = 0,
      rolls = 0,
      starter = 0,
      unlocked = 1,
      run = 0,
      book = false,
      page = 0;
    let blocked = 0;
    let owned: number[] = [],
      offers: number[] = [],
      message = "";
    const stops = [0, 0, 0],
      locks = [false, false, false],
      ends = [0, 0, 0];
    const has = (n: number) => owned.includes(n);
    const foe = () => foes[room]!;
    const incoming = () =>
      foe().hits[turn % foe().hits.length]! + Math.floor(turn / 3);
    const face = (i: number) => strips[i]![stops[i]!]!;
    function spin(api: CartAPI) {
      phase = "spin";
      timer = 0;
      let order = 0;
      stops.forEach((_, i) => {
        if (locks[i]) {
          ends[i] = 0;
          return;
        }
        // Commit randomness once. Animation speed and menu time never affect a roll.
        stops[i] = Math.floor(api.rand() * strips[i]!.length);
        ends[i] = 10 + order++ * 5;
      });
      api.sound({
        frequency: 270,
        endFrequency: 690,
        duration: 95,
        duty: 0.125,
      });
    }
    function fresh(api: CartAPI) {
      cursor = 0;
      locks.fill(false);
      rolls = has(10) ? 2 : 1;
      spin(api);
    }
    function enter(api: CartAPI) {
      enemy = foe().hp;
      turn = 0;
      if (has(2)) charge = Math.min(2, charge + 1);
      fresh(api);
    }
    function result() {
      const counts = [0, 0, 0, 0];
      stops.forEach((_, i) => {
        const id = face(i);
        counts[id] = counts[id]! + 1;
      });
      const best = Math.max(...counts);
      // Pairs count as three symbols, triples as six.
      const power = (id: number) => [0, 1, 3, 6][counts[id]!]!;
      const guard = power(1) * (has(1) ? 4 : 3) + (has(8) ? 2 : 0);
      const heal = power(2) * 2;
      const bolts = charge + power(3);
      const attack =
        1 +
        power(0) * (has(0) ? 4 : 3) +
        Math.floor(bolts / 3) * (has(5) ? 16 : 10) +
        (has(3) ? Math.min(guard, incoming()) : 0) +
        (has(4) ? heal : 0) +
        (best >= 2 && has(7) ? 4 : 0) +
        (hp <= 8 && has(9) ? 5 : 0);
      return { attack, guard, heal, bolts: bolts % 3, best };
    }
    function strike(api: CartAPI) {
      const r = result();
      phase = "strike";
      timer = 17;
      blocked = r.guard;
      charge = r.bolts;
      enemy = Math.max(0, enemy - r.attack);
      hp = Math.min(maxHP, hp + r.heal);
      message = (r.best === 3 ? "JACKPOT! " : "") + "HIT " + r.attack;
      if (r.best === 3)
        api.play([
          [660, 50],
          [990, 50],
          [1320, 130],
        ]);
      else api.sound({ waveform: "noise", duration: 95, decay: 90 });
      api.vibrate(r.best === 3 ? 70 : 24);
    }
    function finish(api: CartAPI) {
      if (!hp || !enemy) {
        if (hp) {
          score += 100;
          if (room === foes.length - 1) score += hp;
          api.setScore(score);
        }
        if (!hp || room === foes.length - 1) {
          phase = "end";
          api.play(
            hp
              ? [
                  [523, 100],
                  [659, 100],
                  [784, 100],
                  [1047, 320],
                ]
              : [
                  [392, 150],
                  [330, 150],
                  [196, 320],
                ],
          );
        } else {
          phase = "loot";
          cursor = 0;
          offers = [];
          const pool = relics.map((_, i) => i).filter((i) => !has(i));
          for (let i = 0; i < 3; i++)
            offers.push(
              pool.splice(Math.floor(api.rand() * pool.length), 1)[0]!,
            );
          api.play([
            [660, 70],
            [880, 120],
          ]);
        }
      } else {
        turn++;
        fresh(api);
      }
    }
    function journal(g: GfxAPI) {
      bar(g, page ? "RELICS   < 2/2 >" : "REELS    < 1/2 >", 0);
      if (!page) {
        [
          "BLADE  " + (has(0) ? 4 : 3) + " DAMAGE",
          "GUARD  " + (has(1) ? 4 : 3) + " BLOCK",
          "HEART  2 HEAL",
          "BOLT   3 FOR " + (has(5) ? 16 : 10),
        ].forEach((line, i) => {
          icon(g, i, 4, 16 + 15 * i, 1);
          g.text(line, 20, 18 + 15 * i);
        });
        center(g, "PAIR COUNTS AS 3", 79);
        center(g, "TRIPLE COUNTS AS 6", 91);
        center(g, "BASE DAMAGE 1", 103);
      } else {
        owned.forEach((id, i) => {
          g.text(relics[id]![0], 4, 15 + i * 20);
          g.text(relics[id]![1], 12, 24 + i * 20);
        });
        if (!owned.length) center(g, "PICK ONE TO START", 55);
      }
      bar(g, "Z OPTIONS   X BACK");
    }

    function reel(g: GfxAPI, i: number) {
      const x = 24 + i * 40,
        selected = cursor === i && phase === "choose" && rolls > 0;
      g.rect(x - 18, 54, 37, 35, 1, true);
      g.rect(x - 16, 56, 33, 31, 0, true);
      for (const d of [-1, 1]) {
        for (let j = 0; j < 4; j++)
          g.line(
            x - 15,
            71 + d * (11 + j),
            x + 15,
            71 + d * (11 + j),
            j % 2 ? 1 : 0,
          );
      }
      const remaining = Math.max(0, ends[i]! - timer);
      if (phase === "spin" && remaining > 0) {
        const offset = Math.round(remaining * remaining * 0.57);
        for (let j = -1; j <= 1; j++) {
          const strip = strips[i]!;
          const id =
            strip[
              (stops[i]! + strip.length + Math.floor(offset / 28) + j) %
                strip.length
            ]!;
          icon(g, id, x - 11, 60 + j * 28 - (offset % 28), 2, 1, 71);
        }
      } else icon(g, face(i), x - 11, 60, 2);
      if (locks[i]) {
        g.rect(x - 15, 80, 31, 9, 1, true);
        g.text("HOLD", x - 12, 81, 0);
      }
      if (selected)
        for (let k = 0; k < 5; k++)
          g.line(x - 4 + k, 49 + k, x + 4 - k, 49 + k);
    }
    function choice(g: GfxAPI) {
      bar(g, foe().name + " DEFEATED", 0);
      center(g, "TAKE A RELIC", 17);
      offers.forEach((id, i) => {
        const active = cursor === i;
        if (active) g.rect(6, 29 + i * 16, 116, 15, 1, true);
        g.text(
          (active ? "> " : "  ") + relics[id]![0],
          13,
          33 + i * 16,
          active ? 0 : 1,
        );
      });
      center(g, relics[offers[cursor]!]![1], 84);
      center(g, "NEXT " + foes[room + 1]!.name, 101);
      bar(g, "UP/DOWN    Z TAKE");
    }
    return {
      handlesGameButton: true,
      menuPages: [
        {
          label: "HOW TO",
          draw(g) {
            [
              "HEXWHEEL",
              "LEFT RIGHT PICK REEL",
              "X HOLDS OR RELEASES",
              "Z RESPINS FREE REELS",
              "DOWN ATTACKS EARLY",
              "BLOCK LASTS ONE TURN",
              "Q REELS AND RELICS",
              "WIN ALL FIVE DUELS",
            ].forEach((line, i) => g.text(line, 3, 4 + i * 14));
          },
        },
      ],
      init(api) {
        unlocked =
          1 +
          Number((api.bestScore ?? 0) >= 100) +
          Number((api.bestScore ?? 0) >= 300);
        const saved = Number(api.load?.());
        run = Number.isSafeInteger(saved) && saved > 0 ? saved : 0;
        api.setScore(0);
      },
      update(api) {
        const pad = api.input;
        if (pad.gameMenu.pressed) {
          book = !book;
          page = 0;
          return;
        }
        const dir = Number(pad.right.pressed) - Number(pad.left.pressed);
        if (book) {
          if (pad.b.pressed) book = false;
          else if (pad.a.pressed) {
            book = false;
            api.openGameMenu();
          } else if (dir) page = 1 - page;
          return;
        }
        tick++;
        switch (phase) {
          case "title":
            starter = (starter + dir + unlocked) % unlocked;
            if (pad.a.pressed) {
              owned = [starter];
              // The host resets its seed on launch. Offset successive runs, preserving replayability.
              for (let i = 0; i < run % 1024; i++) api.rand();
              api.save?.(String(run + 1));
              enter(api);
            }
            break;
          case "spin":
            timer++;
            for (const [i, end] of ends.entries())
              if (end === timer) api.beep(550 + i * 220, 46);
            if (timer >= Math.max(...ends)) phase = "choose";
            break;
          case "choose":
            if (rolls) {
              cursor = (cursor + dir + 3) % 3;
              if (pad.b.pressed) {
                locks[cursor] = !locks[cursor];
                api.beep(locks[cursor] ? 880 : 440, 45);
                return;
              }
            }
            if (
              pad.down.pressed ||
              (pad.a.pressed && (!rolls || locks.every(Boolean)))
            )
              strike(api);
            else if (pad.a.pressed) {
              rolls--;
              spin(api);
            }
            break;
          case "strike":
            timer--;
            if (timer === 8 && enemy) {
              const loss = Math.max(0, incoming() - blocked);
              hp = Math.max(0, hp - loss);
              message = loss ? "YOU LOSE " + loss + " HP" : "BLOCKED!";
              api.sound({
                frequency: loss ? 260 : 1220,
                endFrequency: loss ? 80 : 900,
                duration: 95,
              });
            }
            if (!timer) finish(api);
            break;
          case "loot":
            cursor =
              (cursor +
                3 +
                dir +
                Number(pad.down.pressed) -
                Number(pad.up.pressed)) %
              3;
            if (pad.a.pressed) {
              const pick = offers[cursor]!;
              owned.push(pick);
              if (pick === 6) {
                maxHP += 6;
                hp += 6;
              }
              room++;
              enter(api);
            }
            break;
          case "end":
            if (pad.a.pressed) api.gameOver(score);
            break;
        }
      },
      draw(g) {
        g.clear();
        if (book) {
          journal(g);
          return;
        }
        if (phase === "loot") {
          choice(g);
          return;
        }
        if (phase === "title") {
          bar(g, "THE CLOCKWORK KEEP", 0);
          scene(g, 4, tick, 0);
          center(g, "HEXWHEEL", 58, 1, 2);
          for (const x of [3, 114])
            icon(g, Math.floor(tick / 14) % 4, x, 60, 1);
          center(
            g,
            (unlocked > 1 ? "< " : "") +
              relics[starter]![0] +
              (unlocked > 1 ? " >" : ""),
            80,
          );
          center(g, relics[starter]![1], 91);
          center(
            g,
            unlocked === 1
              ? "CLEAR 1 FOR SHELL"
              : unlocked === 2
                ? "CLEAR 3 FOR SPARK"
                : "CHOOSE YOUR RELIC",
            103,
          );
          bar(g, "Z SPIN    Q GUIDE");
          return;
        }
        if (phase === "end") {
          bar(g, hp ? "KEEP CONQUERED" : "THE WHEEL STOPS", 0);
          g.pet(38, 23, 4);
          center(g, hp ? "VICTORY" : "DEFEAT", 65, 1, 2);
          center(g, "ROOMS " + Math.floor(score / 100) + "/5", 87);
          center(g, "SCORE " + score, 100);
          bar(g, "Z FINISH");
          return;
        }
        bar(g, "", 0);
        g.text("HP " + hp, 2, 2, 0);
        g.text(room + 1 + "/5", 44, 2, 0);
        const target = foe().name + " " + enemy;
        g.text(target, 127 - target.length * 6, 2, 0);
        scene(g, room, tick, phase === "strike" ? timer : 0);
        g.rect(0, 33, 42, 15, 0, true);
        g.rect(1, 34, 40, 13);
        g.text("HIT " + incoming(), 3, 37);
        g.rect(91, 33, 36, 15, 0, true);
        g.rect(92, 34, 34, 13);
        icon(g, 3, 94, 35, 1);
        g.text(charge + "/3", 106, 37);
        for (let i = 0; i < 3; i++) reel(g, i);
        if (phase === "spin") {
          center(g, "SPINNING...", 98);
          bar(g, "Q GUIDE");
          return;
        }
        if (phase === "strike") {
          center(g, message, 97);
          bar(g, enemy ? "" : "ROOM CLEAR");
          return;
        }
        const r = result();
        [r.attack, r.guard, r.heal].forEach((n, i) => {
          icon(g, i, 6 + i * 41, 91, 1);
          g.text(String(n), 20 + i * 41, 93);
        });
        center(
          g,
          enemy <= r.attack
            ? "DOWN TO FINISH"
            : "TAKE " + Math.max(0, incoming() - r.guard) + "   DOWN STRIKE",
          105,
        );
        bar(
          g,
          !rolls || locks.every(Boolean)
            ? "Z STRIKE   Q GUIDE"
            : "X HOLD  Z RESPIN " + rolls,
        );
      },
    };
  },
};
export default cart;
