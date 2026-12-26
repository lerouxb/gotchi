import type { Bit, Cart, CartAPI, GfxAPI } from "../types";

// Seven-pixel stamps, enlarged for the loot counter.
const items = {
  SWORD: { tip: "4 HIT", icon: [7, 15, 30, 92, 56, 48, 72] },
  SHIELD: { tip: "3 DEF", icon: [127, 119, 119, 119, 62, 28, 8] },
  STONE: { tip: "+3 PER NEAR SWORD", icon: [0, 30, 63, 97, 126, 60, 0] },
  THORNS: { tip: "+4 PER NEAR SHIELD", icon: [8, 42, 42, 107, 62, 28, 8] },
  VENOM: { tip: "+2 ROT / NEAR SWORD", icon: [28, 8, 28, 34, 85, 127, 62] },
  BELL: { tip: "5 HIT IN PET ROW", icon: [8, 28, 54, 54, 119, 127, 8] },
  EGG: { tip: "BY PET FOR 2 TURNS", icon: [8, 20, 34, 65, 73, 34, 28] },
  CRACKED: { tip: "1 MORE TURN BY PET", icon: [8, 20, 42, 81, 73, 34, 28] },
  DRAKE: { tip: "9 HIT", icon: [66, 103, 117, 95, 62, 28, 119] },
  SKULL: { tip: "8 HIT COSTS 2 HP", icon: [62, 127, 73, 73, 127, 62, 42] },
  COIL: { tip: "3 PER METAL IN ROW", icon: [14, 28, 56, 126, 14, 28, 56] },
  MOSS: { tip: "2 DEF / EMPTY SIDE", icon: [1, 23, 30, 8, 120, 56, 8] },
  BISCUIT: {
    tip: "BY PET +1 TO BOOST",
    icon: [54, 107, 127, 62, 127, 107, 54],
  },
};
type Item = keyof typeof items;
type Slot = Item | "PET" | null;
const pool: Item[] = [
  "SWORD",
  "SHIELD",
  "STONE",
  "THORNS",
  "VENOM",
  "BELL",
  "EGG",
  "SKULL",
  "COIL",
  "MOSS",
  "BISCUIT",
];
const paths = [
  { name: "RIGHT", dx: 1, dy: 0 },
  { name: "DOWN", dx: 0, dy: 1 },
  { name: "DIAGONAL", dx: 1, dy: 1 },
];
function near(i: number, j: number, w: number) {
  return (
    Math.abs((i % w) - (j % w)) +
      Math.abs(Math.floor(i / w) - Math.floor(j / w)) ===
    1
  );
}

// Only the pet's movement wraps. Adjacent bonuses stop at the seams.
export function effects(bag: Slot[], w: number) {
  const pet = bag.indexOf("PET");
  const count = (i: number, kind: Slot) =>
    bag.filter((s, j) => s === kind && near(i, j, w)).length;
  const boost = 2 + count(pet, "BISCUIT");
  let hit = 0,
    guard = 0,
    rot = 0,
    cost = 0;
  const multipliers = bag.map((id, i) => {
    const n = near(i, pet, w) ? boost : 1;
    let damage = 0,
      defense = 0,
      poison = 0;
    switch (id) {
      case "SWORD":
        damage = 4;
        break;
      case "SHIELD":
        defense = 3;
        break;
      case "STONE":
        damage = 3 * count(i, "SWORD");
        break;
      case "THORNS":
        damage = 4 * count(i, "SHIELD");
        break;
      case "VENOM":
        poison = 2 * count(i, "SWORD");
        break;
      case "SKULL":
        damage = 8;
        cost += 2;
        break;
      case "DRAKE":
        damage = 9;
        break;
      case "BELL":
        if (Math.floor(i / w) === Math.floor(pet / w)) damage = 5;
        break;
      case "COIL":
        bag.forEach((s, j) => {
          if (
            j !== i &&
            Math.floor(i / w) === Math.floor(j / w) &&
            (s === "SWORD" || s === "SHIELD" || s === "COIL")
          )
            damage += 3;
        });
        break;
      case "MOSS":
        defense = 2 * count(i, null);
        break;
      case "EGG":
      case "CRACKED":
      case "BISCUIT":
        return n > 1 ? 1 : 0;
      default:
        return 1;
    }
    hit += damage * n;
    guard += defense * n;
    rot += poison * n;
    return damage || defense || poison ? n : 0;
  });
  return { hit, guard, rot, cost, boost, multipliers };
}

