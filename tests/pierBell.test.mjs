import { test } from "node:test";
import assert from "node:assert/strict";
import pierBell, { pages, parse } from "../src/carts/pierBell.ts";
import { play } from "./play.mjs";

// One visit: tap through every panel, pick, then tap through the reply to the rest screen.
function visit(store, day) {
  const game = play(pierBell, undefined, 0, {
    utcDay: day,
    load: () => store.save ?? null,
    save: (v) => ((store.save = v), true),
    recall: (k) => store.memory?.[k] ?? null,
    remember: (k, v) => ((store.memory = { ...store.memory, [k]: v }), true),
  });
  for (let i = 0; i < 12; i++) game.taps("A");
  return game;
}

test("Pier Bell reveals one page per day and saves before the reply", () => {
  const store = {};
  visit(store, 100);
  assert.deepEqual(parse(store.save), { picks: [0], day: 100 });
  const rest = visit(store, 100).sample();
  assert.deepEqual(parse(store.save).picks, [0], "same day stays put");
  // A missed day waits: the next page opens whenever the player returns.
  const game = play(pierBell, undefined, 0, {
    utcDay: 105,
    load: () => store.save,
    save: (v) => ((store.save = v), true),
  });
  game.taps("A");
  assert.notDeepEqual(game.sample(), rest);
  game.taps("AADA");
  assert.deepEqual(parse(store.save), { picks: [0, 1], day: 105 });
});

test("Pier Bell finishes after four pages and remembers who called the ferry", () => {
  const store = {};
  for (const [day, panels] of [2, 3, 2, 3].entries()) {
    const game = play(pierBell, undefined, 0, {
      utcDay: day,
      load: () => store.save ?? null,
      save: (v) => ((store.save = v), true),
      remember: (k, v) => ((store.memory = { [k]: v }), true),
    });
    game.taps("A".repeat(panels) + (day === 2 ? "DA" : "A") + "AAAA");
  }
  assert.equal(parse(store.save).picks.length, pages.length);
  assert.deepEqual(store.memory, { ferry: "pet" });
});

test("Bell Tide's caller changes what the ferryman says", () => {
  const story = (caller) => ({ picks: [0, 0], caller });
  const lines = (caller) =>
    pages[2].panels(story(caller)).flatMap((p) => p.lines);
  assert.ok(lines("pet").includes("THE LITTLE ONE"));
  assert.ok(!lines(null).includes("TIDE ROOMS ONCE."));
  assert.notDeepEqual(
    pages[3].choices(story("pet")),
    pages[3].choices(story("you")),
  );
});

test("Pier Bell starts fresh from a corrupt save", () => {
  for (const raw of [null, "", "{", '{"picks":[2],"day":1}', '{"picks":[]}'])
    assert.deepEqual(parse(raw), { picks: [], day: -1 });
});

test("every story line fits the screen", () => {
  const stories = [null, "pet", "you"].flatMap((caller) =>
    [0, 1].map((p) => ({ picks: [p, p, p], caller })),
  );
  for (const s of stories)
    for (const page of pages) {
      const panels = [
        ...page.panels(s),
        ...page.replies(s, 0),
        ...page.replies(s, 1),
      ];
      for (const { lines } of panels) {
        assert.ok(lines.length <= 4);
        for (const line of lines) {
          assert.ok(line.length <= 20, line);
          assert.match(line, /^[0-9A-Z:>+\-./!?*< ]*$/, line);
        }
      }
      for (const c of page.choices(s)) assert.ok(c.length <= 19, c);
    }
});
