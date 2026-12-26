import type { Cart, CartAPI, GfxAPI } from "../types";

// The three-visit story from PLAN.md plus a callback: one page per UTC day.
type Who = "pet" | "you" | "ferry" | null;
type Panel = { who: Who; lines: string[] };
type Story = { picks: number[]; caller: string | null };
type Page = {
  title: string;
  panels(s: Story): Panel[];
  choices(s: Story): [string, string];
  replies(s: Story, pick: number): Panel[];
};
const say = (who: Who, ...lines: string[]): Panel => ({ who, lines });

export const pages: Page[] = [
  {
    title: "THE BELL",
    panels: () => [
      say(
        null,
        "A WET BRASS BELL",
        "ROLLS OUT OF THE",
        "BLANKET YOUR PET",
        "SLEEPS IN.",
      ),
      say("pet", "IT RANG WHEN I DUG", "IT UP. BUT LOOK.", "NO CLAPPER."),
    ],
    choices: () => ["RING IT", "KEEP QUIET"],
    replies: (_, pick) =>
      pick
        ? [say("pet", "I WILL KEEP IT", "SAFE. AND I WILL", "LISTEN TONIGHT.")]
        : [
            say(
              "pet",
              "IT RANG! WITH NO",
              "CLAPPER AT ALL.",
              "...DID SOMETHING",
              "ANSWER?",
            ),
          ],
  },
  {
    title: "BEFORE DAWN",
    panels: ({ picks }) => [
      picks[0]
        ? say(
            "pet",
            "I LISTENED ALL",
            "NIGHT. IT HUMS",
            "WHEN THE TIDE",
            "GOES OUT.",
          )
        : say(
            "pet",
            "WAKE UP! WAKE UP!",
            "SOMETHING RANG",
            "BACK IN THE NIGHT.",
          ),
      picks[0]
        ? say(null, "UNDER THE PIER", "BOARDS YOU FIND A", "RUSTY CHAIN.")
        : say(
            null,
            "WET FOOTPRINTS LEAD",
            "FROM THE DOOR DOWN",
            "TO THE PIER.",
          ),
      say(null, "IT ENDS AT A GATE.", "LOCKED. A ROUND", "SEAL IN THE MIDDLE."),
    ],
    choices: () => ["KNOCK", "WAIT"],
    replies: (_, pick) => [
      pick
        ? say("pet", "THE FOG IS LIFTING.", "I SEE A LANTERN", "ON THE WATER.")
        : say(
            "pet",
            "KNOCK KNOCK!",
            "...A LANTERN IS",
            "COMING OVER THE",
            "WATER.",
          ),
    ],
  },
  {
    title: "THE FERRY",
    panels: ({ caller }) => [
      say(null, "A FERRY BUMPS THE", "GATE. AN OLD MAN", "LIFTS HIS LANTERN."),
      // Bell Tide's ending records who called the ferry from the tide rooms.
      ...(caller
        ? [
            say(
              "ferry",
              "YOU TWO AGAIN.",
              caller === "pet" ? "THE LITTLE ONE" : "YOU",
              "CALLED ME FROM THE",
              "TIDE ROOMS ONCE.",
            ),
          ]
        : []),
      say("ferry", "SO. WHICH OF YOU", "CALLED ME?"),
    ],
    choices: () => ["I DID", "LET PET SPEAK"],
    replies: (_, pick) =>
      pick
        ? [
            say("pet", "IT WAS ME! I DUG", "UP THE BELL."),
            say(
              "ferry",
              "THEN THE LITTLE ONE",
              "OWES ME A FAVOUR.",
              "I WILL REMEMBER.",
            ),
          ]
        : [
            say("you", "I RANG FOR YOU."),
            say("ferry", "THEN YOU OWE ME", "A FAVOUR.", "I WILL REMEMBER."),
          ],
  },
  {
    title: "A FAVOUR",
    panels: ({ picks }) => [
      say(null, "THE FERRY IS BACK.", "ITS BELL ROPE HAS", "SNAPPED."),
      say(
        "ferry",
        "SOMEONE MUST RING",
        "MY BELL ACROSS",
        "THE BAY.",
        picks[2] ? "LITTLE ONE. YOU." : "YOU. AS PROMISED.",
      ),
      picks[0]
        ? say("pet", "I KNOW ITS HUM.", "I CAN FIND THE WAY", "IN THE FOG.")
        : say("pet", "IT RINGS WITHOUT", "A CLAPPER. I KNOW", "THE RHYTHM!"),
    ],
    choices: ({ picks }) => [
      picks[2] ? "LET PET GO" : "GO ALONE",
      "GO TOGETHER",
    ],
    replies: ({ picks }, pick) => [
      pick
        ? say("pet", "TOGETHER THEN.", "YOU ROW. I RING.")
        : picks[2]
          ? say("pet", "WAIT FOR ME ON", "THE PIER. I WILL", "BE BACK BY DARK.")
          : say("pet", "I WILL KEEP THE", "LAMP LIT UNTIL", "YOU COME HOME."),
      say(null, "THE FERRY SLIPS", "INTO THE FOG.", "", "TO BE CONTINUED..."),
    ],
  },
];

