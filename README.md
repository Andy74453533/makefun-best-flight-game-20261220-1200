[![make.fun — best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/Andy74453533/makefun-best-flight-game-20261220-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/Andy74453533/makefun-best-flight-game-20261220-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

# Cinderhawk — Fireline Skimmer

An original browser flight game built for the make.fun bounty
[best-flight-game-20261220-1200](https://make.fun/bounty/best-flight-game-20261220-1200).

Golden hour over a pine canyon. Two wildfire fronts are racing the dusk, and
the east front is marching straight at the village. You fly the **Cinderhawk**,
an amphibious water-bomber: skim the reservoir to scoop a tank of water,
douse both fronts, drop a rescue flare for a stranded trail crew in the
north-west canyon, then put her down gently on the dirt strip before dark.

Pure static files — Canvas 2D chase view over a sampled terrain mesh,
procedural WebAudio (engine, wind, spray, fire), no libraries, no network
requests. Open `game/index.html` in desktop Chrome, or serve it locally:

```sh
node serve.ts        # then open http://localhost:8080
```

## How to play

1. **Scoop** — fly low over the reservoir buoys and hold SPACE (or mouse) to fill the tank.
2. **Douse the west front**, then scoop again and **douse the east front** before it reaches the village.
3. **Rescue flare** — press F over the crew beacon in the NW canyon.
4. **Land** — slow, flat and gentle on the dirt strip (or the reservoir).

Fires grow over time, wind gusts push you around, fuel and hull are finite,
and the daylight clock is always ticking. Low, slow drops hit hardest;
skimming too slow stalls you into the trees.

## Controls

| Key | Action |
| --- | --- |
| W / S or ↑ / ↓ | Pitch — climb and descend |
| A / D or ← / → | Bank — turn left and right |
| Mouse | Steer by moving off-centre |
| Shift / C | Throttle up / down |
| Hold SPACE / mouse | Scoop water over the reservoir · drop water over fire |
| F | Drop the rescue flare |
| P | Pause |
| R | Restart |
| M | Mute |
| H | Help overlay |

## Layout

- `game/index.html` — page shell; `game/src/` — one module per job:
  `config`, `random`, `terrain`, `flight`, `missions`, `input`, `audio`,
  `world-render`, `aircraft`, `hud`, `screens`, `main`.
- `main.ts` — copies `game/` + `screenshots/` to `/output` and writes
  `dossier.json` via the vendored `vendor/makefun-game.ts`.
- `serve.ts` — tiny local static server for `game/`.
- `screenshots/` — four real renders (`?shot=cover|drop|canyon|land` scenes),
  listed in `shots.json`; the first by name is the cover.
