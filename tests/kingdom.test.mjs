import { test } from "node:test";
import assert from "node:assert/strict";
import kingdom, { settlement, forecast } from "../src/carts/kingdom.ts";
import { play } from "./play.mjs";

function island(raw = null) {
  let record = raw;
  const cart = {
    create() {
      const instance = kingdom.create();
      const storage = {
        load: () => record,
        save(value) {
          record = value;
          return true;
        },
      };
      return {
        ...instance,
        init(api) {
          instance.init(Object.assign(api, storage));
        },
      };
    },
  };
  return { open: () => play(cart), state: () => JSON.parse(record) };
}

test("Harvest counts only edge neighbors and winter keeps fisheries running", () => {
  const s = settlement();
  s.tiles[13] = "Mill";
  s.tiles[10] = "Sawmill";
  s.tiles[24] = "Fishery";
  s.tiles[16] = "Garden";
  s.tiles[4] = "Mill"; // diagonal from the farm
  const next = forecast(s, 0);
  assert.equal(next.food, 14);
  assert.equal(next.wood, 13);
  assert.equal(next.joy, 7);
  assert.equal(next.people, 4);
  const winter = forecast({ ...s, turn: 3 }, 0);
  assert.equal(winter.food, 9);
  assert.equal(winter.joy, 6);
  assert.equal(s.food, 10);
});

test("Council policies, shortages and homelessness affect growth", () => {
  const s = settlement();
  const steady = forecast(s, 0),
    work = forecast(s, 1),
    party = forecast(s, 2);
  assert.equal(work.wood, steady.wood + 3);
  assert.equal(work.people, 3);
  assert.equal(party.food, steady.food - 4);
  assert.equal(party.joy, steady.joy + 2);
  assert.equal(forecast({ ...s, food: 0, turn: 3 }, 0).people, 2);
  s.tiles[11] = "Meadow";
  assert.equal(forecast(s, 0).people, 2);
});

test("Coastal rules, council previews, idle time and cancelled resets keep the save intact", () => {
  const save = island();
  const g = save.open();
  g.taps("AA");
  const initial = save.state();
  g.taps("ARRA"); // no fishing inland
  g.sample();
  g.taps("BBL");
  g.hold("", 1800);
  g.taps("B");
  assert.deepEqual(save.state(), initial);
  g.taps("AA"); // build a farm
  const farm = save.state();
  assert.equal(farm.tiles[13], "Farm");
  const resumed = save.open();
  resumed.taps("BBA");
  resumed.sample();
  assert.deepEqual(save.state(), farm);
  resumed.taps("BRA");
  const { hungry, ...projected } = forecast(farm, 1);
  assert.equal(hungry, false);
  assert.deepEqual(save.state(), projected);
  const reset = save.open();
  reset.taps("BA");
  assert.deepEqual(save.state(), settlement());
});

test("Corrupt data cannot poison a new island", () => {
  for (const bad of [
    "{",
    JSON.stringify({ ...settlement(), tiles: [] }),
    JSON.stringify({ ...settlement(), wood: -10 }),
  ]) {
    const save = island(bad);
    save.open().taps("AA");
    assert.deepEqual(save.state(), settlement());
  }
});

test("Complete four years across a reload, then finish or keep ruling", () => {
  const save = island();
  const route = [
    "AAAA",
    "LLLALLLA",
    "BA",
    "DRALLA",
    "BA",
    "RARA",
    "BA",
    "BA",
    "RARA",
    "BA",
    "RAA",
    "BA",
    "UARRRA",
    "BA",
    "BA",
    "ULLARA",
    "BA",
    "LALLA",
    "BA",
    "BA",
    "RRRUARRA",
    "BA",
    "BA",
    "LARRA",
    "BA",
    "LDDDDAA",
    "BA",
    "BA",
  ];
  const g = save.open();
  g.taps(route.slice(0, 13).join(""));
  const resumed = save.open();
  resumed.taps("A" + route.slice(13).join(""));
  resumed.sample();
  const { people, joy, turn } = save.state();
  assert.deepEqual([people, joy, turn], [14, 10, 16]);
  resumed.taps("A");
  assert.equal(resumed.final, 1011);
  const free = save.open();
  free.taps("ABBA");
  assert.equal(save.state().turn, 17);
  assert.equal(save.state().free, true);
});
