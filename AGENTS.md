# Fireflies

A firefly synchronisation simulation (pulse-coupled oscillators, after Mirollo and Strogatz, 1990). Expo Router app for web, deployed with EAS Hosting to https://fireflies.expo.app. Web is the target.

## Layout

- `app/`: Expo Router routes. `index.tsx` renders the page and its meta tags.
- `components/firefly-lab.tsx`: DOM component (`'use dom'`) with the canvases and controls. Styles in `components/nocturne.css`.
- `lib/firefly-engine.ts`: the simulation and canvas rendering.
- `public/`: static files, including `og.png`.
- `legacy-static/`: the original plain HTML/JS version. Leave it alone.

## Commands

Use bun.

- `bun install`
- `bun run web`: dev server.
- `bun run export:web`: static web export.
- `bun run deploy`: `eas deploy`. Run `export:web` first.

The project has no test or lint scripts.
