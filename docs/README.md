> **Phase 1 archive.** This page records the original concept and artwork. The [final build prompt](../README.md) supersedes the feature schedule, cost assumptions, and technical choices below.

<div align="center">

# Chess Assistant

**A light chess coach that reads the board on your screen and teaches you what is happening.**

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="../assets/hero.webp">
  <img src="../assets/hero-animated.webp" width="100%" alt="A wooden chess board. White's knight takes the pawn on e5. Black's queen moves to g5 and attacks the knight on e5 and the pawn on g2. The learner asks about castling instead, so the moves rewind and White castles.">
</picture>

<sub>A render of the lesson we are building towards. The set is original and modelled in code: see <a href="../art/">art/</a>.</sub>

![Status](https://img.shields.io/badge/status-phase_1_of_5_done-e2603f?style=flat-square)
![Running cost](https://img.shields.io/badge/running_cost-zero-3f8f86?style=flat-square)
![Runs](https://img.shields.io/badge/runs-in_your_browser-8a5a3c?style=flat-square)

</div>

> [!NOTE]
> Early build. The plan and the chess set are done. There is no app to run yet: the screen reader comes next.

## The idea

Open a chess site, share that window, and ask a question. The coach finds the board, works out the position and answers in one or two plain sentences. If you interrupt, it stops and follows your new idea.

> **You:** Can I take the pawn on e5?<br>
> **Coach:** You can. Before you do, what could Black's queen attack from g5?<br>
> **You:** Wait. What if I castle instead?<br>
> **Coach:** Good idea. Your king is safer, and the g2 pawn now has a defender.

It reads pixels, not a site's code, so the goal is one coach for Chess.com, Lichess, a PDF or a video.

## How it works

```mermaid
flowchart LR
    A["Your screen<br/>any chess board"] -->|screen share| B["Find the board"]
    B --> C["Read the pieces"]
    C --> D["Check the position<br/>chess.js"]
    D --> E["Analyse<br/>Stockfish"]
    E --> F["Explain<br/>text, voice, arrows"]
    F -->|"What if...?"| D
```

Everything runs on your own computer. Only squares that change are read again, which is what keeps it fast.

## Build phases

| Phase | What you get | Done when | |
| :---: | --- | --- | :---: |
| **1** | Clear plan, chess set, this page | The plan is small enough to build | **Done** |
| **2** | Screen reader | It reads Chess.com, Lichess and one unfamiliar board correctly, from either side | Next |
| **3** | Coach | It answers "Can I take?", "What if?" and "Why?" with every line checked | |
| **4** | Voice and floating window | You can interrupt it, and it stays on top of the chess site | |
| **5** | Practice and progress | It finds your repeated mistakes and turns them into puzzles | |

See the [current delivery checklist](PLAN.md) and [final build prompt](../README.md) for the updated targets.

## What it costs

| Part | Tool | Cost |
| --- | --- | ---: |
| Screen reading | Browser screen share and a small matcher | Free |
| Rules | chess.js | Free |
| Analysis | Stockfish, lite version | Free |
| Voice | The browser's own speech tools | Free |
| Hosting | GitHub Pages, public repo | Free |

No account, API key or server.

## Fair play

This is a coach for **puzzles, bot games, your own study and finished games**. It stays silent during live games against people, because outside help there is cheating and can get your account closed. It never moves pieces or clicks on a chess site for you.

---

<sub>The first, much larger brief is kept word for word in <a href="original-brief.md">docs/original-brief.md</a>.</sub>
