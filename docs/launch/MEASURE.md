# Measuring the launch (optional, with consent)

The app ships with **no analytics**. If the owner decides to measure, use this plan.

1. Ask once, in the app: "Share anonymous counts of lessons started and finished to help improve Chess Assistant? No moves, text or audio." Default **no**. The choice is stored in `localStorage` and can be changed in Practice.
2. Count only these events, with no user ID and no IP stored:

| Event | Counts when |
| --- | --- |
| `lesson_start` | a lesson or puzzle begins |
| `interrupt_ok` | a new input arrived while the coach was speaking, and the old answer stopped |
| `solve_alone` | a puzzle was solved without a hint |
| `challenge_open` | someone opened a shared challenge link |

3. Send them to a self-hosted counter (for example a single `/api/count` endpoint writing daily totals), not to a third-party tracker.

## Reporting template, empty until real users exist

| Week | Lesson starts | Successful interruptions | Independent solves | Challenge opens | Notes |
| --- | ---: | ---: | ---: | ---: | --- |
| | | | | | |

## Feedback template

| Date | Where (GitHub, HN, Reddit...) | What they tried | What went wrong or right | Action |
| --- | --- | --- | --- | --- |
| | | | | |
