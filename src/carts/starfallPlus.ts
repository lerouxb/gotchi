import type { Cart, CartAPI, GfxAPI, Sound, Bit } from "../types";

// Fifteen bars in C major at 120 BPM, then loop the last six.
const notes = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
const melody = [
  "2.345.32",
  "1.3.2...",
  "0.234.53",
  "2..10...",
  "2.345.67",
  "6.5.3...",
  "432.1.23",
  "0...3...",
  "5.3.2.34",
  "5..673..",
  "4.345.32",
  "1..23.45",
  "67653543",
  "43231231",
  "0.2.3.5.",
];
const roots = [
  262, 196, 220, 175, 262, 196, 175, 262, 220, 196, 175, 196, 220, 196, 262,
];

function soundtrack() {
  let generation = -1,
    origin = 0,
    step = 0;
  return (api: CartAPI, tick: number, fever: boolean) => {
    const seq = api.sequencer;
    if (!seq || seq.time === null) return;
    const now = seq.time;
    // Re-anchor at the current simulation tick after pause, mute or a long stall.
    if (
      generation !== seq.generation ||
      Math.abs(now - origin - tick / 30) > 0.15
    ) {
      generation = seq.generation;
      origin = now - tick / 30;
      step = Math.ceil(tick / 7.5);
    }
    while (origin + step / 4 <= now + 0.075) {
      const measure = Math.floor(step / 8),
        bar = measure < 15 ? measure : 9 + ((measure - 15) % 6),
        beat = step % 8,
        time = Math.max(now, origin + step / 4);
      const note = melody[bar]![beat]!;
      if (note !== ".")
        seq.schedule(
          {
            frequency: notes[Number(note)]!,
            duration: beat % 2 ? 124 : 201,
            volume: 2,
            duty: 0.25,
            attack: 6,
            decay: 90,
          },
          time,
        );
      if (beat % 2 === 0)
        seq.schedule(
          {
            frequency: roots[bar]! * (beat % 4 ? 1.5 : 1),
            duration: 160,
            duty: 0.125,
            attack: 3,
            decay: 110,
            volume: 2,
          },
          time,
        );
      if (beat % 4 === 2 || (bar >= 10 && beat % 2))
        seq.schedule(
          {
            waveform: "noise",
            duration: beat % 2 ? 21 : 48,
            volume: 1,
            decay: 45,
          },
          time,
        );
      if (bar >= 10 && beat % 2)
        seq.schedule(
          { frequency: roots[bar]! * 3, duration: 82, volume: 1, decay: 72 },
          time,
        );
      if (fever && note !== ".")
        seq.schedule(
          {
            frequency: notes[Number(note)]! * 1.5,
            duty: 0.125,
            duration: 105,
            volume: 1,
            attack: 4,
            decay: 80,
          },
          time + 0.083,
        );
      step++;
    }
  };
}
function fx(api: CartAPI, ...sounds: Sound[]) {
  const seq = api.sequencer;
  if (!seq) {
    api.play(sounds);
    return;
  }
  if (seq.time === null) return;
  let when = seq.time;
  for (const sound of sounds) {
    seq.schedule(sound, when);
    when += sound.duration / 1000;
  }
}
function spark(g: GfxAPI, x: number, y: number, r: number, c: Bit = 0) {
  g.line(x - r, y, x + r, y, c);
  g.line(x, y - r, x, y + r, c);
}
function star(g: GfxAPI, x: number, y: number, t: number) {
  const width = [6, 5, 3, 4, 6, 6][Math.floor(t / 3) % 6]!;
  for (let i = -6; i <= 6; i++) {
    const w = Math.round(width * [1, 0.6, 0.35, 0.17, 0.1, 0, 0][Math.abs(i)]!);
    g.line(x - w, y + i, x + w, y + i, 0);
  }
  if (t % 18 < 7) spark(g, x, y, 1, 1);
}
function rock(g: GfxAPI, x: number, y: number, t: number) {
  const a = t * 0.14;
  g.circle(x, y, 6, 0, true);
  for (let i = 0; i < 3; i++) {
    const angle = a + i * 2.15;
    const u = Math.round(Math.cos(angle) * 3),
      v = Math.round(Math.sin(angle) * 3);
    g.circle(x + u, y + v, i === 0 ? 2 : 1, 1, true);
  }
  g.pset(x + Math.round(6 * Math.cos(a)), y + Math.round(6 * Math.sin(a)), 1);
}
function landscape(g: GfxAPI, t: number, shake: number) {
  g.clear(1);
  const moon = 108 - (Math.floor(t / 60) % 88);
  g.circle(moon, 34, 8, 0, true);
  g.circle(moon - 3, 31, 7, 1, true);
  for (let i = 0; i < 29; i++) {
    const x = (i * 83 + 11) % 127,
      y = 22 + ((i * 37 + i * i) % 72);
    if ((i * 11 + t) % 97 < 6) spark(g, x, y, 1);
    else if ((t + i * 7) % 51 > 9) g.pset(x, y, 0);
  }
  // A thin ridge and sparse sunlit needles leave clear space above the pet.
  for (let x = 0; x < 128; x++) {
    const u = x - shake;
    const crest = Math.floor(
      102 + 4 * Math.sin(u * 0.092) + 2 * Math.sin(u * 0.19),
    );
    g.pset(x, crest, 0);
    if (u % 4 === 0) g.pset(x, crest + 2, 0);
  }
  for (const [pos, h] of [
    [2, 25],
    [10, 16],
    [18, 10],
    [37, 13],
    [44, 9],
    [88, 12],
    [95, 16],
    [116, 19],
    [125, 27],
  ] as const) {
    const u = pos + shake;
    for (let j = 0; j < h; j++) {
      const w = Math.floor(j * 0.17 + (j % 5) * 0.49);
      const y = 111 - h + j;
      g.line(u - w - 1, y, u + w + 1, y, 1);
      g.pset(u - w, y, 0);
      if (j % 5 === 4) g.line(u - w, y, u - w + 2, y, 0);
      if (j % 5 !== 0) g.pset(u + w, y, 0);
    }
    g.line(u, 109, u, 112, 0);
  }
  const meteor = t % 253;
  if (meteor >= 120 && meteor < 137) {
    const u = 108 - (meteor - 120) * 5,
      v = 42 + (meteor - 120) * 2;
    g.line(u, v, u + 5, v - 2, 0);
    g.pset(u + 8, v - 3, 0);
  }
  g.line(0, 120, 127, 120, 0);
  for (let i = 0; i < 20; i++) g.pset((i * 41 + 128 + shake) % 128, 122, 0);
}

