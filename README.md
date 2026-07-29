# Firefly Synchronisation

Fireflies learn to agree. This app simulates pulse-coupled oscillators, after
Mirollo and Strogatz, *Synchronization of pulse-coupled biological
oscillators*, 1990.

Each firefly runs its own clock. When it sees a neighbour flash, it pushes its
own clock a little further along. That local rule is enough to pull the whole
swarm into one rhythm.

Built with [Expo](https://expo.dev) and [Expo Router](https://docs.expo.dev/router/introduction/). Deployed with [EAS Hosting](https://docs.expo.dev/eas/hosting/introduction/).
The simulation renders in a DOM component, so it works on web and in a webview
on native platforms.

## Development

```sh
bun install
bun run web
```

## Deploy

The app deploys to [EAS Hosting](https://docs.expo.dev/eas/hosting/introduction/):

```sh
bun run export:web
eas deploy
```

## Project layout

- `app/` - Expo Router routes
- `components/firefly-lab.tsx` - the simulation screen (DOM component); an
  instrument rail on wide screens, a field-plus-sheet layout on phones
- `components/nocturne.css` - design tokens and styles
- `lib/firefly-engine.ts` - the oscillator simulation engine
- `legacy-static/` - the previous static-site implementation

## Contributing

Plans for the future should be opened as issues (enhancements) against the repo.
