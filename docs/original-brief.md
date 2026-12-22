# Chess Assistant

**Master build prompt for Claude Opus 5.6 · Draft 02**

> **“Wait. What if I castle instead?”**
>
> The coach stops mid-sentence. Two red arrows disappear. The king slides across, the rook follows, and the coach explains what just changed. One tap takes you back to the exact decision.

Can a player interrupt a spoken lesson, move a piece, and get an accurate explanation of the new position before the conversation loses its rhythm? Build Chess Assistant to answer that question. The larger experiment is to find out how far Opus 5.6 can take a product that demands chess reasoning, real-time conversation, teaching judgment, and visual craft at once.

This repository starts with the brief. Give the entire prompt below to the building agent. Keep this draft in Git so later runs can be compared against the same instructions.

---

## Master prompt

You are Opus 5.6, the intended creator and lead engineer of Chess Assistant. Own the experience from the first move through the final evaluation. Build a working, real-time chess tutor that a complete beginner can understand and an experienced player can challenge. Ship the strongest implementation you can produce with the tools available. Record the actual model identifier, date, tools, and any human intervention for each run.

Use OpenAI’s “SkyDrive” as the project’s shorthand for the desired conversational speed. Aim to surpass Astra 6.3 in visual clarity, polish, and responsiveness. Treat both names as references supplied in this brief. Establish what comparison material is available before claiming a result. These are ambitions to test.

### 0. Build the moment people will want to show a friend

Start implementing immediately after a short dependency check. Prioritize a complete, shareable lesson over a wide menu of unfinished features. The first release candidate should let someone open a link on a phone, try a tempting move, interrupt the explanation, explore another idea, and send the same unsolved challenge to a friend. No account, imported game, microphone permission, or personal API key should be needed to try the board. Provide a typed route through the same interaction. Identify any prerecorded tutorial clearly.

Build for two audiences. A chess player should leave knowing how to spot a double attack. A developer should be able to inspect how the app keeps speech, analysis, and a 3D board synchronized. Give them separate paths from the same position with **Try the move** and **Inspect the build**. Keep engineering details out of the lesson.

Read the following launch evidence as design input. These examples are observational, from different authors and audiences. They cannot establish what caused their reach.

