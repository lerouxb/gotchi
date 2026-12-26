import type { Cart } from "../types";
import sunlancePlus from "./sunlancePlus";
import sunlance from "./sunlance";
import ricochet from "./ricochet";
import cascade from "./cascade";
import letterpress from "./letterpress";
import echoGrove from "./echoGrove";
import blackwood from "./blackwood";
import hexwheel from "./hexwheel";
import ironOrchard from "./ironOrchard";
import briar from "./briar";
import oneMoreMinute from "./oneMoreMinute";
import loopPad from "./loopPad";
import tracker from "./tracker";
import lighthouse from "./lighthouse";
import kingdom from "./kingdom";
import dungeon from "./dungeon";
import pinball from "./pinball";
import nightShift from "./nightShift";
import windpost from "./windpost";
import belltide from "./belltide";
import starfall from "./starfall";
import starfallPlus from "./starfallPlus";
import nightRun from "./nightRun";
import prism from "./prism";
import diceduel from "./diceduel";
import beatclub from "./beatclub";
import moonlinks from "./moonlinks";
import inkbay from "./inkbay";

const collection: { cart: Cart; genre: string; plus?: Cart }[] = [
  { cart: sunlance, plus: sunlancePlus, genre: "SHMUP" },
  { cart: ricochet, genre: "ARCADE" },
  { cart: cascade, genre: "PUZZLE" },
  { cart: letterpress, genre: "WORD GRID" },
  { cart: echoGrove, genre: "MEMORY" },
  { cart: blackwood, genre: "DECK RPG" },
  { cart: hexwheel, genre: "SLOT RPG" },
  { cart: ironOrchard, genre: "TANK COMBAT" },
  { cart: briar, genre: "ADVENTURE" },
  { cart: oneMoreMinute, genre: "TIME LOOP" },
  { cart: loopPad, genre: "MUSIC" },
  { cart: tracker, genre: "MUSIC" },
  { cart: lighthouse, genre: "3D ADVENTURE" },
  { cart: kingdom, genre: "CITY SIM" },
  { cart: dungeon, genre: "ROGUELIKE" },
  { cart: pinball, genre: "ARCADE" },
  { cart: nightShift, genre: "MYSTERY" },
  { cart: nightRun, genre: "RACING" },
  { cart: diceduel, genre: "DICE RPG" },
  { cart: prism, genre: "OPTICS" },
  { cart: beatclub, genre: "RHYTHM" },
  { cart: moonlinks, genre: "GOLF" },
  { cart: inkbay, genre: "FISHING" },
  { cart: windpost, genre: "PLATFORM" },
  { cart: belltide, genre: "ADVENTURE" },
  { cart: starfall, plus: starfallPlus, genre: "ARCADE" },
];

// Register a steered cart alongside its original, with its own ID for saves and scores.
export const library = collection.flatMap(({ cart, genre, plus }) =>
  plus
    ? [
        { cart, genre },
        { cart: plus, genre },
      ]
    : [{ cart, genre }],
);
