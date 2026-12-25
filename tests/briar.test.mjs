import { test } from "node:test";
import assert from "node:assert/strict";
import { play } from "./play.mjs";
import briar from "../src/carts/briar.ts";
import { pet } from "../src/display.ts";

test("walk, run and idle poses animate for each companion", () => {
  const faces = new Set();
  try {
    for (const kind of ["CAT", "DOG", "BUNNY"]) {
      pet.select(kind);
      const game = play(briar);
      function sprite() {
        const pixels = game.sample();
        return Array.from({ length: 24 }, (_, j) =>
          pixels.slice((50 + j) * 128 + 57, (50 + j) * 128 + 72).join(""),
        ).join("");
      }
      faces.add(sprite());
      game.hold("", 36);
      assert.notEqual(sprite(), [...faces].at(-1));
      for (const keys of ["R", "RB"]) {
        const poses = new Set();
        for (let i = 0; i < 10; i++) {
          game.hold(keys);
          poses.add(sprite());
        }
        assert.ok(poses.size >= 6);
      }
    }
    assert.equal(faces.size, 3);
  } finally {
    pet.select("CAT");
  }
});

test("rescue the three fireflies through the vines, then ring the bell", () => {
  const g = play(briar);
  const walk = (path) => {
    for (const [, d, n] of path.matchAll(/([UDLR])(\d+)/g))
      g.hold(d, Number(n) * 10);
  };
  const slash = () => {
    g.hold("A");
    g.hold("", 9);
  };
  walk("L6U2L2U5L1");
  g.hold("U", 1);
  assert.equal(g.score, 0);
  slash();
  walk("U3L1");
  assert.equal(g.score, 100);
  walk("R1D3R4D1R15U1");
  slash();
  walk("U3");
  assert.equal(g.score, 200);
  walk("D4L2D5L2D1L6D2");
  slash();
  walk("D4");
  slash();
  walk("D2");
  assert.equal(g.score, 310);
  walk("U9");
  for (let i = 0; i < 90 && g.final === undefined; i++) g.hold("");
  assert.equal(g.final, 460);
});
