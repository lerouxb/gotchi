import type { Cart, CartAPI, GfxAPI, Bit } from "../types";

// Each mark is a seven-row woodcut. Card IDs stay in the deck between fights.
const cards = {
  claw: {
    name: "CLAW",
    cost: 1,
    desc: "5 HIT",
    mark: [9, 37, 75, 86, 44, 88, 32],
  },
  bark: {
    name: "BARK",
    cost: 1,
    desc: "5 BLOCK",
    mark: [8, 62, 107, 107, 62, 28, 8],
  },
  briar: {
    name: "BRIAR",
    cost: 1,
    desc: "3 HIT + 3 BLOCK",
    mark: [2, 18, 14, 92, 56, 40, 64],
  },
  fang: {
    name: "FANG",
    cost: 2,
    desc: "12 HIT",
    mark: [127, 119, 99, 99, 34, 32, 32],
  },
  spore: {
    name: "SPORE",
    cost: 1,
    desc: "3 ROT PER TURN",
    mark: [28, 54, 123, 127, 8, 28, 28],
  },
  ram: {
    name: "RAM",
    cost: 1,
    desc: "HIT 3 + BLOCK",
    mark: [54, 73, 93, 42, 28, 20, 8],
  },
  oak: {
    name: "OAK",
    cost: 2,
    desc: "9 BLOCK + 5 HIT",
    mark: [28, 42, 127, 93, 62, 8, 28],
  },
  talon: {
    name: "TALON",
    cost: 0,
    desc: "3 HIT",
    mark: [1, 3, 7, 30, 60, 104, 64],
  },
  howl: {
    name: "HOWL",
    cost: 1,
    desc: "+3 HIT THIS FIGHT",
    mark: [6, 12, 24, 24, 25, 30, 12],
  },
  moss: {
    name: "MOSS",
    cost: 1,
    desc: "4 HEAL + 2 BLOCK",
    mark: [54, 127, 119, 99, 54, 28, 8],
  },
  blight: {
    name: "BLIGHT",
    cost: 1,
    desc: "4 HIT + TWICE ROT",
    mark: [62, 127, 73, 107, 62, 42, 42],
  },
  swarm: {
    name: "SWARM",
    cost: 2,
    desc: "4 HIT THREE TIMES",
    mark: [17, 43, 17, 68, 106, 68, 8],
  },
  ember: {
    name: "EMBER",
    cost: 0,
    desc: "+1 SAP THIS TURN",
    mark: [8, 12, 46, 63, 119, 99, 54],
  },
};
type Id = keyof typeof cards;
const initial: Id[] = [
  "claw",
  "claw",
  "claw",
  "bark",
  "bark",
  "bark",
  "briar",
  "fang",
];
const rewards: Id[] = [
  "spore",
  "ram",
  "oak",
  "talon",
  "howl",
  "moss",
  "blight",
  "swarm",
  "ember",
];
const beasts = [
  {
    name: "BOAR",
    hp: 21,
    hits: [4, 7, 5],
    face: [0, 65, 115, 63, 127, 111, 63, 121, 59, 25, 15, 3],
  },
  {
    name: "WEAVER",
    hp: 29,
    hits: [6, 5, 9],
    face: [0, 0, 3, 7, 15, 27, 30, 31, 15, 5, 4, 0],
  },
  {
    name: "OWL",
    hp: 34,
    hits: [3, 11, 8],
    face: [32, 48, 31, 63, 49, 37, 49, 62, 31, 11, 15, 5],
  },
  {
    name: "WOLF",
    hp: 42,
    hits: [8, 6, 12],
    face: [32, 48, 56, 59, 31, 63, 23, 27, 15, 7, 6, 3],
  },
  {
    name: "OLD STAG",
    hp: 58,
    hits: [7, 12, 9, 15],
    face: [0, 0, 0, 35, 31, 15, 11, 7, 7, 3, 2, 1],
  },
];
const maxLife = 30;
function text(g: GfxAPI, s: string, y: number, c: Bit = 1, size = 1) {
  g.text(s, 64 - 3 * s.length * size, y, c, size);
}
function band(g: GfxAPI, s: string, y = 116) {
  g.rect(0, y, 128, 12, 1, true);
  text(g, s, y + 2, 0);
}
function card(g: GfxAPI, id: Id, x: number, y: number, active: boolean) {
  const ink = active ? 0 : 1,
    paper = active ? 1 : 0;
  g.rect(x + 1, y, 27, 32, paper, true);
  g.rect(x + 1, y, 27, 32);
  g.rect(x + 3, y + 2, 23, 28, ink);
  g.rect(x + 1, y + 1, 10, 10, ink, true);
  g.text(String(cards[id].cost), x + 3, y + 2, paper);
  cards[id].mark.forEach((row, j) => {
    for (let i = 0; i < 7; i++)
      if (row & (64 >> i))
        g.rect(x + 8 + i * 2, y + 12 + j * 2, 2, 2, ink, true);
  });
  if (active)
    for (let i = 0; i < 4; i++)
      g.line(x + 11 + i, y + 33 + i, x + 17 - i, y + 33 + i);
}
function forest(g: GfxAPI, base: number, time: number) {
  g.rect(0, base - 34, 128, 35, 1, true);
  for (let i = 0; i < 40; i++)
    g.pset((i * 43) % 128, base - 32 + ((i * 17) % 24), 0);
  g.circle(75, base - 16, 16, 0, true);
  for (let i = 0; i < 128; i++) {
    const h = 4 + Math.round(2 * Math.cos(i * 0.2) + 2 * Math.sin(i * 0.32));
    g.line(i, base - h, i, base, 0);
    if (i % 2 === 0) g.pset(i, base - h + 1);
  }
  for (const x of [3, 20, 36, 49, 102, 115, 126]) {
    const h = 12 + ((x * 13) % 21);
    for (let y = 0; y < h; y++) {
      const w = Math.floor(y * 0.23) + (y % 6 === 0 ? -1 : 0);
      if (w >= 0) g.line(x - w, base - h + y, x + w, base - h + y, 0);
    }
    g.line(x, base - 5, x, base, 1);
  }
  for (let i = 0; i < 10; i++) {
    const x = (i * 41 + Math.floor(time / 4)) % 128,
      y = base - 31 + ((i * 7) % 23) + Math.round(Math.sin(time / 9 + i) * 2);
    if ((time + i * 9) % 35 < 14) g.line(x, y, x + 1, y, 0);
  }
  g.line(0, base, 127, base);
}
function monster(g: GfxAPI, index: number, x: number, y: number, time: number) {
  const rise = Math.round(Math.sin(time / 7) * (index === 2 ? 3 : 1));
  const flap = Math.round(Math.sin(time / 4) * 4);
  for (const d of [-1, 1]) {
    if (index === 1)
      for (let k = 0; k < 4; k++) {
        const a = x + d * (12 + k * 2),
          b = y - 24 + k * 5 + (k % 2 ? flap : -flap) / 2;
        g.line(x, y - 10, a, b);
        g.line(a, b, a + d * 5, y - 12 + k * 4);
      }
    if (index === 2)
      for (let i = 0; i < 10; i++)
        g.line(
          x + d * 5,
          y - 9 + i + rise,
          x + d * (23 - i),
          y - 17 + flap + 2 * i,
        );
    if (index === 4)
      for (let j = 0; j < 2; j++) {
        g.line(x + d * 4, y - 14, x + d * (15 + j), y - 23);
        g.line(x + d * (15 + j), y - 23, x + d * (14 + j), y - 31);
        g.line(x + d * (14 + j), y - 22, x + d * 21, y - 27);
        g.line(x + d * (9 + j), y - 18, x + d * 8, y - 28);
      }
    beasts[index]!.face.forEach((row, j) => {
      for (let i = 0; i < 7; i++)
        if (row & (1 << i))
          g.rect(
            x + (d === 1 ? 2 * i : -2 * i - 2),
            y - 24 + j * 2 + rise,
            2,
            2,
            1,
            true,
          );
    });
  }
}
type Mode = "title" | "fight" | "retaliate" | "reward" | "end";
const cart: Cart = {
  meta: { id: "blackwood", title: "Blackwood", version: 1, author: "ai-raw" },
  create() {
    const deck = [...initial];
    let draw: Id[] = [],
      spent: Id[] = [],
      hand: Id[] = [],
      offer: Id[] = [];
    let mode: Mode = "title",
      journal = false,
      page = 0,
      selected = 0,
      stage = 0,
      turn = 0,
      t = 0,
      flash = 0;
    let life = maxLife,
      hp = 0,
      guard = 0,
      sap = 3,
      rot = 0,
      might = 0,
      score = 0,
      run = 0;
    let webbed = false;
    let notice = "",
      noticeTime = 0;
    const beast = () => beasts[stage]!;
    const threat = () =>
      beast().hits[turn % beast().hits.length]! + Math.floor(turn / 3);
    // Special attacks only trigger if a hit gets through the player's guard.
    function intent() {
      if (stage === 1 && turn % 3 === 0) return "WEB";
      if (stage === 3 && turn % 3 === 1) return "DRAIN";
      if (stage === 4 && turn % 2 === 0)
        return turn % 4 === 0 ? "DRAIN" : "WEB";
      return "";
    }
    function shuffle(api: CartAPI, pile: Id[]) {
      for (let i = pile.length - 1; i > 0; i--) {
        const j = Math.floor(api.rand() * (i + 1));
        [pile[i], pile[j]] = [pile[j]!, pile[i]!];
      }
      return pile;
    }
    function deal(api: CartAPI) {
      mode = "fight";
      guard = 0;
      sap = webbed ? 2 : 3;
      webbed = false;
      selected = 0;
      noticeTime = 0;
      spent.push(...hand);
      hand = [];
      while (hand.length < 4) {
        if (!draw.length) {
          draw = shuffle(api, spent);
          spent = [];
        }
        hand.push(draw.pop()!);
      }
    }
    function enter(api: CartAPI) {
      hp = beast().hp;
      rot = might = turn = flash = 0;
      hand = [];
      spent = [];
      draw = shuffle(api, [...deck]);
      deal(api);
    }
    function win(api: CartAPI) {
      score += 100;
      if (stage === beasts.length - 1) {
        mode = "end";
        score += life;
        api.play([
          [392, 100],
          [494, 100],
          [587, 100],
          [784, 350],
        ]);
      } else {
        mode = "reward";
        selected = 0;
        offer = shuffle(api, [...rewards]).slice(0, 3);
        api.play([
          [440, 70],
          [659, 80],
          [880, 140],
        ]);
      }
      api.setScore(score);
    }
    function endTurn(api: CartAPI) {
      hp = Math.max(0, hp - rot);
      if (!hp) {
        win(api);
        return;
      }
      const loss = Math.max(0, threat() - guard);
      life = Math.max(0, life - loss);
      notice = loss ? "LOST " + loss + " HP" : "BLOCKED!";
      if (loss && intent() === "WEB") {
        webbed = true;
        notice = "WEB! -1 SAP NEXT";
      }
      if (loss && intent() === "DRAIN") {
        hp = Math.min(beast().hp, hp + loss);
        notice = "DRAINED " + loss + " HP";
      }
      noticeTime = 15;
      mode = "retaliate";
      api.sound({
        frequency: loss ? 270 : 830,
        endFrequency: loss ? 90 : 1210,
        duration: 130,
        decay: 75,
      });
      if (loss) api.vibrate(45);
    }
    function play(api: CartAPI, id: Id) {
      const cost = cards[id].cost;
      if (cost > sap) {
        notice = "NEED " + cost + " SAP";
        noticeTime = 22;
        api.beep(190, 60);
        return;
      }
      sap -= cost;
      spent.push(id);
      hand.splice(selected, 1);
      selected = Math.max(0, Math.min(selected, hand.length - 1));
      let hit = 0;
      switch (id) {
        case "claw":
          hit = 5;
          break;
        case "bark":
          guard += 5;
          break;
        case "briar":
          hit = 3;
          guard += 3;
          break;
        case "fang":
          hit = 12;
          break;
        case "spore":
          rot += 3;
          break;
        case "ram":
          hit = 3 + guard;
          break;
        case "oak":
          hit = 5;
          guard += 9;
          break;
        case "talon":
          hit = 3;
          break;
        case "howl":
          might += 3;
          break;
        case "moss":
          life = Math.min(maxLife, life + 4);
          guard += 2;
          break;
        case "blight":
          hit = 4 + rot * 2;
          break;
        case "swarm":
          hit = (4 + might) * 3;
          break;
        case "ember":
          sap++;
          break;
      }
      if (hit && id !== "swarm") hit += might;
      hp = Math.max(0, hp - hit);
      flash = hit ? 7 : 0;
      noticeTime = 0;
      api.sound({
        frequency: hit ? 640 : 380,
        endFrequency: hit ? 120 : 980,
        duration: 90,
        decay: 65,
      });
      if (!hp) {
        win(api);
        return;
      }
      if (!hand.some((k) => cards[k].cost <= sap)) endTurn(api);
    }
    function preview(id: Id) {
      switch (id) {
        case "claw":
          return "CLAW " + (5 + might) + " HIT";
        case "briar":
          return "BRIAR " + (3 + might) + " HIT + 3 BLOCK";
        case "fang":
          return "FANG " + (12 + might) + " HIT";
        case "ram":
          return "RAM " + (3 + guard + might) + " HIT";
        case "oak":
          return "OAK 9 BLOCK + " + (5 + might) + " HIT";
        case "talon":
          return "TALON " + (3 + might) + " HIT";
        case "blight":
          return "BLIGHT " + (4 + rot * 2 + might) + " HIT";
        case "swarm":
          return "SWARM 3 X " + (4 + might) + " HIT";
        case "howl":
          return "HOWL +3 POWER";
        case "moss":
          return "MOSS HEAL 4 BLOCK 2";
        case "ember":
          return "EMBER +1 SAP";
        default:
          return cards[id].name + " " + cards[id].desc;
      }
    }
    function journalView(g: GfxAPI) {
      const id = deck[page]!;
      band(g, "DECK  " + (page + 1) + "/" + deck.length, 0);
      card(g, id, 5, 17, false);
      g.text(cards[id].name, 42, 22, 1, 2);
      g.text(cards[id].cost + " SAP", 42, 41);
      text(g, cards[id].desc, 56);
      g.line(4, 68, 123, 68);
      text(g, "DRAW " + draw.length + "  SPENT " + spent.length, 75);
      text(g, "ROT " + rot + "  POWER +" + might, 88);
      text(g, "< > BROWSE", 102);
      band(g, "Z OPTIONS   X BACK");
    }
    return {
      handlesGameButton: true,
      menuPages: [
        {
          label: "DANGERS",
          draw(g) {
            [
              "FOE IS DAMAGE DUE.",
              "FULL BLOCK STOPS",
              "SPECIAL HITS TOO.",
              "WEB COSTS ONE SAP",
              "NEXT TURN. DRAIN",
              "HEALS THE BEAST.",
              "POWER ADDS DAMAGE",
              "TO EACH HIT.",
            ].forEach((line, i) => g.text(line, 4, i * 14 + 4));
          },
        },
        {
          label: "HOW TO",
          draw(g) {
            [
              "BLACKWOOD",
              "START WITH 3 SAP.",
              "COST ON EACH CARD.",
              "Z PLAYS. X PASSES.",
              "BLOCK LASTS A TURN.",
              "ROT HITS EACH TURN.",
              "Q SHOWS YOUR DECK.",
              "DEFEAT 5 BEASTS.",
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
        const dir =
          Number(k.right.pressed || k.down.pressed) -
          Number(k.left.pressed || k.up.pressed);
        if (k.gameMenu.pressed) {
          journal = !journal;
          page = 0;
          return;
        }
        if (journal) {
          if (k.b.pressed) journal = false;
          else if (k.a.pressed) {
            journal = false;
            api.openGameMenu();
          } else page = (page + dir + deck.length) % deck.length;
          return;
        }
        t++;
        if (flash) flash--;
        if (noticeTime) noticeTime--;
        switch (mode) {
          case "title":
            if (k.a.pressed) {
              for (let i = 0; i < run % 1024; i++) api.rand();
              api.save?.(String(run + 1));
              enter(api);
            }
            break;
          case "fight":
            selected = (selected + dir + hand.length) % hand.length;
            if (dir) noticeTime = 0;
            if (k.b.pressed) endTurn(api);
            else if (k.a.pressed) play(api, hand[selected]!);
            break;
          case "retaliate":
            if (!noticeTime) {
              if (life === 0) {
                mode = "end";
                api.play([
                  [330, 120],
                  [247, 120],
                  [165, 280],
                ]);
              } else {
                turn++;
                deal(api);
              }
            }
            break;
          case "reward":
            selected = (selected + dir + 4) % 4;
            if (k.a.pressed) {
              if (selected === 3) life = Math.min(maxLife, life + 8);
              else deck.push(offer[selected]!);
              stage++;
              enter(api);
            }
            break;
          case "end":
            if (k.a.pressed) api.gameOver(score);
            break;
        }
      },

      draw(g) {
        g.clear();
        if (journal) {
          journalView(g);
          return;
        }
        if (mode === "title" || mode === "end") {
          band(
            g,
            mode === "title"
              ? "THE THORN PATH"
              : life
                ? "DAWN BREAKS"
                : "LOST IN THE WOOD",
            0,
          );
          forest(g, 47, t);
          monster(g, 4, 75, 46, t);
          g.pet(18, 37);
          text(
            g,
            mode === "title" ? "BLACKWOOD" : life ? "VICTORY" : "DEFEAT",
            54,
            1,
            2,
          );
          if (mode === "title") {
            text(g, "FIVE BEASTS AHEAD", 77);
            text(g, "PLAY CARDS WITH SAP", 90);
            text(g, "X ENDS YOUR TURN", 102);
            band(g, "Z ENTER   Q DECK");
          } else {
            text(g, "BEASTS " + Math.floor(score / 100) + "/5", 82);
            text(g, "SCORE " + score, 97);
            band(g, "Z FINISH");
          }
          return;
        }
        if (mode === "reward") {
          band(g, "CAMP   HP " + life + "/" + maxLife, 0);
          text(g, "ADD A CARD OR REST", 17);
          offer.forEach((id, i) => card(g, id, 5 + i * 30, 32, i === selected));
          g.rect(96, 32, 28, 32, 1, selected === 3);
          g.text("REST", 98, 39, selected === 3 ? 0 : 1);
          g.text("+8", 104, 51, selected === 3 ? 0 : 1);
          const id = offer[selected];
          text(g, id ? cards[id].name : "CAMPFIRE", 74);
          text(g, id ? cards[id].desc : "HEAL 8 HP", 86);
          text(g, "NEXT " + beasts[stage + 1]!.name, 101);
          band(g, "< > PICK   Z TAKE");
          return;
        }
        band(g, "", 0);
        g.text("HP " + life, 3, 2, 0);
        g.text(stage + 1 + "/5", 40, 2, 0);
        const label = beast().name + " " + hp;
        g.text(label, 127 - 6 * label.length, 2, 0);
        forest(g, 46, t);
        monster(
          g,
          stage,
          75 + (flash ? Math.round(4 * Math.sin(flash * 2)) : 0),
          45,
          t,
        );
        const petX = 14 + (flash ? 7 : 0);
        g.rect(petX - 2, 33, 17, 13, 0, true);
        g.pet(petX, 35);
        if (flash) g.line(50 + flash * 3, 45, 68 + flash * 3, 17);
        if (intent()) {
          const effect = intent() === "WEB" ? "WEB -1" : "DRAIN";
          g.rect(1, 14, 40, 11, 0, true);
          g.text(effect, 3, 16);
        }
        if (rot) {
          g.rect(90, 14, 38, 10, 0, true);
          g.text("ROT " + rot, 91, 16);
        }
        g.text("SAP " + sap, 2, 49);
        g.text("BLK " + guard, 41, 49);
        g.text("FOE " + threat(), 89, 49);
        const start = 64 - hand.length * 16;
        hand.forEach((id, i) =>
          card(
            g,
            id,
            start + i * 32 + 1,
            60,
            mode === "fight" && i === selected,
          ),
        );
        const id = hand[selected];
        if (noticeTime) text(g, notice, 102);
        else if (id) {
          text(g, preview(id), 102);
        }
        band(g, mode === "retaliate" ? "ENEMY TURN" : "Z PLAY X END Q DECK");
      },
    };
  },
};
export default cart;