type Save = { picks: number[]; day: number };
export function parse(raw: string | null | undefined): Save {
  try {
    const save = JSON.parse(raw ?? "");
    if (
      Array.isArray(save.picks) &&
      save.picks.length <= pages.length &&
      save.picks.every((p: unknown) => p === 0 || p === 1) &&
      Number.isInteger(save.day)
    )
      return { picks: save.picks, day: save.day };
  } catch {}
  return { picks: [], day: -1 };
}

function ferryman(g: GfxAPI, x: number, y: number) {
  // Coat widening to the shoulders, a light beard over it, then the hat and lantern.
  for (let j = 0; j < 13; j++)
    g.line(x + 13 - (j >> 1), y + 26 + j, x + 27 + (j >> 1), y + 26 + j);
  g.circle(x + 20, y + 17, 7, 0, true);
  g.circle(x + 20, y + 17, 7);
  g.rect(x + 15, y + 23, 11, 7, 0, true);
  g.line(x + 15, y + 23, x + 20, y + 32, 0);
  g.line(x + 25, y + 23, x + 20, y + 32, 0);
  g.line(x + 16, y + 30, x + 20, y + 32, 0);
  g.line(x + 24, y + 30, x + 20, y + 32, 0);
  g.rect(x + 17, y + 16, 2, 2, 1, true);
  g.rect(x + 22, y + 16, 2, 2, 1, true);
  g.rect(x + 4, y + 8, 32, 3, 1, true);
  g.rect(x + 11, y, 18, 9, 1, true);
  g.line(x + 35, y + 20, x + 35, y + 24);
  g.rect(x + 33, y + 24, 5, 7, 1, true);
  g.pset(x + 35, y + 27, 0);
}
function bell(g: GfxAPI, x: number, y: number) {
  g.circle(x + 20, y + 13, 3);
  g.circle(x + 20, y + 25, 11, 1, true);
  g.rect(x + 9, y + 25, 23, 9, 1, true);
  g.rect(x + 6, y + 33, 29, 3, 1, true);
  g.circle(x + 16, y + 21, 2, 0, true);
}

