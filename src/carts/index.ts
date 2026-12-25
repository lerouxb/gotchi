import briar from "./briar";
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
import nightRun from "./nightRun";
import prism from "./prism";
import dicevale from "./dicevale";
import beatclub from "./beatclub";
import moonlinks from "./moonlinks";
import inkbay from "./inkbay";

export const library = [
  { cart: briar, genre: "ADVENTURE" },
  { cart: loopPad, genre: "MUSIC" },
  { cart: tracker, genre: "MUSIC" },
  { cart: lighthouse, genre: "3D ADVENTURE" },
  { cart: kingdom, genre: "CITY SIM" },
  { cart: dungeon, genre: "ROGUELIKE" },
  { cart: pinball, genre: "ARCADE" },
  { cart: nightShift, genre: "MYSTERY" },
  { cart: nightRun, genre: "RACING" },
  { cart: dicevale, genre: "DICE RPG" },
  { cart: prism, genre: "OPTICS" },
  { cart: beatclub, genre: "RHYTHM" },
  { cart: moonlinks, genre: "GOLF" },
  { cart: inkbay, genre: "FISHING" },
  { cart: windpost, genre: "PLATFORM" },
  { cart: belltide, genre: "ADVENTURE" },
  { cart: starfall, genre: "ARCADE" },
] as const;
