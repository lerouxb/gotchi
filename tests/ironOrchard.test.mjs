import { test } from "node:test";
import assert from "node:assert/strict";
import orchard from "../src/carts/ironOrchard.ts";
import { play } from "./play.mjs";

test("radar pauses the battle and consumes controls until dismissed", () => {
  const g = play(orchard);
  g.hold("UA", 18);
  const frame = g.sample();
  g.hold("Q");
  const radar = g.sample();
  assert.notDeepEqual(frame, radar);
  g.hold("R", 100);
  assert.deepEqual(g.sample(), radar);
  g.hold("B");
  assert.deepEqual(g.sample(), frame);
});

test("turret lock lets the tank strafe without changing the firing lane", () => {
  const locked = play(orchard),
    turned = play(orchard);
  locked.hold("RB", 2);
  turned.hold("R", 2);
  for (const game of [locked, turned]) game.hold("A", 48);
  assert.equal(locked.score, 100);
  assert.equal(turned.score, 0);
});

test("break cover, bank shots and survive all three fields", () => {
  const g = play(orchard);
  // Fire up Cider Row, cover both sides of the pond, then clear the two
  // brick walls at Last Press before the enemy column closes in.
  for (let i = 0; i < 800 && g.final === undefined; i++) {
    const direction =
      i < 49
        ? "U"
        : [470, 520, 580, 658].includes(i)
          ? "R"
          : [495, 615, 700].includes(i)
            ? "L"
            : "";
    g.hold(direction + "A");
    if (i === 250) assert.equal(g.score, 500); // Three kills, one bank, four armour.
    if (i === 550) assert.equal(g.score, 1075);
  }
  assert.equal(g.final, 1875);
});

test("an undefended tank can be destroyed", () => {
  const g = play(orchard);
  for (let i = 0; i < 900 && g.final === undefined; i++) g.hold("");
  assert.equal(g.final, 0);
});
