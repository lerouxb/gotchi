import type { Cart, CartAPI, GfxAPI, Sound } from "../types";

type Point = { x: number; y: number };
type Enemy = Point & {
  lane: number;
  kind: number;
  age: number;
  hp: number;
  flash: number;
};
type Bullet = Point & { dx: number; dy: number };
type Blast = Point & { age: number };
const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v));
const sprites = [
  [
    "#....#....#",
    "##..###..##",
    ".#########.",
    ".##..#..##.",
    "..#######..",
    "...#...#...",
    "....#.#....",
  ],
  [
    "...#...#...",
    ".#..###..#.",
    "###..#..###",
    ".#########.",
    "..##...##..",
    "...#####...",
    ".....#.....",
    ".....#.....",
  ],
  [
    "..##...##...##..",
    ".##############.",
    "###..######..###",
    "##.###....###.##",
    "##.##..##..##.##",
    ".####.####.####.",
    "..###......###..",
    "..##.######.##..",
    "...#..####..#...",
    ".......##.......",
  ],
  [
    "......#......",
    ".....###.....",
    ".....#.#.....",
    "..#..#.#..#..",
    "..#.#####.#..",
    "..###...###..",
    ".####.#.####.",
    "#####...#####",
    "##.#######.##",
    "#..##...##..#",
    "...##...##...",
  ],
];
function ship(g: GfxAPI, index: number, x: number, y: number, scale = 1) {
  const rows = sprites[index]!;
  const u = Math.round(x) - Math.floor((rows[0]!.length * scale) / 2),
    v = Math.round(y) - Math.floor((rows.length * scale) / 2);
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++)
      if (row[i] === "#")
        g.rect(u + i * scale, v + j * scale, scale, scale, 0, true);
  });
}
function orbit(g: GfxAPI, t: number) {
  g.clear(1);
  for (let i = 0; i < 54; i++) {
    const x = (i * 79 + 19) % 128,
      y = (i * 53 + Math.floor(t / (1 + (i % 3)))) % 128;
    g.pset(x, y, 0);
    if (i % 9 === 0) g.pset(x, y - 1, 0);
  }
  // Passing docking gantries on the edge of the flight path.
  for (const side of [0, 1]) {
    const edge = (x: number) => (side ? 127 - x : x);
    for (let i = -1; i < 3; i++) {
      const y = i * 64 + (t % 64);
      g.line(edge(1), y, edge(1), y + 53, 0);
      g.line(edge(1), y + 4, edge(6), y + 9, 0);
      g.line(edge(6), y + 9, edge(6), y + 25, 0);
      g.line(edge(6), y + 25, edge(1), y + 30, 0);
      for (let j = 11; j < 25; j += 4)
        g.line(edge(2), y + j, edge(4), y + j - 2, 0);
    }
  }
}

const modules = ["WINGS", "SHIELD", "RAPID"];
const lanes = [64, 30, 98];
const block = 420,
  bossAt = block * 3;
