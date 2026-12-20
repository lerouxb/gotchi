import type { Cart, GfxAPI, CartAPI } from "../types";

// Half masks mirrored at the spine. 1 = silhouette, 2 = cutout, 3 = glowing eye.
const masks = [
  [
    "000000000001",
    "000000000011",
    "011000000110",
    "012110011111",
    "011111111111",
    "001111222222",
    "000111111111",
    "001111111111",
    "011113311111",
    "011113311112",
    "011111111111",
    "011111112211",
    "001111111111",
    "000111111111",
    "000011100011",
  ],
  [
    "110000000001",
    "121000000011",
    "122100000111",
    "112211111111",
    "011111111222",
    "001111111111",
    "001111222111",
    "011112111211",
    "011112331211",
    "011112331211",
    "011111222112",
    "001111111122",
    "000111111111",
    "000011211211",
    "000001111111",
  ],
  [
    "010000100001",
    "011001110011",
    "012101210112",
    "001111111111",
    "000111221122",
    "001111111111",
    "111111111111",
    "012211221111",
    "001111133111",
    "000111133111",
    "000111111111",
    "001122111122",
    "001111112111",
    "000121212121",
    "000011111111",
  ],
];
const foes = ["SPROUT", "OWL", "WYRM"];
const health = [18, 26, 38];
const intents = [
  [3, 5, 2],
  [5, 3, 7],
  [6, 8, 4, 9],
];
function beast(g: GfxAPI, stage: number, t: number, hit: number) {
  const y = 25 + Math.round(Math.sin(t / 6) * 2);
  const x = 89 + (hit ? Math.round(Math.sin(t * 2) * 3) : 0);
  if (stage > 0) {
    for (const s of [-1, 1]) {
      const flap = Math.round(Math.sin(t / 5) * 7);
      for (let i = 0; i < 6; i++)
        g.line(x + s * 15, y + 16 + i, x + s * (37 - i), y + 5 + flap + 3 * i);
    }
  }
  masks[stage]!.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const v = row[i];
      if (v === "0") continue;
      const c = v === "2" || (v === "3" && t % 83 > 4) ? 0 : 1;
      g.rect(x - 24 + i * 2, y + 2 * j, 2, 2, c, true);
      g.rect(x + 22 - i * 2, y + 2 * j, 2, 2, c, true);
    }
  });
}
function die(g: GfxAPI, x: number, y: number, n: number, active: boolean) {
  g.rect(x - 11, y - 11, 23, 23, 1, true);
  g.rect(x - 9, y - 9, 19, 19, active ? 1 : 0, true);
  const pip = (a: number, b: number) =>
    g.rect(x + a - 1, y + b - 1, 3, 3, active ? 0 : 1, true);
  if (n % 2) pip(0, 0);
  if (n > 1) {
    pip(-5, -5);
    pip(5, 5);
  }
  if (n > 3) {
    pip(-5, 5);
    pip(5, -5);
  }
  if (n === 6) {
    pip(5, 0);
    pip(-5, 0);
  }
}
const cart: Cart = {
  meta: {
    id: "dicevale",
    title: "Dice Vale",
    author: "ai-steered",
    version: 1,
  },
  create() {
    let stage = 0,
      hp = 15,
      enemy = health[0]!,
      t = 0,
      turn = 0,
      selected = 1,
      used = false;
    let animation = 0,
      rolling = 0,
      bonus = 0,
      score = 0,
      levelUp = false,
      ending = "";
    let dice = [2, 4, 5];
    const intent = () => intents[stage]![turn % intents[stage]!.length]!;
    const roll = (api: CartAPI) => 1 + Math.floor(api.rand() * 6);
    const guard = () => dice[selected]!;
    function attack() {
      const [a, b] = dice.filter((_, i) => i !== selected);
      return a! + b! + (a === b ? 5 : 0) + bonus;
    }
    function deal(api: CartAPI) {
      dice = dice.map(() => roll(api));
      used = false;
      rolling = 8;
    }
    return {
      menuPages: [
        {
          label: "HOW TO",
          draw(g) {
            g.text("ONE GUARD", 9, 4, 1, 2);
            g.text("LEFT RIGHT PICKS IT", 4, 27);
            g.text("OTHER TWO ATTACK.", 4, 40);
            g.text("PAIR ADDS 5 DAMAGE", 4, 53);
            g.text("B REROLL GUARD ONCE", 4, 69);
            g.text("A PLAY TURN", 4, 84);
            g.text("YOU HIT FIRST.", 4, 99);
          },
        },
        {
          label: "BOSSES",
          draw(g) {
            g.text("READ FOE", 8, 5, 1, 2);
            g.text("HIT IS THEIR DAMAGE.", 3, 28);
            g.text("GUARD BLOCKS IT.", 3, 42);
            g.text("AFTER EACH WIN", 3, 59);
            g.text("HEAL 6 OR GAIN", 3, 73);
            g.text("2 ATTACK FOR GOOD.", 3, 87);
          },
        },
      ],
      init(api) {
        api.setScore(0);
        deal(api);
        rolling = 0;
      },
      update(api) {
        const { left, right, a, b } = api.input;
        t++;
        if (ending) {
          if (a.pressed) api.gameOver(score);
          return;
        }
        if (levelUp) {
          if (!a.pressed && !b.pressed) return;
          if (a.pressed) hp = Math.min(15, hp + 6);
          else bonus += 2;
          levelUp = false;
          stage++;
          enemy = health[stage]!;
          turn = 0;
          deal(api);
          api.beep(990, 120);
          return;
        }
        if (animation) {
          animation--;
          if (animation === 18) {
            enemy = Math.max(0, enemy - attack());
            score += attack();
            api.setScore(score);
            api.sound({
              frequency: 600,
              endFrequency: 120,
              duration: 125,
              decay: 80,
            });
          }
          if (animation === 8 && enemy) {
            const loss = Math.max(0, intent() - guard());
            hp = Math.max(0, hp - loss);
            if (loss) {
              api.vibrate(75);
              api.sound({ waveform: "noise", duration: 100, decay: 95 });
            } else api.beep(932, 65);
          }
          if (!animation) {
            if (!enemy) {
              score += 100;
              api.play([
                [523, 80],
                [659, 80],
                [784, 220],
              ]);
              if (stage === 2) {
                ending = "VALE SAVED";
                score += hp * 10;
              } else levelUp = true;
              api.setScore(score);
            } else if (!hp) ending = "REST NOW";
            else {
              turn++;
              deal(api);
            }
          }
          return;
        }
        if (rolling) {
          rolling--;
          return;
        }
        if (left.pressed || right.pressed) {
          selected = (selected + (right.pressed ? 1 : 2)) % 3;
          api.beep(380, 35);
        }
        if (b.pressed && !used) {
          used = true;
          dice[selected] = roll(api);
          rolling = 9;
          api.sound({ waveform: "noise", duration: 120, decay: 110 });
        } else if (a.pressed) animation = 26;
      },
      draw(g) {
        g.rect(0, 0, 128, 12, 1, true);
        g.text("HP " + hp, 3, 2, 0);
        g.text(foes[stage] + " " + enemy, 65, 2, 0);
        g.rect(4, 14, hp * 3, 3, 1, true);
        g.rect(
          122 - Math.ceil((enemy * 55) / health[stage]!),
          14,
          Math.ceil((enemy * 55) / health[stage]!),
          3,
          1,
          true,
        );
        for (let i = 0; i < 8; i++) {
          const x = i * 17;
          g.line(x, 57, x + 6, 53);
          g.line(x + 6, 53, x + 12, 57);
        }
        g.line(0, 58, 127, 58);
        const lunge = animation > 18 ? (26 - animation) * 3 : 0;
        g.pet(8 + lunge, 39 + (animation < 9 && animation ? 2 : 0), 2);
        beast(g, stage, t, animation >= 11 && animation <= 18 ? 1 : 0);
        if (animation > 11 && animation <= 18) {
          for (let i = 0; i < 5; i++) g.line(58 + i, 55, 104 + i, 21, 0);
        }
        if (levelUp || ending) {
          g.rect(0, 60, 128, 68, 1, true);
          const label = ending || "CHOOSE";
          g.text(label, 65 - 6 * label.length, 66, 0, 2);
          if (ending) {
            g.owner(10, 91, 2, 0);
            g.text("A FINISH", 50, 98, 0);
          } else {
            g.text("A HEAL 6", 12, 88, 0, 2);
            g.text("B ATK +2", 12, 108, 0, 2);
          }
          return;
        }
        g.text("ATK " + attack(), 3, 62);
        g.text("HIT " + intent(), 94, 62);
        g.text("<GUARD>", 42, 62);
        dice.forEach((v, i) => {
          const shake = rolling && (!used || i === selected);
          const x = 23 + i * 41;
          die(
            g,
            x,
            85 + (shake ? (t % 3) - 1 : 0),
            shake ? 1 + ((t + i) % 6) : v,
            i === selected,
          );
          if (i === selected) {
            g.rect(x - 14, 71, 29, 29);
            g.text("BLOCK " + v, x - 20, 102);
          }
        });
        g.rect(0, 114, 128, 14, 1, true);
        g.text(used ? "A PLAY  B USED" : "A PLAY   B REROLL", 9, 117, 0);
      },
    };
  },
};
export default cart;
