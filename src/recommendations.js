/**
 * Generate actionable recommendations with estimated savings.
 */
export function generateRecommendations(costAnalysis, cacheAnalysis, modelAnalysis, sessionAnalysis, toolAnalysis) {
  const recs = [];

  // 1. Model routing savings
  if (modelAnalysis.savings) {
    const s = modelAnalysis.savings;
    recs.push({
      title: `Route more work to ${s.to}`,
      description: `${s.from} accounts for $${s.currentCost.toFixed(2)}. Routing same tokens through ${s.to} would cost $${s.hypotheticalCost.toFixed(2)}.`,
      saving: `$${s.saving.toFixed(2)} (${s.savingPct.toFixed(0)}% reduction)`,
      priority: 'high',
    });
  }

  // 2. Cache health
  if (cacheAnalysis.overallRatio < 0.8) {
    const improvement = (0.85 - cacheAnalysis.overallRatio) * costAnalysis.total.cost * 0.5;
    recs.push({
      title: 'Improve cache hit rate',
      description: `Cache ratio is ${(cacheAnalysis.overallRatio * 100).toFixed(1)}%. Target 85%+. Start fresh sessions per task and keep AGENTS.md concise.`,
      saving: improvement > 0 ? `~$${improvement.toFixed(2)} estimated` : 'Reduced latency',
      priority: cacheAnalysis.overallRatio < 0.5 ? 'high' : 'medium',
    });
  }

  // 3. Inflection point alert
  if (cacheAnalysis.inflectionPoint) {
    const ip = cacheAnalysis.inflectionPoint;
    recs.push({
      title: `Cache drop detected on ${ip.date}`,
      description: `Efficiency dropped ${ip.dropMultiple.toFixed(1)}x (${(ip.beforeRatio * 100).toFixed(0)}% → ${(ip.afterRatio * 100).toFixed(0)}%). Check what changed around this date.`,
      saving: 'Investigate and recover',
      priority: 'high',
    });
  }

  // 4. Long sessions
  if (sessionAnalysis.durationStats.avg > 60) {
    recs.push({
      title: 'Shorten sessions',
      description: `Average session is ${sessionAnalysis.durationStats.avg.toFixed(0)} minutes. Long sessions bleed tokens through context growth. Start fresh for each task.`,
      saving: '10-30% token reduction',
      priority: 'medium',
    });
  }

  // 5. Compaction usage
  const sessionsWithoutCompact = sessionAnalysis.sessions.filter(
    s => s.steps > 40 && s.compactions === 0
  );
  if (sessionsWithoutCompact.length > 0) {
    recs.push({
      title: 'Use /compact in long sessions',
      description: `${sessionsWithoutCompact.length} sessions have 40+ steps without compaction. Context bloat compounds cost.`,
      saving: '5-15% per long session',
      priority: 'medium',
    });
  }

  // 6. Subagent cost
  if (sessionAnalysis.subagent.costPct > 30) {
    recs.push({
      title: 'Monitor subagent costs',
      description: `Subagents account for ${sessionAnalysis.subagent.costPct.toFixed(1)}% of total cost ($${sessionAnalysis.subagent.cost.toFixed(2)}). Route subagents to cheaper models where possible.`,
      saving: 'Variable',
      priority: 'medium',
    });
  }

  // 7. Free model usage
  const freeModels = modelAnalysis.models.filter(m => m.model.includes('free') || m.cost === 0);
  const freeSteps = freeModels.reduce((sum, m) => sum + m.steps, 0);
  const totalSteps = costAnalysis.total.steps;
  if (freeSteps / totalSteps < 0.1 && freeModels.length > 0) {
    recs.push({
      title: 'Use free models for simple tasks',
      description: `Free models used for only ${(freeSteps / totalSteps * 100).toFixed(1)}% of steps. Consider routing exploration and simple queries to free-tier models.`,
      saving: '5-20% cost reduction',
      priority: 'low',
    });
  }

  // 8. Tool error rate
  const highErrorTools = toolAnalysis.tools.filter(t => t.errored > 0 && t.errored / t.count > 0.1);
  if (highErrorTools.length > 0) {
    recs.push({
      title: 'Fix high-error tools',
      description: `Tools with >10% error rate: ${highErrorTools.map(t => `${t.name} (${(t.errored / t.count * 100).toFixed(0)}%)`).join(', ')}. Failed tool calls waste tokens on retries.`,
      saving: 'Reduced wasted tokens',
      priority: 'low',
    });
  }

  // Sort by priority
  const priorityOrder = { high: 0, medium: 1, low: 2 };
  recs.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);

  return recs;
}
