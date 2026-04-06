import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';

/**
 * OpenRouter pricing fetcher + matcher.
 *
 * Fetches live model pricing from https://openrouter.ai/api/v1/models
 * Caches locally for 24h to avoid repeated API calls.
 * Falls back to hardcoded defaults if offline.
 *
 * OpenRouter pricing is per-token. We store per-1M-token internally.
 */

const CACHE_DIR = join(homedir(), '.cache', 'ochubber');
const CACHE_FILE = join(CACHE_DIR, 'openrouter-models.json');
const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours
const API_URL = 'https://openrouter.ai/api/v1/models';

// Per-1M-token fallback pricing for when API unavailable
const FALLBACK_PRICING = {
  'claude-opus-4-6':    { prompt: 5.00,  completion: 25.00, cache_read: 0.50,  cache_write: 6.25 },
  'claude-sonnet-4-6':  { prompt: 3.00,  completion: 15.00, cache_read: 0.30,  cache_write: 3.75 },
  'claude-haiku-4-5':   { prompt: 0.80,  completion: 4.00,  cache_read: 0.08,  cache_write: 1.00 },
  'gpt-4o':             { prompt: 2.50,  completion: 10.00, cache_read: 1.25,  cache_write: null },
  'gpt-4.1':            { prompt: 2.00,  completion: 8.00,  cache_read: 0.50,  cache_write: null },
  'gpt-5.3-codex':      { prompt: 2.50,  completion: 10.00, cache_read: 1.25,  cache_write: null },
  'gpt-5.4':            { prompt: 3.00,  completion: 12.00, cache_read: 1.50,  cache_write: null },
  'gemini-2.5-pro':     { prompt: 1.25,  completion: 10.00, cache_read: 0.315, cache_write: null },
  'deepseek-chat':      { prompt: 0.27,  completion: 1.10,  cache_read: 0.07,  cache_write: null },
  'minimax-m2.5-free':  { prompt: 0.00,  completion: 0.00,  cache_read: 0.00,  cache_write: 0.00 },
};

const DEFAULT_PRICING = { prompt: 3.00, completion: 15.00, cache_read: 0.30, cache_write: 3.75 };

/** Internal pricing map — populated from API or fallback */
let pricingMap = null;
let openRouterModels = null;

/**
 * Fetch model pricing from OpenRouter API.
 * Caches to disk for 24h. Falls back to hardcoded if offline.
 * Returns { models: [...], fromCache: bool, source: 'api'|'disk'|'fallback' }
 */
export async function fetchPricing() {
  // Check disk cache first
  if (existsSync(CACHE_FILE)) {
    try {
      const cached = JSON.parse(readFileSync(CACHE_FILE, 'utf-8'));
      if (Date.now() - cached.timestamp < CACHE_TTL) {
        openRouterModels = cached.models;
        pricingMap = buildPricingMap(cached.models);
        return { count: cached.models.length, source: 'disk-cache' };
      }
    } catch {}
  }

  // Fetch from API
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);

    const res = await fetch(API_URL, { signal: controller.signal });
    clearTimeout(timeout);

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data = await res.json();
    const models = data.data || [];

    // Cache to disk
    try {
      mkdirSync(CACHE_DIR, { recursive: true });
      writeFileSync(CACHE_FILE, JSON.stringify({ timestamp: Date.now(), models }), 'utf-8');
    } catch {}

    openRouterModels = models;
    pricingMap = buildPricingMap(models);
    return { count: models.length, source: 'api' };
  } catch (err) {
    // Fallback to hardcoded
    pricingMap = null;
    openRouterModels = null;
    return { count: Object.keys(FALLBACK_PRICING).length, source: 'fallback', error: err.message };
  }
}

/**
 * Build a lookup map from OpenRouter models.
 * Keys: various normalized forms of model IDs for fuzzy matching.
 * Values: pricing in per-1M-token format.
 */
function buildPricingMap(models) {
  const map = new Map();

  for (const m of models) {
    if (!m.pricing) continue;

    const pricing = normalizePricing(m.pricing);
    const id = m.id; // e.g. "anthropic/claude-sonnet-4.6"

    // Store under full OpenRouter ID
    map.set(id, pricing);

    // Store under model part only (after /)
    const parts = id.split('/');
    if (parts.length >= 2) {
      const modelPart = parts.slice(1).join('/');
      // Don't overwrite if already exists (first match wins = higher quality provider)
      if (!map.has(modelPart)) map.set(modelPart, pricing);
    }

    // Store normalized variants for fuzzy matching
    // OpenCode uses hyphens where OpenRouter uses dots: "claude-sonnet-4-6" vs "claude-sonnet-4.6"
    const hyphenized = id.replace(/\./g, '-');
    if (!map.has(hyphenized)) map.set(hyphenized, pricing);
    if (parts.length >= 2) {
      const modelHyphen = parts.slice(1).join('/').replace(/\./g, '-');
      if (!map.has(modelHyphen)) map.set(modelHyphen, pricing);
    }

    // Also store with dots→hyphens on just the model name
    if (m.name) {
      const nameLower = m.name.toLowerCase().replace(/\s+/g, '-');
      if (!map.has(nameLower)) map.set(nameLower, pricing);
    }
  }

  return map;
}

