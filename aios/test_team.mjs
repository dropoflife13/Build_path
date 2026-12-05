import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { checkDeliverable } from './lib/checker.mjs';

const execFileAsync = promisify(execFile);
const ROOT = process.cwd();

test('Checker passes a valid deliverable with 4/4 score', () => {
  const valid = [
    '# Release Update',
    '',
    '## Summary',
    'Short verified summary.',
    '',
    '## Verified Facts',
    '- Fact one from repo.',
    '',
    '## Next Action',
    'Approve commit.',
  ].join('\n');

  const result = checkDeliverable(valid);
  assert.equal(result.passed, true);
  assert.equal(result.score, '4/4');
  assert.deepEqual(result.failedChecks, []);
  assert.equal(result.targetAgent, null);
});

test('Checker catches missing Verified Facts and routes to Researcher', () => {
  const missingFacts = [
    '# Release Update',
    '',
    '## Summary',
    'Short summary.',
    '',
    '## Next Action',
    'Approve commit.',
  ].join('\n');

  const result = checkDeliverable(missingFacts);
  assert.equal(result.passed, false);
  assert.equal(result.targetAgent, 'Researcher');
  assert.ok(result.failedChecks.includes('hasVerifiedFacts'));
});

test('Checker catches TBD placeholder and missing Next Action and routes to Drafter', () => {
  const draftIssue = [
    '# Release Update',
    '',
    '## Summary',
    'TBD summary.',
    '',
    '## Verified Facts',
    '- Verified fact.',
  ].join('\n');

  const result = checkDeliverable(draftIssue);
  assert.equal(result.passed, false);
  assert.equal(result.targetAgent, 'Drafter');
  assert.ok(result.failedChecks.includes('noPlaceholders'));
  assert.ok(result.failedChecks.includes('hasNextAction'));
});

test('run_team.mjs runs end-to-end in dry-run mode and logs valid JSONL', async () => {
  const workDir = await mkdtemp(path.join(tmpdir(), 'aios-test-run-'));
  const outFile = path.join(workDir, 'deliverable.md');
  const logFile = path.join(workDir, 'run_log.jsonl');

  try {
    const { stdout } = await execFileAsync(
      process.execPath,
      [
        path.join(ROOT, 'aios', 'run_team.mjs'),
        '--dry-run',
        '--topic',
        'Test template run',
        '--out',
        outFile,
        '--log',
        logFile,
      ],
      { cwd: ROOT },
    );

    assert.match(stdout, /PASS \(4\/4\)/);
    const deliverable = await readFile(outFile, 'utf8');
    assert.match(deliverable, /# Test template run/);

    const logRaw = await readFile(logFile, 'utf8');
    const entry = JSON.parse(logRaw.trim());
    assert.equal(entry.passed, true);
    assert.equal(entry.rounds, 1);
    assert.equal(entry.mode, 'dry-run');
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
});

test('weekly_review.mjs computes first_pass_rate, finds weakest agent, and leaves prompts untouched', async () => {
  const workDir = await mkdtemp(path.join(tmpdir(), 'aios-test-review-'));
  const logFile = path.join(workDir, 'run_log.jsonl');
  const outFile = path.join(workDir, 'proposed_change.md');
  const drafterPromptPath = path.join(ROOT, 'aios', 'prompts', 'drafter.md');
  const drafterBefore = await readFile(drafterPromptPath, 'utf8');

  const fixture = [
    JSON.stringify({ timestamp: '2026-12-01T00:00:00Z', topic: 'A', rounds: 1, passed: true, score: '4/4', failed_checks: [], weakest_agent: null }),
    JSON.stringify({ timestamp: '2026-12-02T00:00:00Z', topic: 'B', rounds: 2, passed: false, score: '3/4', failed_checks: ['noPlaceholders'], weakest_agent: 'Drafter' }),
  ].join('\n');

  try {
    await writeFile(logFile, `${fixture}\n`, 'utf8');
    await execFileAsync(
      process.execPath,
      [
        path.join(ROOT, 'aios', 'weekly_review.mjs'),
        '--log',
        logFile,
        '--out',
        outFile,
      ],
      { cwd: ROOT },
    );

    const proposal = await readFile(outFile, 'utf8');
    assert.match(proposal, /50% \(1\/2\)/);
    assert.match(proposal, /Weakest agent: Drafter \(1 revision triggers\)/);
    assert.match(proposal, /PENDING USER APPROVAL/);

    const drafterAfter = await readFile(drafterPromptPath, 'utf8');
    assert.equal(drafterAfter, drafterBefore);
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
});
