import { test } from "node:test";
import assert from "node:assert/strict";
import windpost from "../src/carts/windpost.ts";
import belltide from "../src/carts/belltide.ts";
import { play } from "./play.mjs";

test("Windpost delivers nine letters on one continuous four-life run", () => {
  // Each leg holds Right: walk frames, then jump (optionally with B), then flight frames including takeoff.
  const routes = [
    [
      [29, 0, 26],
      [3, 0, 51],
      [23, 0, 25],
      [4, 1, 66],
      [8, 0, 33],
    ],
    [
      [19, 0, 25],
      [0, 0, 60],
      [12, 0, 33],
      [1, 0, 32],
      [0, 0, 23],
      [9, 0, 61],
      [21, 0, 33],
    ],
    [
      [19, 0, 24],
      [6, 0, 51],
      [11, 0, 63],
      [15, 0, 33],
      [0, 0, 32],
      [0, 1, 32],
      [0, 0, 61],
      [25, 0, 54],
      [14, 0, 0],
    ],
  ];
  const game = play(windpost);
  for (const [level, route] of routes.entries()) {
    for (const [walk, glide, flight] of route) {
      game.hold("R", walk);
      if (flight) {
        game.hold(glide ? "RAB" : "RA");
        game.hold(glide ? "RB" : "R", flight - 1);
      }
      game.sample();
    }
    assert.ok(
      game.score >= (level + 1) * 500,
      "missed delivery on island " + (level + 1),
    );
    game.hold("", 65);
  }
  assert.equal(game.final, 1775);
});

test("Windpost falling four times ends a round", () => {
  const game = play(windpost);
  for (let t = 0; t < 400 && game.final === undefined; t++) game.hold("R");
  assert.equal(game.final, 0);
});

const routes = [
  "UURARRUURR",
  "UURRRLLUURRRR",
  "UUARRRAUURR",
  "URUARRURDUUR",
  "UUURRDDDUULULDDDRDRRLUUUARRRDDLUURU",
  "UURUDRRDUUUALLDDLDDRRRRULURLUURR",
];
test("Bell Tide blocks a flood underfoot and can undo the tide and a push", () => {
  const game = play(belltide);
  game.taps("A");
  const initial = game.sample();
  game.taps("AB");
  assert.deepEqual(game.sample(), initial);
  game.taps("UURAR");
  game.taps("A");
  game.taps("RUURR");
  assert.ok(game.score > 0);
  game.taps("AUUR");
  const before = game.sample();
  game.taps("RB");
  assert.deepEqual(game.sample(), before);
});
function crossing(caller) {
  const game = play(belltide);
  for (const route of routes) {
    const before = game.score;
    game.taps("A" + route);
    assert.ok(game.score > before);
    game.sample();
  }
  game.taps(caller + "A");
  const ending = game.sample();
  game.taps("A");
  assert.equal(game.final, game.score);
  return ending;
}
test("Bell Tide has a solution for all six rooms and two different endings", () => {
  assert.notDeepEqual(crossing(""), crossing("R"));
});
