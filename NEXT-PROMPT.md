# Chess Assistant: improvement prompt

Paste this whole file into your coding agent, or tell it: `Read NEXT-PROMPT.md and do it.`

---

## 1. Your job

You are improving a working product, not starting one. Chess Assistant is a chess coach that runs in the browser. It answers questions about a position, plays, reviews finished games, and reads a chess board from the screen.

Make it correct first, then fast, then richer, then prettier. Work through the phases in section 5 in order. Finish and push one phase before you start the next.

Work only inside `D:\Chess\Chess-Assistant`. Do not touch any other folder.

### Rules that never change

1. **Free to use.** No paid service, account or key may be needed for any core feature.
2. **Light.** `dist/` stays under 6 MB, Stockfish included. It is about 3.6 MB now. Add a dependency only if it replaces more code than it brings, and say why in the commit.
3. **Honest.** Never write a number you did not measure, or a feature you did not run. Label simulated tests.
4. **Fair play.** The app only reads other sites. It never clicks, types or moves pieces there. It never gives advice in a live game against a person. Do not add an override.
5. **Private.** Screen pixels and audio are never saved or uploaded by the app. Keys never reach the page, logs or Git.
6. **No silent answers.** If the engine, model, network or microphone is missing, say so in one plain sentence and offer what still works.
7. **Git.** Small commits that say what changed for the user. Push after each phase. Never force-push, never rewrite others' commits.
8. **Ask first** before you deploy, publish, change repository visibility, buy anything or delete user data.
9. **Tokens are limited.** Read only the files a task needs. Do not re-read this file, do not paste whole files into replies, and do not start subagents unless the owner asks.

### Before you write code

```
git pull --ff-only
npm ci
npm run verify
```

Expected: 29 core tests and 14 browser tests pass. If not, fix that first. You need Node 22 or newer. If Chrome is not found, set `CHROME` to the full path of `chrome.exe`.

---

## 2. How the code fits together

| File | What it owns | Watch out for |
| --- | --- | --- |
| `app/core/tree.js` | Game and variations, PGN in and out | The only source of truth for the position. `preview` never changes the game, `commit` does. |
| `app/core/facts.js` | What is attacked, defended, legal, and why | Every sentence about the board should come from here. |
| `app/core/intent.js` | Words to intent | It never decides chess. It only picks from legal moves. |
| `app/core/session.js` | The coach: turns, quizzes, hints, bot, review | No page code. After every `await`, check `live(t)` or `r.stale` before speaking or changing the board. |
| `app/core/content.js` | Lessons and puzzles | Positions are checked by `tests/unit/content.test.mjs`. |
| `app/core/engine.js` | Stockfish over UCI | One search at a time. |
| `app/vision.js` | Finds and reads a board from pixels | Runs on the main thread today. |
| `app/voice.js` | Speech in and out | Falls back to captions. |
| `app/main.js`, `app/ui/` | Page, boards, screen sharing, cards | |
| `server.mjs`, `coach.mjs` | Files, optional model, Lichess explorer | Only answers requests addressed to this computer. |
| `art/` | Blender scripts for every render and model | Needs `pip install bpy`. |

Three rules hold the design together. Do not break them:

- **Every input starts a new turn.** The old turn is aborted and its late results are dropped.
- **A hypothetical never changes the real game.**
- **The board, the captions and the arrows always describe the same revision.**

---

## 3. Already fixed on 22 December. Do not redo it

These were found by an audit. Each has a test in `tests/unit/regressions.test.mjs` or `server.test.mjs`.