const hpMax = [2, 1, 6];
function warning(g: GfxAPI, x: number, y: number, t: number) {
  const r = 2 + (Math.floor(t / 3) % 2);
  g.circle(x, y, r + 1, 1, true);
  g.line(x - r, y, x + r, y, 0);
  g.line(x, y - r, x, y + r, 0);
}
function pips(g: GfxAPI, x: number, y: number, hp: number, max: number) {
  const width = Math.min(12, max) * 2 - 1;
  g.rect(
    x - Math.floor(width / 2) - 1,
    y - 1,
    width + 2,
    max > 12 ? 9 : 5,
    1,
    true,
  );
  for (let row = 0; row * 12 < hp; row++) {
    const count = Math.min(12, hp - row * 12);
    const v = y + row * 4;
    for (let i = 0; i < count; i++) {
      const u = x - count + 1 + 2 * i;
      g.line(u, v, u, v + 2, 0);
    }
  }
}
// Keep the backing track on the audio clock, independent of weapon effects.
function music() {
  const riffs = [
    "047.749.7.4.20..",
    "247.974.7.4.242.",
    "047.749.b.97.4..",
    "249.742.4.2.0...",
  ];
  const roots = [294, 233, 262, 220];
  let generation = -1,
    origin = 0,
    step = 0;
  return (api: CartAPI, t: number, boss: boolean) => {
    const seq = api.sequencer;
    if (!seq || seq.time === null) return;
    const now = seq.time;
    if (
      generation !== seq.generation ||
      Math.abs(now - origin - t / 30) > 0.15
    ) {
      origin = now - t / 30;
      step = Math.ceil(t / 4);
      generation = seq.generation;
    }
    while (origin + (step * 4) / 30 <= now + 0.07) {
      const time = Math.max(now, origin + (step * 4) / 30),
        bar = Math.floor(step / 16) % 4,
        i = step % 16;
      const root = roots[bar]!,
        note = riffs[bar]![i]!;
      if (i % 2 === 0)
        seq.schedule(
          {
            frequency: root * (i % 4 ? 1.5 : 1),
            duration: 180,
            volume: 2,
            decay: 95,
            duty: 0.25,
          },
          time,
        );
      if (note !== ".")
        seq.schedule(
          {
            frequency: root * 2 * 2 ** (parseInt(note, 16) / 12),
            duration: boss ? 120 : 174,
            duty: boss ? 0.25 : 0.125,
            volume: 2,
            attack: 5,
            decay: 90,
          },
          time,
        );
      if (i % 4 === 2 || (boss && i % 2))
        seq.schedule(
          {
            waveform: "noise",
            duration: i % 2 ? 25 : 68,
            volume: 1,
            decay: 55,
          },
          time,
        );
      if (boss && i % 4 === 0)
        seq.schedule(
          {
            frequency: 700,
            endFrequency: 155,
            duration: 97,
            volume: 2,
            decay: 76,
          },
          time,
        );
      step++;
    }
  };
}
function effect(api: CartAPI, ...sounds: Sound[]) {
  const seq = api.sequencer;
  if (!seq) return api.play(sounds);
  if (seq.time === null) return;
  let when = seq.time;
  for (const sound of sounds) {
    seq.schedule(sound, when);
    when += sound.duration / 1000;
  }
}
function chime(api: CartAPI, ...pitches: number[]) {
  effect(
    api,
    ...pitches.map((frequency) => ({
      frequency,
      duration: 96,
      decay: 68,
      volume: 3 as const,
    })),
  );
}
const cart: Cart = {
  meta: {
    id: "sunlance-plus",
    title: "Sunlance+",
    author: "ai-steered",
    version: 1,
  },
  create() {
    const track = music();
    let pod: (Point & { hp: number; kind: number }) | undefined;
    let wings = false,
      shield = false,
      rapid = false,
      upgrades = 0,
      deliver = 0,
      origin: Point = { x: 0, y: 0 },
      badge = "",
      notice = 0;
    let wingVolley = false;
    let bank = 0,
      recoil = 0,
      sectorKills = 0;
    const flash = [0, 0, 0];
    function announce(text: string) {
      badge = text;
      notice = 33;
    }
    let title = false,
      t = 0,
      sector = 1,
      age = 0,
      x = 64,
      y = 106,
      hull = 3,
      inv = 0,
      score = 0,
      charge = 100,
      beam = 0,
      pulse = 0,
      armed = true,
      gun = 0,
      end = 0,
      clear = 0;
    let enemies: Enemy[] = [],
      bullets: Bullet[] = [],
      shots: (Point & { dx: number })[] = [],
      blasts: Blast[] = [];
    // Port turret, starboard turret, shielded reactor.
    let armor = [12, 12, 24],
      bx = 64,
      by = -20;
    const exposed = () => !armor[0] && !armor[1];
    const partX = (i: number) => bx + [-25, 25, 0][i]!;
    function burst(p: Point) {
      blasts.push({ x: p.x, y: p.y, age: 0 });
    }
    function fire(p: Point, count: number, aim = true) {
      // A volley needs room to read and dodge, even at maximum sector speed.
      if (Math.hypot(x - p.x, y - p.y) < 22) return;
      const angle = aim ? Math.atan2(x - p.x, y - p.y) : 0;
      const speed = 1.35 + Math.min(5, sector - 1) * 0.14;
      for (let i = 0; i < count; i++) {
        const a = angle + (i - (count - 1) / 2) * 0.35;
        bullets.push({
          x: p.x,
          y: p.y,
          dx: Math.sin(a) * speed,
          dy: Math.cos(a) * speed,
        });
      }
    }
    function hit(api: CartAPI) {
      if (inv || end) return;
      if (shield) {
        shield = false;
        inv = 45;
        burst({ x, y });
        chime(api, 1047, 784, 523);
        announce("BLOCK");
        return;
      }
      hull--;
      inv = 56;
      burst({ x, y });
      effect(api, { waveform: "noise", duration: 225, decay: 180 });
      api.vibrate([55, 24, 44]);
      if (!hull) end = 27;
    }
    function points(api: CartAPI, n: number) {
      score += n;
      api.setScore(score);
    }
    function waves(api: CartAPI) {
      const phase = (age - 1) % block,
        section = Math.floor((age - 1) / block);
      // The first four seconds are reserved for a single supply drone.
      // Even at minimum beam speed the full width takes only 67 ticks.
      if (phase === 0) {
        for (const e of enemies) burst(e);
        enemies = [];
        bullets = [];
        pod = { x: lanes[section]!, y: 12, kind: section, hp: 6 };
      }
      if (phase < 120) {
        if (pod) {
          pod.y = Math.min(34, 12 + phase * 1.5);
          if (phase === 105) chime(api, 440);
        }
        return;
      }
      if (pod) {
        burst(pod);
        pod = undefined;
      }
      if (phase >= 360) return;
      const wave = section * 2 + Math.floor((phase - 120) / 120),
        beat = phase % 120;
      const kind = (wave + sector - 1) % 3;
      const add = (lane: number) =>
        enemies.push({
          x: lane,
          lane,
          y: 6,
          kind,
          age: 0,
          hp: hpMax[kind]!,
          flash: 0,
        });
      if (kind === 0 && beat === 0)
        for (let i = 0; i < 5; i++) add(20 + i * 22);
      if (kind === 1 && beat < 84 && beat % 14 === 0)
        add(beat % 28 === 0 ? 19 : 109);
      if (kind === 2 && beat === 0) {
        add(32);
        add(96);
      }
    }
    function carrier(api: CartAPI) {
      const a = age - bossAt;
      bx = 64 + Math.round(23 * Math.sin(a / 32));
      by = Math.min(34, a - 20);
      if (a < 54) return;
      for (let i = 0; i < 2; i++)
        if (armor[i] && (a + i * 24) % 48 === 0)
          fire({ x: partX(i), y: by + 7 }, 3);
      if (exposed() && a % 32 === 0)
        fire({ x: bx, y: by + 8 }, 5, a % 64 === 0);
      if (Math.abs(y - by) < 10 && Math.abs(x - bx) < 32) hit(api);
    }
    return {
      animatedTitle: true,
      handlesGameButton: true,
      init(api, showTitle = false) {
        title = showTitle;
        api.setScore(0);
      },
      update(api) {
        t++;
        const { up, down, left, right, a, b, gameMenu } = api.input;
        if (title) {
          if (a.pressed) {
            title = false;
            t = 0;
            chime(api, 587, 880, 1175);
          }
          return;
        }
        if (notice) notice--;
        if (deliver) deliver--;
        if (recoil) recoil--;
        for (let i = 0; i < 3; i++) flash[i] = Math.max(0, flash[i]! - 1);
        blasts = blasts.filter((p) => ++p.age < 15);
        if (end) {
          if (!--end) api.gameOver(score);
          return;
        }
        if (clear) {
          if (clear % 6 === 0)
            burst({
              x: bx + 24 * Math.sin(clear),
              y: by + 6 * Math.cos(clear),
            });
          if (!--clear) {
            age = 0;
            sector++;
            announce("SECTOR " + sector);
            wings = shield = rapid = wingVolley = false;
            upgrades = sectorKills = 0;
            armor = [12, 12, 24];
            armed = true;
            pulse = 0;
            charge = 100;
            hull = Math.min(3, hull + 1);
          }
          return;
        }
        track(api, t, age > bossAt);
        age++;
        if (inv) inv--;
        if (gun) gun--;
        if (beam) beam--;
        if (pulse) pulse--;
        const dx =
          Number(right.held || right.pressed) -
          Number(left.held || left.pressed);
        const dy =
          Number(down.held || down.pressed) - Number(up.held || up.pressed);
        bank = dx;
        const speed = (beam ? 1.65 : 2.55) / (dx && dy ? Math.SQRT2 : 1);
        x = clamp(x + dx * speed, 9, 119);
        y = clamp(y + dy * speed, 48, 119);
        if (gameMenu.pressed && armed) {
          armed = false;
          pulse = 23;
          inv = Math.max(inv, 28);
          effect(api, {
            frequency: 230,
            endFrequency: 1800,
            duration: 320,
            decay: 200,
          });
          api.vibrate(45);
        }
        if (!beam) charge = Math.min(100, charge + 0.38);
        if (b.pressed && charge >= 100) {
          beam = 30;
          charge = 0;
          effect(api, {
            frequency: 1568,
            endFrequency: 140,
            duration: 630,
            decay: 470,
            duty: 0.125,
          });
          api.vibrate(28);
        }
        if (!gun && !beam && (a.held || a.pressed)) {
          shots.push({ x, y: y - 6, dx: 0 });
          if (wings) wingVolley = !wingVolley;
          if (wings && wingVolley)
            for (const d of [-1, 1])
              shots.push({ x: x + d * 8, y: y - 2, dx: d * 0.52 });
          gun = rapid ? 3 : 4;
          recoil = 2;
          if (!pulse && t % 8 < 4)
            effect(api, {
              frequency: 1250,
              endFrequency: 530,
              duration: 50,
              volume: 1,
              decay: 44,
            });
        }
        if (age <= bossAt) waves(api);
        if (age === bossAt - 45) {
          chime(api, 660, 440, 660);
          announce("CARRIER");
        }
        if (age === bossAt) {
          enemies = [];
          bullets = [];
        }
        if (age > bossAt) carrier(api);
        for (const e of enemies) {
          e.age++;
          if (e.flash) e.flash--;
          const n = e.age;
          if (e.kind === 0) {
            e.x = e.lane + 12 * Math.sin(n / 15);
            e.y += 0.97;
            if (n === 52) fire(e, 1);
          }
          if (e.kind === 1) {
            e.x = e.lane + Math.sign(64 - e.lane) * n * 0.85;
            e.y += 1.46;
            if (n === 38) fire(e, 1);
          }
          if (e.kind === 2) {
            e.x = e.lane + 14 * Math.sin(n / 18);
            e.y += n < 38 || n > 105 ? 1 : 0.12;
            if (n === 43 || n === 93) fire(e, 3);
          }
          if (Math.abs(x - e.x) < 7 && Math.abs(y - e.y) < 7) hit(api);
        }
        for (const p of bullets) {
          p.x += p.dx;
          p.y += p.dy;
          if (!pulse && Math.hypot(p.x - x, p.y - y) < 4.2) hit(api);
        }
        bullets = bullets.filter(
          (p) => !pulse && p.y < 131 && p.y > 8 && p.x > -3 && p.x < 131,
        );
        if (end) return;
        for (const p of shots) {
          p.x += p.dx;
          p.y -= 5;
        }
        // Consume a bolt only once. The beam passes through a whole column.
        function damage(u: number, v: number, r: number) {
          let amount = Number(beam > 0 && v < y && Math.abs(x - u) <= r + 3);
          for (const shot of shots)
            if (
              shot.y > 0 &&
              Math.abs(shot.y - v) <= r &&
              Math.abs(shot.x - u) <= r
            ) {
              shot.y = -10;
              amount++;
            }
          return amount;
        }
        if (pod && pod.y >= 29) {
          const d = damage(pod.x, pod.y, 10);
          pod.hp -= d;
          if (pod.hp <= 0) {
            origin = pod;
            deliver = 16;
            burst(pod);
            if (pod.kind === 0) wings = true;
            if (pod.kind === 1) shield = true;
            if (pod.kind === 2) rapid = true;
            upgrades++;
            announce(modules[pod.kind]! + (upgrades === 3 ? " +500" : ""));
            points(api, upgrades === 3 ? 600 : 100);
            chime(api, 784, 988, 1175, 1568);
            api.vibrate([22, 32, 28]);
            pod = undefined;
            // Cut empty travel time after an early pickup.
            age = Math.max(age, Math.floor((age - 1) / block) * block + 99);
          } else if (d) chime(api, 880 + 110 * (6 - pod.hp));
        }
        for (const e of enemies) {
          const d = damage(e.x, e.y, e.kind === 2 ? 8 : 6);
          if (!d) continue;
          e.hp -= d;
          e.flash = 2;
          if (e.hp <= 0) {
            sectorKills++;
            points(api, [30, 20, 100][e.kind]!);
            burst(e);
            charge = Math.min(100, charge + 9);
            if (!beam)
              effect(api, {
                waveform: "noise",
                duration: 75,
                volume: 2,
                decay: 65,
              });
          }
        }
        enemies = enemies.filter((e) => e.hp > 0 && e.y < 136);
        if (age > bossAt && by >= 18) {
          for (let i = 0; i < 3; i++) {
            if (!armor[i]) continue;
            const u = partX(i),
              d = damage(u, by, 9);
            if (!d) continue;
            if (i === 2 && !exposed()) {
              if (!notice) announce("GUNS FIRST");
              continue;
            }
            flash[i] = 3;
            armor[i] = Math.max(0, armor[i]! - d);
            if (!armor[i]) {
              burst({ x: u, y: by });
              points(api, i === 2 ? 1000 : 250);
              api.vibrate(45);
              if (i === 2) {
                clear = 58;
                shots = [];
                bullets = [];
                beam = 0;
                chime(api, 523, 659, 784, 988, 1047, 1319, 1568);
              } else
                effect(api, { waveform: "noise", duration: 180, decay: 150 });
            }
          }
        }
        shots = shots.filter((p) => p.y > 9);
        // Skip empty flight after the final attacker of a formation.
        if (age < bossAt && !enemies.length && !bullets.length) {
          const phase = (age - 1) % block;
          const next = phase < 240 ? 240 : 375;
          if (phase >= 120 && phase < next && phase % 120 >= 80)
            age += next - phase - 1;
        }
      },

      draw(g) {
        orbit(g, clear ? t * 3 : t);
        // Long, fine streaks during warp and at the edge of a lance discharge.
        if (clear || beam || deliver)
          for (let i = 0; i < 15; i++) {
            const u = (i * 41 + 12) % 128,
              v = (i * 37 + t * 5) % 144;
            g.line(u, v, u, v - (clear ? 14 : 5), 0);
          }
        if (title) {
          for (let i = 0; i < 5; i++) {
            const r = 28 - i * 4;
            g.circle(64, 46, r, 0);
          }
          for (let i = 0; i < 5; i++) g.rect(30, 47 + 4 * i, 68, 2, 1, true);
          g.circle(64, 53, 18, 1, true);
          ship(g, 3, 64, 52, 3);
          for (const d of [-1, 1]) {
            ship(g, 0, 64 + 43 * d, 32 + 3 * Math.sin(t / 10));
            ship(g, 1, 64 + 33 * d, 59 - 3 * Math.sin(t / 10));
            g.line(64 + d * 6, 69, 64 + d * 6, 72 + (t % 4), 0);
          }
          g.rect(8, 1, 112, 18, 1, true);
          g.text("SUNLANCE+", 11, 3, 0, 2);
          for (const d of [-1, 1]) {
            const u = 64 + d * 26;
            g.rect(u - 2, 56, 5, 11, 0, true);
            g.line(u, 50, u, 68, 0);
            g.line(u, 45 - (t % 16), u, 39 - (t % 16), 0);
            g.line(u, 70, u, 72 + (t % 4), 0);
          }
          g.rect(7, 77, 114, 50, 1, true);
          g.text("Z FIRE    X BEAM", 17, 80, 0);
          g.text(
            t % 180 < 90 ? "Q PULSE  1/SECTOR" : "SHOOT SUPPLY PODS",
            14,
            91,
            0,
          );
          g.rect(12, 104, 104, 21, 0, true);
          g.text("Z START", 23, 108, 1, 2);
          return;
        }
        if (age > bossAt && !clear) {
          for (const d of [-1, 1]) {
            for (let j = 0; j < 7; j++) {
              g.line(
                bx + d * (9 + j),
                by - 8 + j,
                bx + d * (31 + j),
                by - 8 + j,
                0,
              );
              g.pset(bx + d * (12 + j), by - 8 + j, 1);
            }
            g.line(bx + d * 32, by - 7, bx + d * 38, by + 3, 0);
            g.line(bx + d * 32, by - 4, bx + d * 35, by + 5, 0);
          }
          g.rect(bx - 25, by - 5, 51, 10, 0, true);
          for (const d of [-1, 1]) {
            for (let j = 0; j < 4; j++)
              g.line(
                bx + 12 * d,
                by - 4 + 2 * j,
                bx + 19 * d,
                by - 4 + 2 * j,
                1,
              );
          }
          for (let i = 0; i < 3; i++) {
            const hp = armor[i]!,
              u = partX(i);
            if (!hp) continue;
            if (i < 2) {
              g.rect(u - 7, by - 8, 15, 17, 0, true);
              g.rect(u - 6, by - 7, 13, 15, 1);
              g.rect(u - 2, by + 5, 5, 8, 0, true);
              for (let j = -1; j < 2; j++)
                g.line(u - 3, by + j * 3, u + 3, by + j * 3, 1);
            } else {
              g.circle(u, by, 11, 0, true);
              g.circle(u, by, 9, 1);
              if (exposed()) {
                g.circle(u, by, 6, 1, true);
                g.circle(u + Math.sign(x - u) * 2, by, 3, 0, true);
              } else {
                g.rect(u - 4, by - 2, 9, 7, 1, true);
                g.rect(u - 3, by - 6, 7, 5, 1);
                g.line(u, by, u, by + 2, 0);
              }
            }
            if (flash[i]) g.circle(u, by, 3 + flash[i]!, 0, true);
            const wait =
              i === 2
                ? 32 - ((age - bossAt) % 32)
                : 48 - ((age - bossAt + i * 24) % 48);
            if (wait <= 11 && (i < 2 || exposed()) && by === 34)
              warning(g, u, by + 15, t);
          }
        }
        for (const e of enemies) {
          g.circle(e.x, e.y, e.kind === 2 ? 8 : 6, 1, true);
          ship(g, e.kind, e.x, e.y);
          if (e.flash) g.circle(e.x, e.y, 3, 0, true);
          const firing =
            e.kind === 0 ? 52 : e.kind === 1 ? 38 : e.age <= 43 ? 43 : 93;
          if (firing > e.age && firing - e.age <= 11)
            warning(g, e.x, e.y + 8, t);
          if (e.kind === 0) {
            const wing = Math.floor(e.age / 6) % 2;
            for (const d of [-1, 1])
              g.line(e.x + d * 5, e.y - 2, e.x + d * 7, e.y - 4 + wing * 4, 0);
          }
        }
        for (const p of shots) g.rect(p.x - 1, p.y - 2, 2, 5, 0, true);
        if (beam) {
          g.rect(x - 4, 10, 9, y - 12, 0, true);
          g.rect(x - 2, 10, 5, y - 12, 1, true);
          for (let i = 0; i < y - 16; i += 9)
            g.rect(x - 1, y - 7 - i - (t % 9), 3, 4, 0, true);
        }
        if (pod) {
          const u = pod.x,
            v = pod.y;
          const side = u > 64 ? -1 : 1;
          const label = modules[pod.kind]!;
          const left = side > 0 ? u + 19 : u - 19 - label.length * 6;
          g.rect(left - 2, v - 5, label.length * 6 + 4, 11, 1, true);
          g.text(label, left, v - 3, 0);
          g.rect(u - 13, v - 9, 27, 19, 1, true);
          for (const d of [-1, 1]) {
            const wing = u + d * (10 + (t % 12) / 6);
            g.rect(wing - 1, v - 4, 3, 9, 0, true);
            g.line(u + d * 6, v, wing, v, 0);
            g.line(wing, v + 6, wing, v + 7 + (t % 3), 0);
          }
          g.rect(u - 7, v - 6, 15, 13, 0, true);
          g.rect(u - 6, v - 5, 13, 11, 1);
          g.text(label[0]!, u - 2, v - 3, 1);
          const remaining = 120 - ((age - 1) % block);
          const w = Math.ceil(remaining / 5);
          g.line(u - 12, v + 11, u - 13 + w, v + 11, 0);
        }
        if (pulse) g.circle(x, y, (24 - pulse) * 6, 0);
        if (!end) {
          g.circle(x, y, 7, 1, true);
          if (wings)
            for (const d of [-1, 1]) {
              const u = x + d * 8,
                v = y + bank * d * 2;
              g.rect(u - 1, v - 3 + recoil, 3, 8, 0, true);
              g.line(u, v - 5 + recoil, u, v, 0);
              g.pset(u, v + 2, 1);
              g.line(u, v + 6, u, v + 7 + (t % 3), 0);
            }
          if (shield) {
            g.circle(x, y, 12, 0);
            for (const d of [-1, 1])
              g.circle(
                x + d * 12 * Math.cos(t / 8),
                y + d * 12 * Math.sin(t / 8),
                1,
                0,
                true,
              );
          }
          if (recoil) g.line(x - 2, y - 6, x + 2, y - 6, 0);
          if (!inv || inv % 6 < 4) ship(g, 3, x, y);
          else g.circle(x, y, 6, 0);
          for (const d of [-2, 2])
            g.line(
              x + d,
              y + 6,
              x + d + bank,
              y + 7 + (t % 3) + (rapid ? 3 : 0),
              0,
            );
        }
        for (const p of blasts) {
          const r = 2 + p.age * 0.85;
          if (p.age < 4) {
            g.circle(p.x, p.y, 7 - p.age, 0, true);
            g.line(p.x - 10, p.y, p.x + 10, p.y, 0);
            g.line(p.x, p.y - 8, p.x, p.y + 8, 0);
          }
          if (p.age < 9) g.circle(p.x, p.y, r + 2, 0);
          if (p.age < 7) g.circle(p.x, p.y, r, 0, p.age < 3);
          for (let j = 0; j < 9; j++) {
            const a = j * 2.4;
            g.line(
              p.x + r * Math.sin(a),
              p.y + r * Math.cos(a),
              p.x + (r + 3) * Math.sin(a),
              p.y + (r + 3) * Math.cos(a),
              0,
            );
          }
        }
        if (deliver) {
          const a = 1 - deliver / 16;
          const u = origin.x + (x - origin.x) * a + Math.sin(a * Math.PI) * 12;
          const v = origin.y + (y - origin.y) * a * a;
          g.circle(u, v, 6, 1, true);
          g.circle(u, v, 5, 0, true);
          g.text(badge[0]!, u - 2, v - 3, 1);
        }
        // Draw health above fire and impact particles, but never hide bullets.
        if (pod) pips(g, pod.x, pod.y - 10, pod.hp, 6);
        for (const e of enemies)
          if (e.kind !== 1) pips(g, e.x, e.y - 9, e.hp, hpMax[e.kind]!);
        if (age > bossAt && !clear)
          armor.forEach((hp, i) => {
            if (hp && (i < 2 || exposed()))
              pips(g, partX(i), by - 19, hp, i === 2 ? 24 : 12);
          });
        if (notice && !clear) {
          const w = badge.length * 6 + 6;
          const u = x < 64 ? 127 - w : 1;
          const v = y > 102 && Math.abs(x - 64) < 15 ? 86 : 115;
          g.rect(u, v, w, 12, 0, true);
          g.text(badge, u + 3, v + 2, 1);
        }
        for (const b of bullets) {
          g.circle(b.x, b.y, 3, 1, true);
          g.circle(b.x, b.y, 2, 0, true);
          g.pset(b.x, b.y, 1);
        }
        if (clear) {
          g.rect(6, 29, 116, 79, 1, true);
          g.rect(6, 29, 116, 79, 0);
          g.pet(51, 34 + Math.round(2 * Math.sin(t / 4)), 2, 0);
          g.text("CLEAR!", 29, 57, 0, 2);
          g.text("PODS " + upgrades + "/3", 40, 78, 0);
          g.text("KILLS " + sectorKills, 40, 89, 0);
        }
        g.rect(0, 0, 128, 11, 1, true);
        g.line(0, 10, 127, 10, 0);
        g.text(String(score).padStart(5, "0"), 2, 1, 0);
        for (let i = 0; i < hull; i++) {
          const u = 49 + i * 8;
          for (let j = 0; j < 3; j++)
            g.line(u - j, 2 + 2 * j, u + j, 2 + 2 * j, 0);
        }
        for (let i = 0; i < 3; i++)
          g.rect(34 + i * 3, 3, 2, i < upgrades ? 5 : 1, 0, true);
        if (armed) g.text("Q", 76, 1, 0);
        g.rect(88, 1, 38, 7, 0);
        if (charge >= 100) {
          g.rect(88, 1, 38, 7, 0, true);
          g.text("X", 104, 1, 1);
        } else g.rect(90, 3, Math.floor(charge * 0.34), 3, 0, true);
      },
    };
  },
};
export default cart;
