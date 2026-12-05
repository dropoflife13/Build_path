# AIOS Agent Team Template

Reusable 5-agent graph runner built with zero external dependencies on Node.js >= 20.

## Quick Start

1. Run the automated test suite:
   ```powershell
   npm test
   ```
2. Run a local dry run (no API key needed):
   ```powershell
   npm run team:dry-run -- --topic "Your weekly topic"
   ```
3. Run with a live Gemini model:
   - Copy `.env.example` to `.env` and set `GEMINI_API_KEY`.
   - Execute:
     ```powershell
     npm run team:run -- --topic "Your weekly topic"
     ```
4. Run the weekly improvement review:
   ```powershell
   npm run team:review
   ```

## Graph and Loops

- **Parallel Fan-Out:** `Lead` reads `aios/memory.md`, then runs `Researcher` and `ContextScanner` concurrently via `Promise.all`.
- **Join:** `Drafter` merges both outputs into `aios/out/latest_deliverable.md`.
- **Quality Loop:** `Checker` scores 4 checks (`hasSummary`, `hasVerifiedFacts`, `hasNextAction`, `noPlaceholders`). Failures route back to `Researcher` or `Drafter` for up to 2 rounds before escalating to you at `ApprovalGate`.
- **Weekly Improvement Loop:** `aios/weekly_review.mjs` reads `aios/run_log.jsonl`, calculates `first_pass_rate`, identifies the weakest agent, and writes ONE proposed prompt change to `aios/proposed_change.md`. No prompt file changes until you approve.

## Customizing for a New Project

1. Edit `aios/memory.md` with your project audience, style rules, and safety boundaries.
2. Adjust any specialist prompt under `aios/prompts/`.
3. Keep `.env`, `aios/out/`, `aios/run_log.jsonl`, and `aios/proposed_change.md` gitignored so each cloned project starts clean.