// A small jointed silhouette. Feet stay grounded through the walking cycle.
function companion(
  g: GfxAPI,
  x: number,
  dir: number,
  phase: number,
  t: number,
  jump: number,
  hurt: number,
  look: number,
  startled: boolean,
) {
  const cat = g.petKind === "CAT",
    dog = g.petKind === "DOG";
  const moving = dir !== 0;
  const stride = moving ? [0, 1, 2, 1, 0, -1, -2, -1][phase]! : 0;
  const bob = moving
    ? Math.abs(stride) === 2
      ? 2
      : 0
    : Math.floor(t / 26) % 2;
  const squash = jump >= 12 || hurt >= 22 ? 2 : 0;
  const lift = jump ? [0, 0, 1, 2, 4, 5, 6, 6, 5, 4, 2, 0, 0, 0][jump]! : 0;
  const y = 119 - lift - bob;
  const head = y - 12 + squash;
  const u = x + dir;
  const wag = Math.round(Math.sin(t * (dog ? 0.7 : 0.32)) * 2);
  // Dark halo keeps the ears and paws separate from the scenery.
  g.rect(x - 8, head - 1, 17, 13 - squash, 1, true);
  if (!cat && !dog) g.rect(u - 6, head - 5, 13, 6, 1, true);
  if (!dir || lift) g.line(x - 4, 119, x + 4, 119, 1);
  for (const side of [-1, 1]) {
    const foot = x + side * (moving ? 1 + Math.abs(stride) * 1.5 : 3);
    const ground = 119 - lift - (moving && side * stride > 0 ? 2 : 0);
    g.rect(foot - 1, ground - 2, 3, 3, 0, true);
    g.line(foot, ground - 1, x + side, y - 3, 0);
  }
  const back = dir || 1;
  if (cat || dog) {
    const end = x - back * (dog ? 8 : 10);
    g.line(x, y - 3, end, y - 3, 0);
    g.line(end, y - 3, end + back, y - 7 + wag, 0);
  } else g.circle(x - back * 6, y - 3, 2, 0, true);
  g.rect(x - 4, y - 5, 9, 4, 0, true);
  g.rect(u - 6, head + 1, 13, 6, 0, true);
  g.rect(u - 5, head, 11, 8, 0, true);
  for (const s of [-1, 1]) {
    const ear = u + s * 4;
    if (cat)
      for (let j = !moving && t % 79 < 5 && s === 1 ? 2 : 0; j < 4; j++)
        g.line(u + s * 6, head - 3 + j, u + s * (6 - j), head - 3 + j, 0);
    else if (dog) {
      g.rect(u + s * 6 - 1, head + 1 - bob, 3, 5, 0, true);
      g.line(u + s * 5, head + 2, u + s * 5, head + 5 - bob, 1);
    } else {
      const bend = dir * (2 + bob);
      for (let j = 0; j < 5; j++)
        g.rect(ear - 1 - Math.round((bend * j) / 5), head - j, 3, 2, 0, true);
    }
    const eye = u + s * 3 + look;
    if (hurt > 16) {
      g.line(eye - 1, head + 3, eye + 1, head + 5);
      g.line(eye - 1, head + 5, eye + 1, head + 3);
    } else if (jump) {
      g.pset(eye, head + 3);
      g.pset(eye - 1, head + 4);
      g.pset(eye + 1, head + 4);
    } else if (startled) g.circle(eye, head + 3, 1, 1, true);
    else if (t % 103 > 99) g.line(eye - 1, head + 4, eye + 1, head + 4);
    else g.rect(eye, head + 2, 1, 3, 1, true);
  }
  g.pset(u + look, head + 5);
  g.line(x - 3, y - 4, x + 3, y - 4);
  if (hurt > 12)
    for (const d of [-1, 1])
      spark(
        g,
        u + Math.round(6 * d * Math.cos(t * 0.32)),
        head - 5 + Math.round(d * Math.sin(t * 0.32) * 2),
        1,
      );
  if (hurt && hurt % 6 < 3) {
    for (const d of [-1, 1]) spark(g, x + d * 9, head + 4, 1);
  }
}

