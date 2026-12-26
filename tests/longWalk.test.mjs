import { test } from "node:test";
import assert from "node:assert/strict";
import { gfx } from "../src/display.ts";
import longWalk, { trail } from "../src/carts/longWalk.ts";
import { play } from "./play.mjs";

function random(seed) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function open(store = {}, seed = 1) {
  const run = longWalk.create();
  const game = play(
    {
      create: () => ({
        ...run,
        init(api) {
          run.init(
            Object.assign(api, {
              load: () => store.raw,
              save(raw) {
                if (store.full) return false;
                store.raw = raw;
                return true;
              },
            }),
          );
        },
      }),
    },
    random(seed),
  );
  const state = () => JSON.parse(store.raw);
  const lines = [];
  const display = {
    ...gfx,
    text(s, x, y, ink, scale = 1) {
      assert.ok(
        x >= 0 &&
          y >= 0 &&
          x + s.length * 6 * scale - 1 <= 128 &&
          y + 7 * scale <= 128,
        s,
      );
      lines.push(s);
    },
  };
  for (const page of run.menuPages) page.draw(display);
  function press(keys = "") {
    game.taps(keys);
    lines.length = 0;
    gfx.clear();
    if (game.final === undefined) run.draw(display);
    else run.drawResult(display, 0);
    return lines.join(" ");
  }
  return { game, press, state };
}

// Find a route from the terrain alone, independent of the pet's scent map.
function path(t, from, to, avoid) {
  const queue = [[from, ""]],
    seen = new Set([from]);
  for (const [p, keys] of queue) {
    if (p === to) return keys;
    for (const [d, k] of [
      [1, "R"],
      [21, "D"],
      [-1, "L"],
      [-21, "U"],
    ]) {
      const next = p + d;
      if (
        next === avoid ||
        !t.open.has(next) ||
        seen.has(next) ||
        Math.abs((next % 21) - (p % 21)) > 1
      )
        continue;
      seen.add(next);
      queue.push([next, keys + k]);
    }
  }
  assert.fail("unreachable " + to);
}

test("every page can be tracked before camp and still earn daylight", () => {
  for (const rand of [
    random(1),
    random(577),
    random(42),
    () => 0,
    () => 0.99999,
  ]) {
    const plan = Array.from({ length: 630 }, () => Math.floor(rand() * 65536));
    for (let day = 0; day < 30; day++) {
      const t = trail(plan, day);
      const page = path(t, 42, t.page, t.camp);
      const end = path(t, t.page, t.camp);
      assert.equal(t.scent[42], page.length);
      assert.ok(page.length + end.length + 2 <= t.light);
    }
  }
});

test("a complete walk survives a reload at every camp and reaches 90 points", () => {
  const store = {};
  let g = open(store);
  assert.match(g.press("A"), /GRAN LEFT/);
  g.press("A");
  for (let d = 0; d < 30; d++) {
    const s = g.state();
    assert.equal(s.day, d);
    const t = trail(s.plan, d);
    assert.match(g.press("B"), /FOLLOW PET/);
    g.game.sample();
    const route = path(t, s.pos, t.page, t.camp);
    assert.match(g.press(route.slice(0, -1)), /STEP ON PAGE/);
    assert.match(g.press(route.at(-1)), /GRAN \/ PAGE/);
    g.press("A");
    assert.match(g.press(path(t, t.page, t.camp)), /PAGE FOUND BY SUNDOWN/);
    const save = store.raw;
    g = open(store, 100 + d);
    assert.match(g.press("A"), /SAVED/);
    assert.match(g.press("BL"), new RegExp("GRAN / PAGE " + (d + 1) + " "));
    g.press("B");
    assert.equal(store.raw, save);
    g.press("A");
  }
  assert.match(g.press("A"), /30 PAGES +30 SUNS SCORE 90\/90/);
  assert.equal(g.game.final, 90);
});

