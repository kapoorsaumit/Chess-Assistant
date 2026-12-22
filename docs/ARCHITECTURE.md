# Architecture

Everything runs on the learner's computer. A small Node server serves the built page and, only if the learner asks for them, talks to a language model and to the Lichess opening explorer.

```
 browser                                                    server.mjs (Node, 127.0.0.1)
 ┌──────────────────────────────────────────────┐          ┌─────────────────────────────────┐
 │ main.js  page logic, sheets, panels          │  /api/*  │ static files from dist/          │
 │   ├─ ui/board2d.js, ui/board3d.js (three.js) │ ───────► │ /api/status   what is available  │
 │   ├─ ui/screen.js ── vision.js (pixels→FEN)  │          │ /api/config   save model choice  │
 │   └─ voice.js (Web Speech in and out)        │          │ /api/coach    ask the model ─────┼─► Ollama / API / CLI
 │                                              │          │ /api/explorer master games ──────┼─► explorer.lichess.ovh
 │ core/session.js  the coach (no page code)    │          │ /api/ollama/pull download model  │
 │   ├─ intent.js   words → moves or questions  │          └─────────────────────────────────┘
 │   ├─ facts.js    attacked, defended, legal   │
 │   ├─ tree.js     game + variations, PGN      │
 │   ├─ content.js  lessons and puzzles         │
 │   ├─ progress.js stored in localStorage      │
 │   └─ engine.js ── Web Worker: Stockfish 19   │
 └──────────────────────────────────────────────┘
```

## One question, start to finish

1. Text, speech or a board move reaches `session.ask()` or `session.boardMove()`. Each input starts a new **turn** `t`. Any speech still playing stops at once.
2. `intent.js` decides what was meant: a move ("Nxe5", "knight takes e five"), a what-if, navigation ("go back") or an open question.
3. `facts.js` works out what is true on the board: legal moves, what is attacked and defended, and whether a capture loses material. Stockfish checks anything that needs depth.
4. Board questions are answered from those facts, so they are free and work offline. Open questions go to the chosen model **with the facts attached**. The reply is parsed as JSON, and the moves, pieces, mates and winning claims it names are checked against the board and engine. If one fails, the whole reply is dropped and the board-only answer is used. General advice is not checked.
5. Before anything asynchronous speaks or changes the board, it calls `live(t)`. If the learner has already moved on, the late result is dropped. This rule keeps interruptions safe.

## Screen reading (`vision.js`)

1. **Find the board:** look for the strongest regular 8×8 pattern of edges in a downscaled frame.
2. **Cut squares:** each square becomes a filled 32×32 silhouette, with the square colour removed using the square's own border.
3. **Match:** compare silhouettes with known shapes, using intersection over union with small shifts.
   - **Known style:** a starting position, or a board the learner confirmed, teaches the exact style. That style is remembered (up to six), and a later board in it is recognised automatically.
   - **Unseen style:** identical pieces are grouped. Each group votes as one, and groups are charged for impossible counts (a side with ten rooks really has pawns). The biggest groups choose first.
4. **Check:** exactly one king per side, no pawns on the first or last rank. Shaky squares are flagged for the learner to confirm.
5. **Follow a shared window:** a cheap 24×24 signature detects change. The board is read only once the frame is steady, and the change must be explained by one or two legal moves. Anything else pauses and asks.

## Coach model (`coach.mjs`)

| Kind | How it is called |
| --- | --- |
| `ollama` | `POST 127.0.0.1:11434/api/chat`, `think:false`, `format:json` |
| `anthropic` | Messages API with the learner's key |
| `openai` | `/chat/completions` on any OpenAI-compatible server |
| `cli` | `claude -p`, `codex exec --sandbox read-only` or `opencode run --file`, run in an empty temporary folder. The prompt goes in on stdin or in a file, never on the command line. Only these three programs can be chosen. |

Settings come from `.env`, then from `.coach.json`, which is written by the page. Only a browser on the same computer can change them. The page is told whether a key exists, never the key itself.

## Master games

`/api/explorer` asks the Lichess **masters** database. If masters have fewer than 50 games and `LICHESS_TOKEN` is set, it asks the Lichess players database (rapid and classical, rating 1600+) instead. Requests go one at a time, results are cached in memory, and a 429 reply pauses requests for a minute, as Lichess asks.

## Fair play

Screen reading only reads. Nothing clicks or moves pieces on other sites. The master-games panel is hidden in lessons, puzzles and while following a shared window. The coach refuses requests for help in a live game against a person.
