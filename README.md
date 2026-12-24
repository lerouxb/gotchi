# Gotchi

Gotchi is an early browser prototype of a pocket-sized clamshell console. It explores how much game you can fit on a **128 × 128 monochrome display** with a D-pad and two action buttons.

**[Play Gotchi in your browser](https://lerouxb.co/gotchi/)** · Choose a game with the arrow keys and press **Z** to start, or tap the on-screen controls.

[![The Gotchi simulator running The Lighthouse, a first-person island adventure](output/simulator.png)](https://lerouxb.co/gotchi/)

## Games

The [game library](src/carts) includes 14 AI-assisted games, from pinball and turn-based dungeon crawling to city building and first-person exploration. Choose a pet in the Home menu and it follows you into several games.

![Night Run, Dice Vale, Prism, Beat Club, Moon Links and Ink Bay](output/games.png)

Built with **TypeScript, Canvas and Vite**. Each game uses the same [cartridge API](src/types.ts) for drawing, input, sound and local saves. The simulator also lets you preview the proposed 23 mm screen at physical size.

## Run locally

With Node.js 24 and pnpm installed, run

```sh
pnpm install
pnpm dev
```

Open [localhost:5173](http://localhost:5173/). Use the **arrow keys** to browse and **Z** to launch a game. **Z / X** act as A / B, **Q** opens the game menu and **Enter** opens Home.

Run `pnpm test` for the automated checks or `pnpm build` for a production build.
