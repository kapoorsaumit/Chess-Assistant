# Launch drafts

Drafts only. Nothing here has been posted. Before using any of them, check every number against `docs/BENCHMARKS.md` on the day, and replace the local command with a hosted link if one exists. There is no hosted link yet.

Two hooks to test against each other:
- **Chess hook:** "Is the e5 pawn free? Play it and find out, then ask 'wait, what if I castle instead?' halfway through the answer."
- **Engineering hook:** "A chess coach you can interrupt: every input starts a new turn, and late answers are dropped before they touch the board."

## GitHub description
> Chess coach you can interrupt. Try a move, ask "what if", see what changes. Runs locally with Stockfish. Optional model: Ollama, Claude Code, Codex or any API. Reads boards from your screen. GPL-3.0.

Topics: `chess`, `chess-coach`, `stockfish`, `voice`, `ollama`, `three-js`, `computer-vision`

## X / Twitter
> Is the e5 pawn free?
>
> I built a chess coach you can interrupt. Take the pawn, and halfway through the answer say "wait, what if I castle?" It drops the old answer and shows the new line.
>
> Free, runs on your computer, Stockfish checks every claim. [link] [landscape.mp4]

## YouTube (title, then description)
**Title:** A chess coach you can interrupt (free, runs on your computer)
**Description:** 40 seconds of the castle lesson, uncut: a capture, an interruption, a side line and a fork puzzle. Answers about the board come from the rules and Stockfish. A language model is optional: Ollama, Claude Code, Codex or an API key. Setup: [link to docs/START.md]. Limits: [link to docs/LIMITATIONS.md].

## Show HN
**Title:** Show HN: A chess coach you can interrupt mid-answer

> Most chess tools answer one question at a time. I wanted one you can cut off: play a move, ask "can I take on e5?", and while it answers say "wait, what if I castle?". Every input starts a new turn, and anything asynchronous checks that its turn is still live before it speaks or moves a piece. That is what makes interruption safe.
>
> Board answers come from chess.js and Stockfish 19 in a Web Worker, so they are free and work offline. A language model is optional, and its claims are checked against the board before you see them. In a small test, Claude Code and Codex got 5 of 5 cases right; a local qwen3:8b got 1.5 of 5, which is why the checks exist.
>
> It can also read a board from your screen (Lichess or Chess.com study pages). On piece styles it has never seen, it reads about 94–96% of squares right in our tests, so it asks you to check. It never moves pieces on other sites and refuses to help in live games.
>
> Runs with `npm ci && npm start`. GPL-3.0. Known limits are listed in the repo.

## r/chess, r/chessbeginners, Lichess forum
> I made a free chess coach for beginners that you can talk to and interrupt. It works on positions from lessons, your own games (paste a PGN) or a Lichess study on your screen. It shows what masters played from the Lichess opening explorer. It will not help in live games: it refuses, and it never touches the other site. Feedback welcome, especially on lessons that confuse you. [link]

## Search terms
Use "AI chess coach", "voice chess lessons" and "chess coach you can interrupt" where they fit. Do not use "Claude Opus 5.6": this build was made with Opus 5.5 (see `docs/MODEL-EVAL.md`). Do not call it the first of anything.
