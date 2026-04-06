import { getModelPricing } from '../pricing.js';

/**
 * Model routing analysis.
 * Shows which models used, cost distribution, savings opportunities.
 */
export function analyzeModels(data, costAnalysis) {
  const { messages } = data;

  // Message count per model
  const modelMessages = {};
  for (const m of messages) {
    if (m.role !== 'assistant' || !m.model) continue;
    modelMessages[m.model] = (modelMessages[m.model] || 0) + 1;
  }

  // Combine with cost data
  const models = [];
  const totalCost = costAnalysis.total.cost;

  for (const [model, stats] of Object.entries(costAnalysis.byModel)) {
    const pricing = getModelPricing(model);
    models.push({
      model,
      cost: stats.cost,
      costPct: totalCost > 0 ? (stats.cost / totalCost) * 100 : 0,
      tokens: stats.tokens,
      input: stats.input,
      output: stats.output,
      reasoning: stats.reasoning,
      cacheRead: stats.cacheRead,
      cacheWrite: stats.cacheWrite,
      steps: stats.steps,
      messages: modelMessages[model] || 0,
      pricing,
    });
  }

  // Sort by cost descending
  models.sort((a, b) => b.cost - a.cost);

  // Calculate potential savings
  // "What if most expensive model usage was done on cheapest adequate model?"
  const savings = calculateSavings(models);

  return { models, savings };
}

function calculateSavings(models) {
  if (models.length < 2) return null;

  const expensive = models[0];
  const cheapModels = models.filter(m => m.cost > 0 && m.model !== expensive.model);
  if (cheapModels.length === 0) return null;

  // Find cheapest non-free model
  const cheapest = cheapModels.reduce((min, m) => {
    const costPerToken = m.tokens > 0 ? m.cost / m.tokens : Infinity;
    const minCostPerToken = min.tokens > 0 ? min.cost / min.tokens : Infinity;
    return costPerToken < minCostPerToken ? m : min;
  });

  if (cheapest.tokens === 0) return null;

  const cheapCostPerToken = cheapest.cost / cheapest.tokens;
  const hypotheticalCost = expensive.tokens * cheapCostPerToken;
  const potentialSaving = expensive.cost - hypotheticalCost;

  if (potentialSaving <= 0) return null;

  return {
    from: expensive.model,
    to: cheapest.model,
    currentCost: expensive.cost,
    hypotheticalCost,
    saving: potentialSaving,
    savingPct: (potentialSaving / expensive.cost) * 100,
  };
}
