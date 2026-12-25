import { test } from "node:test";
import assert from "node:assert/strict";
import cart from "../src/carts/echoGrove.ts";
import { play } from "./play.mjs";

function open() {
  let n = 0;
  // The second call excludes the first animal. These rolls give URDL in order.
  return play(cart, () => [0, 0, 0.5, 0.75, 0, 0.25, 0.5, 0.75, 0, 0.25][n++]);
}
for (const reverse of [false, true]) {
  test("ten calls in " + (reverse ? "reverse" : "normal") + " order", () => {
    const g = open();
    if (reverse) g.taps("R");
    g.taps("A");
    for (let length = 3; length <= 10; length++) {
      g.hold("", 200);
      g.sample();
      const keys = "URDLURDLUR".slice(0, length);
      g.taps(reverse ? [...keys].reverse().join("") : keys);
      assert.ok(g.score > 0);
      g.hold("", 32);
    }
    g.hold("A");
    assert.equal(g.final, reverse ? 1120 : 600);
  });
}
test("practice pauses a partial answer and replay restarts it only once", () => {
  const g = open();
  g.taps("A");
  g.hold("", 90);
  g.taps("UB");
  g.hold("", 90);
  g.taps("BUQLLDBRD");
  assert.equal(g.score, 30);
});
test("three mistakes end a run after retrying the same tune", () => {
  const g = open();
  g.taps("A");
  for (let i = 0; i < 3; i++) {
    g.hold("", 90);
    g.taps("L");
    g.sample();
    g.hold("", 36);
  }
  g.hold("A");
  assert.equal(g.final, 0);
});
test("practice plays four different calls and opens options without starting a run", () => {
  const game = cart.create();
  const notes = [];
  let menus = 0;
  const api = {
    setScore() {},
    play(seq) {
      notes.push(JSON.stringify(seq));
    },
    openGameMenu() {
      menus++;
    },
  };
  game.init(api);
  for (const press of ["gameMenu", "up", "right", "down", "left", "a"]) {
    api.input = Object.fromEntries(
      ["gameMenu", "up", "right", "down", "left", "a", "b"].map((key) => [
        key,
        { pressed: key === press, held: key === press },
      ]),
    );
    game.update(api, 1 / 30);
  }
  assert.equal(new Set(notes).size, 4);
  assert.equal(menus, 1);
});
