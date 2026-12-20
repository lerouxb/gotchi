import type { Cart, CartAPI, GfxAPI, Bit } from "../types";

// All scenes are painted in ink on a dark field. The bottom of the picture
// doubles as a dialogue box, so faces and important objects sit above it.
type Guest = "Mara" | "Len" | "June";
const rooms = ["Platform", "Lobby", "Lounge", "Room 6"];
const objects = [
  ["Timetable", "June", "Train"],
  ["Register", "Desk bell", "Lift clock"],
  ["Piano", "Mara", "Photograph"],
  ["Suitcase", "Len", "Under bed"],
];
const tune = [0, 2, 1, 3, 2];
const pitches = [330, 392, 440, 494];
function centre(g: GfxAPI, s: string, y: number, c: Bit = 0, size = 1) {
  g.text(s, Math.round(64 - ((s.length * 6 - 1) * size) / 2), y, c, size);
}
function rain(
  g: GfxAPI,
  t: number,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  for (let i = 0; i < w; i++) {
    const a = x + ((i * 37 + i * i * 3 + Math.floor(i / 7)) % w),
      b = y + ((i * 29 + Math.floor(t * (1.3 + (i % 3)))) % h);
    g.line(a, b, a - 1, b + 2, 0);
  }
}
function exterior(g: GfxAPI, t: number, day = false) {
  g.clear(day ? 0 : 1);
  const light: Bit = day ? 1 : 0;
  g.circle(100, 31, 20, light, true);
  if (!day) rain(g, t, 1, 0, 126, 91);
  for (let i = 0; i < 14; i++) {
    const x = i * 10;
    g.rect(x, 72 - ((i * 7) % 22), 10, 50, 1, true);
    for (let j = 0; j < 4; j++) g.rect(x + 3, 75 - j * 4, 2, 2, 0, true);
  }
  // Mansard roof, chimney stacks and lantern on the tower.
  g.rect(21, 27, 7, 24, 1, true);
  g.rect(73, 24, 7, 25, 1, true);
  for (let i = 0; i < 17; i++) g.line(21 - i / 2, 31 + i, 79 + i / 2, 31 + i);
  g.rect(12, 48, 76, 45, 1, true);
  for (let i = 0; i < 3; i++) g.line(11, 46 + i * 15, 89, 46 + i * 15, 0);
  for (let x = 15; x < 86; x += 10) {
    for (let j = 0; j < 3; j++) {
      const y = 49 + j * 15;
      g.rect(x, y, 6, 10, 0);
      if ((x + 3 * j) % 7 < 3) g.rect(x, y, 6, 10, 0, true);
      g.line(x + 3, y, x + 3, y + 9);
      g.line(x, y + 3, x + 5, y + 3);
    }
  }
  g.rect(38, 25, 25, 66, 1, true);
  g.rect(38, 25, 25, 66, 0);
  for (let i = 0; i < 15; i++) g.line(50 - i, 12 + i, 50 + i, 12 + i);
  g.line(50, 6, 50, 15, 0);
  g.circle(50, 5, 1, 0, true);
  g.circle(50, 38, 9, 0, true);
  g.line(50, 38, 50, 32);
  g.line(50, 38, 55, 40);
  g.rect(34, 51, 33, 13, 0, true);
  g.text("HOTEL", 36, 54);
  g.circle(50, 78, 8, 0, true);
  g.rect(42, 78, 17, 14, 0, true);
  g.line(50, 72, 50, 91);
  for (let j = 0; j < 3; j++)
    g.line(34 - j * 4, 91 + j * 2, 66 + j * 4, 91 + j * 2, 0);
  g.rect(0, 96, 128, 32, 1, true);
  for (let i = 0; i < 65; i++) {
    const x = (i * 17 + Math.floor(t / 3)) % 128;
    g.line(x, 96 + (i % 9), x + (i % 6), 96 + (i % 9), 0);
  }
  g.line(109, 53, 109, 96);
  g.rect(107, 83, 5, 14, 1, true);
  g.circle(109, 51, 6, 1, true);
  g.circle(109, 51, 4, 0, true);
  g.rect(101, 44, 17, 3, 1, true);
  if (!day) {
    g.rect(2, 106, 124, 20, 0, true);
    centre(g, "NightShift", 109, 1, 2);
  }
}
function portrait(g: GfxAPI, who: Guest, x: number, y: number, t: number) {
  const old = who !== "June",
    cap = who === "Len",
    blink = t % 97 < 3;
  // Collars, ears and the silhouette of the hair.
  const disk = (a: number, b: number, r: number, c: Bit) =>
    g.circle(x + a, y + b, r, c, true);
  disk(0, 22, 19, 1);
  disk(0, 22, 17, 0);
  disk(0, 22, 16, 1);
  for (const d of [-1, 1]) {
    g.line(x + 10 * d, y + 11, x, y + 21, 0);
    g.line(x + 6 * d, y + 16, x + 10 * d, y + 20, 0);
  }
  if (!cap) {
    disk(0, -2, 18, 1);
    if (old) disk(9, -15, 7, 0);
    else
      for (const d of [-1, 1]) {
        disk(13 * d, 6, 6, 1);
        disk(13 * d, 11, 4, 0);
      }
  }
  disk(0, -1, 13, 0);
  g.rect(x - 11, y - 6, 23, 14, 0, true);
  for (const d of [-1, 1]) {
    disk(13 * d, 1, 2, 0);
    g.line(x + 4 * d, y - 4, x + 8 * d, y - 5);
    g.rect(x + 5 * d - 1, y - 1, 2, blink ? 1 : 3, 1, true);
    if (old) {
      g.circle(x + 6 * d, y, 5);
      g.line(x + 8 * d, y + 6, x + 10 * d, y + 5);
    } else disk(9 * d, 4, 1, 1);
  }
  if (old) g.line(x - 1, y - 1, x + 1, y - 1);
  g.line(x - 2, y + 7, x + 2, y + 7);
  if (cap) {
    g.rect(x - 15, y - 18, 31, 10, 1, true);
    g.rect(x - 15, y - 18, 31, 10, 0);
    g.rect(x - 17, y - 9, 35, 3, 1, true);
    disk(0, -13, 2, 0);
    for (let i = -1; i <= 1; i++) disk(i * 3, 5, 2, 1);
  } else {
    const c = old ? 0 : 1;
    disk(-7, -10, 8, c);
    disk(7, -12, 7, c);
    for (let i = 0; i < 3; i++)
      g.line(x - 12 + i * 4, y - 8, x - 8 + i * 4, y - 14, old ? 1 : 0);
    if (!old) {
      disk(10, -11, 4, 0);
      disk(10, -11, 2, 1);
    }
  }
}
function scene(
  g: GfxAPI,
  floor: number,
  t: number,
  arrival: boolean,
  closeUp: boolean,
) {
  g.clear(1);
  const bob = Number(t % 48 > 35);
  if (floor === 0) {
    // Train windows, rivets, headlamp and rising steam.
    for (let i = 0; i < 6; i++)
      g.circle(
        100 + Math.sin(i + t / 17) * 6,
        37 - ((t / 2 + 6 * i) % 34),
        2 + (i % 4),
        0,
      );
    g.line(0, 31, 87, 31, 0);
    g.line(0, 37, 87, 37, 0);
    for (let i = 0; i < 5; i++) {
      g.rect(i * 17, 41, 13, 18, 0, true);
      g.rect(i * 17 + 2, 44, 9, 4, 1, true);
      g.circle(7 + i * 17, 76, 7, 0);
    }
    g.rect(94, 35, 9, 17, 0);
    g.rect(92, 34, 13, 3, 0, true);
    g.circle(93, 61, 23, 1, true);
    g.circle(93, 61, 22, 0);
    g.circle(93, 61, 18, 0);
    g.circle(93, 55, 7, 0, true);
    g.rect(83, 68, 21, 5, 0);
    g.rect(7, 31, 24, 39, 1, true);
    g.rect(7, 31, 24, 39, 0);
    for (let i = 0; i < 6; i++)
      g.line(11, 37 + i * 5, 25 - (i % 3) * 3, 37 + i * 5, 0);
    g.rect(0, 81, 128, 3, 0, true);
    portrait(g, "June", 59, closeUp ? 36 : 58 + bob, t);
    if (arrival) portrait(g, "Mara", 27, closeUp ? 37 : 59, t);
  } else {
    // Rain on leaded windows, striped wallpaper and skirting.
    for (let x = 2; x < 128; x += 6) g.line(x, 14, x, 77, 0);
    for (let x = 3; x < 128; x += 6) g.line(x, 14, x, 77, 0);
    g.rect(37, 13, 54, 61, 1, true);
    g.rect(39, 14, 50, 56, 0);
    rain(g, t, 41, 16, 46, 51);
    g.circle(72, 30, 10, 0, true);
    g.rect(62, 15, 4, 54, 1, true);
    g.line(64, 15, 64, 69, 0);
    g.line(39, 39, 88, 39, 0);
    g.rect(0, 76, 128, 3, 0, true);
    if (floor === 1) {
      g.rect(92, 22, 32, 57, 1, true);
      g.rect(94, 24, 28, 54, 0);
      g.line(108, 43, 108, 76, 0);
      g.circle(108, 36, 9, 0, true);
      g.line(108, 36, 108, 30);
      g.line(108, 36, 113, 36);
      g.rect(3, 19, 31, 36, 1, true);
      g.rect(3, 19, 31, 36, 0);
      for (let i = 0; i < 9; i++) {
        g.circle(9 + (i % 3) * 9, 25 + 10 * Math.floor(i / 3), 2, 0);
        g.line(
          9 + (i % 3) * 9,
          27 + 10 * Math.floor(i / 3),
          9 + (i % 3) * 9,
          30 + 10 * Math.floor(i / 3),
          0,
        );
      }
      g.rect(0, 55, 91, 25, 1, true);
      g.rect(0, 74, 92, 4, 0, true);
      for (const x of [6, 21]) {
        g.rect(x, 59, 14, 14, 0, true);
        for (let i = 0; i < 3; i++)
          g.line(x + 3, 62 + 3 * i, x + 10, 62 + 3 * i);
      }
      const y = 69 - (t % 75 < 6 ? 2 : 0);
      g.circle(63, y, 10, 0, true);
      g.rect(51, y, 25, 12, 1, true);
      g.rect(50, 70, 27, 3, 0, true);
      g.rect(61, y - 13, 5, 3, 0, true);
      g.line(56, y - 2, 59, y - 6);
    } else if (floor === 2) {
      g.rect(0, 36, 42, 45, 1, true);
      g.rect(0, 36, 42, 42, 0);
      g.rect(3, 59, 36, 10, 0, true);
      for (let i = 0; i < 9; i++) {
        g.line(6 + 4 * i, 59, 6 + 4 * i, 68);
        if (i % 3) g.line(7 + 4 * i, 59, 7 + 4 * i, 64);
      }
      g.text("M", 18, 46, 0);
      g.rect(93, 29, 32, 36, 1, true);
      g.rect(95, 31, 28, 32, 0);
      g.rect(98, 34, 22, 24, 0, true);
      for (let i = 0; i < 2; i++) {
        g.circle(103 + 11 * i, 43, 4, 1, true);
        g.circle(103 + 11 * i, 55, 6, 1, true);
      }
      portrait(g, "Mara", 64, closeUp ? 36 : 54, t);
    } else {
      g.rect(12, 47, 19, 9, 1, true);
      g.rect(13, 48, 17, 8, 0);
      g.rect(4, 54, 35, 23, 1, true);
      g.rect(4, 54, 35, 23, 0);
      for (let x of [11, 30]) g.rect(x, 54, 3, 23, 0, true);
      g.rect(85, 51, 44, 26, 1, true);
      g.rect(85, 51, 44, 12, 0, true);
      g.rect(85, 43, 4, 35, 0, true);
      g.circle(88, 42, 4, 0, true);
      g.line(90, 66, 127, 66, 0);
      if (t % 60 < 45) g.text("*", 103, 69, 0);
      portrait(g, "Len", 63, closeUp ? 36 : 54, t);
    }
  }
  g.rect(0, 85, 128, 12, 1, true);
  for (let i = 0; i < 16; i++) g.line(i * 9, 85, i * 9 - 5, 95, 0);
  g.rect(35, 81, 35, 16, 1, true);
  g.owner(37, 81, 1, 0);
  g.pet(54, 85 + bob, 1, 0);
}
type Mode =
  | "title"
  | "walk"
  | "story"
  | "choice"
  | "clock"
  | "listen"
  | "play"
  | "notes"
  | "end";
