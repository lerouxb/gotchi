import type { Cart, CartAPI, GfxAPI } from "../types";

const places = ["MILL", "SQUARE", "DOME", "HOME", "PIER", "CAVE"];
const mill = 0,
  square = 1,
  dome = 2,
  home = 3,
  pier = 4,
  cave = 5;
const clues = {
  bed: "TALLIES UNDER BED",
  kite: "MILL: KITE BY 12",
  key: "PIER: KEY 18-23",
  letter: "GIRL TO CLOCKMAKER",
  tide: "SEA OUT AT 36",
  lock: "CAVE LOCK FROM 42",
  code: "DIAL: 9 / 12 / 3",
  switch: "END IT IN THE DOME",
};
type Fact = keyof typeof clues;
type Speaker =
  "PET" | "YOU" | "GIRL" | "FISHER" | "MAKER" | "DOME" | "CAVE" | "MIDNIGHT";
type Speech = { who: Speaker; lines: string[] };
type Phase =
  | "title"
  | "walk"
  | "journal"
  | "map"
  | "plan"
  | "dial"
  | "midnight"
  | "ending";

type Memory = { loop: number; facts: Set<Fact>; kite: boolean; key: boolean };
function read(raw?: string | null): Memory {
  try {
    const data = JSON.parse(raw ?? "");
    if (
      Number.isSafeInteger(data.loop) &&
      data.loop > 0 &&
      Array.isArray(data.facts) &&
      data.facts.every(
        (f: unknown) => typeof f === "string" && Object.hasOwn(clues, f),
      ) &&
      typeof data.kite === "boolean" &&
      typeof data.key === "boolean"
    )
      return {
        loop: data.loop,
        facts: new Set(data.facts),
        kite: data.kite,
        key: data.key,
      };
  } catch {}
  return { loop: 1, facts: new Set<Fact>(), kite: false, key: false };
}

// Roads meet at the centre of each nine-tile screen.
function neighbor(room: number, d: number) {
  if ((d === 1 && room % 3 === 2) || (d === -1 && room % 3 === 0)) return -1;
  const next = room + d;
  return next >= 0 && next < places.length ? next : -1;
}

function roadBlock(room: number, next: number, turn: number, linked: boolean) {
  if (room === pier && next === cave && turn < 36) return "SEA OUT AT TURN 36";
  if (
    !linked &&
    ((room === dome && next === cave) || (room === cave && next === dome))
  )
    return "LIFT LOCKED BELOW";
  return "";
}

function keyAtPier(turn: number) {
  return turn >= 18 && turn < 24;
}

