import { calculateStepCost, getModelPricing } from '../pricing.js';

/**
 * Calculate cache savings: what you would have paid at full input price
 * minus what you actually paid at cache_read price.
 */
function calculateCacheSavings(steps, msgModel) {
  let savedByCache = 0;
  let wastedOnMisses = 0;

  for (const step of steps) {
    const model = msgModel.get(step.message_id) || 'unknown';
    const pricing = getModelPricing(model);
    const M = 1_000_000;

    // Cache reads saved money vs full input price
    const cacheRead = step.cache_read || 0;
    if (cacheRead > 0 && pricing.cache_read !== null) {
      const fullPrice = (cacheRead / M) * pricing.prompt;
      const cachePrice = (cacheRead / M) * pricing.cache_read;
      savedByCache += fullPrice - cachePrice;
    }

    // Cache writes are more expensive than regular input — that's "wasted"
    const cacheWrite = step.cache_write || 0;
    if (cacheWrite > 0 && pricing.cache_write !== null) {
      const fullPrice = (cacheWrite / M) * pricing.prompt;
      const writePrice = (cacheWrite / M) * pricing.cache_write;
      wastedOnMisses += writePrice - fullPrice; // positive when write > regular input
    }
  }

  return { savedByCache, wastedOnMisses: Math.max(0, wastedOnMisses) };
}

/**
 * Analyze cost across all sessions.
 * Joins step-finish tokens with message model info to calculate accurate costs.
 */
export function analyzeCost(data) {
  const { steps, messages, sessions, projects } = data;

  // Build message → model lookup
  const msgModel = new Map();
  const msgSession = new Map();
  // Track last known model per session (user messages carry the model)
  const sessionLastModel = new Map();
  for (const m of messages) {
    if (m.model) {
      msgModel.set(m.id, m.model);
      sessionLastModel.set(m.session_id, m.model);
    } else {
      // Assistant messages often lack model — use last known model from session
      msgModel.set(m.id, sessionLastModel.get(m.session_id) || 'unknown');
    }
    msgSession.set(m.id, m.session_id);
  }

  // Build session → project lookup
  const sessionProject = new Map();
  const projectMap = new Map();
  for (const p of projects) projectMap.set(p.id, p);
  for (const s of sessions) sessionProject.set(s.id, s.project_id);

  let totalCost = 0;
  let totalTokens = 0;
  let totalInput = 0;
  let totalOutput = 0;
  let totalReasoning = 0;
  let totalCacheRead = 0;
  let totalCacheWrite = 0;

  // Per-day costs
  const dailyCosts = {};
  // Per-model costs
  const modelCosts = {};
  // Per-project costs
  const projectCosts = {};
  // Per-session costs
  const sessionCosts = {};

  for (const step of steps) {
    const model = msgModel.get(step.message_id) || 'unknown';
    const cost = calculateStepCost(step, model);
    const day = new Date(step.time_created).toISOString().slice(0, 10);
    const sessionId = step.session_id;
    const projectId = sessionProject.get(sessionId);

    totalCost += cost;
    totalTokens += step.tokens_total || 0;
    totalInput += step.tokens_input || 0;
    totalOutput += step.tokens_output || 0;
    totalReasoning += step.tokens_reasoning || 0;
    totalCacheRead += step.cache_read || 0;
    totalCacheWrite += step.cache_write || 0;

    // Daily
    dailyCosts[day] = (dailyCosts[day] || 0) + cost;

    // Model
    if (!modelCosts[model]) {
      modelCosts[model] = { cost: 0, tokens: 0, input: 0, output: 0, reasoning: 0, cacheRead: 0, cacheWrite: 0, steps: 0 };
    }
    const mc = modelCosts[model];
    mc.cost += cost;
    mc.tokens += step.tokens_total || 0;
    mc.input += step.tokens_input || 0;
    mc.output += step.tokens_output || 0;
    mc.reasoning += step.tokens_reasoning || 0;
    mc.cacheRead += step.cache_read || 0;
    mc.cacheWrite += step.cache_write || 0;
    mc.steps++;

    // Project
    if (projectId) {
      if (!projectCosts[projectId]) {
        const proj = projectMap.get(projectId);
        projectCosts[projectId] = {
          name: proj?.name || proj?.worktree || projectId,
          worktree: proj?.worktree || '',
          cost: 0, tokens: 0, steps: 0
        };
      }
      projectCosts[projectId].cost += cost;
      projectCosts[projectId].tokens += step.tokens_total || 0;
      projectCosts[projectId].steps++;
    }

    // Session
    if (!sessionCosts[sessionId]) {
      sessionCosts[sessionId] = { cost: 0, tokens: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, steps: 0 };
    }
    const sc = sessionCosts[sessionId];
    sc.cost += cost;
    sc.tokens += step.tokens_total || 0;
    sc.input += step.tokens_input || 0;
    sc.output += step.tokens_output || 0;
    sc.cacheRead += step.cache_read || 0;
    sc.cacheWrite += step.cache_write || 0;
    sc.steps++;
  }

  // Cache savings
  const cacheSavings = calculateCacheSavings(steps, msgModel);

  // Peak day
  const peakDay = Object.entries(dailyCosts).sort((a, b) => b[1] - a[1])[0] || [null, 0];

  return {
    total: {
      cost: totalCost,
      tokens: totalTokens,
      input: totalInput,
      output: totalOutput,
      reasoning: totalReasoning,
      cacheRead: totalCacheRead,
      cacheWrite: totalCacheWrite,
      steps: steps.length,
    },
    daily: dailyCosts,
    byModel: modelCosts,
    byProject: projectCosts,
    bySession: sessionCosts,
    cacheSavings,
    peakDay: { date: peakDay[0], cost: peakDay[1] },
  };
}
