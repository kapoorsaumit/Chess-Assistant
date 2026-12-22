# Manual tests

These cover what the automated tests can't: real audio, a real microphone, a real graphics card on screen, and real Chess.com and Lichess pages. Write the result, date, browser and device in each row and commit the file.

Start with `npm start` and open http://127.0.0.1:5173/try/castle in Chrome.

**Device for every result below:** owner's laptop, Windows 11, i7-13645HX, 16 GB, RTX 5050, Chrome 159. "Automated" means headless Chrome driven by a test script on that laptop, not a person.

## Sound and microphone (needs the owner)

| # | Do this | Expect | Result |
| --- | --- | --- | --- |
| S1 | Turn sound on, ask "Can I take on e5?" | Spoken answer starts within about 1 s | **Pending owner** |
| S2 | While it is speaking, ask a new question | Speech stops at once and the new answer starts | **Pending owner** |
| S3 | Allow the microphone, say "what if I castle" | Text appears, the side branch shows O-O | **Pending owner** |
| S4 | Play from laptop speakers (not headphones) while it speaks | The coach does not answer its own voice | **Pending owner** |
| S5 | Deny microphone permission | A clear message, and typing still works | **Pending owner**. Covered with a fake microphone by the browser test "microphone: denied". |

Owner steps for S1–S5: run `npm start`, open the link above in normal Chrome with the speakers on, then do each row in order. For each one, say what you heard and roughly how long it took.

## 3D board (needs the owner's eyes)

| # | Do this | Expect | Result |
| --- | --- | --- | --- |
| G1 | Switch to 3D | Board appears. Note whether the app chose 2D on its own | **Pending owner**. Automated, 22 Dec: with the RTX 5050 (`GPU=1`), 3D frames take 7.9 ms median (about 126 fps). |
| G2 | Play 10 moves by clicking | Each move feels immediate (under about 100 ms) | **Pending owner**. Automated, 22 Dec: 3D move to updated board 53 ms median, 75 ms p95. |
| G3 | Resize the window and rotate the board | No stretching, no blank canvas | **Pending owner** |

## Screen reading

Use **study, analysis or puzzle pages only**, never a live game against a person. Automated runs: `node tests/realsites.mjs` (add `ZOOM=0.8` or `ZOOM=1.25`) and `node tests/follow-real.mjs`. Full tables are in `BENCHMARKS.md`.

| # | Page | Expect | Result (automated, Chrome 159, 22 Dec 2026) |
| --- | --- | --- | --- |
| R1 | Lichess study, default pieces | Every square correct | **Pass.** 64/64 at 1280×860 and at 900×700. |
| R2 | Lichess, a different piece set | Note wrong squares, correct one, read again | **Pending owner.** Changing the set needs the site's settings. 12 Lichess sets drawn by the test: see `BENCHMARKS.md`. |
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
