export function checkDeliverable(content) {
  const checks = {
    hasSummary: /^#\s+.+/m.test(content) && /## Summary\s+\S+/m.test(content),
    hasVerifiedFacts: /## Verified Facts\s+-\s+.+/m.test(content),
    hasNextAction: /## Next Action\s+\S+/m.test(content),
    noPlaceholders: !/\b(TBD|TODO|FIXME)\b|\[placeholder\]/i.test(content),
  };

  const failedChecks = Object.entries(checks)
    .filter(([, ok]) => !ok)
    .map(([name]) => name);

  const passed = failedChecks.length === 0;
  let targetAgent = null;
  const fixes = [];

  if (!passed) {
    if (!checks.hasVerifiedFacts) {
      targetAgent = 'Researcher';
      fixes.push('Add at least two verified facts under ## Verified Facts.');
    } else {
      targetAgent = 'Drafter';
      if (!checks.hasSummary) fixes.push('Add a clear # Title and ## Summary section.');
      if (!checks.hasNextAction) fixes.push('Add one concrete ## Next Action section.');
      if (!checks.noPlaceholders) fixes.push('Remove all TBD, TODO, FIXME, or placeholder tokens.');
    }
  }

  return {
    agent: 'Checker',
    passed,
    score: `${4 - failedChecks.length}/4`,
    checks,
    failedChecks,
    targetAgent,
    fixes,
  };
}