test("a fresh turn interrupts a held direction between repeats", () => {
  const g = open();
  g.press("AA");
  g.game.hold("R", 15);
  assert.equal(g.state().pos, 45);
  g.game.hold("RU");
  assert.equal(g.state().pos, 24);
  assert.equal(g.state().moves, 4);
});

test("blocked steps, map browsing and repeated sniffing cost no extra light", () => {
  const store = {};
  const g = open(store);
  g.press("AALBB");
  assert.equal(g.state().moves, 2);
  g.press("R");
  const before = store.raw;
  g.press("ALRB");
  g.game.hold("", 900);
  assert.equal(store.raw, before);
  const next = open(store, 99);
  assert.match(next.press("A"), /FOLLOW PET/);
  assert.deepEqual(next.state(), g.state());
  assert.equal(next.state().pet, 42);
  assert.equal(next.state().pos, 43);
  assert.equal(next.state().moves, 3);
});

test("a night crossing without a page still unlocks the next morning", () => {
  const g = open();
  g.press("AA");
  const s = g.state(),
    t = trail(s.plan, 0);
  assert.match(g.press("RL".repeat(t.light)), /NIGHT/);
  g.game.sample();
  assert.match(
    g.press(path(t, s.pos, t.camp, t.page)),
    /PAGE MISSED UNDER THE STARS/,
  );
  assert.match(g.press("BL"), /A MISSING LEAF/);
  assert.match(g.press("BA"), /D2 MEADOW/);
  assert.equal(g.state().sunsets, 0);
  assert.equal(g.state().moves, 0);
});

test("starting over requires confirmation and replaces the old trail", () => {
  const store = {};
  open(store).press("AAR");
  const before = store.raw,
    next = open(store);
  assert.match(next.press("B"), /REPLACES/);
  assert.match(next.press("B"), /RESUME/);
  assert.equal(store.raw, before);
  next.press("BA");
  assert.equal(next.state().moves, 0);
  assert.notDeepEqual(next.state().plan, JSON.parse(before).plan);
});

test("a stale walker can reload a newer trail or keep playing without overwriting it", () => {
  const store = {};
  const first = open(store);
  first.press("AA");
  const original = store.raw;
  const stale = open(store);
  const reset = open(store);
  first.press("BR");
  const latest = store.raw;
  assert.match(stale.press("AR"), /SAVE CHANGED/);
  assert.equal(store.raw, latest);
  assert.match(stale.press("A"), /FOLLOW PET/);
  stale.press("R");
  assert.equal(stale.state().pos, 44);
  assert.equal(stale.state().moves, 4);

  const after = store.raw;
  assert.match(reset.press("BA"), /SAVE CHANGED/);
  assert.match(reset.press("BAR"), /UNSAVED/);
  assert.equal(store.raw, after);
  store.raw = original;
  assert.match(reset.press("L"), /UNSAVED/);
  assert.equal(store.raw, original);
});

test("save failure can be retried or dismissed without claiming progress was saved", () => {
  const store = { full: true };
  const g = open(store);
  assert.match(g.press("A"), /COULD NOT SAVE/);
  store.full = false;
  g.press("AA");
  const before = store.raw;
  store.full = true;
  assert.match(g.press("R"), /COULD NOT SAVE/);
  assert.match(g.press("BL"), /UNSAVED/);
  assert.equal(store.raw, before);
  store.full = false;
  assert.doesNotMatch(g.press("R"), /UNSAVED/);
  assert.equal(g.state().moves, 3);
});

test("bad saves cannot strand a walker or fill future journal entries", () => {
  const g = open();
  g.press("AA");
  for (const patch of [
    { pos: -1 },
    { plan: [] },
    { pet: 42 },
    { day: 30 },
    { pages: 2 },
    { sunsets: 1 },
    { moves: -1 },
    { trip: 999999 },
  ]) {
    const { press } = open({ raw: JSON.stringify({ ...g.state(), ...patch }) });
    assert.match(press(), /Z SET OUT/);
  }
  assert.match(open({ raw: "{" }).press(), /Z SET OUT/);
});
