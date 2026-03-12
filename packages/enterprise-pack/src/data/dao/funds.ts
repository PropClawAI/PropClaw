import { getDb } from '../db.js';
import { randomUUID } from 'node:crypto';

export interface Fund {
  fund_id: string;
  name: string;
  vintage_year?: number;
  currency: string;
  metadata_json: string;
}

export class FundsDao {
  create(name: string, vintageYear?: number, currency = 'USD', metadata: Record<string, unknown> = {}): string {
    const fundId = `fund_${randomUUID()}`;
    getDb()
      .prepare(`
        INSERT INTO funds (fund_id, name, vintage_year, currency, metadata_json)
        VALUES (@fund_id, @name, @vintage_year, @currency, @metadata_json)
      `)
      .run({
        fund_id: fundId,
        name,
        vintage_year: vintageYear ?? null,
        currency,
        metadata_json: JSON.stringify(metadata),
      });
    return fundId;
  }

  findById(fundId: string): Fund | undefined {
    return getDb()
      .prepare('SELECT * FROM funds WHERE fund_id = ?')
      .get(fundId) as Fund | undefined;
  }

  list(): Fund[] {
    return getDb().prepare('SELECT * FROM funds ORDER BY name').all() as Fund[];
  }

  update(fundId: string, updates: Partial<Pick<Fund, 'name' | 'vintage_year' | 'currency'>>): void {
    const sets: string[] = [];
    const params: Record<string, unknown> = { fund_id: fundId };
    for (const [k, v] of Object.entries(updates)) {
      sets.push(`${k} = @${k}`);
      params[k] = v;
    }
    if (sets.length === 0) return;
    getDb().prepare(`UPDATE funds SET ${sets.join(', ')} WHERE fund_id = @fund_id`).run(params);
  }
}

export const fundsDao = new FundsDao();