const cart: Cart = {
  meta: {
    id: "onemoreminute",
    title: "One More Min",
    author: "ai-raw",
    version: 1,
  },
  create() {
    let memory: Memory,
      saved = true;
    let phase: Phase = "title",
      job = 0,
      cursor = 0;
    let room = home,
      x = 0,
      y = 0,
      turn = 0,
      dial = 0;
    let kite = false,
      key = false,
      note = false,
      goodbye = false,
      linked = false;
    let notice = "";
    const speech: Speech[] = [];
    function say(who: Speaker, ...lines: string[]) {
      speech.push({ who, lines });
    }
    function save(api: CartAPI) {
      saved =
        api.save?.(JSON.stringify({ ...memory, facts: [...memory.facts] })) ??
        false;
    }
    function petAway() {
      return (job === 1 && turn < 12) || (job === 2 && turn < 18);
    }
    function learn(api: CartAPI, fact: Fact, demonstrated = false) {
      demonstrated = demonstrated && !petAway();
      if (!memory.facts.has(fact) || demonstrated) {
        if (demonstrated && (fact === "kite" || fact === "key"))
          memory[fact] = true;
        memory.facts.add(fact);
        save(api);
      }
    }
    function rewind(api: CartAPI, task: number) {
      if (turn > 0) {
        memory.loop++;
        save(api);
      }
      job = task;
      turn = x = y = dial = 0;
      room = home;
      kite = key = note = goodbye = linked = false;
      phase = "walk";
      notice = "";
      speech.length = 0;
      if (task)
        say(
          "PET",
          task === 1 ? "I WILL GET THE KITE." : "I WILL GET THE KEY.",
          task === 1 ? "GO TO THE PIER." : "GO TO THE MILL.",
        );
    }
    function tick(api: CartAPI) {
      turn++;
      notice = "";
      if (turn === 8) notice = "MAKER IN THE SQUARE";
      if (turn === 12 && !kite) {
        if (job === 1) {
          kite = true;
          notice = "PET CAUGHT THE KITE";
        } else notice = "THE KITE BLOWS AWAY";
      }
      if (turn === 18) {
        if (job === 2) {
          key = true;
          notice = "PET FOUND THE KEY";
        } else
          notice =
            room === pier && !x && !y
              ? "Z TAKE THE KEY"
              : "A CLINK AT THE PIER";
      }
      if (turn === 24)
        notice = kite ? "THE DOME LIGHTS UP" : "THE MILL GRINDS SHUT";
      if (turn === 30) notice = "CLOCK RUNS BACKWARD";
      if (turn === 36) {
        notice = "THE SEA RETREATS";
        learn(api, "tide");
      }
      if (turn === 42) {
        notice = "CAVE LOCK EXPOSED";
        learn(api, "lock");
      }
      if (turn === 48) notice = "THE STARS GO OUT";
      if (turn === 54) notice = "EVERYONE FREEZES";
      if (notice) api.beep(420, 75);
    }
    function inspect(api: CartAPI) {
      switch (room) {
        case home:
          if (!memory.facts.has("bed")) {
            learn(api, "bed");
            say("YOU", "THESE MARKS UNDER", "MY BED. ONE FOR", "EVERY MINUTE?");
            say("PET", "I STOPPED COUNTING", "WHEN I RAN OUT", "OF FLOOR.");
          } else
            say(
              "PET",
              "NORTH TO THE MILL.",
              "EAST TO THE PIER.",
              "I CAN LEARN EITHER",
              "JOB. SHOW ME ONCE.",
            );
          break;
        case mill:
          learn(api, "kite", !kite && turn <= 12);
          if (!kite && turn <= 12) {
            kite = true;
            notice = "";
            say(
              "GIRL",
              "YOU CAUGHT MY KITE!",
              "IT NEARLY HIT THE",
              "MILL. CAN YOU STAY",
              "A MOMENT?",
            );
            if (petAway())
              say(
                "YOU",
                "THE MILL IS SAFE.",
                "I HOPE MY FRIEND",
                "FINDS THAT KEY.",
              );
            else
              say(
                "PET",
                "I SAW HOW YOU DID",
                "THAT. NEXT TIME I",
                "CAN DO IT. Q THEN",
                "Z TO PLAN A LOOP.",
              );
          } else if (!kite)
            say(
              "PET",
              "THE KITE GOT AWAY.",
              "CATCH IT HERE",
              "BY TURN 12.",
              "THE DOME NEEDS IT.",
            );
          else if (turn < 18 && !note && !goodbye) {
            note = true;
            learn(api, "letter");
            say(
              "GIRL",
              "MY FERRY LEAVES",
              "AT MIDNIGHT. GIVE",
              "DAD THIS NOTE.",
              "HE FIXES CLOCKS.",
            );
          } else
            say(
              "PET",
              "THE MILL IS SAFE.",
              "THE DOME GETS",
              "POWER AT TURN 24.",
            );
          break;
        case pier:
          learn(api, "key", !key && keyAtPier(turn));
          if (key)
            say(
              "PET",
              "KEY IN HAND. EAST",
              "TO THE CAVE WHEN",
              "THE SEA GOES OUT.",
            );
          else if (turn < 18)
            say(
              "FISHER",
              "I LEAVE AT 18.",
              "THE KEY IN MY COAT",
              "OPENS THE TIDE LOCK.",
              "WHY DO YOU ASK?",
            );
          else if (keyAtPier(turn)) {
            key = true;
            notice = "";
            say(
              "PET",
              "A KEY BETWEEN THE",
              "BOARDS! I CAN FETCH",
              "IT NEXT LOOP. Q",
              "THEN Z TO PLAN.",
            );
          } else
            say(
              "PET",
              "THE KEY FELL INTO",
              "THE SEA. IT LANDS",
              "HERE AT 18. GRAB",
              "IT BEFORE 24.",
            );
          break;
        case square:
          if (turn < 8) say("PET", "THE CLOCKMAKER", "COMES OUT AT 8.");
          else if (turn >= 54) say("PET", "HE IS FROZEN.", "ONLY WE CAN MOVE.");
          else if (note) {
            goodbye = true;
            note = false;
            say(
              "MAKER",
              "A NOTE FROM HER?",
              "DAD. I WILL BE",
              "BACK IN SPRING.",
              "SAVE ME A SEAT.",
            );
            say(
              "MAKER",
              "I STOLE A MINUTE",
              "TO AVOID GOODBYE.",
              "I WILL GO SEE",
              "HER OFF.",
            );
          } else if (goodbye)
            say(
              "PET",
              "HE LEFT FOR THE",
              "FERRY. THE CLOCK",
              "IS STILL RUNNING.",
            );
          else {
            say(
              "MAKER",
              "MY GIRL SAILS AT",
              "MIDNIGHT. I SET THE",
              "DOME TO KEEP THIS",
              "MINUTE FOREVER.",
            );
            say("MAKER", "I CAN STILL SEE", "HER KITE. WHY", "WOULD I LET GO?");
          }
          break;
        case cave:
          learn(api, "lock");
          if (linked)
            say(
              "PET",
              "THE LIFT IS OPEN.",
              "GO NORTH. STOP THE",
              "CLOCK IN THE DOME.",
            );
          else if (turn < 42)
            say("CAVE", "WATER COVERS THE", "DIAL UNTIL TURN 42.");
          else if (!key) say("CAVE", "TIDE LOCK. NEEDS", "THE PIER KEY.");
          else if (!kite) say("CAVE", "NO POWER. CHECK", "THE MILL.");
          else {
            phase = "dial";
            dial = 0;
          }
          break;
        case dome:
          if (linked) {
            phase = "ending";
            say("YOU", "ONE MORE MINUTE?");
            say(
              "PET",
              "NO. I WANT TO SEE",
              "WHAT YOU DO WITH",
              "THE NEXT ONE.",
            );
            if (goodbye)
              say(
                "MAKER",
                "I WAVED UNTIL THE",
                "FERRY WAS A SPECK.",
                "THEN SHE WAVED",
                "BACK.",
              );
            return true;
          } else if (turn < 24)
            say("DOME", "POWER DUE AT 24.", "KEEP THE MILL", "TURNING.");
          else if (!kite) say("DOME", "NO POWER. THE KITE", "JAMMED THE MILL.");
          else {
            learn(api, "code");
            say(
              "DOME",
              "TIDE LOCK HOURS",
              "9 / 12 / 3",
              "TURN THE DIAL IN",
              "THE CAVE.",
            );
            say(
              "PET",
              "I WROTE THAT DOWN.",
              "OPEN THE LOCK THEN",
              "COME BACK HERE",
              "BEFORE MIDNIGHT.",
            );
          }
      }
    }
    function walk(d: number) {
      const horizontal = Math.abs(d) === 1;
      if (horizontal ? y : x) return false;
      const pos = horizontal ? x : y,
        sign = Math.sign(d);
      const next = neighbor(room, d);
      if (pos * sign >= 0 && next < 0) return false;
      let dest = pos + sign;
      if (Math.abs(dest) > 4) {
        const block = roadBlock(room, next, turn + 1, linked);
        if (block) {
          notice = block;
          return false;
        }
        room = next;
        dest = -sign * 4;
      }
      if (horizontal) x = dest;
      else y = dest;
      return true;
    }
    function endMinute(api: CartAPI) {
      phase = "midnight";
      api.vibrate(100);
      api.beep(98, 300);
      say("MIDNIGHT", "THE LAST STAR", "WINKS OUT.", "THE WORLD ENDS.");
      if (memory.loop === 1)
        say(
          "PET",
          "WAKE UP. AGAIN.",
          "YOU NEVER REMEMBER.",
          "SO I KEEP A JOURNAL",
          "FOR BOTH OF US.",
        );
      else if (!memory.kite && !memory.key)
        say(
          "PET",
          "SHOW ME THE KITE",
          "AT THE MILL OR THE",
          "KEY AT THE PIER.",
        );
      else if (!memory.facts.has("code"))
        say("PET", "SAVE THE MILL THEN", "CHECK THE DOME", "AFTER TURN 24.");
      else
        say(
          "PET",
          "WE NEED THE KEY",
          "AND THE MILL. THEN",
          "CAVE FIRST. DOME",
          "SECOND.",
        );
    }
    return {
      handlesGameButton: true,
      init(api) {
        memory = read(api.load?.());
      },
      update(api) {
        const { up, down, left, right, a, b, gameMenu } = api.input;
        if (speech.length) {
          if (!a.pressed) return;
          speech.shift();
          if (!speech.length && phase === "ending") {
            const score = goodbye ? 120 : 60;
            api.setScore(score);
            api.gameOver(score);
          } else if (!speech.length && phase === "midnight") {
            phase = "plan";
            cursor = 0;
          }
          return;
        }
        if (phase === "title") {
          if (gameMenu.pressed) return api.openGameMenu();
          if (a.pressed) {
            phase = "walk";
            if (memory.loop === 1 && !memory.facts.size) {
              say(
                "PET",
                "WAKE UP. IN SIXTY",
                "TURNS THE WORLD",
                "ENDS. ONLY I",
                "REMEMBER.",
              );
              say(
                "PET",
                "THE KITE AT THE",
                "MILL. THE KEY AT",
                "THE PIER. WE NEED",
                "BOTH. Q FOR MY MAP.",
              );
            }
          }
          return;
        }
        if (phase === "journal" || phase === "map") {
          if (b.pressed || gameMenu.pressed) {
            phase = "walk";
            if (!saved) save(api);
          } else if (left.pressed || right.pressed)
            phase = phase === "journal" ? "map" : "journal";
          else if (a.pressed) {
            phase = "plan";
            cursor = 0;
          }
          return;
        }
        if (phase === "plan") {
          if (b.pressed || gameMenu.pressed) {
            if (turn === 60) rewind(api, 0);
            phase = "journal";
          } else if (up.pressed || down.pressed)
            cursor = (cursor + (up.pressed ? 3 : 1)) % 4;
          else if (a.pressed) {
            if (cursor === 3) {
              api.openGameMenu();
              return;
            }
            if (
              (cursor === 1 && !memory.kite) ||
              (cursor === 2 && !memory.key)
            ) {
              api.beep(120, 70);
              return;
            }
            rewind(api, cursor);
          }
          return;
        }
        const d = up.pressed
          ? -3
          : right.pressed
            ? 1
            : down.pressed
              ? 3
              : left.pressed
                ? -1
                : 0;
        if (phase === "dial") {
          if (b.pressed) {
            phase = "walk";
            return;
          }
          if (!d) return;
          tick(api);
          if (d !== [-1, -3, 1][dial]) {
            dial = 0;
            api.beep(130, 90);
          } else if (++dial === 3) {
            linked = true;
            phase = "walk";
            learn(api, "switch");
            say(
              "PET",
              "THE LIFT! NORTH TO",
              "THE DOME. USE THE",
              "CLOCK AT THE CENTRE.",
            );
          } else api.beep(650, 60);
        } else {
          if (gameMenu.pressed) {
            phase = "journal";
            return;
          }
          const interact = !d && a.pressed && !x && !y;
          if (d) {
            if (!walk(d)) {
              api.beep(150, 30);
              return;
            }
          } else if (!b.pressed && !interact) return;
          tick(api);
          if (interact && inspect(api)) return;
        }
        if (turn === 60) endMinute(api);
      },
      drawResult(g) {
        g.clear();
        sky(g, false);
        g.text(goodbye ? "EVERYONE" : "TOMORROW", 16, 37, 1, 2);
        g.owner(21, 58, 3);
        g.pet(71, 70, 3);
        g.text(goodbye ? "THE FERRY RETURNS." : "THE SUN COMES UP.", 8, 104);
        g.text("Z AGAIN    X LIBRARY", 4, 118);
      },
      draw(g) {
        if (speech.length) {
          dialogue(g, speech[0]!);
          return;
        }
        if (phase === "title") {
          title(g, memory.loop);
          return;
        }
        if (phase === "journal" || phase === "map") {
          g.text(
            phase === "map" ? "< VILLAGE MAP >" : "< PET JOURNAL >",
            18,
            4,
          );
          g.line(1, 14, 126, 14);
          if (phase === "map") map(g, room, linked);
          else {
            const entries = Object.entries(clues);
            entries.forEach(([fact, text], i) =>
              g.text(
                memory.facts.has(fact as Fact) ? text : "...",
                6,
                19 + 10 * i,
              ),
            );
          }
          g.text(saved ? "Z PLAN A NEW LOOP" : "UNSAVED. X RETRY", 5, 104);
          g.text("L/R PAGE   X BACK", 5, 117);
          return;
        }
        if (phase === "plan") {
          g.text("NEW LOOP", 16, 4, 1, 2);
          g.text("PET JOB  UP/DOWN", 13, 26);
          [
            "FOLLOW ME",
            memory.kite ? "CATCH THE KITE" : "? CATCH KITE FIRST",
            memory.key ? "FETCH THE KEY" : "? GET KEY FIRST",
            "GAME MENU",
          ].forEach((s, i) => {
            if (i === cursor) g.rect(3, 39 + i * 15, 122, 13, 1, true);
            g.text(s, 7, 42 + i * 15, i === cursor ? 0 : 1);
          });
          g.text("Z CHOOSE   X JOURNAL", 4, 111);
          return;
        }
        if (phase === "dial") {
          clockFace(g, 64, 51, 34);
          g.text("TIDE LOCK", 37, 2);
          g.text(
            memory.facts.has("code") ? "9 / 12 / 3" : "CLUE IN THE DOME",
            memory.facts.has("code") ? 34 : 16,
            91,
          );
          g.text("*".repeat(dial) + "-".repeat(3 - dial), 55, 101);
          g.text("ARROWS  X BACK  " + turn, 6, 116);
          return;
        }
        const away = petAway();
        const prompt = [
          kite ? "Z TALK" : "Z KITE",
          "Z CLOCK",
          "Z DOME",
          "Z BED",
          "Z PIER",
          "Z LOCK",
        ][room]!;
        let hint = prompt + " X WAIT Q LOG";
        if (x || y) {
          const dest = neighbor(room, x ? Math.sign(x) : 3 * Math.sign(y));
          const dir = x ? (x > 0 ? "RIGHT" : "LEFT") : y > 0 ? "DOWN" : "UP";
          hint = dir + " TO " + places[dest];
        }
        scene(g, room, x, y, turn, { kite, key, note, linked, goodbye, away });
        g.text(saved ? notice || hint : "SAVE FAILED. Q LOG", 4, 118);
      },
    };
  },
};
export default cart;

