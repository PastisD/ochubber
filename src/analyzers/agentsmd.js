import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

/**
 * AGENTS.md analysis.
 * Finds and analyzes AGENTS.md files from project worktree paths.
 * Equivalent of cchubber's CLAUDE.md analysis.
 */
export function analyzeAgentsMd(data) {
  const { projects } = data;
  const files = [];
  let totalLines = 0;
  let totalTokens = 0;
  let totalSize = 0;

  for (const p of projects) {
    if (!p.worktree) continue;

    const agentsPath = join(p.worktree, 'AGENTS.md');
    if (!existsSync(agentsPath)) continue;

    try {
      const content = readFileSync(agentsPath, 'utf-8');
      const lines = content.split('\n').length;
      const size = Buffer.byteLength(content, 'utf-8');
      // Rough token estimate: ~4 chars per token for English
      const tokens = Math.round(content.length / 4);

      // Extract sections (## headings)
      const sections = [];
      const headingRegex = /^(#{1,3})\s+(.+)$/gm;
      let match;
      while ((match = headingRegex.exec(content)) !== null) {
        sections.push({
          level: match[1].length,
          title: match[2].trim(),
        });
      }

      // Count section sizes (lines between headings)
      const sectionSizes = [];
      const lineArray = content.split('\n');
      let currentSection = null;
      let currentStart = 0;

      for (let i = 0; i < lineArray.length; i++) {
        if (/^#{1,3}\s+/.test(lineArray[i])) {
          if (currentSection) {
            const sectionLines = i - currentStart;
            const sectionContent = lineArray.slice(currentStart, i).join('\n');
            sectionSizes.push({
              title: currentSection,
              lines: sectionLines,
              tokens: Math.round(sectionContent.length / 4),
            });
          }
          currentSection = lineArray[i].replace(/^#{1,3}\s+/, '').trim();
          currentStart = i;
        }
      }
      // Last section
      if (currentSection) {
        const sectionLines = lineArray.length - currentStart;
        const sectionContent = lineArray.slice(currentStart).join('\n');
        sectionSizes.push({
          title: currentSection,
          lines: sectionLines,
          tokens: Math.round(sectionContent.length / 4),
        });
      }

      files.push({
        path: agentsPath,
        project: p.name || p.worktree,
        lines,
        tokens,
        size,
        sections: sectionSizes,
      });

      totalLines += lines;
      totalTokens += tokens;
      totalSize += size;
    } catch {}
  }

  // Per-message cost impact estimate
  // AGENTS.md gets read on every message. At 200 msgs/day:
  // cached cost = tokens * cache_read_price_per_token
  const cachedCostPerMsg = totalTokens * (0.30 / 1_000_000); // ~$0.30/1M for cache read (Sonnet-class)
  const uncachedCostPerMsg = totalTokens * (3.00 / 1_000_000); // ~$3/1M for full input
  const dailyCostAt200Msgs = cachedCostPerMsg * 200;

  return {
    files,
    totalLines,
    totalTokens,
    totalSize,
    perMessageCost: {
      cached: cachedCostPerMsg,
      uncached: uncachedCostPerMsg,
      dailyAt200Msgs: dailyCostAt200Msgs,
    },
  };
}
