import { test } from "node:test";
import assert from "node:assert/strict";
import plus, { choreography, overtime } from "../src/carts/starfallPlus.ts";
import { bits, gfx, pet } from "../src/display.ts";

function run(seed, move, clock, limit = 930) {
  const hits = [],
    scores = [],
    notes = [],
    game = plus.create();
  let tick = 0,
    final;
  const api = {
    input: {},
    play() {},
    sound() {},
    vibrate(effect) {
      if (Array.isArray(effect)) hits.push(tick);
    },
    setScore(value) {
      scores.push([tick, value]);
    },
    gameOver(value) {
      final = value;
    },
    rand() {
      if (typeof seed === "function") return seed();
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    },
    sequencer: clock
      ? {
          time: 0,
          generation: 0,
          schedule(sound, time) {
            notes.push({ tick, sound, time });
          },
        }
      : undefined,
  };
  game.init(api);
  while (final === undefined && tick < limit) {
    const d = move(tick);
    api.input = {
      left: { held: d < 0, pressed: false },
      right: { held: d > 0, pressed: false },
    };
    if (clock) Object.assign(api.sequencer, clock(tick));
    game.update(api, 1 / 30);
    tick++;
  }

  return { hits, scores, final, tick, notes };
}

function playRoute(side, sweep, rush, offset = () => 0, limit = 900) {
  const rolls = [side, sweep / 3, rush / 3];
  let index = 0;
  const stars = choreography(() => rolls[index++ % rolls.length]).filter(
    (item) => !item.bad,
  );
  for (let t = 906; t < limit; t += 60)
    stars.push(
      ...overtime(t, () => rolls[index++ % rolls.length]).filter(
        (item) => !item.bad,
      ),
    );
  let x = 64;
  // Wait for the previous rock to fall clear before crossing its lane.
  const clock = (t) => ({ time: t / 30, generation: 0 });
  index = 0;
  return run(
    () => rolls[index++ % rolls.length],
    (t) => {
      const i = stars.findIndex((s) => t <= s.arrival + 6);
      if (i < 0) return 0;
      const d = Math.sign(stars[i].x + offset(i, t - stars[i].arrival) - x);
      x += d * 4;
      return d;
    },
    clock,
    limit,
  );
}

test("all 18 choreographies have a clean route through every star and gate", () => {
  for (const side of [0, 0.5])
    for (let sweep = 0; sweep < 3; sweep++)
      for (let rush = 0; rush < 3; rush++) {
        const { hits, scores, final, tick, notes } = playRoute(
          side,
          sweep,
          rush,
        );
        assert.deepEqual(hits, []);
        assert.equal(tick, 900);
        assert.equal(scores.length, 55);
        assert.equal(final, undefined);
        assert.equal(scores.at(-1)[1], 189);
        for (let i = 1; i < scores.length; i++)
          assert.equal(
            scores[i][1] - scores[i - 1][1],
            Math.min(4, 1 + Math.floor(i / 5)),
          );
        assert.ok(
          notes.some(
            (n) => n.sound.duration === 105 && n.tick >= scores[15][0],
          ),
        );
      }
});

test("a missed star and a damaging rock each reset the multiplier", () => {
  const miss = playRoute(0.5, 0, 0, (i) => (i === 5 ? 12 : 0));
  assert.equal(miss.scores[6][1] - miss.scores[5][1], 1);
  const hit = playRoute(0.5, 0, 0, (i, age) => (i === 20 && age > 0 ? 12 : 0));
  assert.equal(hit.hits.length, 1);
  assert.equal(hit.scores[22][1] - hit.scores[21][1], 1);
});

test("skimming a gate scores one flat point and preserves the streak", () => {
  const r = playRoute(0.5, 0, 0, (i) => (i === 20 ? 4 : 0));
  assert.deepEqual(r.hits, []);
  assert.equal(r.scores.at(-1)[1], 190);
  assert.equal(r.scores[22][1] - r.scores[21][1], 1);
});

