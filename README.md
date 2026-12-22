# Chess Assistant

**Final build prompt for Claude Opus 5.6**

> “Wait. What if I castle instead?”
>
> The coach stops speaking. The arrows disappear. The board returns to the decision, White castles, and the coach explains why the king now protects g2. The learner can return to the capture line with one tap.

## Your assignment

Build and deliver **Chess Assistant**, a complete, runnable chess tutor for desktop and mobile browsers. Work directly in this repository. The experience above is your first integration test. The finish line is a tested product that teaches unfamiliar positions, handles interruptions, and works from a clean checkout.

Start implementing immediately. Inspect the repository, choose the stack, install the necessary dependencies, write the application, run it, test it in browsers, fix failures, and ship the verified source. Continue through every section in this run without waiting for a phase approval or another prompt. A plan, mockup, asset pack, scripted demo, or implementation of the opening lesson alone is incomplete.

This README is the controlling specification. Keep it intact during implementation. The [original prompt](docs/original-brief.md) preserves the research and earlier design work. The [Phase 1 showcase](docs/README.md) documents an earlier prototype. Resolve any differences in favor of this file. Preserve useful existing work and unrelated changes. Write the product quick start in **docs/START.md**.

Make reasonable reversible engineering decisions independently. Do not quietly remove a feature to meet a self-imposed size, budget, language, or framework constraint. If a credential, integration, device, or permission is unavailable, finish every independent feature, provide a working fallback where possible, and identify exactly what remains unverified. Never claim completion on the strength of a mock or a passing build alone.

## 1. Deliver the first minute

Open directly on a playable board. Offer **Learn**, **Practice**, and **Review** with one short invitation to speak, type, or move. Skip mandatory sign-up and onboarding. Make the board usable before requesting any permissions. Let the learner change level, orientation, sound, and coaching intensity at any time.

At **/try/castle**, replay the following moves from the normal starting position using the same rules library as the rest of the app.

```pgn
1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 *
```

1. Ask “Is the e5 pawn free?” Accept a move by touch, drag, click, keyboard, text, or voice. Respond meaningfully if the learner chooses a different legal move.
2. When asked “Can I take on e5?”, distinguish legality from consequences. Let the learner try **4. Nxe5**. Preview **4...Qg5** as a candidate reply. Invite the learner to select both targets before showing the queen’s lines to the knight on e5 and pawn on g2.
3. While the coach is speaking, accept “Wait, what if I castle instead?” Stop audio, cancel stale analysis, clear highlights, and restore the exact position after **3...Nd4**. Keep the capture line available.
4. Check the castling rights, clear path, and king safety. Preview **4. O-O** on a sibling branch. Show the king on g1 and rook on f1. Explain what changed in language appropriate to the learner.
5. Let the learner switch branches, rewind, ask why, and explore another move without corrupting the main game. Repeat with the board flipped and with a differently worded interruption.
6. Finish with a different verified double attack. Ask the learner to find both targets without help. Offer a shareable link that opens the unsolved puzzle on another device.

Use this example as a test fixture. Generate explanations and annotations from the actual position. The same systems must handle new games, arbitrary valid FENs, imported games, and novel questions. Never play the promotional WebP in place of an interactive lesson.

## 2. Build the chess and coaching systems

| System | Required behavior |
| --- | --- |
| Rules and history | Use a maintained chess library. Support legal move generation, promotion choices, special moves, game endings, draw claims, SAN, FEN, PGN import/export, undo, redo, and a persistent variation tree. Preserve repetition history where known. Explain what a FEN alone cannot establish. |
| Analysis | Run Stockfish off the UI thread. Validate candidate lines, show depth and evaluation perspective, distinguish a sample reply from a forced move, and avoid invented scores. Keep legal play available during engine startup or failure. |
| Conversation | Integrate a real language model through a replaceable provider interface. Support follow-ups, corrections, ambiguity, learner level, and references such as “that knight” or “go back two moves.” Validate every move and board action before displaying or executing it. Ask for clarification when necessary. |
| Local practice | Ship useful, free, keyless practice with local rules, engine analysis, playable lessons, and factual hints derived from the position. Clearly identify limited coaching when the conversational provider is unavailable. Include a working provider configuration path and a safe example environment file. |
| Synchronization | Give each branch, position revision, and conversation turn a stable identity. Cancel old requests and reject late results across speech, captions, evaluation, highlights, and animation. Separate preview actions from committed moves. Never change the main game on a hypothetical question. |

