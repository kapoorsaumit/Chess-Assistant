# Manual tests

These cover what the automated tests can't: real audio, a real microphone, a real graphics card on screen, and real Chess.com and Lichess pages. Write the result, date, browser and device in each row and commit the file.

Start with `npm start` and open http://127.0.0.1:5173/try/castle in Chrome.

**Device for every result below:** owner's laptop, Windows 11, i7-13645HX, 16 GB, RTX 5050, Chrome 159. "Automated" means headless Chrome driven by a test script on that laptop, not a person.

## Sound and microphone

| # | Do this | Expect | Result |
| --- | --- | --- | --- |
| S1 | Turn sound on, ask "Can I take on e5?" | Spoken answer starts within about 1 s | **Pass** (automated, real speakers, 22 Dec). Question to speech start: median 117 ms, p95 479 ms, n=30, Windows voice "Microsoft David". The acoustic check (a microphone listening to the speakers) caught the start in only 5 of 30 trials, because the laptop microphone hears its own speakers faintly. |
| S2 | While it is speaking, ask a new question | Speech stops at once and the new answer starts | **Pass** (automated, 22 Dec). New question to the old speech ending: median 63 ms, p95 73 ms, n=15. Stop button to silence measured with the microphone: median 49 ms, p95 211 ms, n=15 (speech end event: p95 59 ms). |
| S3 | Allow the microphone, say "what if I castle" | Text appears, the side branch shows O-O | **Not conclusive. Needs a person.** Chrome's real speech recognition ran under automation. With a Windows synthetic voice it heard only "what" through speaker and microphone, and nothing or "kya banta hai" when the file was fed in directly. A first "5/5 heard" result was a test mistake (it read the typed question) and was discarded. |
| S4 | Play from laptop speakers (not headphones) while it speaks | The coach does not answer its own voice | **Pass** (automated, hands-free on, laptop speakers at 86%, 22 Dec). The coach heard itself in 0 of 5 answers, and no answer was cut short. The built-in microphone picks up the speakers only faintly, so a louder or external speaker could still cause echo. |
| S5 | Deny microphone permission | A clear message, and typing still works | **Pass** (automated, 22 Dec). Shows "The microphone is blocked. You can type instead, or allow it in your browser settings.", and a typed "What if I castle?" still showed O-O. |

Automated rows were run by `node tests/bench/audio.mjs` in a visible Chrome window, using the real speakers, microphone and graphics card. Owner steps for S3: run `npm start`, open the link in Chrome, click the microphone, allow it, say "what if I castle", and note what text appears and whether the board shows O-O.

## 3D board

| # | Do this | Expect | Result |
| --- | --- | --- | --- |
| G1 | Switch to 3D | Board appears. Note whether the app chose 2D on its own | **Pass** (automated, visible Chrome, RTX 5050 via Direct3D 11, 22 Dec). The app chose 3D on its own (cost 6.5). Frames take 7.9 ms median (about 126 fps). |
| G2 | Play 10 moves by clicking | Each move feels immediate (under about 100 ms) | **Pass with one slow move** (automated clicks on the 3D board, 22 Dec). 10 of 10 moves made. Click to updated board: median 44 ms, p95 818 ms, n=10 (one slow move, probably the first). Screenshot checked by eye: the position is correct. |
| G3 | Resize the window and rotate the board | No stretching, no blank canvas | **Pass** (automated, 22 Dec). At 700×900, 1600×900 and 1280×800 the canvas shape matched its drawing size (for example 1.348 vs 1.349). Flip turned the board correctly. Screenshots checked by eye. |

## Screen reading

Use **study, analysis or puzzle pages only**, never a live game against a person. Automated runs: `node tests/realsites.mjs` (add `ZOOM=0.8` or `ZOOM=1.25`) and `node tests/follow-real.mjs`. Full tables are in `BENCHMARKS.md`.

| # | Page | Expect | Result (automated, Chrome 159, 22 Dec 2026) |
| --- | --- | --- | --- |
| R1 | Lichess study, default pieces | Every square correct | **Pass.** 64/64 at 1280×860 and at 900×700. |
| R2 | Lichess, a different piece set | Note wrong squares, correct one, read again | **Fail** (automated, `LICHESS_SET=merida` / `staunty`, 22 Dec). Merida: 4 of 8 boards exact. Staunty: 3 of 8. Whole groups get swapped labels (B↔R, B↔N, K↔Q), and most of those errors are not flagged. The side was wrong once (Merida puzzle, 900×700). Correcting a square by hand has not been tried. |
| R3 | Chess.com analysis, default pieces (Neo) | Every square correct | **Fail.** 54/64 at both sizes. Bishop, knight and rook labels are swapped, and only 2 of 10 wrong squares are flagged. |
| R4 | Chess.com puzzle | Every square correct, or the wrong ones flagged | **Partial.** Daily puzzle 62/64 with both errors flagged at 1280×860. At 900×700 the board runs off-screen and is not found. |
| R5 | Either site, black at the bottom | Side detected correctly | **Pass.** Correct on all 13 boards that were found, at normal zoom. |
| R6 | Share the window and follow moves on the site | Each move followed | **Pass on Lichess:** 24/24 plies, including en passant, promotion, both castlings, a scroll, resizes and a flip. 0 wrong commits. p95 346 ms. Chess.com not yet followed. |
| R7 | Browser zoom at 80% and 125% | Board still found | **Fail.** At 80%, smaller squares bring Lichess down to 47–58/64 on some boards. At 125% the board often runs off-screen, and the reader then reads the wrong area (as low as 17/64) instead of saying the board is cut off. |
| R8 | A chess-book PDF page | Diagram read | **Not tested yet** |
| R9 | A paused YouTube chess video | Board read | **Not tested yet** |

## Model connections

| # | Option | Expect | Result |
| --- | --- | --- | --- |
| M1 | Ollama | Open question answered, and the source is named | **Pass**, 22 Dec, qwen3:8b, about 1 s. Answer quality is weak: see `MODEL-EVAL.md`. |
| M2 | API key | Same | **Not tested.** No key available. |
| M3 | Claude Code, Codex or OpenCode CLI | Same, or a clear error if not logged in | **Pass**, 22 Dec: Claude Code 5 s, Codex 12–15 s, OpenCode 67–179 s. |