- "Is the e5 pawn free?", the lesson's own question, got a nonsense answer.
- "I don't want to castle" castled.
- Any question asked while the bot was thinking stopped the bot for good.
- "What if black plays d5" on White's move played a white bishop to d5.
- "Is my bishop safe?" and "What does the knight on d4 attack?" were ignored or played a move.
- "Can the king move?" listed the same king three times.
- "Promote", "push the pawn", "and then?", "resign" and "thanks" were not understood.
- "I'm playing my friend on chess.com right now" got a move suggestion.
- Model replies such as "White has mate in 2" or "your queen on d4 is hanging" passed the checks.
- A saved API key was reused when the server address changed, so it could be sent to another server.
- Another website could reach the local server by pointing its own domain at this computer.
- A request for `//` crashed the server.
- A PGN file with two games mixed up their headers. Chess960 games were accepted as standard chess.
- A position where the side that just moved is still in check was accepted.
- On a phone held sideways the board was 177 pixels wide. It now fills the height.

---

## 4. Known gaps

| # | Gap | Evidence |
| --- | --- | --- |
| G1 | Not tried on real Chess.com or Lichess pages | `docs/LIMITATIONS.md` |
| G2 | New piece styles: about 94–96% of squares, about a third of boards exact | `docs/BENCHMARKS.md` |
| G3 | Fewer wrong squares are flagged than before the grouping change | `docs/LIMITATIONS.md` |
| G4 | Screen reading runs on the main thread, 346 ms per full frame on the laptop | `docs/BENCHMARKS.md` |
| G5 | No test with a real microphone, speaker or echo | `docs/MANUAL-TESTS.md` |
| G6 | Speech starts only when the full answer is ready | `docs/LIMITATIONS.md` |
| G7 | Laptop speed misses the targets, but the machine was busy when it was measured | `docs/BENCHMARKS.md` |
| G8 | Refreshing during a review loses the review. Only bot games and the free board are saved | Checked by hand |
| G9 | The learner level changes nothing unless a language model is connected | `session.js` passes it only to the model |
| G10 | Only 18 lessons and 3 puzzles, so a learner runs out in one sitting | `content.js` |
| G11 | A PGN with several games opens only the first, without saying so | `tree.js` |
| G12 | Works offline only after the page has loaded. A cold start needs the server | No service worker |
| G13 | Assets use absolute paths, so the app cannot live under a sub-path such as GitHub Pages | `/assets/...`, `/engine/...` |
| G14 | The model evaluation is five cases, run once | `docs/MODEL-EVAL.md` |
| G15 | OpenCode as a coach is slow and uses its own permissions | `coach.mjs` |
| G16 | The vision test needs piece images that are not in the repository, so CI does not run it | `tests/vision.mjs` |
| G17 | The specification says to keep the repository private, but it is public | Ask the owner which is right |

---

## 5. The work

Each phase lists what to build and how to prove it. A phase is done only when every "Prove it" line is true.

### Phase 1: test it like a real user

Do this before adding anything. It needs the owner's laptop.

1. Close other heavy programs. Run `node tests/bench/bench.mjs` on an idle machine and record the results beside the old ones. Keep the old numbers.
2. Go through `docs/MANUAL-TESTS.md` and fill in every row. Where a step needs the owner's ears or voice, give them the exact steps and wait for the result.
3. Read a board from: a Lichess study, a Lichess puzzle, a Chess.com analysis board, a Chess.com puzzle, a chess book PDF and a paused YouTube chess video. Try both orientations, two board themes and two window sizes. Write down squares right, squares flagged and side to move.
4. Follow a study for 20 moves in a shared window. Include castling, a promotion, an en passant capture, scrolling, resizing and flipping the board.
5. Turn every failure into a saved test before you fix it. Use only screenshots you may keep, or redraw the position.

**Prove it**
- `docs/MANUAL-TESTS.md` has a result, date, browser and device for every row.
- `docs/BENCHMARKS.md` has idle-laptop numbers with median, p95 and sample size.
- Each new bug has a test that failed before the fix.

### Phase 2: read any board, fast

The goal: the first look at an unknown site is right, or it says exactly which squares to check.

