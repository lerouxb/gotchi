import type { Cart, GfxAPI } from "../types";

// One word per five squares. Themes keep the vocabulary small enough for the LCD.
const issues = [
  "WOODS ACORN BIRCH MAPLE ROBIN TRAIL",
  "NIGHT DREAM SLEEP STARS COMET LUNAR",
  "OCEAN CORAL WHALE SHARK WAVES SHELL",
  "BAKERY BREAD FLOUR YEAST DOUGH CRUST",
  "SPACE EARTH ORBIT VENUS SOLAR ALIEN",
  "MUSIC PIANO DRUMS FLUTE CHORD NOTES",
  "GARDEN BLOOM SEEDS ROOTS TULIP DAISY",
  "WEATHER SUNNY CLOUD STORM FROST WINDY",
  "TRAVEL TRAIN PLANE FERRY HOTEL BEACH",
  "SCHOOL CLASS BOOKS PAPER CHALK LEARN",
  "FRUIT APPLE GRAPE MANGO PEACH LEMON",
  "SPORT COACH TRACK SCORE FIELD TEAMS",
  "WINTER SCARF SKATE CHILL SNOWY BOOTS",
  "CASTLE CROWN SWORD QUEEN TOWER GUARD",
  "TOOLS DRILL RULER NAILS BRUSH SPADE",
  "BIRDS EAGLE FINCH HERON CRANE GOOSE",
  "COLOUR GREEN WHITE BLACK BROWN CORAL",
  "TREES CEDAR ASPEN BEECH OLIVE MAPLE",
  "ROADS TRUCK LIGHT SIGNS WHEEL DRIVE",
  "CAMP TENTS FLAME SMOKE HIKER WOODS",
  "RIVER WATER TROUT STONE REEDS CANOE",
  "MAGIC SPELL WITCH WANDS CURSE CHARM",
  "PETS PUPPY BUNNY MOUSE LEASH TREAT",
  "FARM SHEEP HORSE WHEAT GRAIN DAIRY",
  "MOVIES ACTOR SCENE DRAMA STAGE STORY",
  "HOUSE TABLE CHAIR COUCH SHELF CLOCK",
  "GAMES CHESS CARDS BOARD TOKEN PIECE",
  "DANCE STEPS SWING SALSA TANGO WALTZ",
  "ART PAINT BRUSH FRAME PRINT SHADE",
  "BODY HEART BRAIN TEETH HANDS BONES",
  "SWEETS CANDY FUDGE SUGAR HONEY ICING",
];
const adjacent = (a: number, b: number) =>
  Math.abs((a % 5) - (b % 5)) +
    Math.abs(Math.floor(a / 5) - Math.floor(b / 5)) ===
  1;

