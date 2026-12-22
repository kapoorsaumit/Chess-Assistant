<div align="center">

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/3d/title.webp">
  <img src="docs/media/3d/title-animated.webp" width="100%" alt="Chess Assistant, in brass letters above an ivory and walnut chess set. The camera moves slowly around the board.">
</picture>

### A chess coach you can interrupt.

Try a move. Ask "what if?" Watch the board answer.

[![verify](https://github.com/kapoorsaumit/Chess-Assistant/actions/workflows/verify.yml/badge.svg)](https://github.com/kapoorsaumit/Chess-Assistant/actions/workflows/verify.yml)
![Free](https://img.shields.io/badge/cost-free-2d6a4f)
![Runs locally](https://img.shields.io/badge/runs-on_your_computer-6b4f2a)
![Licence](https://img.shields.io/badge/licence-GPL--3.0-8a5a3c)

**[Start](docs/START.md)** · **[How it works](docs/ARCHITECTURE.md)** · **[Benchmarks](docs/BENCHMARKS.md)** · **[Limitations](docs/LIMITATIONS.md)**

</div>

## Is the e5 pawn free?

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="assets/hero.webp">
  <img src="assets/hero-animated.webp" width="100%" alt="White's knight takes the pawn on e5. Black's queen comes to g5 and attacks two pieces. The learner asks about castling, the moves rewind, and White castles.">
</picture>

White takes the pawn. Black's queen hits two pieces at once. You say "wait, what if I castle instead?", and the board goes back and shows you. That is the first lesson, and it takes about a minute.

```bash
npm ci
npm start
```

Open **http://127.0.0.1:5173/try/castle**. You need Node 22 or newer. There is no account, no key and nothing to pay.

## The real app

<img src="docs/media/demo.webp" width="100%" alt="Screen recording: a learner takes on e5, finds both attacked pieces, types a question about castling, and the board rewinds and castles.">

<sub>Recorded from the running app. The pictures of wooden boards on this page are 3D renders. <a href="docs/media/landscape.mp4">Full video</a> · <a href="docs/media/vertical.mp4">phone version</a> · <a href="docs/media/trace.json">event trace</a></sub>

## What you can do

<table>
<tr>
<td width="50%"><img src="docs/media/3d/ask.webp" alt="A black queen on g5 with red arrows to a white knight and pawn."><br><b>Ask and interrupt</b><br>Move, type or speak. A new question stops the old answer at once.</td>
<td width="50%"><img src="docs/media/3d/learn.webp" alt="A white knight on c7 with gold arrows to the black rook and king."><br><b>Learn</b><br>18 short lessons and 3 puzzles. Hints ask before they tell.</td>
</tr>
<tr>
<td><img src="docs/media/3d/practice.webp" alt="A walnut king and an ivory king facing each other."><br><b>Practice</b><br>Play a bot from strength 0 to 20, or set up any position.</td>
<td><img src="docs/media/3d/review.webp" alt="An ivory king lying on its side beside a walnut queen."><br><b>Review</b><br>Paste a finished game and replay up to three turning points.</td>
</tr>
<tr>
<td><img src="docs/media/3d/screen.webp" alt="A monitor showing a chess position behind a wooden board with the same position."><br><b>Read your screen</b><br>Share a window or open a screenshot. It finds the board and follows the moves.</td>
<td><img src="docs/media/3d/set.webp" alt="The six ivory pieces in front of the six walnut pieces."><br><b>An original set</b><br>Modelled in code for this project, on a 2D and a 3D board.</td>
</tr>
</table>

## Pick up a piece

Open one and drag to turn it. GitHub shows these as live 3D models, and they are sized to 3D print.

<div align="center">

[Pawn](docs/models/pawn.stl) · [Rook](docs/models/rook.stl) · [Knight](docs/models/knight.stl) · [Bishop](docs/models/bishop.stl) · [Queen](docs/models/queen.stl) · [King](docs/models/king.stl)

</div>

## How it answers

```mermaid
flowchart LR
    You["You<br/>move, type or speak"] --> Turn["New turn<br/>old answers cancelled"]
    Screen["Shared window<br/>or screenshot"] --> Turn
    Turn --> Rules["chess.js<br/>what is legal"]
    Rules --> Engine["Stockfish<br/>what is good"]
    Engine --> Coach["Coach<br/>words, voice, arrows"]
    Coach -->|"What if...?"| Turn
    Model["Language model<br/>optional"] -.->|"checked first"| Coach
```

Board questions need no language model. You can add one for open questions: **Ollama** (free and local), **Claude Code**, **Codex** or an **API key**. If its reply names an impossible move, a missing piece or a win the engine does not see, the reply is dropped.

## What is not proven yet

- A piece style it has **seen** is read exactly in 11 of 12 test sets. A **new** style is read at about 94–96% of squares, so it asks you to check.
- Real pages, tested automatically: Lichess boards are mostly read exactly, and a real Lichess board was followed for 24 of 24 moves. Chess.com's default pieces are often misread. A real microphone is not tested yet. See [the real-site results](docs/BENCHMARKS.md#real-sites-node-testsrealsitesmjs-and-node-testsfollow-realmjs).

The numbers and how to repeat them are in [Benchmarks](docs/BENCHMARKS.md). Everything else we know is missing is in [Limitations](docs/LIMITATIONS.md).

## Fair play

Chess Assistant reads other sites and never clicks or moves pieces on them. It is for puzzles, bots, study and finished games. It will not help in a live game against a person.

## Build on it

```bash
npm test          # core tests
npm run verify    # build, core tests and browser tests
```

`app/core/` is the coach, `app/vision.js` reads boards, `art/` makes every 3D picture on this page. Licensed under GPL-3.0, like Stockfish. See [NOTICES.md](NOTICES.md).
