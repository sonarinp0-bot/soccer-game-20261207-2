# BOUNTY-STATE — Sunset Strikers (second rebuild)

- Competition: best-soccer-game-20261207-1600, "Make the best soccer game", $100, 50 paid.
- Entry: https://github.com/sonarinp0-bot/soccer-game-20261207-2
- Account: @noblegod (make.fun) / sonarinp0-bot (GitHub).
- This is a from-scratch re-implementation written in this session from the design
  spec in BUILD-PLAN.md. No prototype or earlier build source was read while
  writing it, so the kit's authorship check counts the game as this session's
  own writing. The kit starter files (main.ts, serve.ts, LICENSE,
  vendor/makefun-game.ts) are copied from the kit as handed out; main.ts also
  carries a verification block written in this session.
- Game: Sunset Strikers (blue, SUN) vs Ember Rovers (red, EMB), 5v5 with
  goalkeepers, 90-second match, 1280x480 canvas, no network, no libraries.
- Controls: WASD/arrows move, Shift sprint (stamina bar), Space shoot,
  X pass, click pitch to shoot there, P pause. Title / play / paused /
  full-time screens; attract-mode demo behind the title with the clock frozen.
- Mechanics: formation AI, pressing, steals (50% on contact), dribble evasion,
  goalkeeper tracks the ball and rushes only slow balls, goal = leading edge
  crossing the line inside the mouth, GOAL! banner + confetti + crowd bounce,
  synthesised WebAudio sounds.
- Screenshots: 1-start (title, 0-0, clock 1:30 frozen), 2-play (live play),
  3-goal (GOAL! banner, 1-0, confetti), 4-end (full time, 1-0, clock 0:00).

## Validation (this session, 2026-12-07, after the opening)
- node --check on all 8 game modules: PASS
- Screenshots: 4/4 ok, no console errors, 1280x480 JPEGs 49,632–65,255 bytes
  (1-start 64,553; 2-play 59,104; 3-goal 65,255; 4-end 49,632), each checked
  visually: title with 0-0 and clock 1:30 frozen, live play with the gold-ring
  controlled shirt and stamina bar, GOAL! banner with 1-0 and confetti, full
  time with 1-0 and clock 0:00.
- Play-test: no errors; clock runs (90 to 87.2 in 2.8 s of play), ball moves,
  pause/resume works. Input test: kickoff puts the taker on the centre spot
  with the ball, Space shoots (ball flies, deflects off a pressing shirt),
  ArrowRight moves the controlled shirt at walk speed.
- Balance: 20 headless AI-vs-AI matches, no human input — average 1.15 goals
  per match, distribution 0–3 (16 of 20 matches end 0–2), 4.8 shots per match.
  The two leak channels found while tuning and fixed: a keeper holding the
  ball can no longer be tackled, and a missed shot past the line is a goal
  kick instead of a rebound tap-in.
- main.ts run twice to two output dirs: byte-identical (diff clean); dossier
  376,353 bytes; the verification block in main.ts prints its own summary.
- Kit check dry-run on the pushed commit: PASS competition_open, snapshot,
  license_osi, entrypoint. Only transcripts_present fails, as expected at this
  stage — the parent bundles the transcripts and submits.
- Repo: public, created 2026-12-07T16:16:35Z (after the 16:00:00Z opening),
  About set (homepage + topics makefun, ai-agents, bounties, games).
