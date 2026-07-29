# Firefly Synchronization

Firefly synchronization simulation, plain HTML, CSS, and JavaScript with no dependencies.

## How it works

Each firefly cycles through states 0-9 and blinks at 9. When a firefly blinks, every firefly
within 100px that is currently at state 6 or lower resets to state 0 on its next step. This
simple local rule is enough to pull the whole swarm into a shared rhythm.

## Running it

Open `index.html` directly in a browser, or serve the directory with any static file server:

```sh
npx serve .
```

## Contributing

Plans for the future should be opened as issues (enhancements) against the repo.
