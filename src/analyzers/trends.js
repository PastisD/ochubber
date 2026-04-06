/**
 * Time-series trends and activity heatmap.
 */
export function analyzeTrends(data, costAnalysis) {
  const { messages, steps } = data;

  // Activity heatmap: hour × day-of-week
  // 0=Sunday..6=Saturday, 0..23 hours
  const heatmap = Array.from({ length: 7 }, () => Array(24).fill(0));

  for (const m of messages) {
    if (m.role !== 'user') continue;
    const d = new Date(m.time_created);
    const day = d.getDay();
    const hour = d.getHours();
    heatmap[day][hour]++;
  }

  // Daily message counts
  const dailyMessages = {};
  for (const m of messages) {
    const day = new Date(m.time_created).toISOString().slice(0, 10);
    dailyMessages[day] = (dailyMessages[day] || 0) + 1;
  }

  // Daily token counts
  const dailyTokens = {};
  for (const s of steps) {
    const day = new Date(s.time_created).toISOString().slice(0, 10);
    if (!dailyTokens[day]) dailyTokens[day] = { total: 0, input: 0, output: 0 };
    dailyTokens[day].total += s.tokens_total || 0;
    dailyTokens[day].input += s.tokens_input || 0;
    dailyTokens[day].output += s.tokens_output || 0;
  }

  // Weekly aggregation
  const weeklyCosts = {};
  for (const [day, cost] of Object.entries(costAnalysis.daily)) {
    const d = new Date(day);
    const weekStart = new Date(d);
    weekStart.setDate(d.getDate() - d.getDay());
    const weekKey = weekStart.toISOString().slice(0, 10);
    weeklyCosts[weekKey] = (weeklyCosts[weekKey] || 0) + cost;
  }

  // Peak hours (top 5)
  const hourTotals = Array(24).fill(0);
  for (let day = 0; day < 7; day++) {
    for (let hour = 0; hour < 24; hour++) {
      hourTotals[hour] += heatmap[day][hour];
    }
  }
  const peakHours = hourTotals
    .map((count, hour) => ({ hour, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  // Date range
  const allDays = Object.keys(dailyMessages).sort();
  const dateRange = {
    start: allDays[0] || null,
    end: allDays[allDays.length - 1] || null,
    totalDays: allDays.length,
  };

  return {
    heatmap,
    dailyMessages,
    dailyTokens,
    weeklyCosts,
    peakHours,
    dateRange,
  };
}
