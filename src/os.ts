import type { CartAPI, InputState } from "./types";
import { library } from "./carts";
import { gfx as g, cartTitle, pattern, pet, owner } from "./display";
import * as fx from "./audio";

type Key = keyof InputState;
export type MenuKey = "system" | "gameMenu";
type Mode = "game" | "over" | "library" | "error";
let mode: Mode = "library";
let cursor = 0;
let cart: (typeof library)[number]["cart"] = library[0]!.cart;
let menu: MenuKey | null = null;
let panel: "page" | "characters" | null = null;
let editingPet = false;
let selected = 0,
  score = 0,
  seed = 1;
let run = cart.create();
// Keep the initial frame up until the player starts. Retries go straight to play.
let waiting = true;
export let closed = false;
export let testing = false;
const bestKey = (id: string) => "pip.best.v1." + id;
const scores = new Map(
  library.map(({ cart: { meta } }) => [
    meta.id,
    Number(localStorage.getItem(bestKey(meta.id))) || 0,
  ]),
);
const best = (id: string) => scores.get(id) ?? 0;
const petKey = "pip.pet.v1";
const ownerKey = "pip.owner.v1";
pet.select(localStorage.getItem(petKey) ?? "");
owner.select(localStorage.getItem(ownerKey) ?? "");
const held = new Map<string, Key>();
const taps = new Set<Key>();
const keys: Key[] = ["up", "down", "left", "right", "a", "b", "gameMenu"];

function snapshot() {
  const active = new Set(held.values());
  const state = Object.fromEntries(
    keys.map((k) => [k, { held: active.has(k), pressed: taps.has(k) }]),
  ) as unknown as InputState;
  taps.clear();
  return state;
}
let input = snapshot();
export function clear() {
  held.clear();
  taps.clear();
  document
    .querySelectorAll(".held")
    .forEach((el) => el.classList.remove("held"));
}
export function release(source: string) {
  const key = held.get(source);
  held.delete(source);
  if (key && !Array.from(held.values()).includes(key))
    document
      .querySelector('[data-key="' + key + '"]')
      ?.classList.remove("held");
}
function setMenu(next: MenuKey | null) {
  clear();
  fx.stop();
  menu = next;
  panel = null;
  selected = 0;
}
function transition(next: Mode) {
  setMenu(null);
  mode = next;
}
export function lid() {
  closed = !closed;
  clear();
  fx.stop();
}
export function test(value: boolean) {
  testing = value;
  clear();
  fx.stop();
}
export function move(source: string, next: Key) {
  if (held.has(source) && held.get(source) !== next) {
    release(source);
    press(source, next);
  }
}
export function press(source: string, key: Key | MenuKey) {
  if (closed || testing) return false;
  if (
    key === "gameMenu" &&
    (mode === "library" || mode === "error" || menu === "system")
  )
    return false;
  if (
    key === "system" ||
    (key === "gameMenu" && (menu || mode !== "game" || !run.handlesGameButton))
  ) {
    setMenu(menu === key ? null : key);
    return true;
  }
  if (!Array.from(held.values()).includes(key)) taps.add(key);
  held.set(source, key);
  document.querySelector('[data-key="' + key + '"]')?.classList.add("held");
  return false;
}
const api: CartAPI = {
  get utcDay() {
    return Math.floor(Date.now() / 86400000);
  },
  openGameMenu() {
    if (mode === "game" && !menu) setMenu("gameMenu");
  },
  sequencer: fx.sequencer,
  load() {
    try {
      return localStorage.getItem("pip.save.v1." + cart.meta.id);
    } catch {
      return null;
    }
  },
  save(data) {
    try {
      localStorage.setItem("pip.save.v1." + cart.meta.id, data);
      return true;
    } catch {
      return false;
    }
  },
  recall(fact) {
    try {
      return localStorage.getItem("pip.memory.v1." + fact);
    } catch {
      return null;
    }
  },
  remember(fact, value) {
    try {
      localStorage.setItem("pip.memory.v1." + fact, value);
      return true;
    } catch {
      return false;
    }
  },
  get bestScore() {
    return best(cart.meta.id);
  },
  get input() {
    return input;
  },
  rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  },
  beep: (frequency, duration) => fx.play([[frequency, duration]]),
  sound: (n) => fx.play([n]),
  play: fx.play,
  vibrate: fx.vibrate,
  setScore(value) {
    if (mode === "game") score = value;
  },
  gameOver(value) {
    if (mode !== "game") return;
    score = value;
    transition("over");
    const id = cart.meta.id;
    scores.set(id, Math.max(score, best(id)));
    localStorage.setItem(bestKey(id), String(best(id)));
  },
};
let resultFrame = 0;
function restart(showTitle = false) {
  transition("game");
  resultFrame = 0;
  seed = 1;
  score = 0;
  input = snapshot();
  run = cart.create();
  waiting = showTitle && !run.animatedTitle;
  run.init(api, showTitle);
}
run.init(api);