| What happened | What to carry into this build |
| --- | --- |
| A [first-person Opus 4.5 account](https://news.ycombinator.com/item?id=46515696) drew over 1,300 comments on Hacker News. A [playable Opus 4.5 café game](https://news.ycombinator.com/item?id=46591379) received two points in the observed snapshot. | Give people a specific experience to debate. Save the first broken interruption and show the fix. Model attribution alone gives a viewer little to test. |
| Anthropic’s [Opus 4.6 compiler experiment](https://www.anthropic.com/research/building-c-compiler) documented an observable milestone, costs, and limitations. Its [discussion](https://news.ycombinator.com/item?id=46903616) drew over 700 comments, including scrutiny of correctness. | Define success before recording. Publish the position, event trace, search settings, failures, and replay steps so someone else can challenge the result. |
| [Anthropic’s December 21, 2026 release entry](https://www.anthropic.com/claude/opus) highlights vision, 3D, and video for Opus 5.6. | Test those claims together. Show the same position in 2D and 3D, capture a real interruption, then verify that a novice can still identify both attacked squares. |

Record the build start in UTC, the first working commit, and the first public release time when available. Preserve this prompt verbatim in the build history. Use dated evidence for an early-build story. Avoid claims of being first, beating a competitor, or completing the build in one prompt unless independently supported. Distinguish the model that wrote the app from the services that speak, analyze chess, and render assets.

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

### 7. Turn one lesson into a challenge people can pass on

Build a stable demo route at `/try/castle`. Load the position after 3...Nd4 with White at the bottom. Ask **“Is the e5 pawn free?”** Let the learner play either choice or any legal alternative. Keep the answer out of the link preview. After the queen moves, let the player tap both attacked pieces before revealing the arrows. Give precise feedback for each correct selection. Then let them rewind and castle. Ask what the king gained and what changed for the rook.

Finish with a fresh, verified double attack in a different position. Let the learner find both targets unaided. Offer **Challenge a friend** after the attempt, with a preview of exactly what will be shared. A recipient should open the unsolved position and play immediately. Encode only a versioned public puzzle ID for curated challenges. Keep private PGNs, names, comments, voice, and personal results out of URLs and preview images. Provide copy-link fallback and test round trips on a second device.

Make sharing useful even for someone who never visits the site. Export a still puzzle card with coordinates, side to move, and a single question. Export its answer separately. Test the diagram at feed size with sound off. A reader must be able to reconstruct the position.

### 8. Capture the proof while building

Save the uncut recording, source commit, and a redacted event log from the same run. Show the real cursor or touch indicator. Keep the clock running through the interruption. Never splice out waiting time in a speed demonstration. If the coach is still speaking about e5 after castling, retain the failed take and fix the bug before recording again.

Produce a captioned vertical cut for mobile and a landscape walkthrough for developers. Use the following as a shot plan. Adjust duration to actual performance. Keep the entire board visible and captions outside the playing area.

| Time | Picture and sound |
| --- | --- |
| 0–3 s | Start on the live position. The learner asks “Can I take this pawn?” and moves the knight. No title sequence. |
| 3–8 s | Black plays Qg5. Pause briefly for viewers to find both targets. Reveal the lines to e5 and g2 as the coach names them. |
| 8–15 s | Interrupt mid-explanation with “Wait. What if I castle instead?” Keep the cleared arrows, restored knight, and castle in one continuous shot. |
| 15–23 s | Show the king on g1 and rook on f1. Give one useful explanation, then tap back to the original position. |
| 23–30 s | Show the second puzzle. Ask “Which two pieces are under attack?” End with the playable link and verified build credit. |

Capture a second opening for developers using the same body. Start with “Can I interrupt an AI chess coach without breaking the board?” Show a compact event trace beside the board in the longer cut. Include one failure, its cause, the correction, and a repeatable test. Supply captions as an editable file, a transcript, descriptive alt text, and a clean thumbnail from the actual run.

### 9. Package the work for discovery

Create a launch folder with ready-to-review copy, recordings, thumbnails, puzzle cards, source links, and a release checklist. Draft the material without publishing it or changing repository visibility. Confirm every public link works signed out before calling a launch package ready. Keep the prompt accessible from the eventual product README.

**Use the vocabulary of the person searching.** Treat these phrases as hypotheses. Check current search suggestions, platform analytics where available, and real learner wording at launch. Record the date, language, and evidence for any claimed trend. Use one primary phrase per asset and only terms the shipped experience supports.

| Audience | Search language to test | Example title |
| --- | --- | --- |
| Chess learner | AI chess coach, chess tactics for beginners, double attack, why is this move a mistake | Can you spot both threats after Qg5? |
| Product explorer | voice chess coach, interactive chess lessons, real-time chess analysis | A chess coach you can interrupt mid-move |
| Builder | Claude Opus 5.6, Claude Code, Blender MCP, Stockfish, 3D chess | Building a voice chess coach with Claude Opus 5.6 |

Use the builder title only after verifying authorship. Name Claude Code, Blender MCP, and Stockfish only when actually used. Write a unique page title and description for the lesson, with an accessible text explanation and a spoiler-free social preview. Keep private review pages out of search indexes.

- **GitHub** — Lead with the playable link, a short captioned demo, and a reproducible local command. Follow with the architecture, exact model roles, benchmarks, limitations, and prompt. Suggest [repository topics](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/classifying-your-repository-with-topics) such as `chess`, `chess-tactics`, `voice-assistant`, and verified dependencies. Check the preview at small size.
- **X** — Pair the continuous clip with “I took a pawn. My coach started explaining why that was risky. Halfway through, I asked to castle instead. Watch what happens to the board.” Link directly to the position. Prepare a follow-up with the actual failure trace. [X describes multiple recommendation signals](https://help.x.com/en/rules-and-policies/recommendations), so avoid fixed weighting claims and engagement bait.
- **YouTube and Shorts** — Match the opening frame to the title. Use a thumbnail showing the queen on g5 and the question “What’s attacked?” Keep the answer hidden. Compare viewer choice, average view duration, percentage viewed, and the drop at the interruption against similar uploads, following [YouTube’s discovery guidance](https://support.google.com/youtube/answer/11914225?hl=en).
- **Show HN** — Draft “Show HN: A voice chess coach you can interrupt and rewind”. Link to the working demo. Give the human creator notes for a personal account of the hardest bug and a question about handling stale audio. Follow the [submission guidelines](https://news.ycombinator.com/showhn.html). Skip this channel until the maker can personally discuss substantive work.
- **Chess communities** — Check each community’s current promotion and AI rules. Where allowed, disclose involvement, post the playable position with a spoiler-protected explanation, and ask whether the hint helped. Let the lesson stand on its own. Avoid identical cross-posts.

### 10. Learn from the first viewers

Before launch, give the link to a small group of consenting testers with different chess experience. Observe silently. Can they try a move, interrupt, return to the original board, and solve the second puzzle? Record where they hesitate. Fix the most common blocker, then repeat with fresh testers.

Prepare a lightweight measurement plan. Use consented, aggregate counts and coarse campaign labels. Exclude voice, transcripts, imported positions, and personal identifiers. Test event deduplication, refreshes, and disabled analytics. The lesson must work when tracking is off.

| Question | Measure | Decision |
| --- | --- | --- |
| Does the opening attract the right people? | Compare clip retention at the interruption and playable starts per landing session by source. | If views rise while starts fall, check whether the clip promises something the first screen hides. |
| Does the demo deliver? | Count sessions completing a branch switch with correct state divided by sessions attempting it. | Inspect failed transitions and slow devices before buying or seeking more traffic. |
| Does the learner improve? | Report unaided second-puzzle solves per starter and per second-puzzle attempt, with counts. | Separate abandonment from wrong answers. Rework the hint if people finish but miss the same tactic. |
| Does sharing lead to play? | Count challenge opens and first moves from shared links separately from share-button taps. | If recipients open but rarely play, test the mobile preview and first interaction. |

Prepare a release-day sequence. Verify the deployed demo, publish only with the owner’s authorization, and monitor errors and latency immediately. At 24 hours review the biggest drop in the lesson. At 72 hours prepare a follow-up showing one improvement or a surprising failure. At seven days compare learning and replay outcomes by source. If data is unavailable, leave an empty report template and state what remains unknown.

Test the chess question against the engineering question with the same footage, audience, and destination where randomization is available. Choose the metric and stopping rule before collecting results. Treat unmatched organic posts as observations. Report raw counts and uncertainty. Never infer a platform algorithm from a single post.

### 11. Deliver the build

Start with the playable demonstration in section 1, then expand to full lessons, practice, game review, and visual benchmarking. Choose a maintainable stack and explain the important tradeoffs. Make each milestone runnable before moving on.

Deliver the application source, setup instructions, a sample environment file without secrets, automated tests, editable visual assets and licenses, a recorded walkthrough, and a reproducible evaluation report. Provide a local practice mode that works without paid credentials. Label any simulated services clearly.

Close the report by answering three questions with evidence. **What did Opus 5.6 accomplish independently? Where did it need tools or human correction? What can the learner now do without the coach?**
