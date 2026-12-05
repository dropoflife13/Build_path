import { readFile, writeFile, appendFile, mkdir } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import { loadDotEnv, isLiveMode, callGemini } from './lib/llm.mjs';
import { checkDeliverable } from './lib/checker.mjs';

const execFileAsync = promisify(execFile);
const ROOT = process.cwd();
const AIOS_DIR = path.join(ROOT, 'aios');

function parseArgs(argv) {
  const args = {
    topic: 'Weekly Build_path template update',
    dryRun: false,
    outFile: path.join(AIOS_DIR, 'out', 'latest_deliverable.md'),
    logFile: path.join(AIOS_DIR, 'run_log.jsonl'),
  };

  for (let i = 2; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--topic' && argv[i + 1]) {
      args.topic = argv[i + 1];
      i += 1;
    } else if (token === '--dry-run') {
      args.dryRun = true;
    } else if (token === '--out' && argv[i + 1]) {
      args.outFile = path.resolve(ROOT, argv[i + 1]);
      i += 1;
    } else if (token === '--log' && argv[i + 1]) {
      args.logFile = path.resolve(ROOT, argv[i + 1]);
      i += 1;
    }
  }

  return args;
}

async function readIfExists(filePath) {
  try {
    return await readFile(filePath, 'utf8');
  } catch {
    return null;
  }
}

async function runResearcher(topic, memory, live, fixes = []) {
  const prompt = await readFile(path.join(AIOS_DIR, 'prompts', 'researcher.md'), 'utf8');

  if (live) {
    const userPrompt = [
      `Topic: ${topic}`,
      fixes.length > 0 ? `Checker fixes required: ${fixes.join('; ')}` : '',
      'Return 3 concise, verified bullet facts as plain Markdown bullets starting with "- ".',
    ]
      .filter(Boolean)
      .join('\n\n');
    const text = await callGemini({
      systemPrompt: `${prompt}\n\n${memory}`,
      userPrompt,
    });
    const facts = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.startsWith('- '))
      .map((line) => line.slice(2).trim());

    return {
      agent: 'Researcher',
      facts: facts.length > 0 ? facts : [text],
    };
  }

  const facts = [
    `Topic focus: ${topic}`,
    'Open-source pattern reused from LangGraph: explicit state-graph routing with deterministic conditional loops and a hard revision cap.',
    'Open-source pattern reused from CrewAI: strict single-job agent separation across Research, Drafting, and Quality Review roles.',
  ];
  if (fixes.length > 0) {
    facts.push(`Addressed Checker revision notes: ${fixes.join('; ')}`);
  }
  return {
    agent: 'Researcher',
    facts,
  };
}

async function runContextScanner() {
  await readFile(path.join(AIOS_DIR, 'prompts', 'context-scanner.md'), 'utf8');
  const keyFiles = ['README.md', 'AGENTS.md', 'GEMINI.md', 'package.json'];
  const fileStatus = [];

  for (const rel of keyFiles) {
    const content = await readIfExists(path.join(ROOT, rel));
    if (content !== null) {
      const firstLine = content.split(/\r?\n/).find((l) => l.trim().length > 0) || '(empty)';
      fileStatus.push(`${rel}: present (${firstLine.trim()})`);
    } else {
      fileStatus.push(`${rel}: missing`);
    }
  }

  let gitStatus = '';
  try {
    const { stdout } = await execFileAsync('git', ['status', '--short'], { cwd: ROOT });
    gitStatus = stdout.trim() || '(clean working tree)';
  } catch (err) {
    gitStatus = `git status unavailable: ${err.message}`;
  }

  return {
    agent: 'ContextScanner',
    fileStatus,
    gitStatus,
  };
}

