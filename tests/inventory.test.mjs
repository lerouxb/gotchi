import assert from "node:assert/strict";
import { test } from "node:test";
import inventory, { effects } from "../src/carts/inventory.ts";
import { gfx } from "../src/display.ts";
import { play } from "./play.mjs";

function open(store = {}) {
  let seed = 1;
  const run = inventory.create();
  const game = play(
    {
      create: () => ({
        ...run,
        init(api) {
          api.load = () => store.raw;
          api.save = (value) => {
            store.raw = value;
            return true;
          };
          run.init(api);
        },
      }),
    },
    () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    },
  );
  const lines = [];
  const screen = {
    ...gfx,
    text(s, x, y, ink, scale = 1) {
      assert.ok(
        x >= 0 &&
          x + s.length * 6 * scale - 1 <= 128 &&
          y >= 0 &&
          y + 7 * scale <= 128,
        s,
      );
      lines.push(s);
    },
  };
  for (const page of run.menuPages) page.draw(screen);
  function press(keys) {
    for (const key of keys) {
      game.taps(key);
      lines.length = 0;
      if (game.final === undefined) run.draw(screen);
      else run.drawResult(screen, 0);
    }
    return lines.join(" ");
  }
  return { game, press };
}

test("a swap previews the actual blow, cancel restores the pack, then only one swap per turn", () => {
  const { game, press } = open();
  assert.match(press("A"), /HIT 4 DEF 6 SAFE/);
  const before = game.sample();
  assert.match(press("AL"), /HIT 10 DEF 6 SAFE STONE X2/);
  press("BR");
  assert.deepEqual(game.sample(), before);
  assert.match(press("ALAB"), /HP 6 ATK 9 ROT 0 HIT 7 DEF 3 SAFE/);
  assert.match(press("ARA"), /HIT 4 DEF 3 -6 HP STONE X2 LOCK/);
  assert.match(press("ALA"), /EMPTY LOCK/);
  assert.match(press("B"), /YOU 26 .*HP 2 .*1 MOVE/);
});

test("the three pet paths swap with the marked slot", () => {
  for (const [keys, path] of [
    ["ABD", "RIGHT"],
    ["RABL", "DOWN"],
    ["LAB", "DIAGONAL"],
  ]) {
    assert.match(open().press(keys), new RegExp(path + " BOOST X2"));
  }
});

test("gear counts shared sides, never seams, and metal conducts across a row", () => {
  assert.equal(effects([null, "PET", "SWORD", "STONE", null, null], 3).hit, 8);
  assert.equal(
    effects(["STONE", "SWORD", "STONE", null, "PET", null], 3).hit,
    14,
  );
  assert.equal(
    effects(["SHIELD", "THORNS", null, "PET", "BISCUIT", "BELL"], 3).guard,
    9,
  );
  assert.equal(
    effects(["SHIELD", "THORNS", null, "PET", "BISCUIT", "BELL"], 3).hit,
    9,
  );
  assert.equal(
    effects(["COIL", null, "SWORD", "SHIELD", "PET", null, null, "COIL"], 4)
      .hit,
    16,
  );
  assert.equal(effects(["PET", "MOSS", null, null, null, null], 3).guard, 8);
  const skull = effects(["SKULL", "PET", "BISCUIT"], 3);
  assert.equal(skull.hit, 24);
  assert.equal(skull.cost, 2);
});

test("a drafted vial stacks rot only beside a sword and clears between fights", () => {
  const { press } = open();
  assert.match(press("AALABBRAA"), /VENOM X2 FREE/);
  assert.match(press("ALAB"), /HP 18 .*ROT 2 HIT 12/);
  assert.match(press("B"), /HP 6 .*ROT 4 HIT 12/);
  assert.match(press("B"), /BAG GREW/);
  assert.match(press("AA"), /ROT 0/);
});

test("warming a new egg twice hatches a drake", () => {
  const { press } = open();
  assert.match(press("AALABBLAA"), /EGG FREE/);
  assert.match(press("B"), /CRACKED/);
  assert.match(press("ADLAB"), /HIT 28 DEF 6 SAFE/);
  assert.match(press("L"), /DRAKE X2/);
});

test("rest caps life and skipping every reward ends the run", () => {
  const { game, press } = open();
  assert.match(press("ABBBB"), /TRAIL 2\/8 +HP 32/);
  press("ABBBBBABBBBBBBB");
  assert.match(press("ABBB"), /DEFEAT 3\/8 WON/);
  assert.equal(game.final, 306);
});

test("a corrupted run counter recovers and the next draft changes on retry", () => {
  const store = { raw: "broken" };
  const { game, press } = open(store);
  assert.equal(store.raw, "broken");
  press("AALABB");
  assert.equal(store.raw, "1");
  const next = open(store);
  next.press("AALABB");
  assert.equal(store.raw, "2");
  assert.notDeepEqual(game.sample(), next.game.sample());
});

test("hatch two eggs, boost with a biscuit and beat the Moth Queen", () => {
  const { game, press } = open();
  const fights = [
    "ARARABB",
    "LAAADRRABDADRABB",
    "LARADDARABARRABB",
    "RAAADABB",
    "AADRRADRABB",
    "RAADRRARABB",
    "RARARRARABB",
    "RAARRRADRABRRRADRRAB",
  ];
  for (const [n, route] of fights.entries()) {
    const text = press(route);
    assert.match(text, n === 7 ? /VICTORY/ : /TAKE ONE/);
    assert.equal(Math.floor(game.score / 100), n + 1);
    game.sample();
  }
  assert.equal(game.final, 825);
});