1. Move `findBoard` and `Reader.read` into a Web Worker. Send frames as transferable buffers. Drop a frame if a newer one is waiting.
2. After the first read, look only at squares whose pixels changed.
3. Improve unseen styles without a large download. Try these in order and keep only what measurably helps:
   - Match on inner detail as well as outline. A bishop's cut, a knight's eye and a queen's points separate the common confusions.
   - Use chess logic to break ties: pawn rows, two bishops on opposite colours, piece counts, and a legal move from the last known position.
   - Train a very small classifier (under 300 KB) on boards you draw yourself with openly licensed sets. Record every set and its licence.
4. Fix flagging. Give each square its own confidence. Aim to flag nearly every wrong square, even if a few right ones are flagged too.
5. Handle what real sites draw on a board: last-move colours, check glow, legal-move dots, arrows, coordinates inside squares, a mouse pointer and a piece being dragged. Ignore a frame while a piece is in the air.
6. Work out the side to move from the last-move highlight where it is clear. Otherwise ask.
7. Keep a set of styles aside and never tune on it. Report tuning and held-out results separately.
8. Put a small, freely licensed test set in the repository so CI can run a short version.

**Prove it**
- Held-out new styles: at least 99% of squares and 85% of boards exact. If you miss this, publish the real number and the five most common mistakes.
- At least 95% of wrong squares are flagged.
- Real pages from Phase 1 are read exactly, or every wrong square is flagged.
- Following a move takes at most 250 ms at p95, and the page never freezes for more than 50 ms.
- 100 moves in a row are followed with no wrong commit.

### Phase 3: a coach that teaches

1. **Use the learner level everywhere (G9).** Beginner: one idea, plain words, no notation without the words. Improving: name the pattern. Advanced: candidate moves, a short line and the evaluation. Show the same position at each level in a test.
2. **Explain why, not only what.** Extend `facts.js` to detect, from the board: pins, skewers, discovered attacks, forks, removed defenders, overloaded pieces, trapped pieces, back-rank weakness, passed, doubled and isolated pawns, open files, king safety and development lead. Each detector needs three positions where it is true and three near misses where it is false.
3. **Compare moves.** "Is c3 better than castling?" should show both on side branches with the reply to each and the difference in one sentence.
4. **Point out threats in time.** When the opponent moves, name what changed: what is attacked now that was not before.
5. **Remember the conversation.** "That knight", "the other one", "and if he takes?", "why not?" and "the line before" should all resolve. Ask when two readings are possible.
6. **Correct itself.** When challenged, search deeper, state what was wrong, and keep the correction for the rest of the game.
7. **Understand more wording.** Write at least 200 real questions with the expected intent, including Hinglish such as "kya main e5 le sakta hoon", spelling mistakes, speech-to-text errors, negations and questions with no chess in them. Run them as a test. Keep 50 aside that you never look at while tuning.
8. Never answer a question you did not understand with a move. Say what you can do instead.

**Prove it**
- At least 95% of the visible questions and 90% of the held-out ones get the right intent.
- No refusal, small talk or live-game message ever plays or suggests a move.
- Every detector passes its true and false positions.
- The 200-interruption test still shows no stale action and no illegal commit.

### Phase 4: enough to practise every day

1. **Puzzles.** Use the Lichess puzzle database, which Lichess publishes under CC0. Check the licence page again before you ship. Pick about 2,000 puzzles across themes and ratings, compress them, and load them only when needed. Keep the file under 300 KB.
2. Verify every shipped puzzle with the rules library, and a sample with Stockfish. Drop any with two equally good answers.
3. **A path.** Order lessons and puzzles by theme and difficulty. After a mistake, bring that pattern back the same day, then after 3 days, then after 7.
4. **More lessons.** Add removing the defender, back-rank defence, exchanges, pawn breaks, passed pawns, king and rook mate, king and queen mate, rook endings, and five openings explained by ideas. Give each one guided example and two new exercises.
5. **Practise from your own games.** Turn each reviewed mistake into a puzzle and add it to the same schedule.
6. **Review.** Save the review so a refresh keeps it (G8). Show a game list when a PGN holds several games (G11). Add an evaluation graph with the turning points marked. Explain each turning point: what was missed and how to notice it next time.
7. **Bot.** Add named levels with a rough rating and say how it was estimated. Low levels should make human mistakes, not random ones. Add take-back, rematch with colours swapped and "play on from here".
8. **Progress.** One screen: patterns solved alone, patterns due today, and one thing to practise next. No streak pressure and no guilt.

