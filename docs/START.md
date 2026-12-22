# Start

Chess Assistant runs on your own computer. Nothing is installed system-wide and no account is needed.

## Run it

Needs Node 20 or newer (22+ recommended) and, for the browser tests, Chrome.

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

A language model lets the coach answer open questions in plain words. Every fact it states is still checked against the board, and wrong claims are replaced.

Copy `.env.example` to `.env` and fill in **one** of the options it describes, then restart `npm start`. The first line the server prints names the coach in use. Your question and the position are sent to the model you choose, and nothing else is.

## Reading a board from your screen

Practice → **Read screen** takes a screenshot or follows a shared window (Chess.com, Lichess or any 2D board). Check the squares it shows before you trust them: piece styles it has not seen before can be misread. Click a square to correct it, and the correction is learned.

The assistant only reads the screen. It never clicks or moves pieces on other sites, and it will not help during a live game against a person.

## Problems

| Problem | Fix |
| --- | --- |
| `npm ci` warns about esbuild install scripts | Harmless. The build uses esbuild's prebuilt binary. |
| Browser tests say Chrome is missing | Set `CHROME` as shown above. |
| The 3D board does not appear | The app chose the flat board because 3D was too slow on this device. This is expected. |
| "The coaching model did not answer" | Check the provider in `.env`, and that Ollama or your CLI is running. Board answers still work without it. |
