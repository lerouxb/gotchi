import { test } from "node:test";
import assert from "node:assert/strict";
import cart from "../src/carts/hexwheel.ts";
import { play } from "./play.mjs";
import { gfx } from "../src/display.ts";

function open(values, best = 0) {
  let calls = 0;
  const g = play(cart, () => values[calls++ % values.length], best);
  return { game: g, calls: () => calls };
}
test("a held blade survives the respin, the journal freezes it, and triple blades win", () => {
  const { game: g, calls } = open([0, 0, 0, 0.25, 0.125, 0, 0, 0]);
  g.hold("A");
  g.hold("", 20);
  assert.equal(calls(), 3);
  g.taps("B");
  const locked = g.sample();
  g.hold("Q");
  const book = g.sample();
  g.hold("", 50);
  assert.deepEqual(g.sample(), book);
  g.taps("R");
  assert.notDeepEqual(g.sample(), book);
  g.hold("B");
  assert.deepEqual(g.sample(), locked);
  g.hold("A");
  g.hold("", 15);
  assert.equal(calls(), 5);
  g.hold("A");
  g.hold("", 17);
  assert.equal(g.score, 100);
  assert.equal(calls(), 8);
  g.sample();
});
test("five fights, four distinct relic drafts and a victory bonus", () => {
  const blades = [0, 0.25, 0.125];
  // Force Cloak and Ruby into the first slots of the two opening drafts.
  const { game: g } = open([
    ...blades,
    0.75,
    0,
    0,
    ...blades,
    0.6,
    0,
    0,
    ...Array(8).fill(blades).flat(),
  ]);
  for (let room = 1; room <= 5; room++) {
    g.hold("A");
    g.hold("", 20);
    for (let turn = 0; turn < 3; turn++) {
      g.hold("D");
      g.hold("", 17);
      if (g.score >= 100 * room) break;
      g.hold("", 20);
    }
    assert.equal(Math.floor(g.score / 100), room);
    g.sample();
  }
  g.hold("A");
  assert.ok(g.final >= 500);
});
test("pure blade triples without healing or block fall to the Crown", () => {
  const { game: g } = open([0, 0.25, 0.125]);
  g.hold("A");
  for (let i = 0; i < 32 && g.final === undefined; i++) {
    g.hold("", 20);
    g.hold("D");
    g.hold("", 17);
    g.hold("A");
  }
  assert.equal(g.final, 400);
});
test("cleared rooms unlock starter choices and successive launches change the roll stream", () => {
  for (const [best, starter] of [
    [0, "FANG"],
    [100, "SHELL"],
    [300, "SPARK"],
  ]) {
    const game = cart.create();
    let saved = "3",
      draws = 0;
    const api = {
      bestScore: best,
      load: () => saved,
      save: (v) => {
        saved = v;
        return true;
      },
      rand: () => {
        draws++;
        return 0;
      },
      setScore() {},
      sound() {},
    };
    game.init(api);
    const press = (k) => {
      api.input = Object.fromEntries(
        ["left", "right", "up", "down", "a", "b", "gameMenu"].map((key) => [
          key,
          { pressed: k === key, held: k === key },
        ]),
      );
      game.update(api, 1 / 30);
    };
    press("left");
    const labels = [];
    game.draw({ ...gfx, text: (s) => labels.push(s) });
    assert.ok(labels.some((s) => s.includes(starter)));
    press("a");
    assert.equal(saved, "4");
    assert.equal(draws, 6);
  }
});