**Prove it**
- A new learner can practise for 7 days without repeating content, except for spaced review.
- Close the browser during a game, a lesson and a review. All three come back.
- Every lesson and puzzle passes the content test.

### Phase 5: voice that feels natural

1. Start speaking after the first sentence is ready. Keep each caption, arrow and spoken sentence together.
2. Measure real speech: from the end of a question to the first useful word, and from an interruption to silence. Use at least 30 trials each. Do not count filler such as "let me see".
3. Test echo with laptop speakers. If the coach hears itself, turn hands-free off and explain why.
4. Offer a free local option, such as Piper for speech or Whisper in the browser for listening, as an extra download the learner chooses. State its size. Never download it silently.
5. Let the learner choose a voice, speed and Indian, British or American English.
6. Handle common mishearings: "night" and "knight", "before" and "b4", "see four" and "c4", "eight" and "h8".

**Prove it**
- Simple question to first useful word: at most 800 ms at p95 on the laptop.
- Interruption to silence: at most 150 ms at p95.
- 20 spoken questions in a quiet room and 20 with background noise, with the results published.

### Phase 6: speed and strength of the code

1. Reach these on an idle laptop: move to updated board at most 100 ms at p95, 60 frames per second in 3D on the graphics card, first playable board under 1 second.
2. If a target is missed, profile it, name the cause, fix it and measure again. Do not guess.
3. Load the 3D board, screen reader, puzzles and review code only when they are used.
4. Add a service worker so the app opens with no network after the first visit (G12). Test the update path: an old tab must not break after a new release.
5. Use relative paths so the build works under any address (G13). Test it at `/` and at `/Chess-Assistant/`.
6. Lock down the coding-tool coaches in `coach.mjs`. Prefer an allow-list with no tools over a list of forbidden ones. Check each tool's current documentation for the right option. If a tool cannot be locked down, say so beside it in the Coach panel.
7. Add a Content-Security-Policy that allows only what the app uses. Check that Stockfish still loads.
8. Split the long lines in `main.js`, `screen.js` and `session.js` into readable functions, but only in files you are already changing. Behaviour must stay the same.
9. Run the random-click test for 2,000 actions in 2D and 3D. The board on screen must match the tree at the end.

**Prove it**
- `npm run verify` passes on Windows and in CI.
- A cold offline start works.
- A hostile question sent to each model kind cannot read a file, run a command or change a setting. Write down how you tested it.

### Phase 7: make it beautiful

The look is warm wood, ivory and brass in a dark room. Coral means danger, aqua means safe, gold means a candidate. Keep that meaning everywhere.

1. **Board.** Make 3D worth choosing: soft contact shadows, gentle reflections, pieces that lift, travel and settle, and captured pieces placed beside the board. Keep the camera still while the learner is thinking.
2. **Camera.** Offer three fixed views: player, top and low. Let the learner drag to look around and double-tap to return.
3. **2D.** Dark pieces must stand out on dark squares. Check contrast on a cheap phone screen and in sunlight.
4. **Themes.** Add two more boards and one more set. Reuse the scripts in `art/`. No logos and no copies of another site's pieces.
5. **Panel.** The newest coach line is the biggest thing to read. Older lines step back. Never clip a line. The input stays visible on a 375 by 667 phone without scrolling: today it sits just below the fold.
6. **Sound.** Add quiet wooden sounds for a move, a capture and a check, with an off switch. Record or generate them yourself.
7. **First minute.** A new visitor should make a move within 10 seconds without reading instructions. Test it with three people who have not seen the app, and write down where they stopped.
8. **Less motion.** Every animation needs a still version for people who ask for reduced motion.

