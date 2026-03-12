import { getDb } from '../db.js';

export type AuditActionType = 'tool_call' | 'response_generated' | 'service_event';

export interface AuditLogEntry {
  event_id?: number;
  timestamp?: string;
  user_id?: string;
  action_type: AuditActionType;
  skill?: string;
  input_json: string;
  output_summary?: string;
  tokens_used?: number;
  cost_usd?: number;
  hitl_required?: boolean;
}

export class AuditLogDao {
  insert(entry: Omit<AuditLogEntry, 'event_id' | 'timestamp'>): number {
    const result = getDb()
      .prepare(`
        INSERT INTO audit_log (user_id, action_type, skill, input_json, output_summary,
          tokens_used, cost_usd, hitl_required)
        VALUES (@user_id, @action_type, @skill, @input_json, @output_summary,
          @tokens_used, @cost_usd, @hitl_required)
      `)
      .run({
        user_id: entry.user_id ?? null,
        action_type: entry.action_type,
        skill: entry.skill ?? null,
        input_json: entry.input_json,
        output_summary: entry.output_summary ?? null,
        tokens_used: entry.tokens_used ?? null,
        cost_usd: entry.cost_usd ?? null,
        hitl_required: entry.hitl_required ? 1 : 0,
      });
    return result.lastInsertRowid as number;
  }

  findRecent(limit = 100): AuditLogEntry[] {
    return getDb()
      .prepare('SELECT * FROM audit_log ORDER BY timestamp DESC LIMIT ?')
      .all(limit) as AuditLogEntry[];
  }

  findBySkill(skill: string, limit = 50): AuditLogEntry[] {
    return getDb()
      .prepare('SELECT * FROM audit_log WHERE skill = ? ORDER BY timestamp DESC LIMIT ?')
      .all(skill, limit) as AuditLogEntry[];
  }

  findByUser(userId: string, limit = 50): AuditLogEntry[] {
    return getDb()
      .prepare('SELECT * FROM audit_log WHERE user_id = ? ORDER BY timestamp DESC LIMIT ?')
      .all(userId, limit) as AuditLogEntry[];
  }
}

export const auditLogDao = new AuditLogDao();
