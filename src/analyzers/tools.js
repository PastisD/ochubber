/**
 * Tool usage analysis.
 * Which tools used most, success rates, per-session breakdown.
 */
export function analyzeTools(data) {
  const { tools } = data;

  const toolStats = {};

  for (const t of tools) {
    const name = t.tool_name || 'unknown';
    if (!toolStats[name]) {
      toolStats[name] = { count: 0, completed: 0, errored: 0, pending: 0 };
    }
    toolStats[name].count++;
    if (t.status === 'completed') toolStats[name].completed++;
    else if (t.status === 'error') toolStats[name].errored++;
    else toolStats[name].pending++;
  }

  // Sort by count
  const ranked = Object.entries(toolStats)
    .map(([name, stats]) => ({
      name,
      ...stats,
      successRate: stats.count > 0 ? (stats.completed / stats.count) * 100 : 0,
    }))
    .sort((a, b) => b.count - a.count);

  return {
    total: tools.length,
    tools: ranked,
    uniqueTools: ranked.length,
  };
}