// Choreograph by the tick at which a drop first reaches the pet. Faster
// sections have a shorter flight without crowding the preceding section.
type Drop = { x: number; bad: boolean; born: number; arrival: number };
type Pattern = readonly number[];
const sweeps = [
  [-2, -1, 0, 1, 2],
  [1, 2, 3, 2, 1],
  [-1, 1, 2, 0, -1],
] as const;
const turns = [
  [0, 2, 1, -1, 0],
  [-1, -2, 0, 2, 1],
  [1, 3, 2, 1, 0],
] as const;
const rush = [
  [0, 1, 2, 1, 0],
  [0, -1, -2, -1, 0],
  [0, 1, 0, -1, 0],
] as const;
function phrase(
  events: Drop[],
  start: number,
  spacing: number,
  lanes: Pattern,
  hazards: Pattern,
  mirror = 1,
) {
  lanes.forEach((lane, i) => {
    const arrival = start + i * spacing;
    const born = arrival - 44 + Math.min(18, Math.floor(arrival / 50));
    const x = 64 + 16 * lane * mirror;
    events.push({ x, born, arrival, bad: false });
    // Signed offsets mark a rock on one side. A zero is a two-rock gate.
    const offset = hazards[i];
    if (offset === undefined) return;
    for (const delta of offset === 0 ? [-20, 20] : [offset * mirror]) {
      const rockX = x + delta;
      if (rockX >= 8 && rockX <= 120)
        events.push({ x: rockX, born, arrival, bad: true });
    }
  });
}
// Each overtime bar starts and ends at center. Even a reversed bar
// leaves enough time to let a gate pass before changing lanes.
export function overtime(start: number, rand: () => number) {
  const events: Drop[] = [];
  const lanes = rush[Math.floor(rand() * rush.length)]!;
  const side = rand() < 0.5 ? -1 : 1;
  phrase(
    events,
    start,
    12,
    lanes,
    rand() < 0.5 ? [0, -24, 24, 0, 0] : [24, 0, 0, -24, 0],
    side,
  );
  return events;
}
export function choreography(rand: () => number) {
  const events: Drop[] = [];
  // Alternate which side leads. Start each section on a different motif.
  const side = rand() < 0.5 ? -1 : 1;
  phrase(events, 44, 25, [0, 1, 2, 1, 0], [], side);
  const first = Math.floor(rand() * 3);
  for (let i = 0; i < 3; i++) {
    const sign = i === 1 ? -side : side;
    phrase(
      events,
      160 + 100 * i,
      20,
      sweeps[(first + i) % 3]!,
      [32, -32, 40, -24, 32],
      sign,
    );
    phrase(
      events,
      458 + 80 * i,
      16,
      turns[(first + 2 * i) % 3]!,
      [0, 24, -24, 0, -32],
      sign,
    );
  }
  const fast = Math.floor(rand() * 3);
  for (let i = 0; i < 2; i++)
    phrase(
      events,
      696 + i * 60,
      12,
      rush[(fast + i) % 3]!,
      [0, -24, 0, 24, 0],
      side,
    );
  phrase(events, 814, 10, [0, 1, 2, 1, 0, -1, -2, -1, 0], [], side);
  return events.sort((a, b) => a.born - b.born);
}
type Falling = Drop & { y: number; closest: number };
type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  kind: "stone" | "glint" | "dust";
};
type Catch = { x: number; y: number; age: number; points: number };