test("music continues across pickups and re-anchors after the host stops audio", () => {
  const clock = (t) => ({
    time: t / 30 + (t >= 50 ? 60 : 0),
    generation: Number(t >= 50),
  });
  const { notes } = run(1, () => 0, clock);
  const pickup = notes.find((n) => n.sound.duration === 44);
  assert.ok(pickup);
  assert.ok(
    notes.some((n) => n.tick === pickup.tick && n.sound.frequency === 1174),
  );
  const later = notes.filter((n) => n.tick >= 50);
  assert.ok(later.some((n) => n.sound.attack === 6 && n.tick < 70));
  assert.ok(later.every((n) => n.time >= clock(n.tick).time));
  assert.ok(
    notes.every((n) => Number.isFinite(n.time) && n.sound.duration > 0),
  );
});

test("all three companions animate through a catch without draw-time state changes", () => {
  const original = pet.name;
  const frames = new Set();
  try {
    for (const kind of ["CAT", "DOG", "BUNNY"]) {
      pet.select(kind);
      const game = plus.create();
      const api = {
        input: {
          left: { held: false, pressed: false },
          right: { held: false, pressed: false },
        },
        rand: () => 0,
        play() {},
        setScore() {},
        vibrate() {},
      };
      game.init(api);
      for (let t = 0; t < 48; t++) game.update(api, 1 / 30);
      game.draw(gfx);
      const first = bits.slice();
      game.draw(gfx);
      assert.deepEqual(bits, first);
      frames.add(first.slice(90 * 128).join(""));
    }
    assert.equal(frames.size, 3);
  } finally {
    pet.select(original);
  }
});

test("avoiding all stars gives exactly 30 seconds plus the final animation", () => {
  const idle = run(3, (t) => (t < 14 ? 1 : 0));
  assert.equal(idle.tick, 920);
  assert.equal(idle.final, 0);
});
test("five catches buy a second and a skim doubles it, keeping overtime sustainable", () => {
  for (const side of [0, 0.5])
    for (const motif of [0, 1, 2]) {
      const safe = playRoute(side, motif, 0, undefined, 2400);
      assert.deepEqual(safe.hits, []);
      assert.equal(safe.tick, 1520);
      assert.ok(safe.notes.some((n) => n.tick > 1200 && n.sound.attack === 6));
      // Skim the second gate of each bar on the side of its rock.
      const risky = playRoute(
        side,
        motif,
        0,
        (i) => (i >= 54 && i % 5 === 0 ? (motif < 2 ? 8 : -8) : 0),
        3600,
      );
      assert.deepEqual(risky.hits, []);
      assert.equal(risky.tick, 3600);
      assert.equal(risky.final, undefined);
      assert.ok(risky.scores.at(-1)[1] > 1100);
    }
});

test("title and Q pause freeze the run and muting music preserves pickup sounds", () => {
  const game = plus.create(),
    notes = [];
  let saved,
    score,
    stops = 0;
  const api = {
    rand: () => 0,
    save(value) {
      saved = value;
    },
    setScore(value) {
      score = value;
    },
    beep() {},
    vibrate() {},
    sequencer: {
      time: 0,
      generation: 0,
      stop() {
        stops++;
      },
      schedule(sound) {
        notes.push(sound);
      },
    },
  };
  function step(key = "") {
    api.input = Object.fromEntries(
      ["left", "right", "up", "down", "a", "b", "gameMenu"].map((k) => [
        k,
        { pressed: k === key, held: false },
      ]),
    );
    game.update(api, 1 / 30);
    api.sequencer.time += 1 / 30;
  }
  game.init(api, true);
  game.draw(gfx);
  const first = bits.slice();
  for (let i = 0; i < 60; i++) step();
  game.draw(gfx);
  assert.notDeepEqual(bits, first);
  step("a");
  step("gameMenu");
  step("down");
  step("a");
  for (let i = 0; i < 100; i++) step();
  assert.equal(score, 0);
  assert.equal(stops, 1);
  assert.equal(notes.length, 0);
  assert.ok(Number(saved) < 0);
  step("gameMenu");
  for (let i = 0; i < 45; i++) step();
  assert.equal(score, 1);
  assert.ok(notes.some((n) => n.duration === 44));
  assert.ok(!notes.some((n) => n.attack === 6));
});
