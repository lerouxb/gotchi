import { test } from "node:test";
import assert from "node:assert/strict";
import cart from "../src/carts/sunlance.ts";
import { play } from "./play.mjs";

test("Sunlance ends an undefended run and records zero", () => {
  const g = play(cart);
  for (let t = 0; t < 500 && g.final === undefined; t++) g.hold("");
  assert.equal(g.final, 0);
});

test("the emergency pulse is spent once, even on repeated taps", () => {
  const g = play(cart);
  const ready = () => g.sample().slice(128, 1280);
  g.hold("");
  const full = ready();
  g.taps("Q");
  const spent = ready();
  assert.notDeepEqual(full, spent);
  g.hold("", 30);
  g.taps("Q");
  assert.deepEqual(ready(), spent);
});

test("a keyboard route breaks both carrier guns, opens the core and enters sector two", () => {
  const g = play(cart);
  // Sweep across the deck firing, using the lance once per recharge.
  for (let t = 0; t <= 1150; t++) {
    const dir = Math.floor((t + 24) / 48) % 2 ? "L" : "R";
    g.hold("A" + dir + (t % 280 === 45 ? "B" : "") + (t === 1000 ? "Q" : ""));
    if (t === 840) assert.equal(g.score, 910);
    if (t === 894) assert.equal(g.score, 1160);
  }
  assert.equal(g.score, 1410);
  g.hold("AL", 2);
  g.hold("A", 62);
  g.hold("AR", 11);
  g.hold("A", 74);
  g.hold("AB");
  g.hold("A", 10);
  assert.equal(g.score, 2410);
  g.hold("", 60);
  assert.equal(g.final, undefined);
  const next = g.sample();
  const fresh = play(cart);
  fresh.hold("");
  // Both pulse and beam are available again.
  assert.deepEqual(
    next.slice(128 + 76, 128 + 127),
    fresh.sample().slice(128 + 76, 128 + 127),
  );
});
