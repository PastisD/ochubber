#!/usr/bin/env node

import { findDatabase, openDatabase, extractData } from './reader.js';
import { fetchPricing, getPricingSource } from './pricing.js';
import { analyzeCost } from './analyzers/cost.js';
import { analyzeCache } from './analyzers/cache.js';
import { analyzeModels } from './analyzers/models.js';
import { analyzeSessions } from './analyzers/sessions.js';
import { analyzeTools } from './analyzers/tools.js';
import { analyzeTrends } from './analyzers/trends.js';
import { analyzeAnomalies } from './analyzers/anomalies.js';
import { analyzeAgentsMd } from './analyzers/agentsmd.js';
import { calculateGrade } from './grader.js';
import { generateRecommendations } from './recommendations.js';
import { renderReport } from './renderer.js';
import { writeFileSync } from 'fs';
import { resolve } from 'path';

const args = process.argv.slice(2);

// Parse args
const flags = {};
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--db' && args[i + 1]) { flags.db = args[++i]; continue; }
  if (args[i] === '--out' && args[i + 1]) { flags.out = args[++i]; continue; }
  if (args[i] === '--help' || args[i] === '-h') { flags.help = true; continue; }
  if (args[i] === '--version' || args[i] === '-v') { flags.version = true; continue; }
  if (args[i] === '--json') { flags.json = true; continue; }
}

// Use stderr for progress when --json (so stdout is clean JSON)
const log = flags.json
  ? (...a) => process.stderr.write(a.join(' ') + '\n')
  : (...a) => console.log(...a);
const logWrite = flags.json
  ? (s) => process.stderr.write(s)
  : (s) => process.stdout.write(s);

if (flags.version) {
  console.log('ochubber v0.1.0');
  process.exit(0);
}

if (flags.help) {
  console.log(`
  ╔═══════════════════════════════════════╗
  ║  OC Hubber — OpenCode Usage Diagnosis ║
  ╚═══════════════════════════════════════╝

  Usage: npx ochubber [options]

  Options:
    --db <path>     Path to opencode.db (auto-detected if omitted)
    --out <path>    Output HTML file path (default: ochubber-report.html)
    --json          Output raw analysis as JSON instead of HTML
    --help, -h      Show this help
    --version, -v   Show version

  Examples:
    npx ochubber
    npx ochubber --db ~/.local/share/opencode/opencode.db
    npx ochubber --out my-report.html
    npx ochubber --json > analysis.json
  `);
  process.exit(0);
}

// Main
log('');
log('  ╔═══════════════════════════════════════╗');
log('  ║  OC Hubber — OpenCode Usage Diagnosis ║');
log('  ╚═══════════════════════════════════════╝');
log('');

try {
  // Fetch pricing from OpenRouter
  const t0 = Date.now();
  logWrite('  💰 Fetching model pricing...');
  const pricingResult = await fetchPricing();
  const pricingSrc = getPricingSource();
  log(` ${pricingSrc.count} models (${pricingResult.source}${pricingResult.error ? ', ' + pricingResult.error : ''})`);

  // Find and open DB
  const dbPath = findDatabase(flags.db);
  log(`  📂 Database: ${dbPath}`);

  const db = openDatabase(dbPath);

  // Extract raw data
  logWrite('  📊 Extracting data...');
  const data = extractData(db);
  db.close();
  log(` ${data.sessions.length} sessions, ${data.messages.length} messages, ${data.steps.length} steps`);

  if (data.steps.length === 0) {
    log('\n  ⚠️  No usage data found. Use OpenCode first, then run ochubber.\n');
    process.exit(0);
  }

  // Run analyzers
  logWrite('  🔍 Analyzing cost...');
  const cost = analyzeCost(data);
  log(` $${cost.total.cost.toFixed(2)} total`);

  logWrite('  🔍 Analyzing cache...');
  const cache = analyzeCache(data);
  log(` ${(cache.overallRatio * 100).toFixed(1)}% hit rate (${cache.grade})`);

  logWrite('  🔍 Analyzing models...');
  const models = analyzeModels(data, cost);
  log(` ${models.models.length} models`);

  logWrite('  🔍 Analyzing sessions...');
  const sessions = analyzeSessions(data, cost);
  log(` ${sessions.count} sessions, ${sessions.durationStats.avg.toFixed(0)}m avg`);

  logWrite('  🔍 Analyzing tools...');
  const tools = analyzeTools(data);
  log(` ${tools.total} calls, ${tools.uniqueTools} unique`);

  logWrite('  🔍 Analyzing trends...');
  const trends = analyzeTrends(data, cost);
  log(` ${trends.dateRange.totalDays} days`);

  logWrite('  🔍 Detecting anomalies...');
  const anomalies = analyzeAnomalies(cost, cache);
  log(` ${anomalies.length} found`);

  logWrite('  🔍 Analyzing AGENTS.md...');
  const agentsMd = analyzeAgentsMd(data);
  log(` ${agentsMd.files.length} files found`);

  // Grade
  const grade = calculateGrade(cache, models, sessions, tools);
  log(`\n  📋 Overall Grade: ${grade.grade} (${grade.overall.toFixed(0)}/100)`);

  // Recommendations
  const recommendations = generateRecommendations(cost, cache, models, sessions, tools);
  if (recommendations.length > 0) {
    log(`  💡 ${recommendations.length} recommendations`);
  }

  const analysis = {
    cost, cache, models, sessions, tools, trends, grade, recommendations,
    anomalies, agentsMd,
    pricingSource: `${pricingSrc.source} (${pricingSrc.count} models)`,
  };

  // Output
  if (flags.json) {
    process.stdout.write(JSON.stringify(analysis, null, 2));
  } else {
    const html = renderReport(analysis);
    const outPath = resolve(flags.out || 'ochubber-report.html');
    writeFileSync(outPath, html, 'utf-8');

    const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
    log(`\n  ✅ Report saved to ${outPath}`);
    log(`  ⏱️  Done in ${elapsed}s`);
    log('');

    // Try to open in browser
    try {
      const { exec } = await import('child_process');
      const cmd = process.platform === 'win32' ? 'start ""' :
                  process.platform === 'darwin' ? 'open' : 'xdg-open';
      exec(`${cmd} "${outPath}"`);
    } catch {}
  }
} catch (err) {
  console.error(`\n  ❌ ${err.message}\n`);
  process.exit(1);
}
