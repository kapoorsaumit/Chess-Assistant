# Continue here

Handoff for OpenCode, written 22 December 2026. Read this first, then `README.md`, which is the controlling specification.

## Working directory

- **Work only inside `D:\Chess`.** The owner asked for this. The project root is `D:\Chess\Chess-Assistant` once the handoff zip is extracted into `D:\Chess`.
- Until now the work was done in a cloud workspace at `/home/claude/chess-assistant`. That folder is not on this computer. Nothing was ever written to `D:\Chess`, because folder access was not approved.
- There may be an older clone at `C:\Users\<name>\Chess-Assistant`. Do not use it.
- GitHub: `https://github.com/kapoorsaumit/Chess-Assistant`. The last commit there is `a6c0b0a`. The app is **not pushed yet**: the previous session got error 403. Run `git status` and `git log origin/main..HEAD` to see what is waiting.

## Start

Needs Node 22 or newer, and Chrome for the browser tests. Run these in the project root:

```
npm ci
npm start          # then open http://127.0.0.1:5173/try/castle
npm run verify     # build, 16 core tests, 14 browser tests
```

If Chrome is not found, set the `CHROME` environment variable to the full path of `chrome.exe`.

## Rules from the owner and the README

- Keep it simple, lightweight, and free or as cheap as possible. Tokens are limited, so avoid re-reading everything.
- Do not edit `README.md`. Put the quick start in `docs/START.md`.
- Commit and push regularly. Never force-push, and keep other people's commits.
- Keep the repository private. Do not deploy, post, or buy anything without asking.
- The app must adapt to Chess.com, Lichess or any board on screen, and stay fast.
- It only reads the screen. It must not click or move pieces on other sites, or give advice in live games against people.

## What works

| Area | State |
| --- | --- |
| Castle lesson at `/try/castle` | Works by board, keyboard and text, with interruption, rewind and side branches |
| Learn, Practice, Review | 18 lessons, 3 puzzles, a bot with adjustable strength, FEN and PGN, up to 3 turning points, annotated export |
| Progress and sharing | Stored in the browser, export and delete, puzzle links, question and answer cards |
| Boards | 2D, and 3D when the device is fast enough |
| Screen reading | Screenshot or shared window, manual crop and correction, follows moves |
| Voice | Code is written and tested with a fake microphone only |
| Language model | Optional, through `.env`. Tested with fake replies only |

## Map

```
app/core/tree.js      game and variations, PGN in and out
app/core/facts.js     what is attacked, defended, legal and why
app/core/intent.js    turns words into moves or questions
app/core/session.js   the coach; every input starts a new turn, late results are dropped
app/core/content.js   lessons and puzzles
app/core/engine.js    Stockfish
app/vision.js         finds and reads a board from pixels
app/voice.js          speech in and out
app/main.js           page logic; app/ui/ holds boards, screen sharing and cards
server.mjs            serves dist/ and the optional /api/coach
art/                  Blender scripts for the pieces and animation
tests/                unit, browser, vision and bench
```

Rule worth keeping: `session.js` has no page code. Anything asynchronous must check `live(t)` before it speaks or changes the board.

## Measured so far

Cloud machine: 2-core Xeon 2.3 GHz, no graphics card, headless Chromium 158. Not measured on the owner's laptop.

| What | Median | p95 | n |
| --- | ---: | ---: | ---: |
| Open page to playable 2D board | 190 ms | 220 ms | 30 |
| Move to updated board, 2D | 16 ms | 25 ms | 40 |
| Move to updated board, 3D without a graphics card | 582 ms | 685 ms | 40 |
| "What if I castle?" to text answer | 15 ms | 20 ms | 40 |
| "Can I take on e5?" to engine-checked text answer | 20 ms | 118 ms | 40 |
| Interruption to cancelled speech, sound off | 6 ms | 13 ms | 30 |

Screen reading used pages drawn by the test with six Lichess piece styles:

- Board and side found in every case.
- Once a style is learned from a starting position, every test board was read exactly.
- **A style never seen before is weak:** most boards had at least one wrong square, and not every wrong square was flagged. The user must check it. This is the main thing to improve.
- Following a shared window: 14 of 14 moves, median 238 ms.
- Real Chess.com and Lichess pages have **not** been tested.

## Still to do, in this order

1. Run `npm ci` and `npm run verify` on this computer, then push. Use `git push origin HEAD:main` after `git fetch`, and only if it is a fast-forward.
2. Write `docs/START.md`. The app's Practice screen already refers to it, but the file does not exist.
3. Test by hand on this laptop: sound, microphone, 3D speed, and screen reading on real Chess.com and Lichess study pages.
4. Improve reading of unseen piece styles, starting with `alike()` and `builtinShapes()` in `app/vision.js`.
5. Try a real language model. A free local one through Ollama fits the budget: see `.env.example`.
6. Finish the demo recording. `node tests/bench/demo.mjs out_dir` needs `ffmpeg`, and on Windows the `CHROME` variable. The owner stopped the last run partway, so no recording is included.
7. Write the remaining README items: architecture notes, benchmark report, model evaluation, launch drafts, limitations. The held-out test set in section 8 was not frozen before tuning, so say so.
8. Ask the owner to choose a licence. Stockfish is GPL-3.0: see `NOTICES.md`.

## Known gaps

- Spoken answers are not streamed, and speech timing has not been measured with real audio.
- The Blender work used Blender's Python module, not Blender MCP. Mark that requirement unverified.
- The comparison with Astra 6.3 has not been done.
- `tests/vision.mjs` needs a folder of piece images: set `STYLES` to it. The images are not in this repository.
