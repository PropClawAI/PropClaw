import { getDb } from '../db.js';
import { randomUUID } from 'node:crypto';

export interface LimitedPartner {
  lp_id: string;
  fund_id?: string;
  name: string;
  pii_encrypted_json: string;
  access_scope_json: string;
  created_at: string;
  updated_at: string;
}

export interface LpAccessScope {
  /** User IDs that can access this LP's PII */
  allowedUsers?: string[];
  /** Role names that can access this LP's PII */
  allowedRoles?: string[];
}

export class LimitedPartnersDao {
  create(fundId: string | undefined, name: string, encryptedPii: string, accessScope: LpAccessScope): string {
    const lpId = `lp_${randomUUID()}`;
    getDb()
      .prepare(`
        INSERT INTO limited_partners (lp_id, fund_id, name, pii_encrypted_json, access_scope_json)
        VALUES (@lp_id, @fund_id, @name, @pii_encrypted_json, @access_scope_json)
      `)
      .run({
        lp_id: lpId,
        fund_id: fundId ?? null,
        name,
        pii_encrypted_json: encryptedPii,
        access_scope_json: JSON.stringify(accessScope),
      });
    return lpId;
  }

  findById(lpId: string): LimitedPartner | undefined {
    return getDb()
      .prepare('SELECT * FROM limited_partners WHERE lp_id = ?')
      .get(lpId) as LimitedPartner | undefined;
  }

  findByFund(fundId: string): LimitedPartner[] {
    return getDb()
      .prepare('SELECT * FROM limited_partners WHERE fund_id = ? ORDER BY name')
      .all(fundId) as LimitedPartner[];
  }

  updatePii(lpId: string, encryptedPii: string): void {
    getDb()
      .prepare("UPDATE limited_partners SET pii_encrypted_json = ?, updated_at = datetime('now') WHERE lp_id = ?")
      .run(encryptedPii, lpId);
  }
}

export const limitedPartnersDao = new LimitedPartnersDao();
