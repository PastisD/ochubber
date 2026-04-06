/**
 * Anomaly detection.
 * Flags days where cost deviates significantly from the mean.
 */
export function analyzeAnomalies(costAnalysis, cacheAnalysis) {
  const daily = costAnalysis.daily;
  const days = Object.keys(daily).sort();
  if (days.length < 3) return [];

  const costs = days.map(d => daily[d]);
  const mean = costs.reduce((a, b) => a + b, 0) / costs.length;
  const variance = costs.reduce((sum, c) => sum + (c - mean) ** 2, 0) / costs.length;
  const stdDev = Math.sqrt(variance);

  // Build cache ratio per day
  const cacheByDay = {};
  for (const r of cacheAnalysis.dailyRatios) {
    cacheByDay[r.date] = r.ratio;
  }

  const anomalies = [];
  const threshold = Math.max(stdDev * 2, mean * 0.5); // At least 50% deviation or 2σ

  for (let i = 0; i < days.length; i++) {
    const day = days[i];
    const cost = costs[i];
    const deviation = cost - mean;

    if (Math.abs(deviation) > threshold && cost > 1) { // Skip tiny absolute amounts
      anomalies.push({
        date: day,
        cost,
        deviation,
        deviationPct: mean > 0 ? (deviation / mean) * 100 : 0,
        cacheRatio: cacheByDay[day] || null,
        severity: Math.abs(deviation) > stdDev * 3 ? 'critical' :
                  Math.abs(deviation) > stdDev * 2 ? 'warning' : 'info',
      });
    }
  }

  // Sort by absolute deviation descending
  anomalies.sort((a, b) => Math.abs(b.deviation) - Math.abs(a.deviation));
  return anomalies;
}
