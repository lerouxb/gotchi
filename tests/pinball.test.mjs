import { test } from "node:test";
import assert from "node:assert/strict";
import { play } from "./play.mjs";
import pinball from "../src/carts/pinball.ts";

// Read the scoreboard from the same draw calls that drive the LCD.
function table() {
  let text = [];
  const game = play({
    create() {
      const cart = pinball.create();
      return {
        ...cart,
        draw(g) {
          text = [];
          cart.draw({
            ...g,
            text(s, ...args) {
              text.push(s);
              g.text(s, ...args);
            },
          });
        },
      };
    },
  });
  function shows(label) {
    game.sample();
    assert.ok(text.includes(label), text.join(" "));
  }
  return { game, shows };
}
test("Pinball launches on release and both control layouts complete a short flip", () => {
  const launch = (key) => {
    const g = play(pinball);
    g.hold("A", 120);
    assert.equal(g.score, 0);
    g.hold("");
    g.hold(key);
    g.hold("");
    return g.sample();
  };
  assert.deepEqual(launch("L"), launch("B"));
  assert.deepEqual(launch("R"), launch("A"));
  assert.notDeepEqual(launch("L"), launch("R"));
  assert.notDeepEqual(launch("LR"), launch(""));
});
test("A full pull finds the orbit ramp and doubles subsequent points", () => {
  const { game, shows } = table();
  game.hold("A", 30);
  game.hold("", 53);
  shows("ORBIT 2X");
  assert.equal(game.score, 530);
  game.hold("", 52);
  shows("2X");
  assert.equal(game.score, 590);
});
test("Lighting three planets releases extra balls", () => {
  const { game, shows } = table();
  game.hold("A", 2);
  game.hold("", 101);
  shows("MULTIBALL");
  assert.ok(game.score >= 500);
  game.hold("", 800);
  shows("Pinball");
  shows("B 2");
});
test("An early drain auto-launches once and three turns bank the final score", () => {
  const { game, shows } = table();
  game.hold("A", 7);
  game.hold("", 105);
  shows("BALL SAVE");
  game.hold("", 500);
  shows("B 2");
  game.hold("A", 30);
  game.hold("", 600);
  shows("B 3");
  game.hold("A", 30);
  for (let i = 0; i < 600 && game.final === undefined; i++) game.hold("");
  assert.equal(game.final, game.score);
  assert.ok(game.final > 2000);
});
