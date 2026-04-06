/**
 * Cache health analysis.
 * Measures cache read ratio over time, detects inflection points.
 */
export function analyzeCache(data) {
  const { steps, messages } = data;

  // Daily cache stats
  const dailyCache = {};
  let totalCacheRead = 0;
  let totalTokens = 0;

  for (const step of steps) {
    if (!step.tokens_total) continue;

    const day = new Date(step.time_created).toISOString().slice(0, 10);
    if (!dailyCache[day]) {
      dailyCache[day] = { cacheRead: 0, cacheWrite: 0, total: 0, steps: 0 };
    }

    dailyCache[day].cacheRead += step.cache_read || 0;
    dailyCache[day].cacheWrite += step.cache_write || 0;
    dailyCache[day].total += step.tokens_total || 0;
    dailyCache[day].steps++;

    totalCacheRead += step.cache_read || 0;
    totalTokens += step.tokens_total || 0;
  }

  // Calculate daily ratios
  const days = Object.keys(dailyCache).sort();
  const dailyRatios = days.map(day => {
    const d = dailyCache[day];
    return {
      date: day,
      ratio: d.total > 0 ? d.cacheRead / d.total : 0,
      cacheRead: d.cacheRead,
      total: d.total,
      steps: d.steps,
    };
  });

  // Overall cache ratio
  const overallRatio = totalTokens > 0 ? totalCacheRead / totalTokens : 0;

  // Trend-weighted grade (recent 7 days count 2x)
  const recentDays = dailyRatios.slice(-7);
  const olderDays = dailyRatios.slice(0, -7);

  let weightedSum = 0;
  let weightTotal = 0;
  for (const d of olderDays) {
    weightedSum += d.ratio * 1;
    weightTotal += 1;
  }
  for (const d of recentDays) {
    weightedSum += d.ratio * 2;
    weightTotal += 2;
  }
  const weightedRatio = weightTotal > 0 ? weightedSum / weightTotal : 0;

  // Grade: A+ (>90%), A (>80%), B (>60%), C (>40%), D (>20%), F (<20%)
  const grade = gradeFromRatio(weightedRatio);

  // Inflection point detection
  const inflectionPoint = detectInflection(dailyRatios);

  return {
    overallRatio,
    weightedRatio,
    grade,
    dailyRatios,
    inflectionPoint,
    totalCacheRead,
    totalTokens,
  };
}

function gradeFromRatio(ratio) {
  if (ratio >= 0.95) return 'A+';
  if (ratio >= 0.90) return 'A';
  if (ratio >= 0.80) return 'A-';
  if (ratio >= 0.70) return 'B+';
  if (ratio >= 0.60) return 'B';
  if (ratio >= 0.50) return 'C+';
  if (ratio >= 0.40) return 'C';
  if (ratio >= 0.30) return 'D+';
  if (ratio >= 0.20) return 'D';
  return 'F';
}

/**
 * Detect biggest drop in cache ratio (inflection point).
 * Looks at 3-day rolling average changes.
 */
function detectInflection(dailyRatios) {
  if (dailyRatios.length < 6) return null;

  let maxDrop = 0;
  let inflectionDate = null;
  let beforeRatio = 0;
  let afterRatio = 0;

  for (let i = 3; i < dailyRatios.length - 2; i++) {
    const before = avg(dailyRatios.slice(i - 3, i).map(d => d.ratio));
    const after = avg(dailyRatios.slice(i, i + 3).map(d => d.ratio));
    const drop = before - after;

    if (drop > maxDrop && drop > 0.1) {
      maxDrop = drop;
      inflectionDate = dailyRatios[i].date;
      beforeRatio = before;
      afterRatio = after;
    }
  }

  if (!inflectionDate) return null;

  return {
    date: inflectionDate,
    dropMultiple: beforeRatio > 0 ? beforeRatio / Math.max(afterRatio, 0.01) : 0,
    beforeRatio,
    afterRatio,
  };
}

function avg(arr) {
  return arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
}