function clockFace(g: GfxAPI, x: number, y: number, r: number) {
  g.circle(x, y, r, 0, true);
  g.circle(x, y, r);
  g.text("12", x - 5, y - r + 3);
  g.text("9", x - r + 3, y - 3);
  g.text("3", x + r - 7, y - 3);
  g.text("6", x - 2, y + r - 9);
  g.circle(x, y, 2, 1, true);
}
function sky(g: GfxAPI, night: boolean) {
  g.rect(0, 0, 128, 32, 1, true);
  g.circle(65, night ? 12 : 25, night ? 10 : 17, 0, true);
  if (night) g.circle(61, 9, 9, 1, true);
  if (night)
    for (const x of [7, 26, 42, 85, 102, 119]) g.text("*", x, (x % 13) + 2, 0);
  for (let x = 0; x < 128; x += 8) {
    const h = 4 + ((x * 5) % 13);
    g.rect(x, 32 - h, 8, h, 1, true);
    g.rect(x + 3, 34 - h, 2, 2, 0, true);
  }
}
function title(g: GfxAPI, loop: number) {
  sky(g, true);
  g.text("ONE MORE", 16, 38, 1, 2);
  g.text("MINUTE", 28, 56, 1, 2);
  g.pet(9, 81, 3);
  g.text("23:59", 58, 78, 1, 2);
  g.text("LOOP " + Math.min(9999, loop), 58, 98);
  g.rect(0, 113, 128, 15, 1, true);
  g.text("Z WAKE UP", 37, 117, 0);
}
function person(g: GfxAPI, x: number, y: number, who: Speaker, s = 1) {
  const sprite =
    who === "GIRL"
      ? [
          "000111000",
          "001111100",
          "011111110",
          "110101011",
          "110000011",
          "000111000",
          "001111100",
          "011111110",
          "001000100",
        ]
      : who === "FISHER"
        ? [
            "001111100",
            "011111110",
            "111111111",
            "010101010",
            "010000010",
            "001111100",
            "011101110",
            "011111110",
            "001000100",
          ]
        : [
            "000111000",
            "000111000",
            "011111110",
            "001101100",
            "001000100",
            "000111000",
            "011101110",
            "011111110",
            "001000100",
          ];
  sprite.forEach((row, j) => {
    for (let i = 0; i < row.length; i++)
      if (row[i] === "1") g.rect(x + i * s, y + j * s, s, s, 1, true);
  });
}
function dialogue(g: GfxAPI, { who, lines }: Speech) {
  if (who === "MIDNIGHT") {
    g.clear(1);
    g.text("00:00", 34, 21, 0, 2);
    g.pet(51, 49, 2, 0);
  } else {
    g.rect(0, 0, 128, 19, 1, true);
    g.text(who === "PET" ? g.petKind : who, 6, 6, 0);
    if (who === "PET") g.pet(44, 30, 3);
    else if (who === "YOU") g.owner(44, 23, 3);
    else if (who === "DOME" || who === "CAVE") clockFace(g, 64, 43, 20);
    else person(g, 46, 25, who, 4);
  }
  const ink = who === "MIDNIGHT" ? 0 : 1;
  lines.forEach((line, i) => g.text(line, 4, 70 + i * 10, ink));
  g.text("Z NEXT", 88, 117, ink);
}
function map(g: GfxAPI, room: number, linked: boolean) {
  for (const x of [21, 64, 107]) g.line(x, 34, x, 51);
  for (const y of [27, 58]) g.line(21, y, 107, y);
  places.forEach((name, i) => {
    const x = 21 + (i % 3) * 43,
      y = i < 3 ? 27 : 58;
    g.rect(x - 19, y - 7, 39, 15, i === room ? 1 : 0, true);
    g.rect(x - 19, y - 7, 39, 15);
    g.text(name, x - name.length * 3, y - 3, i === room ? 0 : 1);
  });
  g.text("USE Z AT THE CENTRE", 6, 72);
  g.text("X WAITS ONE TURN", 6, 82);
  g.text(linked ? "DOME LIFT OPEN" : "DOME LIFT LOCKED", 6, 92);
}
function tree(g: GfxAPI, x: number, y: number) {
  g.rect(x - 1, y + 3, 3, 6, 1, true);
  for (let j = 0; j < 10; j++)
    g.line(x - (j >> 1), y - 5 + j, x + (j >> 1), y - 5 + j);
}
function scene(
  g: GfxAPI,
  room: number,
  x: number,
  y: number,
  turn: number,
  {
    kite,
    key,
    note,
    linked,
    goodbye,
    away,
  }: {
    kite: boolean;
    key: boolean;
    note: boolean;
    linked: boolean;
    goodbye: boolean;
    away: boolean;
  },
) {
  g.rect(0, 0, 128, 12, 1, true);
  g.text(places[room]!, 3, 2, 0);
  if (kite) {
    for (const d of [-1, 1]) {
      g.line(47, 1, 47 + d * 3, 5, 0);
      g.line(47 + d * 3, 5, 47, 10, 0);
    }
    g.line(47, 2, 47, 9, 0);
  }
  if (key) {
    g.circle(57, 5, 3, 0);
    g.line(60, 5, 66, 5, 0);
    g.line(65, 5, 65, 8, 0);
  }
  if (note) {
    g.rect(71, 2, 10, 8, 0);
    g.line(71, 2, 76, 6, 0);
    g.line(76, 6, 80, 2, 0);
  }
  g.text("T" + String(turn).padStart(2, "0") + "/60", 88, 2, 0);
  g.rect(8, 14, 112, 101);
  const cx = 64,
    cy = 64;
  for (const d of [-3, 1, 3, -1]) {
    const next = neighbor(room, d);
    if (next < 0) continue;
    const dx = Math.abs(d) === 1 ? d : 0,
      dy = dx ? 0 : Math.sign(d);
    for (let i = 1; i <= 4; i++)
      g.rect(cx + dx * i * 11 - 1, cy + dy * i * 11 - 1, 3, 3, 1, true);
    const ax = cx + dx * 56,
      ay = cy + dy * 49;
    if (roadBlock(room, next, turn + 1, linked)) {
      g.rect(ax - 3, ay - 3, 7, 7, 0, true);
      g.text("X", ax - 2, ay - 3);
    } else
      for (let j = 0; j < 5; j++)
        g.line(
          ax - dx * j - dy * j,
          ay - dy * j - dx * j,
          ax - dx * j + dy * j,
          ay - dy * j + dx * j,
        );
  }
  if (x || y) g.circle(cx, cy, 6);
  const wave = (from: number) => {
    for (let i = from; i < 111; i += 7)
      for (const a of [14, 29, 44, 76, 91, 106]) {
        g.line(a, i, a + 3, i + 2);
        g.line(a + 3, i + 2, a + 6, i);
      }
  };
  if (room === home) {
    for (let j = 0; j < 15; j++) g.line(33 - j, 19 + j, 33 + j, 19 + j);
    g.rect(21, 34, 25, 18);
    g.rect(25, 38, 6, 6, 1, true);
    g.rect(35, 40, 6, 12, 1, true);
    g.rect(77, 79, 30, 16);
    g.rect(80, 82, 6, 9);
    g.rect(88, 80, 18, 14, 1, true);
    for (let i = 0; i < 4; i++) g.line(27 + 4 * i, 81, 27 + 4 * i, 94);
    g.line(23, 92, 42, 83);
    tree(g, 84, 36);
    tree(g, 101, 28);
  } else if (room === mill) {
    for (let i = 0; i < 21; i++)
      g.line(29 - (i >> 2), 32 + i, 37 + (i >> 2), 32 + i);
    g.rect(31, 45, 5, 8, 0, true);
    for (const d of [-1, 1]) {
      for (let w = 0; w < 3; w++) {
        if (turn % 2 === 0 || (turn >= 24 && !kite)) {
          g.line(33 + w, 33, 33 + w + 13 * d, 33 + 13 * d);
          g.line(33 + w, 33, 33 + w + 13 * d, 33 - 13 * d);
        } else {
          g.line(33, 33 + w, 33 + 16 * d, 33 + w);
          g.line(33 + w, 33, 33 + w, 33 + 16 * d);
        }
      }
    }
    g.circle(33, 33, 3, 0, true);
    if (!kite) {
      const a = turn >= 12 ? 36 : 93;
      for (const d of [-1, 1]) {
        g.line(a, 21, a + 7 * d, 28);
        g.line(a + 7 * d, 28, a, 38);
      }
      g.line(a, 21, a, 38);
      g.line(a, 38, a + 4, 45);
    }
    if (turn < 18) person(g, 83, 77, "GIRL", 2);
    tree(g, 24, 86);
    tree(g, 42, 93);
  } else if (room === square) {
    g.rect(21, 35, 25, 17, 1, true);
    clockFace(g, 33, 34, 16);
    const angle = ((turn < 30 ? turn : 60 - turn) * Math.PI) / 15;
    g.line(33, 34, 33 + 6 * Math.sin(angle), 34 - 6 * Math.cos(angle));
    if (turn >= 8 && !goodbye) person(g, 82, 77, "MAKER", 2);
    tree(g, 99, 30);
    tree(g, 81, 38);
    tree(g, 29, 86);
  } else if (room === pier) {
    wave(turn < 36 ? 78 : 100);
    for (const a of [17, 32, 84, 99]) g.rect(a, 38, 6, 15, 1, true);
    if (turn + 1 < 18) person(g, 27, 19, "FISHER", 2);
    if (keyAtPier(turn + 1) && !key && !away) {
      g.circle(86, 27, 5);
      g.rect(91, 26, 14, 3, 1, true);
      g.rect(101, 29, 4, 5, 1, true);
    }
  } else if (room === cave) {
    for (let j = 0; j < 14; j++) {
      g.line(15 + j, 18, 15 + j, 45 - j);
      g.line(112 - j, 18, 112 - j, 35 - j);
    }
    if (turn < 42) wave(78);
    else clockFace(g, 91, 90, 16);
    if (linked) g.text("OPEN", 22, 87);
  } else {
    g.circle(33, 35, 15, 1, true);
    g.rect(18, 35, 31, 16, 1, true);
    g.rect(31, 40, 6, 11, 0, true);
    g.line(33, 32, 42, 23, 0);
    if (turn < 48)
      for (const a of [78, 98, 106, 88]) g.text("*", a, 20 + (a % 23));
    g.text(kite && turn >= 24 ? "ON" : "OFF", 82, 83, 1, 2);
  }
  const px = cx + x * 11,
    py = cy + y * 11;
  g.rect(px - 6, py - 6, 13, 13, 0, true);
  g.owner(px - 6, py - 6);
  if (!away) {
    const petX = px + (x > 0 ? -22 : 10);
    g.rect(petX - 1, py - 5, 15, 11, 0, true);
    g.pet(petX, py - 4);
  }
}
