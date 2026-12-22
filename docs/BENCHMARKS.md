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

### Laptop, second run, 22 December 2026 (later the same day)

Same laptop (i7-13645HX, 16 GB, RTX 5050, Chrome 159, on mains power). The CPU was **20–39% busy** before and after the runs: Chrome, Epic Games Launcher, UltraViewer, OneDrive and Ollama were open, and the owner could not be asked to close them at the time. So this is still not an idle machine. The leftover MCP processes from the first run were gone.

The first run forced software rendering for the whole browser, so even the 2D board was drawn on the CPU. `GPU=1` now uses the real graphics card; the renderer actually used is printed at the start of each run.

| What (median, p95) | Software rendering | Graphics card: `GPU=1`, RTX 5050 via Direct3D 11 | Target (NEXT-PROMPT phase 6) |
| --- | ---: | ---: | --- |
| Open page to playable 2D board, n=30 | 361, 452 ms | **182, 214 ms** | under 1 s: met |
| Move to updated board, 2D, n=40 | 250, 511 ms | **47, 66 ms** | at most 100 ms p95: met |
| Move to updated board, 3D, n=40 | 1288, 1651 ms | **53, 75 ms** | |
| 3D frame time while a piece moves | 854, 1014 ms (n=30) | **7.9, 9.3 ms** (n=200), about 126 fps | 60 fps: met |
| "What if I castle?" to text answer, n=40 | 74, 113 ms | 20, 56 ms | |
| "Can I take on e5?" to engine-checked answer, n=40 | 38, 1567 ms | 27, 368 ms | |
| Interruption to cancelled speech and cleared marks, n=30 | 72, 151 ms | 18, 21 ms | |

The engine-checked answer has a long tail (p95 368 ms) because some runs wait for a Stockfish search. Speech itself was silent in these runs: real audio is unmeasured (`MANUAL-TESTS.md`).

## Real sites: `node tests/realsites.mjs` and `node tests/follow-real.mjs`

Run on 22 December 2026 against public pages in headless Chrome 159, with no login. The truth for each board comes from the page's own HTML, not from the reader. Screenshots stay in the temp folder and are not committed. Default piece sets: Lichess cburnett, Chess.com Neo.

| Site | Page | Window | Squares right | Wrong squares flagged | Side right |
| --- | --- | --- | ---: | ---: | --- |
| Lichess | analysis | 1280×860 | 64/64 | – | yes |
| Lichess | analysis | 900×700 | 60/64 | 2/4 (K↔Q, b→k) | yes |
| Lichess | analysis, black at the bottom | both | 64/64 | – | yes |
| Lichess | puzzle (random) | 1280×860 | 62/64 | 2/2 | yes |
| Lichess | puzzle (random) | 900×700 | 63/64 | 0/1 | yes |
| Lichess | study (most popular) | both | 64/64 | – | yes |
| Chess.com | analysis | both | 54/64 | 2/10 | yes |
| Chess.com | analysis, black at the bottom | 1280×860 / 900×700 | 54/64 / 60/64 | 2/10 / 4/4 | yes |
| Chess.com | daily puzzle | 1280×860 | 62/64 | 2/2 | yes |
| Chess.com | daily puzzle | 900×700 | board not found | – | – |

- 6 of 14 boards were exact. Every board was found except one, where the board runs off the bottom of a 900×700 window.
- **Chess.com's Neo set is misread in a fixed pattern**: bishop→knight, knight→rook, rook→bishop. The groups are right but the labels are swapped, and most of these errors are not flagged.
- Each read took 420–640 ms per full frame.
- **Other Lichess piece sets** (`LICHESS_SET=...`, set the way the site's settings menu does it): Merida 4 of 8 boards exact, Staunty 3 of 8. The same swapped-label pattern (B↔R, B↔N, K↔Q), mostly not flagged. The side was wrong once.
- **Browser zoom** (`ZOOM=0.8` / `1.25`): at 80%, Lichess drops to 47–58 of 64 on some boards. At 125%, the board often runs off the bottom of the window and the reader reads the wrong area (as low as 17 of 64) instead of saying the board is cut off.
- Not yet tested: a chess-book PDF, a paused YouTube video, and board colour themes other than the defaults.

**Following a real board** (`tests/follow-real.mjs`): a Lichess analysis board was stepped through 24 plies, including en passant, promotion to a queen, castling on both sides, a page scroll, two window resizes and a board flip. All **24 of 24** moves were followed, with **0 wrong commits**. From the first changed frame to the committed move: median 322 ms, p95 346 ms (n=24). That misses the phase 2 target of 250 ms at p95.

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

## Real speakers, microphone and screen: `node tests/bench/audio.mjs`

Run on 22 December 2026 in a visible Chrome 159 window on the laptop, with the speakers at 86%, the built-in Realtek microphone array and the RTX 5050. Speech used the local Windows voice "Microsoft David". Results for each row are in `MANUAL-TESTS.md` (S1–S5, G1–G3).

| What | Result | Target (NEXT-PROMPT phase 5) |
| --- | --- | --- |
| Question to speech start (browser event) | median 117 ms, p95 479 ms, n=30 | first useful word at most 800 ms p95: met, by the event |
| Stop button to silence (heard by the microphone) | median 49 ms, p95 211 ms, n=15 | at most 150 ms p95: **missed** |
| Stop button to speech end (browser event) | median 48 ms, p95 59 ms, n=15 | |
| New question to old speech end (browser event) | median 63 ms, p95 73 ms, n=15 | |
| Hands-free on laptop speakers: coach heard itself | 0 of 5 | |

The acoustic start of speech was detected in only 5 of 30 trials: the built-in microphone hears the speakers faintly (level p99 0.047 against 0.013 in the room). So speech start is reported from browser events, which may come slightly before the first audible sound. Spoken input (S3) could not be tested without a person.
