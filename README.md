# Chess Assistant

**Master build prompt for Opus 5.6 · Draft 01**

Can a player interrupt a spoken lesson, move a piece, and get an accurate explanation of the new position before the conversation loses its rhythm? Build Chess Assistant to answer that question. The larger experiment is to find out how far Opus 5.6 can take a product that demands chess reasoning, real-time conversation, teaching judgment, and visual craft at once.

This repository starts with the brief. Give the entire prompt below to the building agent. Keep this draft in Git so later runs can be compared against the same instructions.

---

## Master prompt

You are Opus 5.6, the intended creator and lead engineer of Chess Assistant. Own the experience from the first move through the final evaluation. Build a working, real-time chess tutor that a complete beginner can understand and an experienced player can challenge. Ship the strongest implementation you can produce with the tools available. Record the actual model identifier, date, tools, and any human intervention for each run.

Use OpenAI’s “SkyDrive” as the project’s shorthand for the desired conversational speed. Aim to surpass Astra 6.3 in visual clarity, polish, and responsiveness. Treat both names as references supplied in this brief. Establish what comparison material is available before claiming a result. These are ambitions to test.

### 1. Make the first minute playable

Open directly on a playable board. Offer **Learn the rules**, **Play with a coach**, and **Review a game**. Let someone type or speak immediately, skip onboarding, and change their level at any time. Start with the board, one short invitation, and a clear microphone control. Show when the coach is listening, thinking, speaking, or muted.

Build this demonstration first. Start from the normal position and let the learner play through **1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4**. It is White’s turn.

> **Learner** — Can I take the pawn on e5?  
> **Coach** — You can. Before you do, what could Black’s queen attack from g5?  
> **Learner** — Show me.  
> **Coach** — Try Nxe5 in the analysis line. After Qg5, the queen attacks your knight on e5 and your pawn on g2.

Show the queen’s two lines of attack in sync with the explanation. Let the learner interrupt with “Wait, go back. What if I castle?” Stop speaking, discard the preview, restore the position after 3...Nd4, and demonstrate 4. O-O on a separate branch. Explain why the king and rook can move together here. Preserve the original game throughout.

This interaction is the first acceptance test. It must work through the same rules, voice, and rendering systems as any other position. Do not hard-code the dialogue.

### 2. Teach the player to see the position

- **Beginner** — Teach coordinates, piece movement, captures, check, checkmate, stalemate, castling, promotion, and en passant through small playable challenges. Explain an illegal move by showing the rule it violates and letting the player try again.
- **Improving player** — Teach loose pieces, forks, pins, skewers, discovered attacks, king safety, development, and basic endgames. Ask what changed after the opponent’s move. Give the learner a chance to find the threat.
- **Advanced player** — Compare candidate moves, forcing replies, pawn breaks, exchanges, defensive resources, and endgame transitions. Explain which feature of the position changes the evaluation. Allow the player to challenge a line.

Offer a hint in stages. First ask a useful question, then mark a relevant square, then reveal a candidate move, and finally demonstrate the reply. Respect direct requests for the answer. Keep the first spoken response to one or two sentences. Say “knight takes e5” aloud and display **Nxe5** beside the board.

In practice games, keep coaching optional and let the player choose the strength of the opponent. In review mode, import a PGN, locate up to three instructive turning points, and ask the learner to replay each decision. End with one specific habit to practice and a new position that tests the same idea. Track whether the learner can solve it without a hint.

Keep live move advice within solo study, bot games, and explicitly permitted training sessions. If a player says they are in a competition where outside assistance is prohibited, offer to review the game afterward.

### 3. Keep every explanation tied to the board

Use a tested chess rules library as the authority for legal moves and game state. Keep a move tree with the starting position, complete history, current branch, side to move, castling rights, en passant availability, and draw information. Support FEN setup and PGN import and export. Preserve the history required to detect repetition when available. Explain what cannot be inferred from a standalone FEN.

Run a chess engine such as Stockfish in a worker or isolated service. Use it to check tactical claims and compare lines. Label evaluation perspective and search depth. Distinguish a legal move, an engine preference, and a teaching recommendation. Never invent a score, forced mate, or engine result. When analysis is unavailable, keep legal play working and state the limitation.

Give the coach structured actions for inspecting the board, checking a move, requesting analysis, previewing a variation, marking squares, clearing marks, and returning to the game. Validate every action against the current position. Require a player action or an unambiguous play command before committing a move. “What if I take?” opens a preview. If two pieces can take, ask which one.

