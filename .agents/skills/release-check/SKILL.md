---
name: release-check
description: Verifies a completed change against its acceptance cases before handoff or after a repair.
---

# Release Check

Run this verification workflow before final handoff on a completed task or immediately after repairing a failure.

## Steps

1. Read the task description, acceptance cases, and all changed files.
2. Run relevant lint, typecheck, build, and test commands from the repository; record the exact commands and outcomes.
3. Exercise changed runtime behavior directly (checking boundary cases, error paths, and persisted state where relevant).
4. Review code and test diffs for regressions, weakened assertions, accidental edits, and unexplained dependencies.
5. Return each failure with clear reproduction steps and an assigned owner; re-run affected checks after repair.
6. Report **passed**, **failed**, and **untested** checks separately; never describe an unrun check as passed.
