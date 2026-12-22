<div align="center">

<img src="assets/pieces/wn.webp" width="72" alt="">

# Chess Assistant

**A chess coach you can interrupt.**<br>
Try a move, ask "what if?", and see what changes on the board.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="assets/hero.webp">
  <img src="assets/hero-animated.webp" width="100%" alt="A wooden chess board. White's knight takes the pawn on e5, Black's queen attacks it, then the moves rewind and White castles instead.">
</picture>

[Quick start](docs/START.md) · [How it works](docs/ARCHITECTURE.md) · [Benchmarks](docs/BENCHMARKS.md) · [Limitations](docs/LIMITATIONS.md) · [Manual tests](docs/MANUAL-TESTS.md)

![Free and local](https://img.shields.io/badge/runs-on_your_computer-2d6a4f) ![Stockfish 19](https://img.shields.io/badge/engine-Stockfish_19-6b4f2a) ![Licence GPL-3.0](https://img.shields.io/badge/licence-GPL--3.0-informational) ![Tests](https://img.shields.io/badge/tests-19_core_·_14_browser-success)

</div>

---

## Try it in a minute

```bash
npm ci
npm start            # open http://127.0.0.1:5173/try/castle
```

Needs Node 20 or newer. No account and no key. Board answers come from the rules of chess and Stockfish, running in your browser.

<p align="center"><img src="docs/media/landscape.png" width="85%" alt="The castle lesson: the coach explains a knight fork while arrows show the attacked rook and king."></p>
<p align="center"><sub>Uncut 40-second run of the real app: <a href="docs/media/landscape.mp4">landscape</a> · <a href="docs/media/vertical.mp4">vertical</a> · <a href="docs/media/trace.json">event trace</a></sub></p>

## What it does

| | |
| --- | --- |
| 🗣️ **Talk, type or move** | "Can I take on e5?" · "knight takes e five" · "wait, what if I castle?" Every input starts a new turn, and the old answer stops at once. |
| ♟️ **Learn** | 18 lessons and 3 puzzles with hints that ask before they tell. Progress stays in your browser. |
| 🤖 **Practice** | A bot from strength 0 to 20, a free board, and FEN in and out. |
| 🔍 **Review** | Paste a PGN and get up to three turning points to replay, plus an annotated PGN to export. |
| 📚 **Master games** | On the free board and in review: what masters played here, how often, and how it went. Data from the free Lichess opening explorer. |
| 🖥️ **Read your screen** | Point it at a Lichess or Chess.com study and it reads the board, then follows the moves. Read-only, and never in live games. |
| 🧊 **2D and 3D** | One game, two boards. 3D turns itself off when your device would lag. |
| 🧠 **Optional model** | Ollama (free, local), Claude Code, Codex, or any API key. Every chess claim is checked against the board first. |

## Choosing a coach model

Click **Coach** at the bottom of the panel:

| Option | Cost | Measured | Notes |
| --- | --- | --- | --- |
| Board only | Free | 45 ms per answer | Default. Rules and Stockfish only. |
| Ollama | Free | ~1 s (qwen3:8b) | The panel can download a model for you. Small models make mistakes, and the app catches illegal ones. |
| Claude Code | Your plan | ~5 s | 5 of 5 on [our small evaluation](docs/MODEL-EVAL.md) |
| Codex | Your plan | ~12 s | 5 of 5 |
| API key | Pay per use | — | Anthropic, OpenAI, OpenRouter, Groq, LM Studio |

## Honest numbers

- Reading a piece style it has **seen** (one starting position is enough): 100% of squares on 11 of 12 test sets.
- Reading a style it has **never seen**: 94–96% of squares, about a third of boards exactly right. It asks you to check.
- Following a shared window: 14 of 14 moves, about 330 ms per move.
- Not yet tested on real Chess.com and Lichess pages or with a real microphone. See [the checklist](docs/MANUAL-TESTS.md).

Full tables and the commands to reproduce them are in [docs/BENCHMARKS.md](docs/BENCHMARKS.md).

## Fair play

Chess Assistant only **reads** other sites. It never clicks or moves pieces there, refuses to help in live games against people, and hides master-game statistics in lessons, puzzles and while following a shared screen.

## For developers

```bash
npm test             # core tests, about 3 s
npm run verify       # build, core tests, browser tests (set CHROME if Chrome is not found)
```

`app/core/` is the coach with no page code, `app/vision.js` reads boards from pixels, `server.mjs` and `coach.mjs` run the optional model and the explorer. See [ARCHITECTURE.md](docs/ARCHITECTURE.md). The original build specification is kept in [docs/SPEC.md](docs/SPEC.md).

## Licence

GPL-3.0, the same as Stockfish. Third-party notices are in [NOTICES.md](NOTICES.md).
