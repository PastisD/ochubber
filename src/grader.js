/**
 * Overall efficiency grade.
 * Combines cache health, model routing, session patterns.
 */
export function calculateGrade(cacheAnalysis, modelAnalysis, sessionAnalysis, toolAnalysis) {
  const scores = [];

  // Cache health (40% weight)
  const cacheScore = Math.min(cacheAnalysis.weightedRatio * 100, 100);
  scores.push({ name: 'Cache Health', score: cacheScore, weight: 40 });

  // Model efficiency (25% weight) — lower cost models = better
  const models = modelAnalysis.models;
  const freeTokenPct = models
    .filter(m => m.model.includes('free') || m.cost === 0)
    .reduce((sum, m) => sum + m.tokens, 0) / Math.max(1, models.reduce((s, m) => s + m.tokens, 1));
  // Penalize if >80% on most expensive model
  const topModelPct = models.length > 0 ? models[0].tokens / Math.max(1, models.reduce((s, m) => s + m.tokens, 1)) : 0;
  const modelScore = Math.max(0, 100 - (topModelPct > 0.8 ? 30 : 0) + (freeTokenPct * 20));
  scores.push({ name: 'Model Routing', score: Math.min(modelScore, 100), weight: 25 });

  // Session discipline (20% weight) — shorter sessions, regular compaction
  const avgDuration = sessionAnalysis.durationStats.avg;
  const sessionScore = avgDuration < 30 ? 100 : avgDuration < 60 ? 80 : avgDuration < 120 ? 60 : 40;
  scores.push({ name: 'Session Discipline', score: sessionScore, weight: 20 });

  // Tool diversity (15% weight) — using tools effectively
  const toolScore = Math.min(toolAnalysis.uniqueTools * 10, 100);
  scores.push({ name: 'Tool Usage', score: toolScore, weight: 15 });

  // Weighted average
  const totalWeight = scores.reduce((sum, s) => sum + s.weight, 0);
  const overallScore = scores.reduce((sum, s) => sum + s.score * s.weight, 0) / totalWeight;

  // Letter grade
  const grade = overallScore >= 95 ? 'A+' :
                overallScore >= 90 ? 'A' :
                overallScore >= 85 ? 'A-' :
                overallScore >= 80 ? 'B+' :
                overallScore >= 70 ? 'B' :
                overallScore >= 60 ? 'C+' :
                overallScore >= 50 ? 'C' :
                overallScore >= 40 ? 'D' : 'F';

  return {
    overall: overallScore,
    grade,
    breakdown: scores,
  };
}
