import { test } from "node:test";
import assert from "node:assert/strict";
import dungeon, { generateFloor } from "../src/carts/dungeon.ts";
import { play } from "./play.mjs";

function rng() {
  let seed = 1;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
test("All 99 delves have distinct floors and connected, unobstructed objectives", () => {
  const layouts = new Set();
  const random = rng();
  for (let n = 1; n <= 99; n++) {
    let draws = 0;
    for (let f = 1; f <= 5; f++) {
      const { cells, items, start, exit, foes } = generateFloor(() => {
        draws++;
        return random();
      }, f);
      const reachable = new Set([start]);
      for (const p of reachable)
        for (const d of [1, -1, 29, -29]) {
          if (cells.has(p + d) && p + d !== exit) reachable.add(p + d);
        }
      assert.equal(reachable.size, cells.size - 1);
      assert.equal(items.get(exit), f === 5 ? "crown" : "stairs");
      assert.equal([...items.values()].includes("key"), f < 5);
      assert.equal(
        foes.some((e) => e.kind === "king"),
        f === 5,
      );
      const positions = [start, ...items.keys(), ...foes.map((e) => e.pos)];
      assert.equal(new Set(positions).size, positions.length);
      for (const p of positions) assert.ok(cells.has(p));
      const signature = JSON.stringify([...cells]);
      assert.ok(!layouts.has(signature), "reused floor in delve " + n);
      layouts.add(signature);
    }
    assert.ok(draws <= 512);
    for (; draws < 512; draws++) random();
  }
});

test("Scout clears delve one through the guardian and crown", () => {
  const g = play(dungeon, rng());
  const floors = [
    "ADDRDDDDDDALAUURAUUUUURRRRARURRRDDDLDDDDDDRRRRRRRARRR",
    "URRRRRRDRARRRRRRRRRRRRRLLLLLLDDDLLLDDDDLLLLLLDLLLAAURRRRRRURRRUUUUUURRRRRRRDDRRRDDDDDRDL",
    "DDDLDDDDDRAUUULUUUUURRRRRRARRURARRRRRRRRRDRARDDDDDADDDD",
    "DDDLDDDDDRRARRRRRRRRARDARLLLLLLUULLLLUUUUURRRRRRRRRARURRDRRRRRRADRRRADDDDDDR",
    "URRRRRARRRRRARRRRRRRRADRDDRRDDDDDLADLLLALLBARLLLLLLLDARRRRRRRRR",
  ];
  g.sample();
  for (const moves of floors) {
    const before = g.score;
    g.taps(moves);
    assert.ok(g.score > before);
    g.sample();
  }
  g.taps("A");
  assert.equal(g.final, 4400);
});

test("Map inspection and idle time spend no combat turns", () => {
  const g = play(dungeon, rng());
  g.taps("ADDRDDDDDD");
  g.taps("B");
  g.hold("", 3000);
  g.taps("B");
  g.hold("", 50);
  g.taps("ALA");
  assert.equal(g.score, 100);
  const uninterrupted = play(dungeon, rng());
  uninterrupted.taps("ADDRDDDDDDALA");
  uninterrupted.hold("", 3104);
  g.hold("", 50); // Let both pickup notifications fade before comparing.
  assert.deepEqual(g.sample(), uninterrupted.sample());
});

test("High scores unlock alternate kits while the starting choice stays the Scout", () => {
  function title(best, keys) {
    const g = play(dungeon, rng(), best);
    g.taps(keys + "A");
    g.hold("", 50);
    return g.sample();
  }
  assert.deepEqual(title(0, "D"), title(2000, ""));
  assert.notDeepEqual(title(500, "D"), title(0, ""));
  assert.notDeepEqual(title(1500, "U"), title(500, "U"));
  assert.notDeepEqual(title(0, "R"), title(0, ""));
});
