import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const AIOS_DIR = path.join(ROOT, 'aios');

function parseArgs(argv) {
  const args = {
    logFile: path.join(AIOS_DIR, 'run_log.jsonl'),
    outFile: path.join(AIOS_DIR, 'proposed_change.md'),
  };

  for (let i = 2; i < argv.length; i += 1) {
    if (argv[i] === '--log' && argv[i + 1]) {
      args.logFile = path.resolve(ROOT, argv[i + 1]);
      i += 1;
    } else if (argv[i] === '--out' && argv[i + 1]) {
      args.outFile = path.resolve(ROOT, argv[i + 1]);
      i += 1;
    }
  }

  return args;
}

async function main() {
  const { logFile, outFile } = parseArgs(process.argv);

  let raw = '';
  try {
    raw = await readFile(logFile, 'utf8');
  } catch {
    console.log(`[WeeklyReview] No run log found at ${logFile}. Run npm run team:dry-run first.`);
    process.exit(0);
  }

  const entries = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => JSON.parse(line));

  if (entries.length === 0) {
    console.log('[WeeklyReview] Run log is empty.');
    process.exit(0);
  }

  const totalRuns = entries.length;
  const firstPassRuns = entries.filter((e) => e.passed && e.rounds === 1).length;
  const firstPassRate = Math.round((firstPassRuns / totalRuns) * 100);

  const failCounts = {};
  for (const entry of entries) {
    if (entry.weakest_agent) {
      failCounts[entry.weakest_agent] = (failCounts[entry.weakest_agent] || 0) + 1;
    }
  }

  const sortedAgents = Object.entries(failCounts).sort((a, b) => b[1] - a[1]);
  const hasFailures = sortedAgents.length > 0;
  const weakestAgent = hasFailures ? sortedAgents[0][0] : 'Drafter';
  const promptFile =
    weakestAgent === 'Researcher'
      ? 'aios/prompts/researcher.md'
      : 'aios/prompts/drafter.md';

  const recommendation = hasFailures
    ? `Add an explicit pre-handoff self-check to ${promptFile} so ${weakestAgent} fixes recurring Checker failures before round 1.`
    : `All ${totalRuns} logged run(s) passed on round 1 (${firstPassRate}% first-pass rate). No urgent prompt change is required; optionally tighten ${promptFile} to enforce a 120-word summary cap.`;

  const proposal = [
    '# Weekly Team Improvement Proposal',
    '',
    `- Reviewed runs: ${totalRuns}`,
    `- One success number (first_pass_rate): ${firstPassRate}% (${firstPassRuns}/${totalRuns})`,
    `- Weakest agent: ${weakestAgent}${hasFailures ? ` (${sortedAgents[0][1]} revision triggers)` : ' (0 revision triggers)'}`,
    `- Target prompt file: ${promptFile}`,
    '',
    '## Proposed Single Prompt Change',
    recommendation,
    '',
    '## Approval Status',
    'PENDING USER APPROVAL. No prompt file has been modified.',
    '',
  ].join('\n');

  await mkdir(path.dirname(outFile), { recursive: true });
  await writeFile(outFile, proposal, 'utf8');
  console.log(proposal);
}

main().catch((err) => {
  console.error('[WeeklyReview] Fatal error:', err.message);
  process.exit(1);
});
