# Benchmarks

Every number here was measured, and the command that produced it is given. Re-run them before quoting them.

## Speed: `node tests/bench/bench.mjs`

Headless Chrome. "n" is the number of runs.

| What | Cloud, 2-core Xeon, no GPU (earlier) | Laptop, i7-13645HX, 16 GB, 22 Dec 2026 |
| --- | ---: | ---: |
| Open page to playable 2D board | 190 ms (p95 220) | 1739 ms (p95 3269), n=30 |
| Move to updated board, 2D | 16 ms (p95 25) | 239 ms (p95 575), n=40 |
| Move to updated board, 3D, software rendering | 582 ms (p95 685) | 1343 ms (p95 1991), n=40 |
| "What if I castle?" to text answer | 15 ms (p95 20) | 45 ms (p95 114), n=40 |
| "Can I take on e5?" to engine-checked answer | 20 ms (p95 118) | 119 ms (p95 2464), n=40 |
| Interruption to cancelled speech | 6 ms (p95 13) | 42 ms (p95 283), n=30 |

**The laptop figures are not a fair reading of the laptop.** The machine was 30–55% busy during the run: the OpenCode server had left over a hundred MCP helper processes running while the CLI coach options were being tested. Headless Chrome also renders 3D in software and never uses the RTX 5050. Re-run on an idle machine before drawing conclusions. In a normal Chrome window the app measures the GPU itself and chooses 2D when 3D would be slow.

## Screen reading: `STYLES=<folder> node tests/vision.mjs`

The boards are drawn by the test using Lichess piece sets (`cburnett/wK.svg` and so on), with 4 board colours, 4 square sizes, both orientations and a highlighted square. That is 14 boards per set, plus 12 more per set after a starting position has taught the style. The piece images are downloaded to a temporary folder and are not part of this repository.

**Unseen style** (nothing learned), squares read right, out of 64 × 14 per set:

| Set | Before (21 Dec) | After grouping and count limits | Exact boards before → after |
| --- | ---: | ---: | ---: |
| *Tuning sets* | | | |
| cburnett | 93.97% | not measured per set | |
| merida | 87.95% | not measured per set | |
| alpha | 94.98% | not measured per set | |
| staunty | 93.19% | not measured per set | |
| maestro | 92.52% | not measured per set | |
| fresca | 84.04% | not measured per set | |
| **tuning total** | **91.11%** | **96.32%** | **18 → 37 of 84** |
| *Held-out sets, never used for tuning* | | | |
| california | 81.70% | 96.88% | 2 → 5 |
| companion | 96.32% | 96.32% | 4 → 6 |
| kosal | 93.30% | 96.99% | 4 → 7 |
| leipzig | 86.38% | 91.63% | 2 → 2 |
| chessnut | 84.15% | 96.09% | 2 → 6 |
| pirouetti | 86.16% | 86.50% | 1 → 1 |
| **held-out mean** | **88.00%** | **94.07%** | **15 → 27 of 84** |

Two settings were tried on the tuning sets: group threshold 0.86 with count costs 0.15 (96.32%) and 0.30 (96.26%). A height prior was also tried and made things worse (78–80%), so it was dropped. The held-out sets were scored once, after the choice was made.

**Learned style:** 100% of squares on every board for 11 of the 12 sets. `pirouetti` stays at 88.93–90.10% even after learning.

**Flagging:** after the change, fewer of the wrong squares are flagged for the learner to check (for example california 24 of 164 → 4 of 28). Fewer squares are wrong, but the remaining errors are harder to spot.

**Speed:** finding and reading a full 1280×860 frame took a median of 346 ms (p95 427) on the laptop. Following a shared window got 14 of 14 moves, median 330 ms from the first changed frame to the committed move. A turned-around board was followed, and an impossible jump paused and asked.

The most common misreads before the change: white pawn read as rook (90), black pawn as rook (66), bishop as rook (76), knight as queen (51). Run with `CONF=1` to print them.

## Model connections: `node tests/bench/models.mjs <kind:name> ...`

See `MODEL-EVAL.md`.