const cart: Cart = {
  meta: { id: "pierbell", title: "Pier Bell", author: "ai-raw", version: 1 },
  create() {
    let save: Save = { picks: [], day: -1 },
      today = 0,
      caller: string | null = null,
      panels: Panel[] = [],
      at = 0,
      choosing = false,
      saveFailed = false,
      cursor = 0,
      tick = 0;
    const story = (): Story => ({ picks: save.picks, caller });
    function open() {
      const page = pages[save.picks.length];
      panels = page && save.day !== today ? page.panels(story()) : [];
      at = 0;
      choosing = false;
    }
    function confirm(api: CartAPI) {
      const page = pages[save.picks.length]!;
      const pick = cursor;
      // Save the confirmed choice before revealing what happens next.
      const next = { picks: [...save.picks, pick], day: api.utcDay ?? 0 };
      saveFailed = !api.save?.(JSON.stringify(next));
      if (saveFailed) return;
      save = next;
      today = next.day;
      panels = page.replies(story(), pick);
      at = 0;
      choosing = false;
      api.play([
        [784, 90],
        { frequency: 1175, duration: 350, decay: 340, vibrato: 5, volume: 2 },
      ]);
    }
    return {
      animatedTitle: true,
      menuPages: [
        {
          label: "HOW TO",
          draw(g) {
            g.text("Z NEXT", 4, 4, 1, 2);
            g.text("UP/DOWN PICK", 4, 26);
            g.text("Z TO CONFIRM", 4, 38);
            g.text("ONE PAGE EACH DAY.", 4, 58);
            g.text("MISSED DAYS WAIT", 4, 70);
            g.text("FOR YOU.", 4, 82);
            g.text("NEW PAGE AT", 4, 98);
            g.text("MIDNIGHT UTC.", 4, 107);
          },
        },
      ],
      init(api) {
        save = parse(api.load?.());
        today = api.utcDay ?? 0;
        caller = api.recall?.("ferry") ?? null;
        open();
      },
      update(api) {
        tick++;
        const { up, down, a } = api.input;
        if (!panels.length) {
          const day = api.utcDay ?? 0;
          if (day !== today) {
            today = day;
            open();
          }
          return;
        }
        if (choosing) {
          if (up.pressed || down.pressed) {
            cursor = 1 - cursor;
            api.beep(660, 30);
          }
          if (a.pressed) confirm(api);
          return;
        }
        if (!a.pressed) return;
        api.beep(520, 40);
        if (at < panels.length - 1) at++;
        else if (save.day !== today) {
          choosing = true;
          cursor = 0;
        } else panels = [];
      },
      draw(g) {
        const done = save.picks.length;
        if (!panels.length) {
          g.rect(0, 0, 128, 19, 1, true);
          g.text("PIER BELL", 11, 3, 0, 2);
          g.pet(44, 50, 3);
          for (let i = 0; i < 3; i++) {
            const t = (tick + i * 20) % 60;
            g.text("Z", 86 + i * 8 + (t >> 4), 50 - (t >> 2));
          }
          g.text("PAGE " + done + " OF " + pages.length, 4, 90);
          g.text(
            done < pages.length ? "COME BACK TOMORROW." : "MORE PAGES SOON.",
            4,
            104,
          );
          return;
        }
        const reading = save.day !== today;
        const page = reading ? done : done - 1;
        const panel = panels[at]!;
        g.rect(0, 0, 128, 19, 1, true);
        g.text(
          saveFailed
            ? "SAVE FAILED. Z RETRY"
            : page + 1 + "/" + pages.length + " " + pages[page]!.title,
          4,
          6,
          0,
        );
        if (panel.who === "pet") g.pet(4, 30, 3);
        else if (panel.who === "you") g.owner(4, 23, 3);
        else if (panel.who === "ferry") ferryman(g, 4, 23);
        else bell(g, 4, 23);
        g.text(
          panel.who === "pet"
            ? g.petKind
            : panel.who === "you"
              ? "YOU"
              : panel.who === "ferry"
                ? "FERRYMAN"
                : "",
          50,
          38,
          1,
          panel.who === "ferry" ? 1 : 2,
        );
        panel.lines.forEach((line, i) => g.text(line, 4, 66 + i * 10));
        g.line(0, 104, 127, 104);
        if (choosing) {
          pages[page]!.choices(story()).forEach((choice, i) =>
            g.text((cursor === i ? ">" : " ") + choice, 4, 108 + i * 10),
          );
        } else g.text("Z NEXT", 88, 114);
      },
    };
  },
};
export default cart;
