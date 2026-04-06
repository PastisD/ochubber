import Database from 'better-sqlite3';
import { existsSync } from 'fs';
import { join } from 'path';
import { homedir, platform } from 'os';

/**
 * Find OpenCode database path.
 * Priority: --db flag > standard locations
 */
export function findDatabase(customPath) {
  if (customPath) {
    if (!existsSync(customPath)) throw new Error(`DB not found: ${customPath}`);
    return customPath;
  }

  const candidates = [];
  const home = homedir();

  // Platform-specific data dirs
  if (platform() === 'win32') {
    candidates.push(join(home, '.local', 'share', 'opencode', 'opencode.db'));
    candidates.push(join(process.env.LOCALAPPDATA || '', 'opencode', 'opencode.db'));
    candidates.push(join(process.env.APPDATA || '', 'opencode', 'opencode.db'));
  } else if (platform() === 'darwin') {
    candidates.push(join(home, 'Library', 'Application Support', 'opencode', 'opencode.db'));
    candidates.push(join(home, '.local', 'share', 'opencode', 'opencode.db'));
  } else {
    candidates.push(join(process.env.XDG_DATA_HOME || join(home, '.local', 'share'), 'opencode', 'opencode.db'));
  }

  // Generic fallbacks
  candidates.push(join(home, '.opencode', 'opencode.db'));

  for (const p of candidates) {
    if (existsSync(p)) return p;
  }

  throw new Error(
    'OpenCode database not found. Tried:\n' +
    candidates.map(c => `  ${c}`).join('\n') +
    '\n\nUse --db /path/to/opencode.db to specify location.'
  );
}

/**
 * Open database in readonly mode
 */
export function openDatabase(dbPath) {
  return new Database(dbPath, { readonly: true, fileMustExist: true });
}

/**
 * Extract all raw data needed for analysis
 */
export function extractData(db) {
  // Projects
  const projects = db.prepare(`
    SELECT id, name, worktree, time_created, time_updated
    FROM project
  `).all();

  // Sessions (exclude sub-sessions by default, include them in subagent analysis)
  const sessions = db.prepare(`
    SELECT id, project_id, parent_id, title, directory,
           summary_additions, summary_deletions, summary_files,
           time_created, time_updated, time_compacting, time_archived
    FROM session
    ORDER BY time_created ASC
  `).all();

  // Messages with parsed data
  // Model lives in $.model.modelID for user messages, $.modelID for assistant messages
  const messages = db.prepare(`
    SELECT m.id, m.session_id, m.time_created, m.time_updated,
           json_extract(m.data, '$.role') as role,
           COALESCE(
             json_extract(m.data, '$.model.providerID'),
             json_extract(m.data, '$.providerID')
           ) as provider,
           COALESCE(
             json_extract(m.data, '$.model.modelID'),
             json_extract(m.data, '$.modelID')
           ) as model,
           json_extract(m.data, '$.agent') as agent
    FROM message m
    ORDER BY m.time_created ASC
  `).all();

  // Step-finish parts (token usage)
  const steps = db.prepare(`
    SELECT p.id, p.message_id, p.session_id, p.time_created,
           json_extract(p.data, '$.reason') as reason,
           json_extract(p.data, '$.cost') as cost,
           json_extract(p.data, '$.tokens.total') as tokens_total,
           json_extract(p.data, '$.tokens.input') as tokens_input,
           json_extract(p.data, '$.tokens.output') as tokens_output,
           json_extract(p.data, '$.tokens.reasoning') as tokens_reasoning,
           json_extract(p.data, '$.tokens.cache.read') as cache_read,
           json_extract(p.data, '$.tokens.cache.write') as cache_write
    FROM part p
    WHERE json_extract(p.data, '$.type') = 'step-finish'
    ORDER BY p.time_created ASC
  `).all();

  // Tool parts
  const tools = db.prepare(`
    SELECT p.id, p.message_id, p.session_id, p.time_created,
           json_extract(p.data, '$.tool') as tool_name,
           json_extract(p.data, '$.state.status') as status
    FROM part p
    WHERE json_extract(p.data, '$.type') = 'tool'
    ORDER BY p.time_created ASC
  `).all();

  // Compaction parts
  const compactions = db.prepare(`
    SELECT p.session_id, p.time_created
    FROM part p
    WHERE json_extract(p.data, '$.type') = 'compaction'
  `).all();

  return { projects, sessions, messages, steps, tools, compactions };
}