const cart: Cart = {
  meta: {
    id: "starfall-plus",
    title: "Starfall+",
    author: "ai-steered",
    version: 3,
  },
  create() {
    const music = soundtrack();
    let saveIndex = 1;
    let title = false,
      paused = false,
      selection = 0,
      frame = 0,
      musicOn = true,
      best = 0;
    let remaining = 900,
      earned = 0,
      caught = 0,
      skim = false,
      flash = 0,
      bonus = 0;
    let tick = 0,
      x = 64,
      dir = 0,
      phase = 0,
      score = 0,
      lives = 3,
      hurt = 0,
      jump = 0,
      startled = 0,
      skid = 0,
      bump = 0,
      outro = 0;
    let schedule: Drop[] = [],
      next = 0,
      streak = 0,
      peak = 0,
      dodges = 0,
      badge = "",
      badgeTime = 0;
    const multiplier = () => Math.min(4, 1 + Math.floor(streak / 5));
    const trail: number[] = [];
    let drops: Falling[] = [],
      particles: Particle[] = [],
      catches: Catch[] = [];
    function burst(
      u: number,
      v: number,
      kind: Particle["kind"],
      count: number,
    ) {
      for (let i = 0; i < count; i++) {
        const a = ((i + 0.5) * Math.PI) / count;
        const speed = 1.1 + ((tick + i * 13) % 7) * 0.28;
        particles.push({
          x: u,
          y: v,
          vx: Math.cos(a) * speed,
          vy: -Math.sin(a) * speed - 0.6,
          life: (kind === "stone" ? 23 : 11) + (i % 6),
          kind,
        });
      }
    }
    function animate() {
      if (badgeTime) badgeTime--;
      if (hurt) hurt--;
      if (jump) jump--;
      if (startled) startled--;
      skid -= Math.sign(skid);
      if (bump) bump--;
      catches = catches.filter((c) => {
        if (++c.age === 14) bump = 6;
        return c.age < 14;
      });
      particles = particles.filter((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.32;
        if (p.y > 118) {
          p.y = 118;
          p.vy = -Math.abs(p.vy) * 0.52;
          p.vx *= 0.8;
        }
        return --p.life > 0;
      });
    }
    function announce(label: string) {
      badge = label;
      badgeTime = 17;
    }
    function breakChain(api: CartAPI, damage: boolean) {
      if (streak >= 5) {
        announce("BREAK");
        if (!damage)
          fx(api, {
            frequency: 740,
            endFrequency: 330,
            volume: 2,
            duration: 116,
            decay: 90,
          });
      }
      streak = 0;
      skim = false;
      trail.length = 0;
    }
    function catchStar(api: CartAPI, item: Falling) {
      caught++;
      streak++;
      if (streak % 5 === 0) {
        bonus = skim ? 2 : 1;
        earned += bonus;
        remaining += bonus * 30;
        flash = 21;
        skim = false;
      }
      peak = Math.max(peak, streak);
      const points = multiplier();
      const milestone = streak <= 15 && streak % 5 === 0;
      if (milestone) announce(streak === 15 ? "FEVER!" : "X" + points);
      score += points;
      api.setScore(score);
      jump = 13;
      catches.push({ x: item.x, y: item.y, age: 0, points });
      burst(item.x, item.y, "glint", 6 + points * 2);
      const pitch = notes[points + ((streak - 1) % 5)]!;
      fx(
        api,
        {
          frequency: pitch,
          endFrequency: pitch * 1.03,
          duration: 44,
          volume: 3,
          duty: 0.25,
          decay: 20,
        },
        { frequency: pitch * 2, duration: 116, volume: 3, decay: 100 },
        ...(milestone
          ? [
              {
                frequency: points === 4 ? 2637 : 2093,
                duration: 126,
                decay: 110,
                volume: 3 as const,
              },
            ]
          : []),
      );
      api.vibrate(milestone ? 30 : 12);
    }
    function smash(api: CartAPI, item: Falling) {
      burst(item.x, item.y, "stone", 10);
      if (hurt) return;
      breakChain(api, true);
      lives--;
      hurt = 24;
      jump = 0;
      fx(
        api,
        { waveform: "noise", duration: 58, decay: 44, volume: 3 },
        {
          frequency: 820,
          endFrequency: 155,
          duration: 168,
          volume: 4,
          decay: 120,
        },
      );
      api.vibrate([55, 38, 45]);
    }
    function hud(g: GfxAPI) {
      g.rect(0, 0, 128, 19, 1, true);
      g.line(0, 18, 127, 18, 0);
      const points = String(score).padStart(2, "0");
      const nudge = bump ? [0, 0, 1, 1, 2, 2, 1][bump]! : 0;
      if (points.length > 3) g.text(points, 2, 6 - nudge, 0);
      else g.text(points, 2, 3 - nudge, 0, 2);
      if (nudge && points.length <= 3) g.text(points, 3, 3 - nudge, 0, 2);
      for (let i = 0; i < 3; i++) {
        const u = 44 + 11 * i;
        if (i < lives) {
          for (let j = 0; j < 4; j++)
            g.line(u - 4 + j, 9 + j, u + 4 - j, 9 + j, 0);
          g.rect(u - 4, 6, 9, 3, 0, true);
          g.rect(u - 3, 5, 3, 1, 0, true);
          g.rect(u + 1, 5, 3, 1, 0, true);
          g.pset(u, 6);
        } else if (i === lives && hurt > 14) {
          const gap = Math.floor((24 - hurt) / 2);
          for (const d of [-1, 1])
            g.circle(u + d * (2 + gap), 8 + gap, 2, 0, true);
        } else g.circle(u, 9, 2, 0);
      }
      const fever = streak >= 15;
      if (fever) g.rect(76, 0, 22, 18, 0, true);
      g.text("X" + multiplier(), 81, 1, fever ? 1 : 0);
      g.text(
        String(Math.min(streak, 999)).padStart(2, "0"),
        streak > 99 ? 78 : 81,
        10,
        fever ? 1 : 0,
      );
      if (badgeTime) {
        const w = badge.length * 6 + 5;
        g.rect(1, 20, w, 11, 0, true);
        g.text(badge, 4, 22, 1);
      }
      const left = Math.ceil(remaining / 30);
      const pulse = flash > 13 || (left <= 5 && remaining % 30 > 21);
      if (pulse) g.rect(100, 0, 28, 18, 0, true);
      g.text(String(left).padStart(2, "0"), 102, 2, pulse ? 1 : 0, 2);
      if (flash || skim) {
        g.rect(101, 20, 27, 11, 0, true);
        g.text(flash ? "+" + bonus + "S" : "2S!", 106, 22, 1);
      }
      g.rect(0, 124, Math.ceil((128 * remaining) / 900), 3, 0, true);
    }
    return {
      handlesGameButton: true,
      animatedTitle: true,
      menuPages: [
        {
          label: "HOW TO",
          draw(g) {
            g.text("<  MOVE  >", 5, 6, 1, 2);
            g.rect(3, 27, 23, 46, 1, true);
            star(g, 14, 38, 0);
            rock(g, 14, 62, 0);
            g.text("CATCH", 32, 31, 1, 2);
            g.text("DODGE", 32, 55, 1, 2);
            g.text("3 LIVES", 5, 80, 1, 2);
            g.text("5 IN A ROW +1 SEC", 5, 99);
          },
        },
        {
          label: "STREAK",
          draw(g) {
            [
              "5 CATCHES   X2",
              "10 CATCHES  X3",
              "15 FEVER    X4",
              "MISS OR HIT RESETS",
              "CLOSE DODGE +1",
              "EVERY 5 STARS +1S",
              "WITH A SKIM   +2S",
            ].forEach((line, i) => g.text(line, 5, 5 + 15 * i));
          },
        },
      ],
      init(api, showTitle = false) {
        title = showTitle;
        best = api.bestScore ?? 0;
        const saved = Number(api.load?.());
        // The sign stores the music preference alongside the run counter.
        const run = Number.isSafeInteger(saved) ? Math.abs(saved) : 0;
        musicOn = !(saved < 0);
        saveIndex = run + 1;
        for (let i = 0; i < run % 1024; i++) api.rand();
        schedule = choreography(api.rand);
        api.save?.(String(musicOn ? saveIndex : -saveIndex));
        api.setScore(0);
      },
      update(api) {
        frame++;
        const input = api.input;
        if (!outro && input.gameMenu?.pressed) {
          paused = !paused;
          selection = 0;
          api.sequencer?.stop();
          return;
        }
        if (paused) {
          if (input.b.pressed) paused = false;
          if (input.down.pressed) selection = (selection + 1) % 3;
          if (input.up.pressed) selection = (selection + 2) % 3;
          if (input.a.pressed) {
            if (selection === 1) {
              musicOn = !musicOn;
              api.save?.(String(musicOn ? saveIndex : -saveIndex));
              api.beep(musicOn ? 1047 : 523, 60);
            } else {
              paused = false;
              if (selection === 2) api.openGameMenu();
            }
          }
          return;
        }
        if (title) {
          if (input.a.pressed) title = false;
          return;
        }
        animate();
        if (outro) {
          if (!--outro) api.gameOver(score);
          return;
        }
        if (flash) flash--;
        if (musicOn) music(api, tick, streak >= 15);
        // Keep only unspawned drops and the next two seconds of play.
        if (tick >= 870 && (tick - 870) % 60 === 0) {
          schedule = schedule.slice(next).concat(overtime(tick + 36, api.rand));
          next = 0;
        }
        if (tick === 900) announce("OVERTIME");

        if (streak >= 10) {
          trail.unshift(x);
          if (trail.length > 6) trail.pop();
        }
        const { left, right } = api.input;
        const before = x;
        const move =
          Number(right.held || right.pressed) -
          Number(left.held || left.pressed);
        x = Math.min(120, Math.max(7, x + move * 4));
        const now = Math.sign(x - before);
        if (dir && now !== dir) {
          burst(x, 118, "dust", 4);
          skid = dir * 2;
        }
        dir = now;
        if (dir) {
          phase = (phase + 1) % 8;
          if (phase % 4 === 0)
            particles.push({
              x: x - 6 * dir,
              y: 118,
              vx: -dir,
              vy: -1.5,
              life: 6,
              kind: "dust",
            });
        }
        while (schedule[next]?.born === tick) {
          drops.push({ ...schedule[next++]!, y: 24, closest: Infinity });
        }
        for (const item of drops) {
          item.y =
            103 + (79 * (tick - item.arrival)) / (item.arrival - item.born);
          if (item.y >= 103 && item.y <= 116)
            item.closest = Math.min(item.closest, Math.abs(item.x - x));
          if (item.y >= 103 && item.y <= 116 && Math.abs(item.x - x) <= 11) {
            if (item.bad) smash(api, item);
            else catchStar(api, item);
            item.y = 140;
            if (!lives) break;
          } else if (item.y > 116) {
            burst(item.x, 117, item.bad ? "stone" : "glint", item.bad ? 7 : 4);
            if (!item.bad) breakChain(api, false);
            if (item.bad && item.closest <= 19 && !hurt) {
              dodges++;
              skim = true;
              api.setScore(++score);
              if (!badgeTime) announce("SKIM +1");
              startled = 8;
              fx(api, {
                frequency: 1420,
                endFrequency: 740,
                volume: 2,
                duration: 82,
                decay: 74,
                duty: 0.125,
              });
            } else if (item.bad)
              fx(api, {
                waveform: "noise",
                duration: 82,
                decay: 78,
                volume: 1,
              });
            item.y = 140;
          }
        }
        drops = drops.filter((item) => item.y <= 116);
        tick++;
        if (--remaining === 0 || !lives) {
          // Freeze the result while the last impact or catch resolves.
          outro = 20;
          dir = 0;
          if (lives)
            fx(
              api,
              ...[784, 1047, 1319, 1568].map((frequency) => ({
                frequency,
                duration: 132,
                volume: 3 as const,
                decay: 85,
              })),
            );
        }
      },
      drawResult(g, age) {
        const record = score > best;
        landscape(g, age, 0);
        g.rect(0, 53, 128, 58, 1, true);
        g.rect(0, 0, 128, 22, 0, true);
        const heading = record ? "NEW RECORD" : lives ? "TIME UP" : "CRASH!";
        g.text(heading, 65 - heading.length * 6, 4, 1, 2);
        const tally = Math.floor(
          score * (1 - (1 - Math.min(1, age / 36)) ** 3),
        );
        const bounce = record ? Math.round(6 * Math.abs(Math.sin(age / 7))) : 0;
        g.pet(8, 33 - bounce, 2, 0);
        if (record) {
          star(g, 43, 33, age);
          spark(g, 5, 26, age % 10 < 5 ? 2 : 1);
        } else if (!lives) rock(g, 41, 33, age);
        const points = String(tally).padStart(2, "0");
        g.rect(52, 23, 76, 30, 1, true);
        g.text(points, 122 - points.length * 12, 25, 0, 2);
        const high = "BEST " + Math.max(best, score);
        g.text(high, 121 - high.length * 6, 44, 0);
        g.rect(4, 54, 120, 54, 1, true);
        g.rect(4, 54, 120, 54, 0);
        ["STARS", "CHAIN BONUS", "SKIMS", "TOP STREAK", "TIME WON"].forEach(
          (label, i) => {
            const value = String(
              [
                caught,
                score - caught - dodges,
                dodges,
                peak,
                "+" + earned + "S",
              ][i],
            );
            g.text(label, 9, 58 + i * 10, 0);
            g.text(value, 119 - value.length * 6, 58 + i * 10, 0);
          },
        );
        g.rect(0, 111, 128, 17, 0, true);
        g.text("Z RETRY   X LIBRARY", 8, 116, 1);
      },
      draw(g) {
        if (paused) {
          landscape(g, frame, 0);
          g.text("PAUSED", 6, 4, 0, 2);
          g.pet(93, 3, 2, 0);
          g.rect(3, 24, 122, 50, 0, true);
          [
            "SCORE " + score,
            "BEST " + best,
            "CHAIN " + streak,
            "PEAK " + peak,
            "STARS " + caught,
            "SKIMS " + dodges,
          ].forEach((line, i) => {
            g.text(line, 7 + 60 * (i % 2), 29 + 11 * Math.floor(i / 2), 1);
          });
          g.text("TIME WON +" + earned + "S", 7, 62, 1);
          [
            title ? "BACK" : "RESUME",
            "MUSIC " + (musicOn ? "ON" : "OFF"),
            "RESTART / HELP",
          ].forEach((label, i) => {
            const y = 78 + 16 * i;
            const on = selection === i;
            g.rect(9, y, 110, 15, on ? 0 : 1, true);

            if (on) spark(g, 18, y + 7, frame % 24 < 12 ? 3 : 2, 1);
            g.text(label, 29, y + 4, on ? 1 : 0);
          });
          return;
        }
        const shake = hurt > 18 ? [0, 1, -1, 2, -2, 1, 0][24 - hurt]! : 0;
        const t = tick + (outro ? 20 - outro : 0);
        landscape(g, title ? frame : t, shake);
        if (title) {
          g.rect(0, 0, 128, 21, 1, true);
          g.text("STARFALL+", 11, 4, 0, 2);
          const jump = Math.round(5 * Math.max(0, Math.sin(frame / 7)));
          g.pet(45, 46 - jump, 3, 0);
          const high = "BEST " + best;
          g.rect(35, 24, 58, 12, 1, true);
          g.text(high, 65 - high.length * 3, 26, 0);
          for (const [u, v] of [
            [22, 38],
            [108, 62],
            [31, 65],
          ] as const)
            star(
              g,
              u,
              v + Math.round(4 * Math.sin((frame + u) / 11)),
              frame + u,
            );
          g.rect(0, 76, 128, 29, 1, true);
          star(g, 15, 83, frame);
          rock(g, 76, 83, frame);
          g.text("CATCH", 26, 80, 0);
          g.text("DODGE", 87, 80, 0);
          g.text("5 IN A ROW +1 SEC", 14, 94, 0);
          g.rect(12, 104, 104, 21, 0, true);
          g.text("Z START", 23, 108, 1, 2);
          return;
        }
        for (const p of particles) {
          if (p.kind === "glint") {
            const size = p.life > 4 ? 1 + Number(p.life % 4 === 0) : 0;
            g.circle(p.x, p.y, size + 1, 1, true);
            spark(g, p.x, p.y, size);
          } else if (p.kind === "stone" && p.life > 5) {
            g.rect(p.x - 1, p.y - 1, 4, 4, 1, true);
            g.rect(p.x, p.y, 2, 2, 0, true);
          } else g.pset(p.x, p.y, 0);
        }
        if (streak >= 15) {
          // Thin upward streaks at the edges frame fever without adding
          // falling silhouettes in the catch lanes.
          for (const edge of [1, 126]) {
            for (let i = 0; i < 5; i++) {
              const y = 116 - ((t * 2 + i * 19) % 95);
              g.line(edge, y, edge, y + 3 + (i % 3), 0);
            }
          }
          for (const i of [5, 2]) {
            const u = trail[i];
            if (u === undefined || Math.abs(x - u) < 10) continue;
            g.pet(u - 6, 108, 1, 0);
            for (let j = 0; j < 9; j++)
              for (let k = 0; k < 13; k++)
                if ((j + k) % (i === 5 ? 3 : 2)) g.pset(u - 6 + k, 108 + j, 1);
          }
        }
        for (const item of drops) {
          const age = t - item.born;
          const near = !item.bad && item.y > 93 && Math.abs(item.x - x) < 12;
          const u =
            item.x + shake + (near ? Math.round((x - item.x) * 0.24) : 0);
          const v = Math.round(item.y) - Math.max(0, 8 - age * 2);
          g.circle(u, v, 8, 1, true);
          if (item.bad) {
            const width = Math.floor(v / 18);
            g.line(u - width, 120, u + width, 120, 1);
            g.pset(u - width - 1, 119, 0);
            g.pset(u + width + 1, 119, 0);
            rock(g, u, v, age);
          } else {
            for (let j = 1; j <= (streak >= 10 ? 5 : 3); j++)
              g.pset(u + (j % 2 ? 1 : -1), v - 5 - j * 3, 0);
            star(g, u, v, age);
          }
        }
        if (streak >= 5) {
          for (let i = 0; i < trail.length; i++) {
            const u = trail[i]!;
            if (Math.abs(x - u) < 7) continue;
            g.pset(u, 116 - ((t + i * 3) % 9), 0);
          }
          for (const d of [-1, 1])
            spark(
              g,
              x + d * 10,
              108 + ((t + (d + 1) * 3) % 9),
              t % 6 < 3 ? 1 : 0,
            );
        }
        const target = drops.find((item) => !item.bad);
        const look = target ? Math.sign(target.x - x) : dir;
        companion(
          g,
          Math.max(7, Math.min(120, x + shake + skid)),
          dir,
          phase,
          t,
          outro && lives ? Math.max(0, outro - 7) : jump,
          hurt,
          look,
          startled > 0,
        );
        if (skid) {
          const u = x - 6 * Math.sign(skid);
          g.line(u, 116, u - 4 * skid, 116, 0);
          g.line(u, 118, u - 6 * skid, 118, 0);
        }
        if (hurt > 19) {
          const r = 6 + 2 * (24 - hurt);
          for (const d of [-1, 1]) {
            g.line(x + d * r, 110, x + d * (r + 4), 110, 0);
            g.line(x + d * r, 103, x + d * (r + 3), 100, 0);
          }
        }
        hud(g);
        for (const c of catches) {
          const a = c.age / 14;
          const u = c.x + (17 - c.x) * a,
            v = c.y + (10 - c.y) * a * a - 23 * Math.sin(a * Math.PI);
          if (c.age < 2) {
            g.circle(c.x, c.y, 8 - c.age, 0, true);
            spark(g, c.x, c.y, 5, 1);
          }
          const labelX = Math.max(1, Math.min(115, c.x + (c.x > 32 ? 3 : -14)));
          const labelY = 91 - Math.round(13 * (1 - (1 - a) ** 2));
          g.rect(labelX - 1, labelY - 1, 13, 9, 1, true);
          g.text("+" + c.points, labelX, labelY, 0);
          if (c.age >= 3) {
            g.circle(u, v, 3, 1, true);
            spark(g, u, v, 2);
          }
        }
      },
    };
  },
};
export default cart;
