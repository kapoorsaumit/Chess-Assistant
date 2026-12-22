# Start

Chess Assistant runs on your own computer. Nothing is installed system-wide and no account is needed.

## Run it

Needs Node 22 or newer and, for the browser tests, Chrome.

```
npm ci
npm start
```

Open http://127.0.0.1:5173/try/castle. The home page is http://127.0.0.1:5173/.

To change the port, set `PORT` in `.env` (copy `.env.example` to `.env` first).

## Check it

```
npm test           # core tests, about 3 seconds
npm run verify     # build, core tests and browser tests
```

If Chrome is not found, set `CHROME` to the full path of `chrome.exe`, for example
`$env:CHROME = "C:\Program Files\Google\Chrome\Application\chrome.exe"` in PowerShell.

## What you get with no setup

- Lessons, puzzles, a bot, game review, and import and export of PGN and FEN.
- Answers about the board ("Can I take on e5?", "What if I castle?") are worked out on your computer by Stockfish and the rules of chess. They are free and need no internet once the page has loaded.
- Progress is stored in your browser. Practice has buttons to export or delete it.

## Add a language model (optional)

A language model lets the coach answer open questions in plain words. Its moves, named pieces, mates and winning claims are checked against the board and engine. A reply that fails is dropped and the board-only answer is used. General advice cannot be checked, so treat it as a suggestion.

Click **Coach** at the bottom of the panel (or **Choose a coach model** in Practice), pick one option, then **Save and test**:

| Option | Cost | Typical answer time measured on a laptop |
| --- | --- | --- |
| Ollama on this computer | Free. The panel can download a small model (about 2 GB) for you | about 1 s once loaded (qwen3:8b) |
| Claude Code, Codex or OpenCode | Uses your existing login and plan | Claude Code 5 s, Codex 15 s, OpenCode about 60 s |
| Anthropic API key | Paid per use | about 1–2 s |
| OpenAI-compatible key (OpenAI, OpenRouter, Groq, LM Studio) | Depends on the service | depends on the service |

The choice is saved in `.coach.json` next to the app. That file is never committed, and keys stay in it and in the server process. You can also set the same options in `.env` (see `.env.example`). Only your question, the position and the recent conversation are sent to the model you choose. The CLIs run in an empty temporary folder. Claude Code and Codex are started with changes switched off. OpenCode uses its own permission settings, so check those first.

## Master games

On the free board and in review, the panel under the board shows the moves masters played from the current position, with how often each was played and a white/draw/black bar. Click a move to try it as a side line. The data comes from the free Lichess opening explorer. It is never shown in lessons, puzzles or while following a shared screen, and you can turn it off in the Coach panel. For positions masters never reached, add a personal Lichess token as `LICHESS_TOKEN` in `.env` to include Lichess rapid and classical games.

## Reading a board from your screen

**Screen** in the top bar takes a screenshot or follows a shared window (Chess.com, Lichess or any 2D board). Check the squares it shows before you trust them: piece styles it has not seen before can be misread. Click a square to correct it, and the correction is learned.

The assistant only reads the screen. It never clicks or moves pieces on other sites, and it will not help during a live game against a person.

## Problems

| Problem | Fix |
| --- | --- |
| `npm ci` warns about esbuild install scripts | Harmless. The build uses esbuild's prebuilt binary. |
| Browser tests say Chrome is missing | Set `CHROME` as shown above. |
| The 3D board does not appear | The app chose the flat board because 3D was too slow on this device. This is expected. |
| "The coaching model did not answer" | Check the provider in `.env`, and that Ollama or your CLI is running. Board answers still work without it. |
