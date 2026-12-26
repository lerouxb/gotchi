# Gotchi

Gotchi is an early browser prototype of a pocket-sized clamshell console. It explores how much game you can fit on a **128 × 128 monochrome display** with a D-pad and two action buttons.

**[Play Gotchi in your browser](https://lerouxb.co/gotchi/)** · Choose a game with the arrow keys and press **Z** to start, or tap the on-screen controls.

[![The Gotchi simulator running The Lighthouse, a first-person island adventure](output/simulator.png)](https://lerouxb.co/gotchi/)

## Games

The [game library](src/carts) includes 24 AI-assisted games, from pinball and turn-based dungeon crawling to city building and first-person exploration. Choose a pet in the Home menu and it follows you into several games.

**Starfall+** is the first steered edition. Press **Up** from the top of the library to try it, or **Up** twice for the original. In Starfall+, catch 5, 10 and 15 stars in a row to reach ×2, ×3 and ×4 fever mode. A close dodge earns one extra point. A missed star or a hit breaks the streak.

You start with **30 seconds**. Every five consecutive catches bank **+1 second**, or **+2 seconds** if you skimmed a rock during that group. After the star shower, overtime brings five stars every two seconds. Press **Q** to check your stats, toggle music, restart or read the rules.

![Starfall+ entering fever mode and skimming a rock for a bonus point](output/starfall-plus.gif)

![Sunlance title, bomber formation and carrier battle](output/sunlance.png)

**Sunlance** is a vertical arcade shooter. Steer with the arrows and hold **Z** to fire. When the meter fills, press **X** for a piercing beam. **Q** clears incoming fire once per sector. Destroy both carrier guns to expose the core. Each victory repairs one hull point and sends you into a faster sector.

**Sunlance+** adds a soundtrack and three supply pods per sector. Each pip above a target represents one hit. Shoot the pods before the line underneath runs out to get wing guns, a one-hit shield and rapid fire. Upgrades arrive automatically and reset each sector. Get all three for 500 bonus points. Watch for a flashing cross before enemies fire.

![Sunlance+ collecting the shield and taking on two bombers](output/sunlance-plus.gif)

![Cascade, Letterpress and Ricochet](output/arcade-gallery.png)

**Cascade** drops pairs of tiles. Match four touching marks to clear them. **Z** rotates, **Up** swaps the marks, and **X** drops the pair. Chain clears multiply your score.

**Letterpress** has five hidden words of five letters each. Trace them with the arrows and **Z**, using each square once. **X** undoes a pick and **Q** shows hints. A new board arrives at midnight UTC. Press **Left** on the title screen for earlier boards.

**Ricochet** has five brick walls. **X** changes your aim before launch, **Z** serves, and the arrows move your paddle. Hold **X** during play to slow time. Catch falling bonuses for multiball or a wider paddle.

![Echo Grove, Blackwood, Hexwheel, Iron Orchard, Briar Vale and Pinball](output/grove-gallery.png)

**Echo Grove** is a musical memory game. Watch the animals, then repeat their calls with the arrow keys. Press **X** for one replay per round or **Q** to practise. Choose Reverse on the title screen to play each sequence backwards. All cues work with the sound off.

**Blackwood** is a forest deck-builder starring your pet. Use left/right to pick a card, **Z** to spend Sap and play it, **X** to end your turn and **Q** to browse the deck. Match your block to the incoming damage shown under FOE to stop Web and Drain. At camp, draft a card or rest for 8 HP.

**Hexwheel** is a five-room slot roguelite. Press **Z** to spin. Select a reel with left/right and tap **X** to hold it. Press **Z** to respin the others or **Down** to strike now. Open **Q** to check symbols and relics.

**Iron Orchard** (Orchard in the library) puts you in a tank across three fields. Use the arrows to drive, **Z** to fire, and hold **X** to lock your aim while moving. Press **Q** for radar, then **Z** for options. Bank shots off angled steel for double points.

**Briar Vale** is a scrolling adventure starring your chosen pet. Find three fireflies and bring them back to the bell. Move with the arrows, swing your sword with **Z**, and hold **X** to run. Open **Q → Map** to find your way.

**The Long Walk** (Long Walk in the library) follows Gran’s map to a sea above the clouds. You and your pet cross six regions in 30 short hikes. Walk with the arrows, cross rivers on bridges and reach the flag to the east. Each step costs one unit of daylight. You can keep walking after dark.

Each trail holds a page of Gran’s field book. Press **X** to spend two units of daylight and let your pet lead you to it. Press **Z** to see the map and use **Left/Right** to browse the book. At camp, **X** opens the book and **Z** starts the next day. Earn a point for each camp, each page and each arrival by sundown.

The game saves each step locally. Resume whenever you like. To start a different journey, press **X** on the title screen and confirm with **Z**.

![The Long Walk title, a pet following a scent, a page from Gran’s field book and a night at camp](output/long-walk.png)

![Night Run, Dice Duel, Prism, Beat Club, Moon Links and Ink Bay](output/games.png)

Built with **TypeScript, Canvas and Vite**. Each game uses the same [cartridge API](src/types.ts) for drawing, input, sound and local saves. The simulator also lets you preview the proposed 23 mm screen at physical size.

## Music

**Loop Pad** puts 16 steps on one screen. Tap **X** to play or stop and **Z** to toggle a step. Hold **Z** and use the arrows to change pitch or articulation. Hold **X** and use left/right to switch layers, up for the mixer or down for loops. A long press without a direction keeps the controls open for mouse or touch input.

Open **Tracker** to play three original chiptunes or write your own in two sketch slots. Press **Z** to play, **X** to return to the songs and **Down** during playback to compare the four-channel mix with a single voice.

In **Lab → Speaker simulation**, switch between two piezo approximations and unfiltered audio while a song plays.

## Run locally

With Node.js 24 and pnpm installed, run

```sh
pnpm install
pnpm dev
```

Open [localhost:5173](http://localhost:5173/). Use the **arrow keys** to browse and **Z** to launch a game. **Z** selects, **X** goes back, and **Q** usually opens the game menu. **Enter** opens Home.

Run `pnpm test` for the automated checks or `pnpm build` for a production build.
