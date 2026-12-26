import { test } from "node:test";
import assert from "node:assert/strict";
import { gfx, bits } from "../src/display.ts";
import { play } from "./play.mjs";
import cart, { generateYard, beams } from "../src/carts/nightProwl.ts";
function rng(seed) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function solve(yard) {
  const cycle = [0, 1, 2, 3].map((t) => beams(yard, t));
  const queue = [[72, false, ""]],
    seen = new Set();
  for (const [p, key, path] of queue) {
    if (p === 8) return path;
    const t = path.length % 4;
    const id = p + ":" + key + ":" + t;
    if (path.length === 30 || seen.has(id)) continue;
    seen.add(id);
    queue.push([p, key, path + "B"]);
    for (const [k, d] of Object.entries({ U: -9, R: 1, D: 9, L: -1 })) {
      const q = p + d,
        tile = yard.tiles[q];
      if (
        !tile ||
        Math.abs((q % 9) - (p % 9)) > 1 ||
        "#GZ!".includes(tile) ||
        cycle[t].has(q) ||
        (tile === "E" && !key)
      )
        continue;
      queue.push([q, key || tile === "K", path + k]);
    }
  }
}
test("Night Prowl yards have a safe route within 30 turns without tricks", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const rand = rng(seed);
    for (let level = 1; level <= 3; level++)
      assert.ok(
        solve(generateYard(rand, level, seed)),
        seed + " yard " + level,
      );
  }
});
test("Night Prowl gets home through all three yards and scores once", () => {
  const game = play(cart, rng(1)),
    rand = rng(1);
  for (let level = 1; level <= 3; level++) {
    game.sample();
    game.taps(solve(generateYard(rand, level)));
    if (level < 3) game.taps("DA");
  }
  assert.ok(game.final >= 180);
});
test("waiting is safe until sunrise and blocked moves cost nothing", () => {
  const game = play(cart);
  game.taps("LD" + "B".repeat(29));
  assert.equal(game.final, undefined);
  game.taps("B");
  assert.equal(game.final, 0);
});

test("Shade crosses a sweeping beam and a star scores only once", () => {
  const caught = play(cart, rng(1));
  caught.taps("RU");
  assert.equal(caught.final, 25);
  const hidden = play(cart, rng(1));
  hidden.taps("RAUD");
  assert.equal(hidden.final, undefined);
  assert.equal(hidden.score, 50);
});

test("Paws lets the pet cross noisy boards without waking the dog", () => {
  for (const trick of ["", "A"]) {
    const game = play(cart, rng(1));
    game.taps(solve(generateYard(rng(1), 1)) + "DA" + trick + "U");
    assert.equal(game.final === undefined, Boolean(trick));
  }
});

test("daily routes change but retries keep the same yard", () => {
  const yard = (day) => generateYard(rng(1), 1, day);
  assert.deepEqual(yard(20813), yard(20813));
  assert.notDeepEqual(yard(20813), yard(20814));
});

test("both guards move between days even when the host resets the seed", () => {
  const yards = Array.from({ length: 30 }, (_, i) =>
    generateYard(rng(1), 1, 20813 + i),
  );
  for (const i of [0, 1]) {
    const positions = new Set(yards.map((yard) => yard.guards[i]?.pos));
    assert.ok(positions.size >= 10);
  }
});

test("leaving the title open overnight starts the same yard as a retry", () => {
  const api = { utcDay: 20813, rand: rng(1), input: { a: { pressed: true } } };
  const game = cart.create();
  game.init(api, true);
  api.utcDay++;
  game.update(api);
  const retry = cart.create();
  retry.init({ ...api, rand: rng(1) }, false);
  function screen(instance) {
    gfx.clear();
    instance.draw(gfx);
    return bits.slice();
  }
  assert.deepEqual(screen(game), screen(retry));
});