function entries() {
  const back = mode === "game" ? "RESUME" : "BACK";
  if (menu === "system")
    return [back, "VOLUME", "VIBRATE", "CHARACTERS", "LIBRARY"];
  const pages =
    run.menuPages?.slice(0, 3).map((page) => page.label.slice(0, 10)) ?? [];
  return [back, "RESTART", ...pages];
}
export function update() {
  if (closed || testing) return;
  input = snapshot();
  const { up, down, left, right, a, b } = input;
  if (menu) {
    if (panel) {
      if (b.pressed) {
        clear();
        panel = null;
      } else if (panel === "characters") {
        if (up.pressed || down.pressed) editingPet = !editingPet;
        if (a.pressed || left.pressed || right.pressed) {
          const target = editingPet ? pet : owner;
          target.cycle(left.pressed ? -1 : 1);
          localStorage.setItem(editingPet ? petKey : ownerKey, target.name);
        }
      }
      return;
    }
    if (b.pressed) {
      setMenu(null);
      return;
    }
    const count = entries().length;
    selected =
      (selected + Number(down.pressed) - Number(up.pressed) + count) % count;
    if (selected === 0 && a.pressed) setMenu(null);
    else if (
      menu === "system" &&
      (a.pressed || left.pressed || right.pressed)
    ) {
      if (selected === 1) fx.changeVolume(left.pressed ? -1 : 1);
      if (selected === 2) fx.toggleMotor();
      if (selected === 3 && a.pressed) {
        panel = "characters";
        editingPet = false;
      }
      if (selected === 4 && a.pressed) transition("library");
    } else if (menu === "gameMenu" && a.pressed) {
      if (selected === 1) restart();
      else panel = "page";
    }
    return;
  }
  if (mode === "library") {
    const direction =
      Number(down.pressed || right.pressed) -
      Number(up.pressed || left.pressed);
    cursor = (cursor + direction + library.length) % library.length;
    if (direction) api.beep(550 + cursor * 55, 40);
    if (a.pressed) {
      cart = library[cursor]!.cart;
      restart(true);
    }
  } else if (mode === "game") {
    if (waiting && !keys.some((key) => input[key].pressed)) return;
    waiting = false;
    run.update(api, 1 / 30);
  } else if (a.pressed) restart();
  else if (b.pressed) transition("library");
  else if (mode === "over") resultFrame++;
}

function title(label: string, game = false) {
  g.rect(0, 0, 128, 26, 1, true);
  if (game) cartTitle(label, 6, 0, true);
  else g.text(label, 65 - 6 * label.length, 6, 0, 2);
}
export function draw() {
  if (closed) return;
  g.clear();
  if (testing) return pattern();
  if (panel === "characters") {
    title("CHARACTERS");
    g.owner(16, 33, 3);
    g.pet(75, 45, 3);
    g.text("YOU", 26, 76);
    g.text("PET", 86, 76);
    g.rect(editingPet ? 65 : 3, 29, 60, 59);
    const name = editingPet ? pet.name : owner.name;
    g.text("<", 5, 94, 1, 2);
    g.text(name, 65 - 6 * name.length, 94, 1, 2);
    g.text(">", 113, 94, 1, 2);
    g.text("UP/DOWN SWAP  X BACK", 4, 117);
    return;
  }
  if (panel === "page") {
    run.menuPages?.[selected - 2]?.draw(g);
    g.rect(0, 114, 128, 14, 1, true);
    g.text("X BACK", 46, 118, 0);
    return;
  }
  if (menu) {
    title(menu === "system" ? "HOME" : cart.meta.title, menu === "gameMenu");
    entries().forEach((name, i) => {
      const y = 31 + 19 * i;
      if (selected === i) g.rect(2, y - 2, 124, 18, 1, true);
      const color = selected === i ? 0 : 1;
      g.text(name, 6, y, color, 2);
      if (menu === "system" && (i === 1 || i === 2))
        g.text(
          i === 1 ? fx.levels[fx.volume]! : fx.vibration ? "ON" : "OFF",
          96,
          y + 4,
          color,
        );
    });
  } else if (mode === "game") {
    run.draw(g);
  } else if (mode === "library") {
    g.rect(0, 0, 128, 16, 1, true);
    g.pet(4, 3, 1, 0);
    g.text("LIBRARY", 23, 4, 0);
    const count = "< " + (cursor + 1) + "/" + library.length + " >";
    g.text(count, 128 - count.length * 6, 4, 0);
    const start = Math.max(0, Math.min(cursor - 1, library.length - 4));
    library.slice(start, start + 4).forEach(({ cart: { meta } }, i) => {
      const active = cursor === start + i,
        y = 21 + i * 20;
      if (active) g.rect(0, y - 2, 123, 18, 1, true);
      cartTitle(meta.title, y, active ? 0 : 1);
    });
    g.line(126, 19, 126, 97);
    g.rect(
      125,
      19 + Math.round((cursor * 69) / (library.length - 1)),
      3,
      10,
      1,
      true,
    );
    g.line(2, 100, 125, 100);
    const entry = library[cursor]!;
    g.text(entry.genre, 4, 105);
    g.text("BEST " + best(entry.cart.meta.id), 4, 117);
    g.rect(84, 106, 42, 17, 1, true);
    g.text("Z PLAY", 88, 111, 0);
  } else {
    if (mode === "over" && run.drawResult)
      return run.drawResult(g, resultFrame);
    title(mode === "error" ? "ERROR" : "ROUND END");
    g.text("SCORE " + score, 5, 38, 1, 2);
    g.text("BEST " + best(cart.meta.id), 5, 61, 1, 2);
    g.text("Z RETRY", 12, 91, 1, 2);
    g.text("X LIBRARY", 12, 114);
  }
}
export function fail(error: unknown) {
  transition("error");
  console.error(error);
}
