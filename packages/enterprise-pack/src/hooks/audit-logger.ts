import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { configLoader, ConfigLoader } from '../config/loader.js';
import { auditLogDao } from '../data/dao/audit-log.js';
import type { AuditActionType } from '../data/dao/audit-log.js';
import { logger } from '../utils/logger.js';

export interface AuditEvent {
  userId?: string;
  actionType: AuditActionType;
  skill?: string;
  inputJson: string;
  outputSummary?: string;
  tokensUsed?: number;
  costUsd?: number;
  hitlRequired?: boolean;
  traceId?: string;
}

function truncate(s: string, maxLen = 500): string {
  return s.length > maxLen ? s.slice(0, maxLen) + '...' : s;
}

export class AuditLogger {
  private logPath!: string;
  private writeToDb!: boolean;

  init(): void {
    const config = configLoader.load();
    this.logPath = ConfigLoader.resolvePath(config.security.auditLogPath);
    this.writeToDb = config.security.auditLogToDb;
    mkdirSync(dirname(this.logPath), { recursive: true });
    logger.info('AuditLogger initialized', { logPath: this.logPath, writeToDb: this.writeToDb });
  }

  log(event: AuditEvent): void {
    const entry = {
      timestamp: new Date().toISOString(),
      ...event,
    };

    // 1. Append to JSONL file (always)
    try {
      appendFileSync(this.logPath, JSON.stringify(entry) + '\n', 'utf-8');
    } catch (err) {
      logger.error('Failed to write audit log', { error: String(err) });
    }

    // 2. Optionally write to DB
    if (this.writeToDb) {
      try {
        auditLogDao.insert({
          user_id: event.userId,
          action_type: event.actionType,
          skill: event.skill,
          input_json: truncate(event.inputJson),
          output_summary: event.outputSummary ? truncate(event.outputSummary) : undefined,
          tokens_used: event.tokensUsed,
          cost_usd: event.costUsd,
          hitl_required: event.hitlRequired ?? false,
        });
      } catch (err) {
        logger.error('Failed to write audit log to DB', { error: String(err) });
      }
    }
  }
}

export const auditLogger = new AuditLogger();

/**
 * Returns the OpenClaw plugin hook registrations for the audit logger.
 * Call this from the main plugin entry with `api.registerHook(...)`.
 */
export function getAuditHooks() {
  auditLogger.init();

  return {
    onToolCall: (ctx: {
      toolName?: string;
      args?: unknown;
      userId?: string;
      traceId?: string;
    }) => {
      if (!ctx.toolName?.startsWith('propclaw-')) return;
      auditLogger.log({
        actionType: 'tool_call',
        skill: ctx.toolName,
        userId: ctx.userId,
        inputJson: JSON.stringify(ctx.args ?? {}),
        traceId: ctx.traceId,
      });
    },

    onResponseGenerated: (ctx: {
      toolName?: string;
      outputText?: string;
      userId?: string;
      traceId?: string;
      tokensUsed?: number;
      costUsd?: number;
    }) => {
      if (!ctx.toolName?.startsWith('propclaw-')) return;
      auditLogger.log({
        actionType: 'response_generated',
        skill: ctx.toolName,
        userId: ctx.userId,
        inputJson: '{}',
        outputSummary: ctx.outputText ? truncate(ctx.outputText, 300) : undefined,
        tokensUsed: ctx.tokensUsed,
        costUsd: ctx.costUsd,
        traceId: ctx.traceId,
      });
    },
  };
}