function swap(bag: Slot[], i: number, j: number) {
  [bag[i], bag[j]] = [bag[j]!, bag[i]!];
}
function petStep(bag: Slot[], w: number, path: number) {
  const i = bag.indexOf("PET");
  const { dx, dy } = paths[path]!;
  const x = ((i % w) + dx) % w;
  const y = (Math.floor(i / w) + dy) % (bag.length / w);
  return y * w + x;
}

const foes = [
  { name: "MITE", hits: [6, 9, 6], face: [0, 4, 2, 15, 29, 15, 31, 7, 9, 16] },
  { name: "WASP", hits: [10, 8, 4], face: [32, 49, 27, 15, 5, 7, 11, 7, 3, 1] },
  {
    name: "BEETLE",
    hits: [7, 7, 9],
    face: [0, 10, 6, 7, 13, 31, 47, 15, 23, 32],
  },
  {
    name: "MANTIS",
    hits: [3, 13, 7],
    face: [8, 5, 3, 13, 7, 17, 43, 51, 5, 8],
  },
  {
    name: "WEEVIL",
    hits: [5, 8, 13],
    face: [0, 12, 2, 31, 27, 31, 15, 23, 33, 1],
  },
  {
    name: "MOTH QUEEN",
    hits: [8, 14, 6, 19],
    face: [37, 55, 27, 47, 61, 15, 23, 59, 17, 1],
  },
];
const health = [16, 24, 36, 48, 60, 74, 88, 118];
const maxLife = 32;
const last = health.length - 1;
// Reserve a full run of loot and route draws even if the player dies early.
const drawsPerRun = 3 * last + 2 * (last - 1);
type Mode = "title" | "fight" | "loot" | "route";
const cart: Cart = {
  meta: { id: "inventory", title: "Inventory", author: "ai-raw", version: 1 },
  create() {
    let mode: Mode = "title",
      path = 0,
      stage = 0,
      round = 0,
      life = maxLife,
      hp = health[0]!,
      impact = 0,
      ending = 0,
      damage = 0,
      rot = 0;
    let foe = foes[0]!,
      routes: typeof foes = [],
      loot: Item[] = [];
    let cursor = 2,
      held = -1,
      swapped = false,
      choice = 0,
      w = 3,
      score = 0;
    const bag: Slot[] = ["SWORD", null, "STONE", "SHIELD", "PET", null];
    function attack(enemy = foe, t = round) {
      return enemy.hits[t % enemy.hits.length]! + stage;
    }
    function forecast(slots: Slot[]) {
      const stats = effects(slots, w);
      const hit = stats.hit + rot + stats.rot;
      const loss =
        stats.cost + (hit >= hp ? 0 : Math.max(0, attack() - stats.guard));
      return { ...stats, hit, loss };
    }
    function begin(api: CartAPI) {
      const n = Number(api.load?.());
      const run = Number.isSafeInteger(n) && n > 0 ? n % 1024 : 0;
      for (let i = 0; i < run * drawsPerRun; i++) api.rand();
      api.save?.(String(run + 1));
      mode = "fight";
    }
    function fight(api: CartAPI) {
      const stats = forecast(bag);
      hp -= stats.hit;
      rot += stats.rot;
      life -= stats.loss;
      if (stats.loss) api.vibrate(45);
      if (life <= 0) {
        api.beep(88, 240);
        ending = 8;
        return;
      }
      const pet = bag.indexOf("PET");
      bag.forEach((s, i) => {
        if (!near(i, pet, w)) return;
        if (s === "EGG") bag[i] = "CRACKED";
        if (s === "CRACKED") bag[i] = "DRAKE";
      });
      if (hp > 0) {
        impact = 12;
        damage = stats.hit;
        swap(bag, pet, petStep(bag, w, path));
        round++;
        swapped = false;
        api.sound({
          frequency: 640,
          endFrequency: stats.loss ? 100 : 330,
          duration: 95,
          decay: 65,
        });
        return;
      }
      score = (stage + 1) * 100 + life;
      api.setScore(score);
      if (stage === last) {
        api.beep(1080, 220);
        ending = 8;
        return;
      }
      stage++;
      life = Math.min(maxLife, life + 2);
      if (stage === 2) bag.push(null, null, null);
      if (stage === 5) {
        for (let i = bag.length; i > 0; i -= w) bag.splice(i, 0, null);
        w++;
      }
      const options = pool.filter((id) => id !== "EGG" || stage < last);
      loot = [];
      while (loot.length < 3)
        loot.push(
          options.splice(Math.floor(api.rand() * options.length), 1)[0]!,
        );
      choice = 0;
      mode = "loot";
      api.beep(920, 100);
    }
    function fork(api: CartAPI) {
      const options = foes.slice(1, -1);
      routes =
        stage === last
          ? [foes[foes.length - 1]!]
          : [
              options.splice(Math.floor(api.rand() * options.length), 1)[0]!,
              options[Math.floor(api.rand() * options.length)]!,
            ];
      choice = 0;
      mode = "route";
    }
    function enter() {
      foe = routes[choice]!;
      hp = health[stage]!;
      impact = 0;
      rot = round = 0;
      swapped = false;
      mode = "fight";
    }
    function drawResult(g: GfxAPI) {
      const won = life > 0;
      band(g, won ? "THE LOOT IS SAFE" : "THE BAG BURST", 0);
      if (won) {
        g.owner(24, 22, 3);
        g.pet(72, 34, 3);
        stamp(g, "SWORD", 80, 15, 2);
      } else {
        beast(g, foe, 64, 40, 4);
        stamp(g, "STONE", 13, 43, 2);
        stamp(g, "SHIELD", 100, 25, 2);
      }
      center(g, won ? "VICTORY" : "DEFEAT", 69, 1, 2);
      center(g, (won ? 8 : stage) + "/8 WON   SCORE " + score, 95);
      if (!ending) band(g, "Z RETRY   X LIBRARY");
    }
    return {
      menuPages: [
        {
          label: "HOW TO",
          draw(g) {
            page(g, "PACK TACTICS", [
              "ARROWS PICK A SLOT",
              "Z THEN Z SWAPS TWO",
              "X CANCELS OR FIGHTS",
              "REPACK FREE AT FIRST",
              "THEN 1 SWAP A TURN",
              "NEAR MEANS SIDES",
              "OFF MEANS INACTIVE",
              "WIN ALL 8 FIGHTS",
            ]);
          },
        },
        {
          label: "PET",
          draw(g) {
            page(g, "TRAVEL BUDDY", [
              "PET DOUBLES ITEMS",
              "ON ITS FOUR SIDES.",
              "AFTER A ROUND IT",
              "SWAPS WITH THE DOT.",
              "IT WRAPS AT EDGES.",
              "CHOOSE ITS PATH ON",
              "THE TITLE SCREEN.",
              "EGG TURNS TO DRAKE.",
            ]);
          },
        },
        {
          label: "ITEMS",
          draw(g) {
            page(g, "COMBAT", [
              "YOU HIT FIRST.",
              "DEF BLOCKS ATTACKS.",
              "ROT STACKS AND HITS",
              "EACH TURN IN A FIGHT.",
              "SKULL HURTS EVEN ON",
              "A KILL. 0 HP LOSES.",
              "COIL USES OTHER",
              "COILS SWORDS SHIELDS",
            ]);
          },
        },
      ],
      init() {},
      update(api) {
        // The host silences the cartridge as soon as gameOver runs.
        if (ending) {
          if (--ending === 0) api.gameOver(score);
          return;
        }
        if (impact) impact--;
        const { left, right, up, down, a, b } = api.input;
        const dx = Number(right.pressed) - Number(left.pressed);
        const dy = Number(down.pressed) - Number(up.pressed);
        if (mode === "title") {
          if (dx) path = (path + dx + paths.length) % paths.length;
          if (a.pressed) begin(api);
        } else if (mode === "loot") {
          if (dx) choice = (choice + dx + 3) % 3;
          if (a.pressed || b.pressed) {
            if (b.pressed) life = Math.min(maxLife, life + 9);
            else {
              cursor = bag.indexOf(null);
              bag[cursor] = loot[choice]!;
            }
            fork(api);
          }
        } else if (mode === "route") {
          if (dx && routes.length > 1) choice = 1 - choice;
          if (a.pressed) enter();
        } else if (dx || dy) {
          const x = ((cursor % w) + dx + w) % w;
          const y =
            (Math.floor(cursor / w) + dy + bag.length / w) % (bag.length / w);
          cursor = y * w + x;
        } else if (b.pressed) {
          if (held >= 0) held = -1;
          else fight(api);
        } else if (a.pressed && !swapped) {
          if (held < 0) held = cursor;
          else {
            if (bag[held] !== bag[cursor]) {
              swap(bag, held, cursor);
              swapped = round > 0;
              api.beep(600, 45);
            }
            held = -1;
          }
        }
      },
      drawResult,
      draw(g) {
        if (ending) return drawResult(g);
        if (mode === "title") {
          center(g, "INVENTORY", 4, 1, 2);
          pack(g);
          center(g, "< PET " + paths[path]!.name + " >", 90);
          center(g, "X2 ON NEARBY GEAR", 102);
          band(g, "Z START   Q GUIDE");
          return;
        }
        if (mode === "loot") {
          band(g, "TAKE ONE    HP " + life, 0);
          for (let i = 0; i < 3; i++) {
            const x = 4 + i * 41;
            const active = i === choice;
            g.rect(x, 19, 37, 40, 1, active);
            g.rect(x + 3, 22, 31, 34, active ? 0 : 1);
            stamp(g, loot[i]!, x + 8, 28, 3, active ? 0 : 1);
          }
          const id = loot[choice]!;
          center(g, "< " + id + " >", 66);
          center(g, items[id].tip, 79);
          if (stage === 2 || stage === 5) center(g, "BAG GREW +3 SLOTS", 98);
          else {
            g.text("BAG", 3, 98);
            let x = 26;
            for (const s of bag) {
              if (!s || s === "PET") continue;
              stamp(g, s, x, 98, 1);
              x += 11;
            }
          }
          band(g, "Z PACK   X REST +9");
          return;
        }
        if (mode === "route") {
          band(g, "TRAIL " + (stage + 1) + "/8   HP " + life, 0);
          const boss = stage === last;
          for (let i = 0; i < routes.length; i++) {
            const x = boss ? 64 : 32 + 64 * i;
            g.line(64, 79, x, 61);
            beast(g, routes[i]!, x, 33, boss ? 3 : 2);
            const name = routes[i]!.name;
            g.rect(x - 30, 49, 61, 13, 1, i === choice);
            g.text(name, x - 3 * name.length, 52, i === choice ? 0 : 1);
          }
          g.rect(56, 70, 17, 12, 0, true);
          g.pet(58, 72);
          const next = routes[choice]!;
          center(g, "FOE HP " + health[stage], 88);
          center(
            g,
            "HITS " + next.hits.map((_, i) => attack(next, i)).join("/"),
            101,
          );
          band(g, boss ? "Z FACE THE QUEEN" : "L/R CHOOSE   Z GO");
          return;
        }
        const slots = bag.slice();
        if (held >= 0) swap(slots, held, cursor);
        const stats = forecast(slots);
        band(g, "YOU " + life + " " + (stage + 1) + "/8 " + foe.name, 0);
        const ox = 3 + (4 - w) * 9,
          oy = 18 + (3 - bag.length / w) * 9;
        const dest = petStep(slots, w, path);
        g.rect(ox - 2, oy - 2, w * 18 + 3, (bag.length / w) * 18 + 3);
        for (let i = 0; i < slots.length; i++) {
          const x = ox + (i % w) * 18,
            y = oy + Math.floor(i / w) * 18;
          const ink = i === cursor ? 0 : 1;
          g.rect(x, y, 17, 17, 1, i === cursor);
          if (held === i) g.rect(x + 2, y + 2, 13, 13, ink);
          const s = slots[i];
          if (s === "PET") g.pet(x + 2, y + 4, 1, ink);
          else if (s) stamp(g, s, x + 2, y + 2, 2, ink);
          if (i === dest) {
            g.rect(x + 11, y, 6, 6, ink ? 0 : 1, true);
            g.rect(x + 12, y + 1, 4, 4, ink, true);
          }
          if (stats.multipliers[i]! > 1) {
            g.rect(x, y, 5, 5, ink ? 0 : 1, true);
            g.line(x + 2, y, x + 2, y + 4, ink);
            g.line(x, y + 2, x + 4, y + 2, ink);
          }
        }
        beast(g, foe, 103 + Math.floor(impact / 3), 27, 2);
        if (impact) {
          g.line(90, 36, 115, 16, 0);
          g.rect(83, 29 - impact, 30, 11, 1, true);
          g.text("-" + damage, 86, 31 - impact, 0);
        }
        g.text("HP " + hp, 83, 41);
        g.text("ATK " + attack(), 83, 53);
        g.text("ROT " + rot, 83, 65);
        band(
          g,
          "HIT " +
            stats.hit +
            " DEF " +
            stats.guard +
            (stats.loss ? " -" + stats.loss + " HP" : " SAFE"),
          78,
        );
        const id = slots[cursor];
        const multiplier = stats.multipliers[cursor]!;
        const name = id === "PET" ? g.petKind : (id ?? "EMPTY");
        const tag =
          held >= 0 ? "SWAP" : swapped ? "LOCK" : round ? "1 MOVE" : "FREE";
        g.text(
          name +
            (multiplier === 0
              ? " OFF"
              : multiplier > 1
                ? " X" + multiplier
                : ""),
          3,
          93,
        );
        g.text(tag, 125 - tag.length * 6, 93);
        center(
          g,
          id === "PET"
            ? paths[path]!.name + " BOOST X" + stats.boost
            : id
              ? items[id].tip
              : "ROOM FOR LOOT",
          105,
        );
        band(
          g,
          held >= 0
            ? "Z SWAP   X CANCEL"
            : swapped
              ? "X FIGHT   Q GUIDE"
              : "Z MOVE   X FIGHT",
        );
      },
    };
  },
};
export default cart;