type Option = [string, () => void];
const cart: Cart = {
  meta: {
    id: "night-shift",
    title: "NightShift",
    author: "ai-steered",
    version: 1,
  },
  create() {
    let floor = 1,
      spot = 1,
      t = 0,
      mode: Mode = "title",
      score = 0,
      selection = 0;
    let speaker = "",
      pages: string[] = [],
      after: () => void,
      choices: Option[] = [];
    const clock = [0, 0, 0, 0];
    let cursor = 0,
      played: number[] = [],
      beat = 0,
      message = "",
      ending = "";
    let bell = false,
      book = false,
      len = false,
      photo = false,
      mara = false,
      key = false,
      duet = false,
      open = false,
      june = false,
      invited = false;
    const walk = () => {
      mode = "walk";
    };
    function say(name: string, lines: string[], next = walk) {
      speaker = name;
      pages = lines;
      after = next;
      mode = "story";
    }
    function ask(name: string, options: Option[]) {
      speaker = name;
      choices = options;
      selection = 0;
      mode = "choice";
    }
    function finish(title: string, text: string[], extra: number) {
      say("Dawn", text, () => {
        ending = title;
        score += extra;
        mode = "end";
      });
    }
    function talkMara() {
      const options: Option[] = [
        [
          "Who is June?",
          () => {
            mara = true;
            say("Mara", [
              "My little sister./I was meant to meet/her off the last/train.",
              "We had a row. I let/her wait. Then the/river took the/whole platform.",
              "We used to play a/duet. I come back/each year. I forget/my half now.",
            ]);
          },
        ],
        [
          "What do you hear?",
          () =>
            say("Mara", [
              "A bell. Then music./Five notes. Then/nothing.",
              key
                ? "Try that brass key/on the piano."
                : "Len in room 6 had/the piano key. Ask/him.",
            ]),
        ],
      ];
      if (june && !invited)
        options.unshift([
          "Come downstairs",
          () => {
            if (!mara)
              return say("Mara", ["You saw a girl?/Ask me about June/first."]);
            if (!duet)
              return say("Mara", [
                "If that really is/June then she will/remember our duet./Play it for me.",
              ]);
            invited = true;
            say(
              "Mara",
              [
                "I have waited fifty/years to say one/word. Will you walk/with me?",
                "She takes your arm./Two sets of steps./A third set echoes/from below.",
              ],
              () => {
                floor = 0;
                spot = 1;
                walk();
              },
            );
          },
        ]);
      ask("Mara", options);
    }
    function talkLen() {
      ask("Len", [
        [
          "The last train",
          () => {
            len = true;
            say("Len", [
              "I was the guard./We rolled in twenty/minutes late. I can/still hear the bell.",
              "Set the lobby lift/to the real arrival/time. The register/has the timetable.",
            ]);
          },
        ],
        [
          "The piano key",
          () =>
            say("Len", [
              key
                ? "Keep it. Nobody/plays anymore."
                : "Fell out of my coat/last night. Your/pet keeps sniffing/under my bed.",
            ]),
        ],
        [
          "Why stay here?",
          () =>
            say("Len", [
              "Someone has to get/the last passenger/home. I never gave/the all clear.",
            ]),
        ],
      ]);
    }
    function train() {
      if (!june)
        return say("Guard", [
          "A lantern swings./One passenger left./Speak to her.",
        ]);
      ask("Last call", [
        ["Wait a while", walk],
        [
          invited ? "Let them meet" : "Send train away",
          () => {
            if (invited)
              finish(
                "Duet",
                [
                  "Mara opens her/mouth. All she can/say is sorry.",
                  "June hands her a/soggy paper ticket./I saved you a seat./Just in case.",
                  "At dawn Mara plays/both halves of the/song. She keeps the/seat beside her.",
                ],
                500,
              );
            else
              finish(
                "All clear",
                [
                  "You wave the lamp./June presses her/nose to the glass./The train pulls out.",
                  "At dawn Mara asks/if anyone left her/a message. You can/only hum five notes.",
                ],
                150,
              );
          },
        ],
        [
          "Step aboard",
          () =>
            finish(
              "Next stop",
              [
                "You step aboard./Your pet curls up/on a velvet seat./The doors close.",
                "A bell rings in the/lobby. A new clerk/opens the register.",
                "Your name is there./In your own hand./Dated fifty years/ago.",
              ],
              250,
            ),
        ],
      ]);
    }
    function inspect(api: CartAPI) {
      if (floor === 1) {
        if (spot === 0) {
          book = true;
          say("Register", [
            "Last service 01:45./In red ink below it/one name has been/circled. June.",
            "No checkout date./Len the rail guard/still rents room 6.",
          ]);
        } else if (spot === 1) {
          bell = true;
          api.play([
            [988, 120],
            [784, 220],
          ]);
          api.vibrate([45, 80, 45]);
          say("Desk bell", [
            "You catch the bell/in your palm. It/is perfectly still.",
            open
              ? "A whistle echoes/up the lift shaft."
              : "It rings again./Under your feet./The lift clock has/stopped.",
          ]);
        } else if (open) {
          floor = 0;
          spot = 1;
          walk();
        } else
          say(
            "Lift plate",
            [
              "Platform access./Set clock to ACTUAL/arrival of the last/train. B to leave.",
            ],
            () => {
              mode = "clock";
              cursor = 0;
              message = "";
            },
          );
      } else if (floor === 2) {
        if (spot === 1) talkMara();
        else if (spot === 2) {
          photo = true;
          say("Photograph", [
            "Two girls at one/piano. The smaller/wears a daisy in/her hair.",
            "On the back: June/and Mara. Our first/concert. Room for/two on one stool.",
          ]);
        } else if (!key)
          say("Piano", [
            "A brass lock holds/the lid shut. Mara/is tapping a tune/on her knee.",
          ]);
        else if (duet)
          say("Piano", [
            "A second pair of/hands plays along./The stool is empty.",
          ]);
        else
          say(
            "Piano",
            [
              "Watch five keys./Play them back with/left and right plus/A. B to leave.",
            ],
            () => {
              mode = "listen";
              beat = 0;
              played = [];
              cursor = 0;
              message = "";
            },
          );
      } else if (floor === 3) {
        if (spot === 1) talkLen();
        else if (spot === 0)
          say("Suitcase", [
            "Railway uniform./A folded newspaper./FLOOD TAKES STATION./ONE STILL MISSING.",
          ]);
        else if (key)
          say("Under bed", ["Dust. A few coins./Your pet sneezes."]);
        else {
          key = true;
          api.beep(880, 90);
          say("Under bed", [
            "Your pet wriggles/under the bed and/returns with a tiny/brass piano key.",
          ]);
        }
      } else {
        if (spot === 2) train();
        else if (spot === 0)
          say("Timetable", [
            "One departure./No destination./In chalk below it:/NO RETURN.",
          ]);
        else if (invited)
          say("June", [
            "She came! Please/give the signal at/the train before/the tide comes in.",
          ]);
        else {
          june = true;
          say("June", [
            "I kept pulling the/bell cord. You are/the first one to/come down.",
            "Is my sister here?/She said she would/meet me. She never/misses a concert.",
            "If she has forgotten/our song just play/it back. Tell Mara/I kept her seat.",
          ]);
        }
      }
    }
    function update(api: CartAPI) {
      t++;
      const { up, down, left, right, a, b } = api.input;
      const move = Number(right.pressed) - Number(left.pressed),
        vertical = Number(up.pressed) - Number(down.pressed);
      switch (mode) {
        case "title":
          if (a.pressed) {
            api.play([
              [988, 100],
              [494, 120],
              [784, 260],
            ]);
            say("First shift", [
              "Midnight. Your job/is to mind the desk/at the Tide Hotel/until dawn.",
              "A bell rings twice./Your pet growls at/the floor.",
              "Up down: floors./Left right: look./A: inspect or talk./B: notebook.",
            ]);
          }
          break;
        case "walk":
          if (b.pressed) {
            mode = "notes";
            break;
          }
          if (a.pressed) {
            inspect(api);
            break;
          }
          if (vertical) {
            if (floor === 1 && vertical < 0 && !open)
              return say("Lift", [
                "The lift refuses/to go down. Try the/clock on the right.",
              ]);
            floor = Math.max(open ? 0 : 1, Math.min(3, floor + vertical));
            spot = 1;
          } else if (move) spot = (spot + move + 3) % 3;
          if (move || vertical) api.beep(vertical ? 260 : 360, 28);
          break;
        case "notes":
          if (a.pressed || b.pressed) walk();
          break;
        case "story":
          if (a.pressed) {
            pages.shift();
            if (!pages.length) after();
          }
          break;
        case "choice":
          if (b.pressed) walk();
          else if (a.pressed) choices[selection]![1]();
          else
            selection =
              (selection + move - vertical + choices.length) % choices.length;
          break;
        case "clock":
          if (b.pressed) {
            walk();
            break;
          }
          cursor = (cursor + move + 4) % 4;
          if (vertical) {
            clock[cursor] = (clock[cursor]! + vertical + 10) % 10;
            api.beep(280 + clock[cursor]! * 28, 36);
            message = "";
          }
          if (a.pressed) {
            if (clock.join("") === "0205") {
              open = true;
              api.vibrate(140);
              api.play([
                [392, 140],
                [294, 180],
                [196, 230],
              ]);
              say(
                "Lift",
                [
                  "The hands spin./The lift sinks past/the lobby. Water/seeps through.",
                  "A train waits where/the basement should/be. One small face/at the window.",
                ],
                () => {
                  floor = 0;
                  spot = 1;
                  walk();
                },
              );
            } else {
              message = "Still locked";
              api.beep(110, 165);
            }
          }
          break;
        case "listen":
          if (b.pressed) {
            walk();
            break;
          }
          if (beat % 18 === 0)
            api.beep(pitches[tune[Math.floor(beat / 18)]!]!, 240);
          if (++beat === tune.length * 18) {
            mode = "play";
            message = "";
            cursor = 0;
          }
          break;
        case "play":
          if (b.pressed) {
            walk();
            break;
          }
          cursor = (cursor + move + 4) % 4;
          if (a.pressed) {
            api.beep(pitches[cursor]!, 180);
            if (tune[played.length] !== cursor) {
              played = [];
              mode = "listen";
              beat = 0;
              message = "Listen again";
            } else if (played.push(cursor) === tune.length) {
              duet = true;
              say("Mara", [
                "That was my part./But who played the/first five notes?",
                "The stool sinks an/inch. A wet daisy/falls between the/keys.",
              ]);
            }
          }
          break;
        case "end":
          if (a.pressed) api.gameOver(score);
          break;
      }
    }
    function draw(g: GfxAPI) {
      if (mode === "title" || mode === "end") {
        exterior(g, t, mode === "end");
        if (mode === "title") {
          g.rect(88, 74, 40, 13, 1, true);
          g.text("A Play", 90, 77, 0);
        } else {
          g.rect(0, 61, 128, 67, 1, true);
          centre(
            g,
            "Ending " +
              (ending === "Duet" ? 3 : ending === "Next stop" ? 2 : 1) +
              "/3",
            66,
          );
          centre(g, ending, 82, 0, 2);
          centre(g, "A  End shift", 110);
        }
        return;
      }
      if (mode === "notes") {
        g.clear(1);
        centre(g, "Casebook", 4, 0, 2);
        g.line(4, 22, 123, 22, 0);
        const notes = [
          book ? "Due at 01:45" : "Check register",
          len ? "20 minutes late" : "Ask the guard",
          key ? "Piano key found" : "Find piano key",
          duet ? "Song complete" : "Learn the duet",
          mara ? "Mara is her sister" : "Ask about June",
          photo ? "June wore a daisy" : "See photograph",
        ];
        notes.forEach((s, i) => g.text(s, 6, 28 + 11 * i, 0));
        g.rect(0, 95, 128, 14, 0, true);
        centre(
          g,
          !open
            ? "Set lift clock"
            : !june
              ? "Speak to June"
              : invited
                ? "Signal the train"
                : duet && mara
                  ? "Invite Mara"
                  : "Mara may help",
          98,
          1,
        );
        centre(g, "B Back", 115);
        return;
      }
      if (mode === "clock") {
        g.clear(1);
        centre(g, "Lift", 6, 0, 2);
        centre(g, "Actual arrival", 27);
        clock.forEach((v, i) => {
          const x = 12 + i * 25 + (i > 1 ? 6 : 0);
          g.rect(x, 51, 22, 26, 0, i === cursor);
          g.text(String(v), x + 6, 57, i === cursor ? 1 : 0, 2);
          if (cursor === i)
            for (let k = 0; k < 5; k++)
              for (let d of [-1, 1])
                g.line(
                  x + 10 - k,
                  64 + d * (21 - k),
                  x + 10 + k,
                  64 + d * (21 - k),
                  0,
                );
        });
        g.text(":", 58, 57, 0, 2);
        centre(g, message || "Up/down change", 94);
        centre(g, "A Set   B Back", 115);
        return;
      }
      if (mode === "play" || mode === "listen") {
        g.clear(1);
        centre(g, mode === "play" ? "Your turn" : "Listen", 6, 0, 2);
        const active =
          mode === "play"
            ? cursor
            : beat > 0 && (beat - 1) % 18 < 12
              ? tune[Math.floor((beat - 1) / 18)]
              : -1;
        for (let i = 0; i < 4; i++) {
          const x = 14 + 25 * i;
          g.rect(x, 31, 23, 53, 0, true);
          if (i === active) {
            g.rect(x + 2, 33, 19, 49, 1, true);
            g.circle(x + 11, 58, 4, 0, true);
          }
          if (i) g.rect(x - 5, 30, 9, 23, 1, true);
          g.text(String(i + 1), x + 9, 70, i === active ? 0 : 1);
        }
        for (let j = 0; j < tune.length; j++)
          g.circle(38 + j * 13, 94, 3, 0, j < played.length);
        centre(
          g,
          mode === "play" ? "< > A Play  B Exit" : message || "Watch the keys",
          111,
        );
        return;
      }
      scene(g, floor, t, invited, mode !== "walk");
      g.rect(0, 0, 128, 13, 1, true);
      if (mode === "walk") {
        centre(g, rooms[floor]! + " " + floor + "/3", 3);
        if (floor < 3) g.text("+", 115, 3, 0);
        if (floor > 1 || open) g.text("-", 6, 3, 0);
        const x = [20, 63, 106][spot]!,
          y = 16 + Math.round(Math.sin(t / 5) * 2);
        g.rect(x - 6, y - 1, 13, 9, 1, true);
        for (let j = 0; j < 6; j++)
          g.line(x - j, y + 6 - j, x + j, y + 6 - j, 0);
        g.rect(0, 97, 128, 16, 0, true);
        centre(g, "< " + objects[floor]![spot] + " >", 101, 1);
        centre(g, "A Check    B Notes", 117);
        return;
      }
      centre(g, rooms[floor]!, 3);
      g.rect(0, 72, 128, 56, 0, true);
      g.rect(0, 59, 128, 13, 1, true);
      g.line(0, 59, 127, 59, 0);
      g.text(speaker, 4, 62, 0);
      if (mode === "choice") {
        g.text("B Back", 89, 62, 0);
        choices.forEach(([s], i) => {
          const y = 75 + i * 17;
          if (i === selection) g.rect(2, y - 2, 124, 14, 1, true);
          g.text(
            (i === selection ? "> " : "  ") + s,
            5,
            y + 1,
            i === selection ? 0 : 1,
          );
        });
      } else {
        g.text(pages.length > 1 ? "A Next" : "A OK", 89, 62, 0);
        pages[0]!.split("/").forEach((line, i) => g.text(line, 4, 76 + i * 12));
      }
    }
    return {
      menuPages: [
        {
          label: "How to",
          draw(g) {
            centre(g, "Hotel", 6, 1, 2);
            [
              "Up/down floors",
              "Left/right look",
              "A inspect or talk",
              "B notes or back",
              "Find the source of",
              "the bell below.",
            ].forEach((s, i) => g.text(s, 6, 30 + i * 13));
          },
        },
        {
          label: "Map",
          draw(g) {
            centre(g, "Floors", 6, 1, 2);
            [
              "3 Room 6 - Len",
              "2 Lounge - Mara",
              "1 Lobby - desk",
              "0 Platform",
              "Try the lift clock",
              "to reach floor 0.",
            ].forEach((s, i) => g.text(s, 4, 30 + i * 13));
          },
        },
      ],
      init(api) {
        api.setScore(0);
      },
      update(api) {
        if (mode === "end") return update(api);
        update(api);
        if (!ending)
          score =
            [
              bell,
              book,
              len,
              photo,
              mara,
              key,
              duet,
              open,
              june,
              invited,
            ].filter(Boolean).length * 50;
        api.setScore(score);
      },
      draw,
    };
  },
};
export default cart;