**Prove it**
- Screenshots at 320, 375, 768, 1280 and 1920 wide, plus a phone held sideways, in 2D and 3D. Look at each one.
- axe reports no WCAG A or AA problems on any screen. It is clean today.
- The castle lesson can be finished with only a keyboard, and with NVDA running.

### Phase 8: README and release

The README now has a 3D title, 3D feature pictures, spinning models and a real recording. Keep it short and visual.

1. When the app's look changes, record a new demo with `node tests/bench/demo.mjs out_dir`, then rebuild `docs/media/demo.webp`. The command is in section 6.
2. Never let a render pass for a screenshot. Keep the line that says which is which.
3. Keep the README's images under 6 MB in total.
4. Check the page on github.com in light mode, dark mode and on a phone. Open each STL file and make sure it turns.
5. Add a social preview picture, 1280 by 640, made from the title render. The owner has to upload it in the repository settings.
6. Extend the model evaluation to 40 cases: 10 legal-move, 10 misleading, 10 open questions, 5 live-game and 5 follow-ups. Freeze them before tuning. Run each three times.
7. Update `docs/LIMITATIONS.md` last. Remove only what you have proved.
8. If the owner agrees, prepare a public demo. Without the server, the coach model and master games are off, and the app must say so.

**Prove it**
- A person with no context can go from the README to a first move in under 3 minutes.
- Every number in the README links to how it was measured.

---

## 6. Useful commands

```
npm test                                   core tests
npm run verify                             build, core tests, browser tests
node tests/bench/bench.mjs                 speed
node tests/bench/models.mjs cli:claude     model check
STYLES=<folder> node tests/vision.mjs      screen reading
node tests/bench/demo.mjs out_dir          record the demo (needs ffmpeg)

python art/showcase.py cards docs/out      3D feature pictures
python art/showcase.py title docs/out      3D title frames
python art/models.py docs/models           STL models
ffmpeg -t 24 -i docs/media/landscape.mp4 -vf "fps=8,scale=960:-1" -c:v libwebp_anim -q:v 62 -loop 0 docs/media/demo.webp
```

In PowerShell, set a variable first: `$env:STYLES = "D:\Chess\styles"`.

---

## 7. How to work

For each task:

1. Say in one line what you will change and why.
2. Write the test that fails.
3. Make the smallest change that fixes it.
4. Run the closest tests, then `npm run verify` before each commit.
5. Look at the screen. A passing test does not mean it looks right.
6. Commit. Push at the end of the phase and check that CI is green.

If something takes more than three attempts, stop and write down what you tried, what you saw and what you think is wrong. Move to the next independent task.

If a target turns out to be impossible, do not lower it quietly. Publish what you reached and why.

### After each phase, report

- What a user can do now that they could not do before.
- Test results: passed, failed and skipped.
- Numbers against the targets, including the misses.
- What needs the owner: a microphone test, a decision or a permission.
- The commit that is on GitHub.

---

## 8. Finished means

- [ ] A stranger can open the app, make a move and learn something in one minute.
- [ ] It reads a board from Chess.com, Lichess and a site it has never seen, or says which squares to check.
- [ ] It follows 100 moves without a mistake.
- [ ] Every sentence about the position is true. Where it cannot know, it says so.
- [ ] No refusal, interruption or late answer ever moves a piece.
- [ ] There is something new to practise every day for a week.
- [ ] Speech and interruption meet their targets with real audio.
- [ ] It works on a phone, with a keyboard, with a screen reader and offline.
- [ ] It is still free, still under 6 MB and still private.
- [ ] Every claim in the README can be repeated by someone else.

Start with Phase 1.