// Start with a snake, then reverse prefixes at adjacent cells. Every reversal
// preserves a connected route through all 25 squares, so each issue has a solution.
export function issue(day: number) {
  const [theme, ...words] = issues[day % issues.length]!.split(" ");
  const path = Array.from({ length: 25 }, (_, i) =>
    Math.floor(i / 5) % 2 ? i + 4 - 2 * (i % 5) : i,
  );
  for (let i = 0; i < 64; i++) {
    const choices = path
      .map((n, j) => (j > 1 && adjacent(path[0]!, n) ? j : 0))
      .filter(Boolean);
    if (choices.length) {
      const j =
        choices[
          ((day + 1) * (i + 13) + Math.floor(day / (i + 1))) % choices.length
        ]!;
      path.splice(0, j, ...path.slice(0, j).reverse());
    }
    if ((day + i) % 3 !== 0) path.reverse();
  }
  const grid = Array<string>(25);
  const letters = words.join("");
  path.forEach((cell, i) => (grid[cell] = letters[i]!));
  return { theme: theme!, words, grid, path };
}
function center(g: GfxAPI, s: string, y: number, c: 0 | 1 = 1, size = 1) {
  g.text(s, 64 - 3 * s.length * size, y, c, size);
}
function band(g: GfxAPI, s: string, y: number) {
  g.rect(0, y, 128, 12, 1, true);
  center(g, s, y + 2, 0);
}
const cart: Cart = {
  meta: {
    id: "letterpress",
    title: "Letterpress",
    author: "ai-raw",
    version: 1,
  },
  create() {
    let today = 0,
      age = 0,
      board = issue(0),
      mode: "title" | "play" | "won" = "title";
    let list = false,
      cursor = 0,
      hints = 0,
      marked = 0,
      notice = "",
      timer = 0;
    let trace: number[] = [];
    const found: { word: string; cells: number[] }[] = [];
    const used = (cell: number) => found.some((f) => f.cells.includes(cell));
    const done = (word: string) => found.some((f) => f.word === word);
    const current = () => trace.map((cell) => board.grid[cell]).join("");
    const score = () => found.length * 100 - hints * 25;
    function say(s: string) {
      notice = s;
      timer = 30;
    }
    function drawList(g: GfxAPI) {
      band(g, board.theme + "   " + found.length + "/5", 0);
      board.words.forEach((word, i) => {
        const y = 18 + 15 * i;
        if (i === marked) g.rect(5, y - 3, 118, 13, 1, true);
        g.text(
          done(word) ? "OK" : i === marked ? ">" : "",
          10,
          y,
          i === marked ? 0 : 1,
        );
        g.text(
          done(word) || hintsMask & (1 << i) ? word : word[0]! + "....",
          44,
          y,
          i === marked ? 0 : 1,
        );
      });
      center(g, "Z REVEAL  -25", 96);
      band(g, "X BACK   Q OPTIONS", 116);
    }
    let hintsMask = 0;
    return {
      handlesGameButton: true,
      menuPages: [
        {
          label: "HOW TO",
          draw(g) {
            [
              "LETTERPRESS",
              "FIVE WORDS TO FIND.",
              "FIVE LETTERS EACH.",
              "LINK SIDE TO SIDE",
              "OR UP AND DOWN.",
              "USE EACH TILE ONCE.",
              "X UNDO. Q HINTS.",
              "NEW GRID DAILY UTC.",
            ].forEach((line, i) => g.text(line, 4, 4 + i * 14));
          },
        },
      ],
      init(api) {
        today = api.utcDay ?? 0;
        board = issue(today);
        api.setScore(0);
      },
      update(api) {
        const k = api.input;
        const dx = Number(k.right.pressed) - Number(k.left.pressed),
          dy = Number(k.down.pressed) - Number(k.up.pressed);
        if (list) {
          if (k.gameMenu.pressed) {
            list = false;
            api.openGameMenu();
          } else if (k.b.pressed) list = false;
          else if (
            k.a.pressed &&
            !done(board.words[marked]!) &&
            !(hintsMask & (1 << marked))
          ) {
            hintsMask |= 1 << marked;
            hints++;
            api.setScore(Math.max(0, score()));
            api.beep(550, 60);
          } else marked = (marked + dy + dx + 5) % 5;
          return;
        }
        if (k.gameMenu.pressed) {
          if (mode === "play") {
            list = true;
            marked = board.words.findIndex((w) => !done(w));
          } else api.openGameMenu();
          return;
        }
        if (mode === "title") {
          age = Math.max(0, Math.min(30, today, age - dx));
          if (dx) board = issue(today - age);
          if (k.a.pressed) mode = "play";
          return;
        }
        if (mode === "won") {
          if (k.a.pressed) api.gameOver(score());
          return;
        }
        if (timer) timer--;
        if (dx || dy) {
          cursor =
            ((Math.floor(cursor / 5) + dy + 5) % 5) * 5 +
            (((cursor % 5) + dx + 5) % 5);
          timer = 0;
        }
        if (k.b.pressed) {
          if (trace.length) cursor = trace.pop()!;
          else if (found.length) {
            const prev = found.pop()!;
            trace = prev.cells;
            cursor = trace.pop()!;
            api.setScore(Math.max(0, score()));
          }
          timer = 0;
          return;
        }
        if (!k.a.pressed) return;
        if (used(cursor) || trace.includes(cursor)) {
          say("ALREADY USED");
          return;
        }
        if (trace.length && !adjacent(trace.at(-1)!, cursor)) {
          say("TOUCHING TILES ONLY");
          return;
        }
        trace.push(cursor);
        api.beep(490 + trace.length * 110, 48);
        if (trace.length === 5) {
          const word = current();
          if (!board.words.includes(word) || done(word)) {
            trace.pop();
            say(word + "? TRY AGAIN");
            api.beep(190, 100);
            return;
          }
          found.push({ word, cells: trace });
          trace = [];
          api.setScore(Math.max(0, score()));
          say(word + " FOUND!");
          api.play([
            [660, 65],
            [880, 65],
            [1320, 100],
          ]);
          if (found.length === 5) mode = "won";
        }
      },
      draw(g) {
        g.clear();
        if (list) {
          drawList(g);
          return;
        }
        if (mode === "title") {
          band(g, "DAILY WORD GRID", 0);
          center(g, "LETTER", 20, 1, 2);
          center(g, "PRESS", 37, 1, 2);
          for (let i = 0; i < 5; i++) {
            g.rect(24 + i * 16, 58, 14, 14);
            g.text("ABCDE"[i]!, 28 + i * 16, 62);
          }
          center(
            g,
            age
              ? "< " + age + (age === 1 ? " DAY AGO >" : " DAYS AGO >")
              : "< TODAY",
            80,
          );
          center(g, board.theme, 97);
          band(g, "Z START   Q HELP", 116);
          return;
        }
        if (mode === "won") {
          band(g, "PRINT COMPLETE", 0);
          board.words.forEach((s, i) => center(g, s, 16 + 15 * i, 1, 2));
          center(g, "SCORE " + score(), 100);
          band(g, "Z FINISH", 116);
          return;
        }
        band(g, board.theme + "    " + found.length + "/5", 0);
        board.grid.forEach((letter, i) => {
          const x = 17 + (i % 5) * 19,
            y = 14 + Math.floor(i / 5) * 17;
          const on = trace.includes(i);
          if (used(i)) {
            g.line(x + 5, y + 7, x + 11, y + 7);
          } else {
            if (on) g.rect(x, y, 17, 16, 1, true);
            g.text(letter, x + 3, y + 1, on ? 0 : 1, 2);
          }
          if (cursor === i) {
            g.rect(x - 1, y - 1, 19, 18);
            for (const u of [x - 2, x + 15])
              for (const v of [y - 1, y + 14]) g.rect(u, v, 4, 3, 1, true);
          }
        });
        center(
          g,
          timer
            ? notice
            : trace.length
              ? current().padEnd(5, ".")
              : "LINK FIVE LETTERS",
          104,
        );
        band(g, "Z PICK X UNDO Q HINT", 116);
      },
    };
  },
};
export default cart;
