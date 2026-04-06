/**
 * HTML report renderer — cchubber-style design.
 * Single self-contained HTML file.
 * Tailwind CSS via CDN, Inter + JetBrains Mono fonts, Chart.js.
 */

export function renderReport(analysis) {
  const { cost, cache, models, sessions, tools, trends, grade, recommendations, anomalies, agentsMd } = analysis;

  const perfLabel = grade.overall >= 90 ? 'Excellent Performance' :
                    grade.overall >= 75 ? 'Good Performance' :
                    grade.overall >= 55 ? 'Fair Performance' :
                    grade.overall >= 35 ? 'Needs Improvement' : 'Poor Performance';

  const gradeColor = grade.grade.startsWith('A') ? '#3fb950' :
                     grade.grade.startsWith('B') ? '#c0c1ff' :
                     grade.grade.startsWith('C') ? '#d29922' : '#f85149';

  const cacheRatioDisplay = cache.overallRatio > 0
    ? `${Math.round(cache.totalCacheRead / Math.max(1, cache.totalTokens - cache.totalCacheRead))}:1`
    : '0:1';

  const diagnosisLine = cache.inflectionPoint
    ? `Efficiency dropped ${cache.inflectionPoint.dropMultiple.toFixed(1)}x on ${cache.inflectionPoint.date}`
    : cost.peakDay.date
      ? `Peak spend $${cost.peakDay.cost.toFixed(2)} on ${cost.peakDay.date}`
      : '';

  const days = Object.keys(cost.daily).sort();
  const activeDays = days.length;
  const avgPerDay = activeDays > 0 ? cost.total.cost / activeDays : 0;

  return `<!DOCTYPE html>
<html class="dark" lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>OC Hubber — OpenCode Usage Report</title>
<script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800;900&family=JetBrains+Mono:wght@400;500;700&display=swap" rel="stylesheet">
<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js"></script>
<script>
  tailwind.config = {
    darkMode: "class",
    theme: {
      extend: {
        colors: {
          "bg": "#121315",
          "surface": "#1b1c1d",
          "surface-high": "#292a2b",
          "surface-bright": "#343536",
          "on-surface": "#e3e2e3",
          "on-surface-dim": "#908fa0",
          "outline": "#464554",
          "primary": "#c0c1ff",
          "primary-dim": "#8083ff",
          "secondary": "#ffb690",
          "secondary-dim": "#ec6a06",
          "tertiary": "#d4bbff",
          "success": "#3fb950",
          "warning": "#d29922",
          "error": "#f85149",
        },
        fontFamily: {
          "sans": ["Inter", "system-ui", "sans-serif"],
          "mono": ["JetBrains Mono", "monospace"],
        },
      },
    },
  }
</script>
<style>
  body { background: #121315; color: #e3e2e3; font-family: 'Inter', system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
  .font-mono { font-family: 'JetBrains Mono', monospace !important; }
  .has-tip { position: relative; cursor: help; }
  .has-tip .tip {
    position: absolute; top: calc(100% + 8px); left: 0;
    background: #292a2b; border: 1px solid rgba(70,69,84,0.3); border-radius: 8px;
    padding: 10px 14px; font-size: 11px; line-height: 1.5; color: #908fa0;
    width: 280px; pointer-events: none; opacity: 0; transition: opacity 0.15s;
    z-index: 50; text-transform: none; letter-spacing: 0; font-weight: 400;
    box-shadow: 0 8px 24px rgba(0,0,0,0.4);
  }
  .has-tip:hover .tip { opacity: 1; pointer-events: auto; }
  .chart-box { position: relative; width: 100%; height: 260px; }
  .filter-btn { padding: 4px 12px; border-radius: 12px; font-size: 12px; cursor: pointer; border: 1px solid #464554; background: transparent; color: #908fa0; transition: all 0.15s; }
  .filter-btn.active { background: #8083ff; color: #fff; border-color: #8083ff; }
  .filter-btn:hover:not(.active) { border-color: #908fa0; }
</style>
</head>
<body class="min-h-screen">

<div class="max-w-[1120px] mx-auto px-6 py-8">

  <!-- HEADER -->
  <div class="flex items-center justify-between mb-6">
    <div class="flex items-center gap-3">
      <h1 class="text-lg font-bold tracking-tight">OC Hubber</h1>
      <span class="text-xs text-on-surface-dim uppercase tracking-wider">OpenCode Usage Diagnosis</span>
    </div>
    <span class="text-xs font-mono text-on-surface-dim">All time</span>
  </div>

  <!-- HERO CARD -->
  <div class="relative overflow-hidden rounded-2xl border border-outline/30 bg-gradient-to-br from-[#1a1535] via-[#161320] to-[#121315] p-8 mb-4">
    <div class="absolute top-4 right-6 text-right">
      <div class="font-mono text-xs text-primary/60 uppercase tracking-widest">OpenCode</div>
      <div class="font-mono text-xs text-on-surface-dim uppercase tracking-wider">All Time</div>
    </div>

    <div class="flex items-center gap-6 mb-6">
      <div class="w-16 h-16 rounded-full flex items-center justify-center text-2xl font-black border-2" style="border-color:${gradeColor};color:${gradeColor};background:${gradeColor}15">
        ${grade.grade}
      </div>
      <div>
        <div class="text-xs font-semibold uppercase tracking-wider" style="color:${gradeColor}">${grade.overall.toFixed(0)}/100</div>
        <div class="text-xl font-bold">${perfLabel}</div>
      </div>
    </div>

    <div class="grid grid-cols-3 gap-8 mb-5">
      <div>
        <div class="text-xs text-on-surface-dim uppercase tracking-wider mb-1">Total Spend</div>
        <div class="text-3xl font-black font-mono">$${Math.round(cost.total.cost)}</div>
      </div>
      <div>
        <div class="text-xs text-on-surface-dim uppercase tracking-wider mb-1">Active Days</div>
        <div class="text-3xl font-black font-mono">${activeDays}</div>
      </div>
      <div>
        <div class="text-xs text-on-surface-dim uppercase tracking-wider mb-1">Cache Ratio</div>
        <div class="text-3xl font-black font-mono">${cacheRatioDisplay}</div>
      </div>
    </div>

    ${diagnosisLine ? `
    <div class="flex items-center justify-between pt-4 border-t border-outline/20">
      <span class="text-sm text-on-surface-dim">${esc(diagnosisLine)}</span>
      <div class="flex items-center gap-4">
        <span class="font-mono text-xs text-on-surface-dim">OC Hubber</span>
      </div>
    </div>` : ''}
  </div>

  <!-- ALERT BANNERS -->
  ${cache.inflectionPoint ? `
  <div class="flex gap-3 mb-3">
    <div class="w-1 rounded-full bg-secondary shrink-0"></div>
    <div class="py-3">
      <div class="text-sm font-bold uppercase tracking-wide text-secondary">Degradation Detected</div>
      <div class="text-sm text-on-surface-dim">Your cache efficiency dropped ${cache.inflectionPoint.dropMultiple.toFixed(1)}x starting ${cache.inflectionPoint.date}. Before: ${Math.round(cache.inflectionPoint.beforeRatio * 100)}%. After: ${Math.round(cache.inflectionPoint.afterRatio * 100)}%.</div>
    </div>
  </div>` : ''}

  <!-- STATS ROW -->
  <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-px bg-outline/20 rounded-xl overflow-hidden border border-outline/20 my-8">
    <div class="bg-surface p-5">
      <div class="text-[10px] text-on-surface-dim uppercase tracking-widest mb-2">Total Cost</div>
      <div class="text-2xl font-black font-mono">$${Math.round(cost.total.cost)}</div>
      <div class="text-xs text-on-surface-dim font-mono">$${avgPerDay.toFixed(2)} avg/day</div>
    </div>
    <div class="bg-surface p-5">
      <div class="text-[10px] text-on-surface-dim uppercase tracking-widest mb-2">Peak Day</div>
      <div class="text-2xl font-black font-mono">$${cost.peakDay.cost.toFixed(2)}</div>
      <div class="text-xs text-on-surface-dim font-mono">${cost.peakDay.date || 'n/a'}</div>
    </div>
    <div class="bg-surface p-5">
      <div class="text-[10px] text-on-surface-dim uppercase tracking-widest mb-2 has-tip">Cache Health &#9432;<span class="tip">Trend-weighted cache read ratio. Recent 7 days count 2x. A+ = >95%, A = >90%, B = >60%.</span></div>
      <div class="text-2xl font-black font-mono">${cache.grade}</div>
      <div class="text-xs text-on-surface-dim font-mono">${cacheRatioDisplay}</div>
    </div>
    <div class="bg-surface p-5">
      <div class="text-[10px] text-on-surface-dim uppercase tracking-widest mb-2">Models</div>
      <div class="text-2xl font-black font-mono">${models.models.length}</div>
      <div class="text-xs text-on-surface-dim font-mono">${models.models[0]?.model.split('/').pop() || 'n/a'}</div>
    </div>
    <div class="bg-surface p-5">
      <div class="text-[10px] text-on-surface-dim uppercase tracking-widest mb-2">Sessions</div>
      <div class="text-2xl font-black font-mono">${sessions.count}</div>
      <div class="text-xs text-on-surface-dim font-mono">${sessions.durationStats.avg.toFixed(0)}m avg</div>
    </div>
    <div class="bg-surface p-5">
      <div class="text-[10px] text-on-surface-dim uppercase tracking-widest mb-2">Tool Calls</div>
      <div class="text-2xl font-black font-mono">${fmt(tools.total)}</div>
      <div class="text-xs text-on-surface-dim font-mono">${tools.uniqueTools} unique</div>
    </div>
  </div>

  <!-- COST TREND -->
  <div class="bg-surface rounded-xl border border-outline/20 p-6 mb-6">
    <div class="flex items-center justify-between mb-4">
      <div>
        <h2 class="text-lg font-bold">Cost Trend</h2>
        <p class="text-sm text-on-surface-dim">${activeDays} days &middot; $${Math.round(cost.total.cost)}</p>
      </div>
      <div class="flex gap-1">
        <button class="filter-btn" onclick="filterCost(7)">7D</button>
        <button class="filter-btn" onclick="filterCost(30)">30D</button>
        <button class="filter-btn" onclick="filterCost(90)">90D</button>
        <button class="filter-btn active" onclick="filterCost(0)">ALL</button>
      </div>
    </div>
    <div class="chart-box"><canvas id="costChart"></canvas></div>
  </div>

  <!-- MODEL DISTRIBUTION -->
  <div class="bg-surface rounded-xl border border-outline/20 p-6 mb-6">
    <h2 class="text-lg font-bold mb-4">Model Distribution</h2>

    <!-- Stacked bar -->
    <div class="w-full h-5 rounded-full overflow-hidden flex mb-4">
      ${models.models.map((m, i) => {
        const pct = cost.total.tokens > 0 ? (m.tokens / cost.total.tokens) * 100 : 0;
        return pct > 0 ? `<div style="width:${pct}%;background:${chartColors[i % chartColors.length]}" title="${esc(m.model)} ${pct.toFixed(1)}%"></div>` : '';
      }).join('')}
    </div>

    <!-- Legend -->
    <div class="grid grid-cols-2 md:grid-cols-3 gap-3 mb-5">
      ${models.models.map((m, i) => `
      <div class="flex items-center gap-2">
        <div class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${chartColors[i % chartColors.length]}"></div>
        <span class="text-sm">${esc(m.model.split('/').pop())}</span>
        <span class="font-mono text-xs text-primary ml-auto">$${m.cost.toFixed(2)}</span>
        <span class="font-mono text-xs text-on-surface-dim">${m.costPct.toFixed(1)}%</span>
      </div>`).join('')}
    </div>

    ${models.savings ? `
    <div class="pt-4 border-t border-outline/20">
      <span class="font-mono text-sm">${Math.round(models.models[0]?.costPct || 0)}% ${models.models[0]?.model.split('/').pop() || ''}</span>
      <span class="text-sm text-on-surface-dim"> &middot; </span>
      <span class="font-mono text-sm text-success">~$${models.savings.saving.toFixed(2)} potential savings</span>
    </div>` : ''}
  </div>

  <!-- CACHE HIT RATE -->
  <div class="bg-surface rounded-xl border border-outline/20 p-6 mb-6">
    <h2 class="text-lg font-bold mb-1">Cache Hit Rate</h2>
    <p class="text-sm text-on-surface-dim mb-4">Overall: ${(cache.overallRatio * 100).toFixed(1)}% &middot; Grade: ${cache.grade}</p>
    <div class="chart-box"><canvas id="cacheChart"></canvas></div>
  </div>

  <!-- RECOMMENDATIONS -->
  <div class="bg-surface rounded-xl border border-outline/20 p-6 mb-6">
    <h2 class="text-lg font-bold mb-4">Recommendations</h2>
    ${recommendations.length === 0 ? '<p class="text-sm text-on-surface-dim">No recommendations — usage looks healthy!</p>' :
      recommendations.map(r => `
    <div class="border-l-2 ${r.priority === 'high' ? 'border-error' : r.priority === 'medium' ? 'border-warning' : 'border-success'} pl-5 py-4 mb-3 bg-surface-high/30 rounded-r-lg">
      <div class="flex items-start justify-between gap-4">
        <div class="font-semibold text-sm">${esc(r.title)}</div>
        <span class="shrink-0 font-mono text-[11px] px-2.5 py-0.5 rounded-full ${
          r.priority === 'high' ? 'bg-error/15 text-error' :
          r.priority === 'medium' ? 'bg-warning/15 text-warning' :
          'bg-success/15 text-success'
        }">${esc(r.saving)}</span>
      </div>
      <p class="text-xs text-on-surface-dim mt-1 leading-relaxed">${esc(r.description)}</p>
    </div>`).join('')}
  </div>

  <!-- PROJECTS TABLE -->
  <div class="bg-surface rounded-xl border border-outline/20 p-6 mb-6">
    <h2 class="text-lg font-bold mb-4">Projects</h2>
    <table class="w-full text-sm">
      <thead>
        <tr class="text-[10px] text-on-surface-dim uppercase tracking-widest">
          <th class="text-left pb-3 font-medium">Project</th>
          <th class="text-right pb-3 font-medium font-mono">Cost</th>
          <th class="text-right pb-3 font-medium font-mono">Tokens</th>
          <th class="text-right pb-3 font-medium font-mono">Steps</th>
        </tr>
      </thead>
      <tbody>
        ${Object.values(cost.byProject).sort((a, b) => b.cost - a.cost).map(p => `
        <tr class="border-t border-outline/10 hover:bg-surface-high/20">
          <td class="py-3">
            <div class="font-semibold">${esc(shortName(p.worktree || p.name))}</div>
            <div class="text-xs text-on-surface-dim font-mono">${esc(p.worktree)}</div>
          </td>
          <td class="text-right font-mono py-3">$${p.cost.toFixed(2)}</td>
          <td class="text-right font-mono py-3">${fmt(p.tokens)}</td>
          <td class="text-right font-mono py-3">${p.steps}</td>
        </tr>`).join('')}
      </tbody>
    </table>
  </div>

  <!-- DETECTED ANOMALIES -->
  ${anomalies && anomalies.length > 0 ? `
  <div class="bg-surface rounded-xl border border-outline/20 p-6 mb-6">
    <div class="flex items-center justify-between mb-4">
      <h2 class="text-lg font-bold">Detected Anomalies</h2>
      <span class="text-warning text-lg">&#9888;</span>
    </div>
    <table class="w-full text-sm">
      <thead>
        <tr class="text-[10px] text-on-surface-dim uppercase tracking-widest">
          <th class="text-left pb-3 font-medium font-mono">Date</th>
          <th class="text-right pb-3 font-medium font-mono">Cost</th>
          <th class="text-right pb-3 font-medium font-mono">Deviation</th>
          <th class="text-right pb-3 font-medium font-mono">Cache Ratio</th>
          <th class="text-right pb-3 font-medium">Severity</th>
        </tr>
      </thead>
      <tbody>
        ${anomalies.map(a => `
        <tr class="border-t border-outline/10">
          <td class="py-3 font-mono">${a.date}</td>
          <td class="text-right font-mono py-3">$${a.cost.toFixed(2)}</td>
          <td class="text-right font-mono py-3 ${a.deviation > 0 ? 'text-error' : 'text-success'}">
            ${a.deviation > 0 ? '+' : ''}$${a.deviation.toFixed(2)}
          </td>
          <td class="text-right font-mono py-3">${a.cacheRatio !== null ? (a.cacheRatio * 100).toFixed(0) + '%' : '—'}</td>
          <td class="text-right py-3">
            <span class="font-mono text-[11px] px-2 py-0.5 rounded-full ${
              a.severity === 'critical' ? 'bg-error/15 text-error' :
              a.severity === 'warning' ? 'bg-warning/15 text-warning' :
              'bg-primary/15 text-primary'
            }">${a.severity}</span>
          </td>
        </tr>`).join('')}
      </tbody>
    </table>
  </div>` : ''}

  <!-- AGENTS.MD ANALYSIS -->
  ${agentsMd && agentsMd.files.length > 0 ? `
  <div class="bg-surface rounded-xl border border-outline/20 p-6 mb-6">
    <div class="flex items-center justify-between mb-4">
      <h2 class="text-lg font-bold">AGENTS.md Analysis</h2>
      <span class="font-mono text-xs text-on-surface-dim">${agentsMd.totalLines} lines &middot; ~${fmt(agentsMd.totalTokens)} tokens &middot; ${fmtBytes(agentsMd.totalSize)}</span>
    </div>

    <div class="bg-surface-high/30 rounded-lg px-4 py-3 mb-4 flex items-center justify-between">
      <span class="text-sm text-on-surface-dim">Per-message cost impact</span>
      <span class="font-mono text-xs">
        <span class="text-success">$${agentsMd.perMessageCost.cached.toFixed(4)} cached</span>
        &middot; <span class="text-warning">$${agentsMd.perMessageCost.uncached.toFixed(4)} uncached</span>
        &middot; $${agentsMd.perMessageCost.dailyAt200Msgs.toFixed(2)}/day at 200 msgs
      </span>
    </div>

    ${agentsMd.files.map(f => f.sections.length > 0 ? `
    <table class="w-full text-sm mb-3">
      <thead>
        <tr class="text-[10px] text-on-surface-dim uppercase tracking-widest">
          <th class="text-left pb-2 font-medium">Section</th>
          <th class="text-right pb-2 font-medium font-mono">Lines</th>
          <th class="text-right pb-2 font-medium font-mono">Tokens</th>
        </tr>
      </thead>
      <tbody>
        ${f.sections.map(s => `
        <tr class="border-t border-outline/10">
          <td class="py-2">${esc(s.title)}</td>
          <td class="text-right font-mono py-2">${s.lines}</td>
          <td class="text-right font-mono py-2">${s.tokens}</td>
        </tr>`).join('')}
      </tbody>
    </table>` : '').join('')}
  </div>` : ''}

  <!-- SESSIONS TABLE -->
  <div class="bg-surface rounded-xl border border-outline/20 p-6 mb-6">
    <h2 class="text-lg font-bold mb-4">Sessions (Top 20 by Cost)</h2>
    <div class="overflow-x-auto">
    <table class="w-full text-sm">
      <thead>
        <tr class="text-[10px] text-on-surface-dim uppercase tracking-widest">
          <th class="text-left pb-3 font-medium">Title</th>
          <th class="text-right pb-3 font-medium font-mono">Cost</th>
          <th class="text-right pb-3 font-medium font-mono">Tokens</th>
          <th class="text-right pb-3 font-medium font-mono">Msgs</th>
          <th class="text-right pb-3 font-medium font-mono">Duration</th>
          <th class="text-right pb-3 font-medium font-mono">Cache</th>
        </tr>
      </thead>
      <tbody>
        ${sessions.sessions.slice(0, 20).map(s => `
        <tr class="border-t border-outline/10 hover:bg-surface-high/20">
          <td class="py-3 max-w-[300px] truncate">${esc(s.title)}</td>
          <td class="text-right font-mono py-3">$${s.cost.toFixed(2)}</td>
          <td class="text-right font-mono py-3">${fmt(s.tokens)}</td>
          <td class="text-right font-mono py-3">${s.messageCount}</td>
          <td class="text-right font-mono py-3">${s.duration > 0 ? s.duration.toFixed(0) + 'm' : '—'}</td>
          <td class="text-right font-mono py-3">${(s.cacheRatio * 100).toFixed(0)}%</td>
        </tr>`).join('')}
      </tbody>
    </table>
    </div>
  </div>

  <!-- TOOLS + HEATMAP -->
  <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
    <div class="bg-surface rounded-xl border border-outline/20 p-6">
      <h2 class="text-lg font-bold mb-4">Top Tools</h2>
      <div class="chart-box"><canvas id="toolChart"></canvas></div>
    </div>
    <div class="bg-surface rounded-xl border border-outline/20 p-6">
      <h2 class="text-lg font-bold mb-4">Activity Heatmap</h2>
      <div id="heatmap" class="grid gap-[2px]" style="grid-template-columns: 36px repeat(24, 1fr); font-size: 9px;"></div>
    </div>
  </div>

  <!-- CACHE SAVINGS SUMMARY -->
  <div class="grid grid-cols-1 md:grid-cols-2 gap-px bg-outline/20 rounded-xl overflow-hidden border border-outline/20 mb-8">
    <div class="bg-surface p-6">
      <div class="text-[10px] text-on-surface-dim uppercase tracking-widest mb-2">Saved by Cache</div>
      <div class="text-3xl font-black font-mono text-success">~$${Math.round(cost.cacheSavings.savedByCache)}</div>
      <div class="text-xs text-on-surface-dim">vs standard input pricing</div>
    </div>
    <div class="bg-surface p-6">
      <div class="text-[10px] text-on-surface-dim uppercase tracking-widest mb-2">Wasted on Writes</div>
      <div class="text-3xl font-black font-mono text-secondary">~$${Math.round(cost.cacheSavings.wastedOnMisses)}</div>
      <div class="text-xs text-on-surface-dim">from cache write overhead</div>
    </div>
  </div>

  <!-- FOOTER -->
  <div class="text-center py-6 text-xs text-on-surface-dim font-mono">
    OC Hubber &middot; ${analysis.pricingSource || 'OpenRouter API'} &middot; Generated ${new Date().toISOString().slice(0, 10)}
  </div>

</div>

<script>
const chartColors = ['#c0c1ff','#3fb950','#ffb690','#f85149','#d4bbff','#d29922','#58a6ff','#39d353','#ff7b72','#79c0ff'];
Chart.defaults.color = '#908fa0';
Chart.defaults.borderColor = '#464554';
Chart.defaults.font.family = "'Inter', system-ui, sans-serif";

// Cost Trend — line chart with area fill
const allDays = ${JSON.stringify(days)};
const allCosts = ${JSON.stringify(days.map(d => +cost.daily[d].toFixed(4)))};
let costChart;

function buildCostChart(labels, data) {
  if (costChart) costChart.destroy();
  costChart = new Chart(document.getElementById('costChart'), {
    type: 'line',
    data: {
      labels,
      datasets: [{
        data,
        borderColor: '#c0c1ff',
        backgroundColor: 'rgba(192,193,255,0.08)',
        fill: true,
        tension: 0.35,
        pointRadius: 3,
        pointBackgroundColor: '#c0c1ff',
        pointBorderColor: '#121315',
        pointBorderWidth: 2,
        pointHoverRadius: 6,
        borderWidth: 2,
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: ctx => '$' + ctx.parsed.y.toFixed(2) } } },
      scales: {
        y: { beginAtZero: true, ticks: { callback: v => '$' + v.toFixed(0) }, grid: { color: 'rgba(70,69,84,0.15)' } },
        x: { ticks: { maxTicksLimit: 12, callback: function(v,i) { return this.getLabelForValue(v).slice(5); } }, grid: { display: false } }
      },
      interaction: { intersect: false, mode: 'index' },
    }
  });
}
buildCostChart(allDays, allCosts);

function filterCost(n) {
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  event.target.classList.add('active');
  if (n === 0) { buildCostChart(allDays, allCosts); return; }
  const cutoff = allDays.length > n ? allDays.length - n : 0;
  buildCostChart(allDays.slice(cutoff), allCosts.slice(cutoff));
}

// Cache chart
new Chart(document.getElementById('cacheChart'), {
  type: 'line',
  data: {
    labels: ${JSON.stringify(cache.dailyRatios.map(d => d.date))},
    datasets: [{
      data: ${JSON.stringify(cache.dailyRatios.map(d => +(d.ratio * 100).toFixed(1)))},
      borderColor: '#3fb950',
      backgroundColor: 'rgba(63,185,80,0.08)',
      fill: true, tension: 0.3, pointRadius: 2, borderWidth: 2,
    }]
  },
  options: {
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: { callbacks: { label: ctx => ctx.parsed.y + '%' } } },
    scales: {
      y: { min: 0, max: 100, ticks: { callback: v => v + '%' }, grid: { color: 'rgba(70,69,84,0.15)' } },
      x: { ticks: { maxTicksLimit: 12, callback: function(v,i) { return this.getLabelForValue(v).slice(5); } }, grid: { display: false } }
    }
  }
});

// Tool chart
const topTools = ${JSON.stringify(tools.tools.slice(0, 12))};
new Chart(document.getElementById('toolChart'), {
  type: 'bar',
  data: {
    labels: topTools.map(t => t.name),
    datasets: [{
      data: topTools.map(t => t.count),
      backgroundColor: 'rgba(192,193,255,0.25)',
      borderColor: '#c0c1ff',
      borderWidth: 1,
      borderRadius: 3,
    }]
  },
  options: {
    responsive: true, maintainAspectRatio: false, indexAxis: 'y',
    plugins: { legend: { display: false } },
    scales: { x: { beginAtZero: true, grid: { color: 'rgba(70,69,84,0.15)' } }, y: { grid: { display: false }, ticks: { font: { family: "'JetBrains Mono'", size: 10 } } } }
  }
});

// Heatmap
const heatmapData = ${JSON.stringify(trends.heatmap)};
const dayNames = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const heatEl = document.getElementById('heatmap');
heatEl.innerHTML = '<div></div>' + Array.from({length:24}, (_,i) => '<div style="text-align:center;color:#908fa0;font-size:8px">' + i + '</div>').join('');
const maxVal = Math.max(...heatmapData.flat(), 1);
for (let day = 0; day < 7; day++) {
  heatEl.innerHTML += '<div style="display:flex;align-items:center;color:#908fa0;font-size:10px;font-family:JetBrains Mono,monospace">' + dayNames[day] + '</div>';
  for (let hour = 0; hour < 24; hour++) {
    const val = heatmapData[day][hour];
    const intensity = val / maxVal;
    const bg = intensity === 0 ? '#1b1c1d' : 'rgba(192,193,255,' + (0.1 + intensity * 0.7).toFixed(2) + ')';
    heatEl.innerHTML += '<div style="aspect-ratio:1;border-radius:3px;display:flex;align-items:center;justify-content:center;background:' + bg + ';color:' + (intensity > 0.3 ? '#e3e2e3' : '#908fa0') + ';font-size:8px" title="' + dayNames[day] + ' ' + hour + ':00 — ' + val + ' msgs">' + (val || '') + '</div>';
  }
}
</script>
</body>
</html>`;
}

const chartColors = ['#c0c1ff','#3fb950','#ffb690','#f85149','#d4bbff','#d29922','#58a6ff','#39d353','#ff7b72','#79c0ff'];

function fmt(n) {
  if (n == null) return '0';
  if (n >= 1_000_000_000) return (n / 1_000_000_000).toFixed(1) + 'B';
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'K';
  return String(n);
}

function fmtBytes(b) {
  if (b >= 1_000_000) return (b / 1_000_000).toFixed(1) + ' MB';
  if (b >= 1_000) return (b / 1_000).toFixed(1) + ' KB';
  return b + ' B';
}

function esc(s) {
  if (!s) return '';
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function shortName(path) {
  if (!path) return '(unknown)';
  const parts = path.replace(/\\/g, '/').split('/').filter(Boolean);
  return parts.length >= 2 ? parts.slice(-2).join(' ') : parts[parts.length - 1] || path;
}