async function runDrafter(topic, memory, research, context, outFile, live, fixes = []) {
  const prompt = await readFile(path.join(AIOS_DIR, 'prompts', 'drafter.md'), 'utf8');
  await mkdir(path.dirname(outFile), { recursive: true });

  let content = '';
  if (live) {
    const userPrompt = [
      `Topic: ${topic}`,
      `Researcher facts:\n${research.facts.map((f) => `- ${f}`).join('\n')}`,
      `ContextScanner workspace files:\n${context.fileStatus.map((f) => `- ${f}`).join('\n')}`,
      `Git status: ${context.gitStatus}`,
      fixes.length > 0 ? `Checker fixes required:\n${fixes.map((f) => `- ${f}`).join('\n')}` : '',
      'Write a clean Markdown deliverable with exact sections: # <Title>, ## Summary, ## Verified Facts (bullet list), and ## Next Action. Do not include TBD, TODO, or FIXME.',
    ]
      .filter(Boolean)
      .join('\n\n');

    content = await callGemini({
      systemPrompt: `${prompt}\n\n${memory}`,
      userPrompt,
    });
  } else {
    const lines = [
      `# ${topic}`,
      '',
      '## Summary',
      `This deliverable covers ${topic} using verified local repository state and open-source agent graph patterns.`,
      'It is staged locally and ready for your review before any commit or push.',
      '',
      '## Verified Facts',
      ...research.facts.map((f) => `- ${f}`),
      ...context.fileStatus.map((f) => `- Workspace file ${f}`),
      `- Current git status snapshot: ${context.gitStatus.replace(/\r?\n/g, ' | ')}`,
      '',
      '## Next Action',
      'Review this deliverable and reply with approval to commit and push changes to origin/main.',
      '',
    ];

    if (fixes.length > 0) {
      lines.push('## Revision Notes Applied', ...fixes.map((f) => `- ${f}`), '');
    }

    content = lines.join('\n');
  }

  await writeFile(outFile, content, 'utf8');
  return {
    agent: 'Drafter',
    outputPath: outFile,
    content,
  };
}

async function main() {
  const { topic, dryRun, outFile, logFile } = parseArgs(process.argv);
  await loadDotEnv(ROOT);
  const live = isLiveMode(dryRun);

  console.log(`[Lead] Mode: ${live ? 'LIVE (Gemini API)' : 'DRY-RUN (local deterministic)'}`);
  console.log('[Lead] Reading team memory and lead prompt...');
  const memory = await readFile(path.join(AIOS_DIR, 'memory.md'), 'utf8');
  await readFile(path.join(AIOS_DIR, 'prompts', 'lead.md'), 'utf8');

  console.log('[Lead] Running Researcher and ContextScanner in parallel...');
  let [research, context] = await Promise.all([
    runResearcher(topic, memory, live),
    runContextScanner(),
  ]);
  console.log('[Join] Received Researcher brief and ContextScanner snapshot.');

  const MAX_ROUNDS = 2;
  let round = 0;
  let draft = null;
  let review = null;
  let weakestAgent = null;

  while (round < MAX_ROUNDS) {
    round += 1;
    console.log(`[Drafter] Round ${round}: building deliverable...`);
    draft = await runDrafter(topic, memory, research, context, outFile, live, review ? review.fixes : []);

    console.log(`[Checker] Round ${round}: scoring deliverable...`);
    review = checkDeliverable(draft.content);
    console.log(`[Checker] Score: ${review.score} (${review.passed ? 'PASS' : 'FAIL'})`);

    if (review.passed) {
      break;
    }

    weakestAgent = review.targetAgent;
    if (round < MAX_ROUNDS) {
      console.log(`[Lead] Routing back to ${review.targetAgent} with fixes: ${review.fixes.join(' | ')}`);
      if (review.targetAgent === 'Researcher') {
        research = await runResearcher(topic, memory, live, review.fixes);
      }
    }
  }

  await mkdir(path.dirname(logFile), { recursive: true });
  const logEntry = {
    timestamp: new Date().toISOString(),
    mode: live ? 'live' : 'dry-run',
    topic,
    rounds: round,
    passed: review.passed,
    score: review.score,
    failed_checks: review.failedChecks,
    weakest_agent: weakestAgent,
    deliverable: path.relative(ROOT, outFile).replace(/\\/g, '/'),
  };

  await appendFile(logFile, `${JSON.stringify(logEntry)}\n`, 'utf8');

  console.log('[ApprovalGate] Run stopped before any external action.');
  if (review.passed) {
    console.log(`[ApprovalGate] PASS (${review.score}) in ${round} round(s). Deliverable saved at ${logEntry.deliverable}`);
  } else {
    console.log(`[ApprovalGate] ESCALATED after ${round} rounds. Remaining failures: ${review.failedChecks.join(', ')}`);
  }
}

main().catch((err) => {
  console.error('[Lead] Fatal error:', err.message);
  process.exit(1);
});
