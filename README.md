# Firefly Synchronisation

An interactive simulation of fireflies that start out of step and learn to flash together.

**Try it at [fireflies.expo.app](https://fireflies.expo.app).**

![The simulation in the Islands preset: pockets of fireflies flash in step, next to the controls](docs/screenshot.jpg)

## How it works

Fireflies learn to agree. This app simulates pulse-coupled oscillators, after
Mirollo and Strogatz, [*Synchronization of pulse-coupled biological
oscillators*](https://doi.org/10.1137/0150098), 1990.

Each firefly runs its own clock. When it sees a neighbour flash, it pushes its
own clock a little further along. That local rule is enough to pull the whole
swarm into one rhythm.

Built with [Expo](https://expo.dev) and [Expo Router](https://docs.expo.dev/router/introduction/). Deployed with [EAS Hosting](https://docs.expo.dev/eas/hosting/introduction/).
The simulation renders in a DOM component, so it works on web and in a webview
on native platforms.

## Controls

- **How many**, **Size of the nudge**, **How far one can see** and **Spread of natural rhythms** sliders.
- **Still** or **Drifting** swarm.
- **Chaos**, **Cascade** and **Islands** presets, and **Scatter them again**.
- Hover a firefly to see who it can see. Click the field to make one flash.

## Development

```sh
bun install
bun run web
```

The simulation is in `lib/firefly-engine.ts`. `components/firefly-lab.tsx` is the DOM component with the controls.

## Deploy

The app deploys to [EAS Hosting](https://docs.expo.dev/eas/hosting/introduction/):

```sh
bun run export:web
eas deploy
```

## Legacy version

`legacy-static/` holds the original plain HTML, CSS and JavaScript version.

## Contributing

Plans for the future should be opened as issues (enhancements) against the repo.