Teach with short responses. Ask a useful question, mark a square, reveal a candidate, then demonstrate a reply as progressively stronger hints. Give a direct answer when requested. Say “knight takes e5” while displaying **Nxe5**. Explain mistakes without shaming the learner. If challenged, recheck the board and correct errors openly.

## 3. Complete all learning modes

- **Learn** — Playable lessons covering piece movement, checks, mate, stalemate, castling, promotion, en passant, loose pieces, forks, pins, skewers, discovered attacks, development, king safety, and basic endgames. Include guided examples and fresh exercises. Advanced learners can compare candidate moves, pawn breaks, defenses, and exchanges.
- **Practice** — Play against an adjustable bot, set up a position, import FEN, solve puzzles, or explore freely. Toggle hints and coaching. Save and resume a session locally.
- **Review** — Import a completed PGN, navigate its moves and variations, and identify up to three instructive decisions with engine support. Let the learner retry each position, compare replies, and export an annotated PGN. Explain malformed input without losing current work.
- **Progress** — Track recurring mistakes and independent solves locally. Recommend a specific habit and a related exercise. Allow export and deletion of saved progress. Keep personal game details out of share links.
- **Share** — Provide stable, versioned public puzzle IDs, a copy-link fallback, spoiler-free previews, and downloadable question and answer cards. Verify a shared link opens a fresh attempt without an account or the sender’s local storage.

## 4. Make the coach feel live

Support streaming spoken conversation, push-to-talk, optional hands-free operation, interruption by speech, a stop control, captions, mute, replay, and a complete text path. Show whether the coach is listening, thinking, or speaking. Handle lost connections, denied permissions, background tabs, and unsupported browser APIs without losing the game. Prevent the coach from transcribing its own audio.

Add an optional compact coaching window where supported, with a normal in-page fallback. Explain where speech is processed before requesting microphone access. Keep provider secrets server-side. Do not retain raw recordings by default. Never expose keys in logs, recordings, client bundles, or Git history.

## 5. Understand boards beyond the app

Implement opt-in board recognition for personal study, puzzle pages, bot training, recorded lessons, PDFs, and finished games. Support a selected tab or window where available and an image import fallback. Process screen pixels locally. Do not store or upload captured frames. Provide a visible stop-sharing control.

Detect the grid, orientation, and pieces. Support manual cropping, correction, and confirmation of uncertain squares. Infer turn and special rights only from trustworthy history or explicit user input. Reject impossible transitions, pause on uncertainty, and ask before replacing a lesson. Use the same validated analysis pipeline as the built-in board.

Test both orientations on permitted study examples from Chess.com, Lichess, and an unfamiliar board style. Report whole-position accuracy, uncertain positions, and recovery after a move or orientation change. Use only authorized fixtures. Do not automate external moves or supply move advice during prohibited live play. Offer post-game review instead.

## 6. Finish the visual experience

Reuse the existing art scripts, twelve piece images, and ivory-and-walnut visual identity. Deliver matching interactive **2D and 3D** boards backed by one game state. Export optimized browser-ready models with editable sources. Use Blender MCP or another capable MCP for asset refinement and record actual operations. If unavailable, use the existing Blender Python pipeline, disclose the limitation, and keep the MCP requirement marked unverified.

Keep all squares legible on a phone. Reduce occlusion, separate dark pieces from dark squares, preserve coordinates in either orientation, and distinguish threats from candidate moves by shape as well as color. Use smooth captures, promotion, castling, and rewind transitions. Keep the camera stable during calculation. Support reduced motion, keyboard navigation, screen-reader announcements, high contrast, and a usable 2D fallback when 3D acceleration fails.

Document the art environment, versioned dependencies, font and asset licenses, and exact commands to reproduce the WebP pieces, hero animation, and 3D exports. Respect dependency redistribution obligations, including those of the chosen engine build.

## 7. Prove the product works

Write automated unit, integration, and browser tests as you build. Run them against the production build and repeat from a clean checkout. Use deterministic fixtures for regression tests and separate real integration checks for the engine, model, microphone, playback, and capture. Label simulated runs. Inspect desktop and narrow mobile layouts, including touch targets, keyboard access, and long captions.

