# Northlight Rescue

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/YamiNixa/northlight-rescue/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/YamiNixa/northlight-rescue/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

An arctic night flight game. You fly a twin-prop ski plane out of Kittiwake
Base under a dancing aurora, over snow fjords, pine forest and a lighthouse
that sweeps the water. Three jobs wait on the board:

1. **Aurora Survey** — thread six glowing survey rings up the fjord before
   the fuel gauge gets interesting.
2. **Station Supply** — scoop supply crates on a low pass over base, then
   parachute one onto each of three research stations. Closer drops score
   more; the wind has opinions.
3. **Glacier Landing** — follow the canyon gates west and put the skis down
   on the short Blue Ice Strip. Slow, flat and gentle wins the grade.

The flight model trades speed for height, stalls if you get greedy, burns
fuel, and grades every touchdown from "silk" to "heavy impact". Instruments
are a compass tape, airspeed/altitude tapes, artificial horizon, throttle,
fuel and hull bars, a chart with your next objective, and warnings you
cannot miss. Chase and cockpit cameras, synthesised engine sound, falling
snow, blinking nav lights — all drawn by hand on a canvas. No libraries,
no network, no build step.

## Controls

- **1 / 2 / 3** choose a job, **Enter** fly
- **W / S** throttle up/down (Shift/Ctrl work too)
- **↑ / ↓** stick — pull back (↓) to climb, push (↑) to descend
- **A / D** or **← / →** bank; hold the mouse button and lean to steer
- **Space** drop a supply crate
- **F** flaps · **G** skis · **C** camera · **P** pause · **R** restart

## Run it

Open `game/index.html` in any modern browser, or serve the folder:

```sh
python3 -m http.server 8000
# then visit the game/ path on localhost:8000
```

Composed screenshot scenes live at `?shot=cover`, `?shot=rings`,
`?shot=landing` and `?shot=title` (append `&seed=1`).

Source layout: `game/src/world.js` (fjords, strips, stations),
`plane.js` (flight model), `missions.js` (the three jobs),
`render.js` (aurora sky, terrain, the aeroplane), `hud.js`
(instruments), `input.js`, `audio.js`, and `main.js` (state + loop).

Built for the make.fun best-flight-game bounty of 2026-12-20.
