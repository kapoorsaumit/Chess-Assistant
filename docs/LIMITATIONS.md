# Known limitations

Written 22 December 2026. Each item says how it was checked.

## Screen reading
- **Unseen piece styles are not reliable.** Across 12 Lichess piece sets drawn by the test, 94–96% of squares were read right, but only about a third of boards were read exactly (see `BENCHMARKS.md`). The `pirouetti` set stays near 87%, even after it has been learned. Always check the board before asking questions about it.
- Fewer wrong squares are flagged for checking than before the grouping change, because a whole group shares one confidence value.
- On real pages (automated, 22 Dec 2026), Lichess at normal zoom is mostly exact. **Chess.com's default Neo set is misread** (bishop, knight and rook labels swapped, mostly not flagged).
- **A board that runs off the edge of the window is misread instead of reported.** This happens often at 125% browser zoom.
- Small boards (80% zoom) are less accurate.
- PDFs and videos are untested. See `BENCHMARKS.md`.
- 3D boards, boards with arrows drawn over them, and heavily animated themes are not supported.

## Voice
- Real speakers were measured automatically on one laptop (see `BENCHMARKS.md`):
  - Speech starts 117 ms after a question (median), by the browser event.
  - Stop to silence: p95 211 ms, which misses the 150 ms target.
  - No self-echo in 5 hands-free trials.
- **Spoken input has not been verified with a real voice.** Automated attempts with a synthetic voice were inconclusive (`MANUAL-TESTS.md` S3).
- Spoken answers are not streamed. Speech starts once the whole answer is ready.
- Chrome sends speech-to-text audio to Google's servers. The app tells the learner before turning the microphone on.

## Coach model
- Each provider was checked with one sample question (`MODEL-EVAL.md`). There is no larger evaluation of answer quality yet.
- OpenCode takes about a minute to answer because it starts a full session each time.
- Small local models sometimes return JSON with the wrong shape. Those replies are dropped and the board-only answer is used.

## Master games
- The Lichess players database needs a personal token, so without `LICHESS_TOKEN` only master games are shown. These thin out after the opening.
- Needs internet. Offline, the panel simply hides.

## Evaluation process
- The held-out test set asked for in section 8 of the spec (positions, misleading suggestions, voice ambiguities, interruptions) was **not frozen before tuning**. Results on the existing test suites are therefore not independent. The piece-style held-out sets in `BENCHMARKS.md` were kept aside properly.
- The comparison with Astra 6.3 has not been done (no comparable reference material).
- The Blender work used Blender's Python module, not Blender MCP. That requirement is unverified.
- Speed figures before 22 December came from a 2-core cloud machine without a graphics card. Figures from this laptop are in `BENCHMARKS.md`.