function center(g: GfxAPI, text: string, y: number, ink: Bit = 1, size = 1) {
  g.text(text, 64 - text.length * 3 * size, y, ink, size);
}
function band(g: GfxAPI, text: string, y = 116) {
  g.rect(0, y, 128, 12, 1, true);
  center(g, text, y + 2, 0);
}
function page(g: GfxAPI, title: string, lines: string[]) {
  band(g, title, 0);
  lines.forEach((s, i) => center(g, s, 17 + 12 * i));
}
function stamp(
  g: GfxAPI,
  id: Item,
  x: number,
  y: number,
  size: number,
  ink: Bit = 1,
) {
  items[id].icon.forEach((row, j) => {
    for (let i = 0; i < 7; i++)
      if (row & (64 >> i))
        g.rect(x + i * size, y + j * size, size, size, ink, true);
  });
}
function beast(
  g: GfxAPI,
  foe: (typeof foes)[number],
  x: number,
  y: number,
  size: number,
) {
  foe.face.forEach((row, j) => {
    for (let i = 0; i < 6; i++)
      if (row & (1 << i))
        for (const dx of [i, -i - 1])
          g.rect(x + dx * size, y + (j - 5) * size, size, size, 1, true);
  });
}
function pack(g: GfxAPI) {
  for (const d of [-1, 1]) {
    const x = d === 1 ? 91 : 25;
    g.rect(x, 55, 12, 24, 1, true);
    g.rect(x + 2, 61, 8, 15, 0, true);
    g.rect(x + 4, 63, 4, 5, 1, true);
    g.line(64 + 37 * d, 47, 64 + 44 * d, 40);
    g.line(64 + 39 * d, 50, 64 + 47 * d, 48);
    g.line(64 + 14 * d, 26, 64 + 15 * d, 22);
    g.text("*", 61 + 52 * d, 28);
    g.text("*", 61 + 49 * d, 73);
  }
  g.rect(35, 41, 58, 42, 1, true);
  g.rect(40, 43, 48, 41, 1, true);
  g.rect(38, 44, 52, 35, 0, true);
  g.pet(45, 24, 3);
  g.rect(33, 49, 62, 8, 1, true);
  for (let i = 0; i < 14; i++) g.rect(37 + i * 4, 52, 2, 2, 0, true);
  g.rect(47, 60, 34, 20);
  g.rect(47, 60, 34, 7, 1, true);
  g.rect(60, 63, 8, 10, 1, true);
  g.rect(62, 65, 4, 5, 0, true);
  for (const x of [41, 84]) g.rect(x, 55, 3, 26, 1, true);
}
