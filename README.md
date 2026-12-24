# nine-rivers-sword-journey

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/longlong520dandan-eng/nine-rivers-sword-journey/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/longlong520dandan-eng/nine-rivers-sword-journey/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

# Nine Rivers: A Sword Journey （九河剑旅）

An original open-world action-adventure prototype that runs entirely in the
browser. You are a young sword traveler crossing the Nine Rivers country: a
market town, a wide river with a plank bridge and ferry dock, a bamboo grove,
a cliff shrine, a waterfall, pine hills and a frontier watchtower, all in one
continuous explorable map (3600 × 2600) with a following camera.

## The journey

A three-stage quest chain carries you across the whole world:

1. **River-lantern herbs** — talk to the ferry keeper in Reedmarket Town and
   gather 5 glowing herbs along the river banks.
2. **The sealed letter** — carry the keeper's letter over the bridge to the
   cliff shrine, past road bandits who guard the east road.
3. **The signal fire** — climb to the frontier watchtower, light its brazier
   so the valley knows the road is open, then return to town for your rating.

Along the way you can ride a horse for fast travel, fight bandits and wolves
with sword slashes and dodge rolls, talk to townsfolk, and hunt 12 scattered
spirit stones. Finish the chain to earn a time-and-treasure rating, then keep
roaming freely.

## Controls

| Input | Action |
| --- | --- |
| W A S D / Arrow keys | Move |
| Shift | Sprint (drains stamina) |
| Mouse aim + Click, or J | Sword slash |
| Space | Dodge roll |
| E | Talk / interact |
| F | Mount or dismount the horse |
| M | Big map |
| H | Help |
| P | Pause |
| R | Respawn in town |
| N (title / pause / completion) | New journey — clears the save and restarts |

The HUD always shows your current objective and progress, a minimap with
landmarks, your position and a dotted route to the objective, health and
stamina bars, and your spirit-stone count. Entering a landmark shows its name.

## Run it

No build step, no dependencies, no network requests — all art is procedural
Canvas 2D and all sound is synthesized with WebAudio.

- Open `game/index.html` directly in a browser, or
- serve it locally: `python3 -m http.server --directory game 8000`, then
  visit the local address it prints.

Progress is saved to `localStorage` automatically. The title screen offers
Continue when a save exists, plus a New journey button (or the N key) that
clears the save and restarts. The canvas scales to fit any window while
keeping its 16:9 aspect ratio.

## Layout

- `game/index.html` — page shell and styles
- `game/src/main.js` — the whole game: world, quest chain, combat, horse,
  HUD, minimap and big map
- `screenshots/` — renders of the running game
- `main.ts` — build entry that copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json`
- `vendor/makefun-game.ts` — make.fun dossier helper (vendored unchanged)

## License

MIT — see [LICENSE](LICENSE).