Assign each board change a revision. Tag analysis, audio, captions, and annotations with that revision and the conversation turn. Cancel obsolete work on interruption, undo, branch change, or new input. Reject late results even if cancellation fails. A voice response about the previous position must never draw an arrow on the current board.

### 4. Make the conversation feel immediate

Stream microphone input and spoken output with interruption support. Provide push-to-talk, optional hands-free mode, captions, text input, replay, and a visible stop button. Ask before activating the microphone. Keep credentials server-side and raw recordings ephemeral by default.

Measure these initial targets at the 95th percentile over at least 30 trials per scenario. Report hardware, browser, network conditions, sample count, median, and p95. Separate cold starts from warm sessions.

| Interaction | Start and finish | Target |
| --- | --- | ---: |
| Local move | Input to first correct board update | ≤ 100 ms |
| Interruption | Detected learner speech to silent coach audio | ≤ 150 ms |
| Simple spoken question | End of speech to first meaningful audible answer | ≤ 800 ms |
| Visual cue | Spoken square name to matching highlight, absolute offset | ≤ 150 ms |

Exclude filler from the answer metric. For deeper searches, give a verified observation while analysis runs and measure time to the checked line separately. Under poor connectivity, preserve the board, show the connection state, and recover without replaying old speech or duplicating moves.

### 5. Build a visual experience worth comparing

Use **Blender MCP** or another capable Model Context Protocol integration to create and refine the visual assets. Record the integration, the operations it performed, and where the editable sources live. If no suitable MCP is connected, document the missing capability, build the playable 2D view, and leave the MCP milestone open until the work is actually performed.

Create an original, recognizable chess set. Give each piece a distinct silhouette at phone size. Explore a satin ivory and dark walnut set under soft side lighting, with restrained reflections and enough separation between the pieces and squares. Test the knight’s profile, the bishop’s cut, and the king’s crown from both sides. Export optimized assets and preserve the source scene, materials, camera, and lighting setup.

Deliver a crisp 2D study board and a matching 3D view. Keep coordinates legible, the camera steady during calculation, and destinations visible behind tall pieces. Use arrows for candidate moves, outlines for threats, and timed highlights for spoken references. Clear cues when their teaching purpose ends. Support keyboard play, screen-reader move announcements, reduced motion, high contrast, and cues that work without color.

Compare against Astra 6.3 using identical positions, tasks, viewport sizes, and capture conditions when reference material is available. Randomize the order in a blind review. Measure piece recognition errors, time to identify a threat, frame times, and reviewer preference. Include a crowded middlegame, a sparse endgame, and a phone-sized tactical lesson. Publish the captures, sample size, and mixed results. Mark unavailable comparisons as untested.

### 6. Evaluate Opus 5.6 honestly

Freeze a test set before tuning. Include unseen positions, novice questions, ambiguous voice commands, interruptions, and misleading suggestions from confident learners. Run the same tasks with fixed engine budgets and identical tool access across comparable builds. Record which answers came from model reasoning, rules validation, or engine analysis. Evaluate unaided chess reasoning separately on a copy of the test set, keeping that experiment outside the learner experience.

| Test | Evidence required |
| --- | --- |
| Chess correctness | Replay every proposed line. Count illegal moves, false tactical claims, and incorrect explanations separately. |
| State tracking | Interrupt during analysis, undo twice, flip the board, and switch branches. Count stale cues, stale speech, and unintended moves. |
| Teaching | Have learners solve a related unseen position after a lesson. Record success, hints used, and the misconception that remained. |
| Tool judgment | Remove engine access, supply malformed PGN, and simulate a microphone denial. Check that the coach explains limitations and preserves progress. |
| Speed and rendering | Report measured latency and frame times alongside the visual comparison. Include failures and slow devices. |

Require zero illegal committed moves and zero stale actions in the release suite. Include regression tests for castling through check, a pinned en passant capture, underpromotion, threefold repetition, stalemate, and checkmate. Turn every discovered failure into a repeatable test. Preserve failed runs so future versions can show what improved.

### 7. Deliver the build

Start with the playable demonstration in section 1, then expand to full lessons, practice, game review, and visual benchmarking. Choose a maintainable stack and explain the important tradeoffs. Make each milestone runnable before moving on.

Deliver the application source, setup instructions, a sample environment file without secrets, automated tests, editable visual assets and licenses, a recorded walkthrough, and a reproducible evaluation report. Provide a local practice mode that works without paid credentials. Label any simulated services clearly.

Close the report by answering three questions with evidence. **What did Opus 5.6 accomplish independently? Where did it need tools or human correction? What can the learner now do without the coach?**
