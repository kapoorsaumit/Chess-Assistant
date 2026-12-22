# Manual tests

Run these on a real laptop. They cover things the automated tests can't: real audio, a real microphone, a real graphics card, and real Chess.com and Lichess pages. Write the result and date next to each one and commit the file.

Start with `npm start` and open http://127.0.0.1:5173/try/castle in Chrome.

## Sound and microphone

| # | Do this | Expect | Result |
| --- | --- | --- | --- |
| S1 | Turn sound on, ask "Can I take on e5?" | Spoken answer starts within about 1 s | |
| S2 | While it is speaking, ask a new question | Speech stops at once and the new answer starts | |
| S3 | Allow the microphone, say "what if I castle" | Text appears, the side branch shows O-O | |
| S4 | Play audio from speakers (not headphones) while speaking | The coach does not answer its own voice | |
| S5 | Deny microphone permission | A clear message, and typing still works | |

## 3D board

| # | Do this | Expect | Result |
| --- | --- | --- | --- |
| G1 | Switch to 3D | Board appears. Note whether the app chose 2D on its own | |
| G2 | Play 10 moves by clicking | Each move feels immediate (under about 100 ms) | |
| G3 | Resize the window and rotate the board | No stretching, no blank canvas | |

## Screen reading

Use **study or analysis pages only**, never a live game against a person.

| # | Page | Do this | Expect | Result |
| --- | --- | --- | --- | --- |
| R1 | Lichess study, default pieces | Read screen → screenshot | Every square correct | |
| R2 | Lichess analysis board, a different piece set | Screenshot | Note the wrong squares, then correct one and read again | |
| R3 | Chess.com analysis, default pieces | Screenshot | Every square correct | |
| R4 | Chess.com analysis, "Neo" or another set | Screenshot | Note the wrong squares | |
| R5 | Either site, board flipped (black at the bottom) | Screenshot | Side detected correctly | |
| R6 | Share the window and play 10 moves on the site | Each move is followed. Note any misses | |
| R7 | Browser zoom at 80% and 125% | Board still found | |

## Model connections (if configured)

| # | Option | Expect | Result |
| --- | --- | --- | --- |
| M1 | Ollama | Open question answered, and the source is named | |
| M2 | API key | Same | |
| M3 | Claude Code, Codex or OpenCode CLI | Same, or a clear error if the CLI is not logged in | |
