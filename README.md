# Harbor Hustle Kart Cup

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/andriseptiansss/kart-racer-20261223/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/andriseptiansss/kart-racer-20261223/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

Eight karts, three laps round a little harbour circuit, and you start sixth. I wanted the first corner to matter right away, so the grid is tight and the first item boxes show up before you've settled in.

The boxes hand out four things. Turbo Chili is a straight boost. Coconut homes in a bit on whoever's in front of you. Soap Slick goes behind you and spins the next kart through it. Bubble Shield eats one hit. Run at the back and the boxes get generous with chili and coconuts, run first and you mostly get soap to defend with. That part took a few test races to stop feeling unfair.

There's a dirt cut across the top hairpin. It's shorter and it's also muddy and slow, so it's only worth it when you carry speed in and don't clip the grass coming out. I still mess it up about half the time.

## How to play

W or Up to go, S to brake and reverse, A and D to steer. Hold Shift through a corner to drift, let go once the bar turns orange and you get the boost. Space, E, or a quick click uses your item. Holding the mouse down steers toward the pointer if you'd rather drive that way. P pauses, R restarts, M mutes the engine hum.

Grass slows you right down. The lap counter and your place sit top left, the track map top right shows where everyone is, and your item sits bottom right where you can click it.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

No build step and no packages. `game/index.html` is plain static files and it makes no network requests, so any static server works too.

Handing it in:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` into `out/` and writes the dossier the judge reads.
