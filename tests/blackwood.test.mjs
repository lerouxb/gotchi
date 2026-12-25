import { test } from "node:test";
import assert from "node:assert/strict";
import { play } from "./play.mjs";
import blackwood from "../src/carts/blackwood.ts";
import { gfx } from "../src/display.ts";

function open() {
  let seed = 1;
  const game = play(blackwood, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  // Dots wait for the beast's response after spending the last playable card.
  function route(s) {
    for (const key of s)
      if (key === ".") game.hold("", 14);
      else game.taps(key);
    game.sample();
  }
  return { game, route };
}

test("draft Ember, Howl, Oak and Ram and defeat all five beasts", () => {
  const { game, route } = open();
  const battles = [
    "ARRARAA.RA",
    "AARRARAA.RRARA.RRAAAA.RRA",
    "RRAARRARAA.RRRARAA",
    "ARRARA.AARAA.RRARRARA.RRARARA",
    "RARRARRAA.RRARAA.RARRARAA.RARRAA.RARA",
  ];
  battles.forEach((s, i) => {
    route(s);
    assert.equal(Math.floor(game.score / 100), i + 1);
  });
  game.hold("A");
  assert.equal(game.final, 504);
});

test("browsing the deck suspends the enemy turn", () => {
  const { game, route } = open();
  route("AB");
  const before = game.sample();
  route("Q");
  const deck = game.sample();
  game.hold("", 100);
  assert.deepEqual(game.sample(), deck);
  route("RRR");
  assert.notDeepEqual(game.sample(), deck);
  game.hold("B");
  assert.deepEqual(game.sample(), before);
});

test("passing without block takes damage and ends the run", () => {
  const { game, route } = open();
  route("AB.B.B.B.B.B.");
  game.hold("A");
  assert.equal(game.final, 0);
});

test("a full block prevents Web and the camp offers a rest alternative", () => {
  function encounter(block) {
    let seed = 1;
    const cart = blackwood.create();
    const noop = () => {};
    const api = {
      setScore: noop,
      beep: noop,
      sound: noop,
      vibrate: noop,
      play: noop,
      rand() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      },
    };
    function send(key) {
      api.input = Object.fromEntries(
        ["up", "down", "left", "right", "a", "b", "gameMenu"].map((k, i) => [
          k,
          { pressed: key === "UDLRABQ"[i], held: key === "UDLRABQ"[i] },
        ]),
      );
      cart.update(api, 1 / 30);
    }
    function labels() {
      const all = [];
      cart.draw({ ...gfx, text: (s) => all.push(s) });
      return all.join(" ");
    }
    for (const key of "ARRARAA...............RA") send(key);
    assert.match(labels(), /REST/);
    send("A");
    assert.match(labels(), /WEB/);
    if (block) for (const key of "ARRARAA") send(key);
    else send("B");
    for (let i = 0; i < 15; i++) send("");
    return labels();
  }
  assert.match(encounter(false), /SAP 2/);
  assert.match(encounter(true), /SAP 3/);
});
