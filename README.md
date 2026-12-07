# Makefun-token-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/lukmanv9/Makefun-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/lukmanv9/Makefun-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Radar ranks every pre-token protocol in DefiLlama's index by the implied value of a token it may one day issue, and shows how to farm each one. The radar-2 model calibrates each category's value multiple from the market-cap / TVL of that category's live-token protocols in the same snapshot — no flat multiple, no hand-picked names. The board covers all 40 watchlist protocols plus 186 more pre-token protocols below the floor, 226 rows in all, each with a seven-step farm plan.

Each row is also set against its closest live peer — the live-token protocol nearest in category and size — so a reader can see whether the model's implied value sits below, about, or above the market cap of the closest thing that already trades.

## Run it

The snapshot is the sealed input from the competition kit — put it at `input/snapshot.json` first (it is not shipped in this repository).

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input input/snapshot.json
```

The program reads the snapshot, writes the ranked board to `out/board.json`, the dashboard's data to `out/data.js`, and copies `dashboard/` and `screenshots/` to `out/`, then writes `out/dossier.json`, the summary the judge reads. It runs on Node.js 22.18 or later, standard library only, with no network.

---

<sub>Entered on [make.fun](https://make.fun/?ref=g1j7zy4h&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
