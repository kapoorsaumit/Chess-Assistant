# Plan

Small, free and fast. If a feature needs a server, an account or a paid API, it is out.

## Rules for every phase

1. It runs in the browser as plain JavaScript, with no build step.
2. It stays under 5 MB in total, Stockfish included.
3. Stockfish checks every line the coach suggests. If analysis is not ready, the coach says so.
4. A new question or a new position cancels the old answer.
5. Screen images stay in memory and are never saved or uploaded.
6. Each phase ends with passing tests and a push.

## Phase 2: screen reader

- Capture a window or tab with the browser's screen share.
- Find the 8 by 8 grid from its repeating edges. Work out which side is at the bottom.
- Learn a site's pieces from the starting position, then recognise them by matching. This adapts to new piece styles without a large model.
- If there is no starting position to learn from, fall back to built-in shapes and ask the user to confirm the board.
- Re-read only changed squares, and accept a change only if it is a legal move or a clear new position.

A picture cannot show whose turn it is, castling rights or en passant. The reader infers them from the moves it has seen, or asks.

## Phase 3: coach

- Start with one lesson: after 1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4, is the e5 pawn free?
- Explain with facts computed from the board: what is attacked, what is undefended, what changed.
- Hints come in steps: a question, a square, a move, then the reply.

No language model is needed. Answers are built from checked facts, so the coach cannot invent a move. The trade-off is that it understands chess questions, not open conversation.

## Phase 4: voice and floating window

- Push to talk, with typing always available. Some browsers send speech to their maker's servers, so the app says this before turning on the microphone.
- A small always-on-top window where the browser supports it, and a normal window elsewhere.

## Phase 5: practice

- Review a finished game, pick up to three turning points and replay them.
- Track repeated mistakes on the user's own device.

## Speed targets

These are targets, not results. Each will be measured on a normal laptop and reported with the device and sample count.

| Step | Target |
| --- | ---: |
| Notice a move on screen | 150 ms |
| Read the changed squares | 30 ms |
| First useful answer | 800 ms |
| Stop talking when interrupted | 150 ms |

## Fair play

The user chooses puzzle, bot, study or finished game before coaching starts. If the reader sees running clocks, coaching pauses until the user confirms it is not a live game against a person. This check can be wrong, so the app states the rule plainly as well. The app only reads the screen: it has no code that clicks or moves pieces.

## Left out of the original brief

Competitor benchmarks, launch campaigns, a real-time 3D board, accounts and analytics. They can return once people use the coach.