/**
 * Convert OpenRouter per-token pricing to per-1M-token format.
 */
function normalizePricing(raw) {
  const M = 1_000_000;
  return {
    prompt:      parseFloat(raw.prompt || 0) * M,
    completion:  parseFloat(raw.completion || 0) * M,
    cache_read:  raw.input_cache_read ? parseFloat(raw.input_cache_read) * M : null,
    cache_write: raw.input_cache_write ? parseFloat(raw.input_cache_write) * M : null,
    reasoning:   raw.internal_reasoning ? parseFloat(raw.internal_reasoning) * M : null,
  };
}

/**
 * Get pricing for a model ID (as stored by OpenCode).
 * Tries multiple matching strategies:
 *  1. Exact match in OpenRouter map
 *  2. With provider prefix variants
 *  3. Hyphen/dot normalization
 *  4. Substring match
 *  5. Fallback hardcoded
 *  6. Default
 */
export function getModelPricing(modelId) {
  if (!modelId) return DEFAULT_PRICING;

  // If OpenRouter data loaded, use it
  if (pricingMap) {
    // Strategy 1: exact match
    let p = pricingMap.get(modelId);
    if (p) return p;

    // Strategy 2: dot/hyphen normalization
    const hyphen = modelId.replace(/\./g, '-');
    p = pricingMap.get(hyphen);
    if (p) return p;

    const dotted = modelId.replace(/-(\d)/g, '.$1');
    p = pricingMap.get(dotted);
    if (p) return p;

    // Strategy 3: try common provider prefixes
    for (const prefix of ['anthropic/', 'openai/', 'google/', 'deepseek/', 'qwen/', 'minimax/', 'meta-llama/', 'mistralai/']) {
      p = pricingMap.get(prefix + modelId);
      if (p) return p;
      p = pricingMap.get(prefix + hyphen);
      if (p) return p;
      p = pricingMap.get(prefix + dotted);
      if (p) return p;
    }

    // Strategy 4: substring match on all keys
    for (const [key, pricing] of pricingMap) {
      // OpenCode "claude-opus-4-6" should match OpenRouter "anthropic/claude-opus-4.6"
      const keyNorm = key.replace(/\./g, '-');
      if (keyNorm.includes(hyphen) || hyphen.includes(keyNorm.split('/').pop())) {
        return pricing;
      }
    }

    // Strategy 5: startsWith match
    for (const [key, pricing] of pricingMap) {
      const keyModel = key.split('/').pop().replace(/\./g, '-');
      if (keyModel.startsWith(hyphen) || hyphen.startsWith(keyModel)) {
        return pricing;
      }
    }
  }

  // Fallback to hardcoded
  if (FALLBACK_PRICING[modelId]) return normalizeFallback(FALLBACK_PRICING[modelId]);

  // Partial match on fallback
  for (const [key, pricing] of Object.entries(FALLBACK_PRICING)) {
    if (modelId.includes(key) || key.includes(modelId)) return normalizeFallback(pricing);
  }

  // Free model detection
  if (modelId.includes('free')) return { prompt: 0, completion: 0, cache_read: 0, cache_write: 0, reasoning: null };

  return DEFAULT_PRICING;
}

function normalizeFallback(p) {
  return {
    prompt: p.prompt,
    completion: p.completion,
    cache_read: p.cache_read,
    cache_write: p.cache_write,
    reasoning: null,
  };
}

/**
 * Calculate cost for a single step-finish record.
 */
export function calculateStepCost(step, modelId) {
  const pricing = getModelPricing(modelId);
  const M = 1_000_000;

  const inputCost = ((step.tokens_input || 0) / M) * pricing.prompt;
  const outputCost = ((step.tokens_output || 0) / M) * pricing.completion;
  const reasoningCost = ((step.tokens_reasoning || 0) / M) * (pricing.reasoning ?? pricing.completion);
  const cacheReadCost = ((step.cache_read || 0) / M) * (pricing.cache_read ?? pricing.prompt);
  const cacheWriteCost = ((step.cache_write || 0) / M) * (pricing.cache_write ?? pricing.prompt);

  return inputCost + outputCost + reasoningCost + cacheReadCost + cacheWriteCost;
}

/**
 * Get all resolved pricing for a set of model IDs (for report display).
 */
export function getResolvedPricing(modelIds) {
  const result = {};
  for (const id of modelIds) {
    result[id] = getModelPricing(id);
  }
  return result;
}

/**
 * Get pricing source info for display.
 */
export function getPricingSource() {
  if (openRouterModels) return { source: 'OpenRouter API', count: openRouterModels.length };
  return { source: 'Fallback (offline)', count: Object.keys(FALLBACK_PRICING).length };
}

export { FALLBACK_PRICING, DEFAULT_PRICING };
