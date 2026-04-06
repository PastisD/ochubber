/**
 * Session intelligence analysis.
 * Duration, efficiency, subagent breakdown.
 */
export function analyzeSessions(data, costAnalysis) {
  const { sessions, messages, compactions } = data;

  // Build session → messages lookup
  const sessionMsgs = new Map();
  for (const m of messages) {
    if (!sessionMsgs.has(m.session_id)) sessionMsgs.set(m.session_id, []);
    sessionMsgs.get(m.session_id).push(m);
  }

  // Build session → compaction count
  const sessionCompactions = new Map();
  for (const c of compactions) {
    sessionCompactions.set(c.session_id, (sessionCompactions.get(c.session_id) || 0) + 1);
  }

  // Pre-build sub-session count map (avoids O(n^2))
  const subSessionCount = new Map();
  for (const s of sessions) {
    if (s.parent_id) {
      subSessionCount.set(s.parent_id, (subSessionCount.get(s.parent_id) || 0) + 1);
    }
  }

  const sessionDetails = [];
  let totalDuration = 0;
  const durations = [];

  for (const s of sessions) {
    // Skip sub-sessions for main view
    if (s.parent_id) continue;

    const msgs = sessionMsgs.get(s.id) || [];
    const cost = costAnalysis.bySession[s.id] || { cost: 0, tokens: 0, steps: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };

    // Duration from first to last message (timestamps are ms epoch)
    let minTime = Infinity, maxTime = -Infinity;
    for (const m of msgs) {
      if (m.time_created < minTime) minTime = m.time_created;
      if (m.time_created > maxTime) maxTime = m.time_created;
    }
    const duration = msgs.length >= 2 && maxTime > minTime
      ? (maxTime - minTime) / 1000 / 60 // ms → minutes
      : 0;

    if (duration > 0) {
      totalDuration += duration;
      durations.push(duration);
    }

    // Models used in session
    const modelsUsed = [...new Set(msgs.filter(m => m.model).map(m => m.model))];

    sessionDetails.push({
      id: s.id,
      title: s.title || '(untitled)',
      directory: s.directory,
      createdAt: new Date(s.time_created),
      duration,
      messageCount: msgs.length,
      cost: cost.cost,
      tokens: cost.tokens,
      tokensPerMessage: msgs.length > 0 ? cost.tokens / msgs.length : 0,
      costPerMessage: msgs.length > 0 ? cost.cost / msgs.length : 0,
      cacheRatio: cost.tokens > 0 ? cost.cacheRead / cost.tokens : 0,
      steps: cost.steps,
      modelsUsed,
      subSessionCount: subSessionCount.get(s.id) || 0,
      compactions: sessionCompactions.get(s.id) || 0,
      additions: s.summary_additions || 0,
      deletions: s.summary_deletions || 0,
      filesChanged: s.summary_files || 0,
    });
  }

  // Sort by cost descending
  sessionDetails.sort((a, b) => b.cost - a.cost);

  // Duration stats
  durations.sort((a, b) => a - b);
  const durationStats = {
    total: totalDuration,
    median: durations.length > 0 ? durations[Math.floor(durations.length / 2)] : 0,
    avg: durations.length > 0 ? totalDuration / durations.length : 0,
    max: durations.length > 0 ? durations[durations.length - 1] : 0,
    min: durations.length > 0 ? durations[0] : 0,
    p90: durations.length > 0 ? durations[Math.floor(durations.length * 0.9)] : 0,
  };

  // Subagent analysis
  const subagentSessions = sessions.filter(s => s.parent_id);
  const subagentCost = subagentSessions.reduce((sum, s) => {
    const c = costAnalysis.bySession[s.id];
    return sum + (c?.cost || 0);
  }, 0);

  return {
    sessions: sessionDetails,
    count: sessionDetails.length,
    durationStats,
    subagent: {
      count: subagentSessions.length,
      cost: subagentCost,
      costPct: costAnalysis.total.cost > 0 ? (subagentCost / costAnalysis.total.cost) * 100 : 0,
    },
  };
}
