# Gotchi

Gotchi is an early browser prototype of a pocket-sized clamshell console. It explores how much game you can fit on a **128 × 128 monochrome display** with a D-pad and two action buttons.

**[Play Gotchi in your browser](https://lerouxb.co/gotchi/)** · Choose a game with the arrow keys and press **Z** to start, or tap the on-screen controls.

[![The Gotchi simulator running The Lighthouse, a first-person island adventure](output/simulator.png)](https://lerouxb.co/gotchi/)

## Games

The [game library](src/carts) includes 15 AI-assisted games, from pinball and turn-based dungeon crawling to city building and first-person exploration. Choose a pet in the Home menu and it follows you into several games.

**Briar Vale** is a scrolling adventure starring your chosen pet. Find three fireflies and bring them back to the bell. Move with the arrows, swing your sword with **Z**, and hold **X** to run. Open **Q → Map** to find your way.

![Night Run, Dice Vale, Prism, Beat Club, Moon Links and Ink Bay](output/games.png)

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

Open [localhost:5173](http://localhost:5173/). Use the **arrow keys** to browse and **Z** to launch a game. **Z / X** act as A / B, **Q** opens the game menu and **Enter** opens Home.

Run `pnpm test` for the automated checks or `pnpm build` for a production build.
