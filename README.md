# lantern-skies-mail-run

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/luckyyesno/lantern-skies-mail-run/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/luckyyesno/lantern-skies-mail-run/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**Lantern Skies: Mail Run** — a golden-hour flight game in one static page.
You fly the evening post over a procedural island: thread eight lantern
rings over the north-east ridge, drop parachute parcels to the villages of
Emberwick, Tidehollow and Pinefall, then land back on the home runway
through a rising storm before the fuel gauge empties.

- Chase and cockpit cameras, banked turns, stall and sink modelling,
  throttle discipline, fuel and hull that turn the sortie into decisions.
- Full instrument panel: artificial horizon, airspeed and altitude tapes,
  heading compass with objective bug, vertical-speed readout, minimap.
- Software-rendered 3D island (heightfield terrain, villages, pines,
  harbour lanterns, drifting clouds) with canvas paths only — no images,
  no libraries, no network requests. Synthesised engine, wind and chimes.
- Keyboard and mouse: W/S throttle, arrows or A/D to roll, Down pulls up
  and Up pushes down like a real stick (hold Shift for arcade pitch, or
  hold the mouse to steer), SPACE or click drops a parcel, C camera,
  P pause, M mute, R restart.

## Run it

```sh
# any static server over game/, then open index.html in a desktop browser
npx serve game
# hand-in dossier (what the grader runs):
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Source layout: `game/src/world.js` (island, route, villages),
`flight.js` (flight model and sortie rules), `render.js` (software 3D),
`aircraft.js` (the mail plane), `hud.js` (instruments), `input.js`,
`audio.js`, `main.js` (screens and game loop).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