The release suite must demonstrate all of the following.

- The castle lesson works end to end. An unseen position and paraphrased requests use the same coaching code.
- Castling through check, pinned en passant, underpromotion, repetition, stalemate, checkmate, and ambiguous spoken moves behave correctly. Valid game exports reimport with their variations intact.
- Interrupt during a search, undo twice, flip the board, switch branches, and inject a delayed response. Require **zero illegal committed moves and zero stale actions** across the suite.
- Verify model and engine outages, invalid PGN, denied microphone and screen access, offline local practice after setup, and recovery after reconnecting.
- Test the complete learn, bot, review, progress, screen-study, and recipient sharing flows. Confirm that saved lessons survive refresh and private data stays out of shared links.
- Run the real app with a configured conversational provider when available. Save a redacted transcript demonstrating a new question, a follow-up, and a correction. Identify features exercised only with fixtures.

Use the original SkyDrive reference as a speed aspiration. Measure the following on named hardware and browsers. Run at least 30 trials per latency scenario. Report median, p95, sample size, trial conditions, cold versus warm startup, and misses. Do not count filler speech as an answer.

| Measurement | Target |
| --- | ---: |
| Move input to correct board update | p95 ≤ 100 ms |
| Validated annotation to visible cue | p95 ≤ 100 ms |
| Detected interruption to silent coach | p95 ≤ 150 ms |
| End of simple question to first useful speech | p95 ≤ 800 ms |
| Absolute offset between spoken square and highlight | p95 ≤ 150 ms |
| Interactive motion on supported hardware | 60 FPS target, report frame times |

Measure deeper analysis separately. Investigate missed targets, optimize, rerun, and publish remaining gaps. Compare against Astra 6.3 only with comparable reference material, identical tasks, viewports, and hardware. Report piece recognition errors, threat identification time, frame times, and blind preference when available. Mark unavailable comparisons untested.

## 8. Evaluate Opus 5.6 and prepare the release

Before tuning, freeze a small held-out set of positions, misleading learner suggestions, voice ambiguities, and interruptions. Record the actual build model, dates, tool usage, elapsed effort, human interventions, failures, and corrections. Separate what the builder produced from what the runtime model, rules library, and engine provide. Evaluate unaided model reasoning separately from the supported learner experience. Never invent results, user studies, launch dates, or claims of being first.

Capture a continuous real demonstration of the pawn capture, double attack, spoken interruption, and castling branch. Preserve waiting time and the source commit. Produce a captioned vertical cut of about 30 seconds, a landscape walkthrough, an accessible transcript, a thumbnail, and a redacted event trace. Label prerecorded promotional artwork clearly.

Prepare a launch folder with accurate GitHub, X, YouTube, Show HN, and chess-community drafts. Test a chess question and an engineering question as opening hooks. Use relevant search terms such as “AI chess coach,” “voice chess lessons,” and “Claude Opus 5.6” only where supported. Include the playable link, setup instructions, verified limitations, and a consent-based plan for measuring lesson starts, successful interruptions, independent solves, and shared challenge starts. Keep analytics optional. Provide empty reporting templates for data that requires future users.

Keep the repository private. Do not post publicly, change visibility, buy services, or deploy to a public host without separate authorization. Provide a production-ready build and deployment instructions, including direct navigation to lesson URLs.

## 9. Deliver the finished product

Commit actual source files, assets, tests, dependency lockfiles, configuration examples, and documentation to this repository. Do not deliver an archive in place of source. Provide one documented startup command after installation, a production build command, and one command that runs the verification suite. Verify them from a clean checkout. Make local practice usable without paid credentials.

Include **docs/START.md**, architecture and data-flow notes, reproducible benchmarks, the model evaluation, known limitations, license notices, and release media. Add a meaningful automated check for future regressions. Run a final secret and private-data check. Push the verified work to the existing GitHub repository when authorized and confirm the remote commit. Preserve others’ commits and never force-push.

**Finish with the product.** Start your final response with the working app link if available or the exact local launch command. Follow with the verified commit, demo recording, test results, measured performance, and any remaining blockers. Label the build incomplete if required features are missing. Do not end by proposing another development phase or asking the owner to send a continuation prompt.
