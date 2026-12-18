# PickFlow

Fast, zero-backend pairwise ranking for 3–16 options.

![PickFlow](public/og-image.png)

## Why

Scoring a list of 8–16 items from 1 to 10 usually produces ties, and comparing every pair manually gets tedious fast. PickFlow uses a deterministic merge-sort comparator so you only ever make simple head-to-head picks.

| Items (`n`) | All-pairs `n(n-1)/2` | PickFlow max | Saved |
| --- | --- | --- | --- |
| 4 | 6 | 5 | 1 |
| 6 | 15 | 11 | 4 |
| 8 | 28 | 17 | 11 |
| 12 | 66 | 33 | 33 |
| 16 | 120 | 49 | 71 |

## Features

- Deterministic merge-sort engine with immutable undo (including reopening the last matchup from Results)
- Close Call flags and tie-breaking via **Can't Decide**
- Local draft persistence (`localStorage`) and UTF-8 `#data=` shareable result links
- Mobile-first layout (`100dvh`, 48px+ bottom controls) plus desktop shortcuts (`A`/`B` or arrows, `Z` undo, `T` close call, `M` mute, `R` restart)
- Synthesized Web Audio feedback with no external audio files

## Local setup

Requires Node.js 22+.

```bash
npm ci
npm run dev
```

Run checks:

```bash
npx tsc --noEmit
npx vitest run
npm run build
```

## License

[MIT](LICENSE)
