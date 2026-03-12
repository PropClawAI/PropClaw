/**
 * PropClaw Enterprise Skill Pack — OpenClaw Plugin Entry Point
 *
 * This file registers all PropClaw commands, hooks, and background services
 * with the OpenClaw plugin runtime via `openclaw/plugin-sdk/core`.
 */

// Command handlers
import { dealSearchCommand } from './commands/deal-search.js';
import { dealFetchCommand } from './commands/deal-fetch.js';
import { dealScoreCommand } from './commands/deal-score.js';
import { underwriteCommand } from './commands/underwrite.js';
import { compsPullCommand } from './commands/comps-pull.js';
import { portfolioStatusCommand } from './commands/portfolio-status.js';
import { covenantCheckCommand } from './commands/covenant-check.js';
import { lpDraftCommand } from './commands/lp-draft.js';
import { lpQueryCommand } from './commands/lp-query.js';
import { marketPulseCommand } from './commands/market-pulse.js';
import { alertSubscribeCommand } from './commands/alert-subscribe.js';
import { docSearchCommand } from './commands/doc-search.js';
import { docExtractCommand } from './commands/doc-extract.js';

// Hooks
import { getAuditHooks } from './hooks/audit-logger.js';
import { getPiiFilterHooks } from './hooks/pii-filter.js';
import { getHitlGateHooks } from './hooks/hitl-gate.js';

// Background services
import { dealMonitorService } from './services/deal-monitor.js';
import { covenantWatcherService } from './services/covenant-watcher.js';

import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { configureDb } from './data/db.js';
import { configLoader } from './config/loader.js';
import { logger } from './utils/logger.js';

// Configure migrations directory from this file's ESM location (safe to use import.meta.url here)
configureDb({ migrationsDir: join(dirname(fileURLToPath(import.meta.url)), 'data', 'migrations') });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyFn = (...args: any[]) => unknown;

export interface PluginAPI {
  registerCommand(cmd: {
    name: string;
    description: string;
    acceptsArgs?: boolean;
    handler: (ctx: { args?: string }) => Promise<{ text: string }>;
  }): void;
  registerHook(name: string, handler: AnyFn, meta?: unknown): void;
  registerService(service: { id: string; start: () => Promise<void>; stop: () => Promise<void> }): void;
}

const ALL_COMMANDS = [
  dealSearchCommand,
  dealFetchCommand,
  dealScoreCommand,
  underwriteCommand,
  compsPullCommand,
  portfolioStatusCommand,
  covenantCheckCommand,
  lpDraftCommand,
  lpQueryCommand,
  marketPulseCommand,
  alertSubscribeCommand,
  docSearchCommand,
  docExtractCommand,
];

export default function registerPlugin(api: PluginAPI): void {
  try {
    // Initialize config (validates and caches)
    configLoader.load();
    logger.info('PropClaw plugin loading', { commands: ALL_COMMANDS.length });
  } catch (err) {
    logger.error('PropClaw config load failed — plugin will register commands but may not function correctly', {
      error: String(err),
    });
  }

  // Register all 13 skill command backends
  for (const cmd of ALL_COMMANDS) {
    api.registerCommand(cmd);
  }
  logger.info(`Registered ${ALL_COMMANDS.length} PropClaw commands`);

  // Register middleware hooks
  const auditHooks = getAuditHooks();
  api.registerHook('onToolCall', auditHooks.onToolCall);
  api.registerHook('onResponseGenerated', auditHooks.onResponseGenerated);

  const piiHooks = getPiiFilterHooks();
  api.registerHook('onResponseGenerated', piiHooks.onResponseGenerated);

  const hitlHooks = getHitlGateHooks();
  api.registerHook('onToolCall', hitlHooks.onToolCall);

  // Register background services (only if enabled in config)
  try {
    const config = configLoader.load();
    if (config.dealMonitor.enabled) {
      api.registerService(dealMonitorService);
      logger.info('Registered DealMonitor service');
    }
    // CovenantWatcher is always registered (runs daily check)
    api.registerService(covenantWatcherService);
    logger.info('Registered CovenantWatcher service');
  } catch {
    // Config load failure already logged above
  }

  logger.info('PropClaw plugin loaded successfully');
}

// Re-export public types and utilities for external use
export type { PropClawConfig } from './config/schema.js';
export { configLoader } from './config/loader.js';
export { getDb } from './data/db.js';
export { dealsDao } from './data/dao/deals.js';
export { propertiesDao } from './data/dao/properties.js';
export { fundsDao } from './data/dao/funds.js';
export { auditLogger } from './hooks/audit-logger.js';
