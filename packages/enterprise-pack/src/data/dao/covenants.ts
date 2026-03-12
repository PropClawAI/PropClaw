import { getDb } from '../db.js';
import { randomUUID } from 'node:crypto';

export type CovenantMetric = 'dscr' | 'ltv' | 'occupancy' | 'noi' | 'other';
export type CovenantOperator = '>=' | '<=' | '>' | '<' | 'between';
export type CovenantStatus = 'ok' | 'violated' | 'unknown';

export interface Covenant {
  covenant_id: string;
  property_id: string;
  loan_name?: string;
  lender?: string;
  loan_number?: string;
  metric: CovenantMetric;
  operator: CovenantOperator;
  threshold_value_json: string;
  current_value?: number;
  as_of_date?: string;
  status: CovenantStatus;
}

export class CovenantsDao {
  create(covenant: Omit<Covenant, 'covenant_id' | 'status'>): string {
    const covenantId = `cov_${randomUUID()}`;
    getDb()
      .prepare(`
        INSERT INTO covenants (covenant_id, property_id, loan_name, lender, loan_number,
          metric, operator, threshold_value_json)
        VALUES (@covenant_id, @property_id, @loan_name, @lender, @loan_number,
          @metric, @operator, @threshold_value_json)
      `)
      .run({
        covenant_id: covenantId,
        property_id: covenant.property_id,
        loan_name: covenant.loan_name ?? null,
        lender: covenant.lender ?? null,
        loan_number: covenant.loan_number ?? null,
        metric: covenant.metric,
        operator: covenant.operator,
        threshold_value_json: covenant.threshold_value_json,
      });
    return covenantId;
  }

  updateStatus(covenantId: string, currentValue: number, status: CovenantStatus, asOfDate: string): void {
    getDb()
      .prepare(`
        UPDATE covenants SET current_value = ?, status = ?, as_of_date = ? WHERE covenant_id = ?
      `)
      .run(currentValue, status, asOfDate, covenantId);
  }

  findByProperty(propertyId: string): Covenant[] {
    return getDb()
      .prepare('SELECT * FROM covenants WHERE property_id = ?')
      .all(propertyId) as Covenant[];
  }

  findViolated(): Covenant[] {
    return getDb()
      .prepare("SELECT * FROM covenants WHERE status = 'violated'")
      .all() as Covenant[];
  }

  findAll(): Covenant[] {
    return getDb().prepare('SELECT * FROM covenants').all() as Covenant[];
  }
}

export const covenantsDao = new CovenantsDao();
