import { getDb } from '../db.js';
import { randomUUID } from 'node:crypto';

export interface Property {
  property_id: string;
  fund_id?: string;
  address?: string;
  city?: string;
  state?: string;
  zip?: string;
  asset_class?: string;
  occupancy?: number;
  noi_ttm?: number;
  valuation?: number;
  dscr_current?: number;
  ltv_current?: number;
  rag_status: 'green' | 'amber' | 'red';
  updated_at: string;
}

export class PropertiesDao {
  upsert(property: Omit<Property, 'updated_at'>): string {
    const db = getDb();
    const exists = db
      .prepare('SELECT property_id FROM properties WHERE property_id = ?')
      .get(property.property_id);

    // Provide null defaults for all optional named parameters
    const row = {
      fund_id: null, address: null, city: null, state: null, zip: null,
      asset_class: null, occupancy: null, noi_ttm: null, valuation: null,
      dscr_current: null, ltv_current: null,
      ...property,
    };

    if (exists) {
      db.prepare(`
        UPDATE properties SET
          fund_id = @fund_id, address = @address, city = @city, state = @state,
          zip = @zip, asset_class = @asset_class, occupancy = @occupancy,
          noi_ttm = @noi_ttm, valuation = @valuation, dscr_current = @dscr_current,
          ltv_current = @ltv_current, rag_status = @rag_status, updated_at = datetime('now')
        WHERE property_id = @property_id
      `).run(row);
    } else {
      db.prepare(`
        INSERT INTO properties (property_id, fund_id, address, city, state, zip, asset_class,
          occupancy, noi_ttm, valuation, dscr_current, ltv_current, rag_status)
        VALUES (@property_id, @fund_id, @address, @city, @state, @zip, @asset_class,
          @occupancy, @noi_ttm, @valuation, @dscr_current, @ltv_current, @rag_status)
      `).run(row);
    }
    return property.property_id;
  }

  findByFund(fundId: string): Property[] {
    return getDb()
      .prepare('SELECT * FROM properties WHERE fund_id = ? ORDER BY address')
      .all(fundId) as Property[];
  }

  findById(propertyId: string): Property | undefined {
    return getDb()
      .prepare('SELECT * FROM properties WHERE property_id = ?')
      .get(propertyId) as Property | undefined;
  }

  getPortfolioSummary(fundId?: string): {
    count: number;
    totalNoi: number;
    avgOccupancy: number;
    avgDscr: number;
    ragCounts: { green: number; amber: number; red: number };
  } {
    const db = getDb();
    const whereClause = fundId ? 'WHERE fund_id = ?' : '';
    const params = fundId ? [fundId] : [];

    const row = db
      .prepare(`
        SELECT
          COUNT(*) as count,
          COALESCE(SUM(noi_ttm), 0) as totalNoi,
          COALESCE(AVG(occupancy), 0) as avgOccupancy,
          COALESCE(AVG(dscr_current), 0) as avgDscr
        FROM properties ${whereClause}
      `)
      .get(...params) as { count: number; totalNoi: number; avgOccupancy: number; avgDscr: number };

    const ragRows = db
      .prepare(
        `SELECT rag_status, COUNT(*) as cnt FROM properties ${whereClause} GROUP BY rag_status`,
      )
      .all(...params) as { rag_status: string; cnt: number }[];

    const ragCounts = { green: 0, amber: 0, red: 0 };
    for (const r of ragRows) {
      if (r.rag_status === 'green') ragCounts.green = r.cnt;
      else if (r.rag_status === 'amber') ragCounts.amber = r.cnt;
      else if (r.rag_status === 'red') ragCounts.red = r.cnt;
    }

    return { ...row, ragCounts };
  }

  createId(): string {
    return `prop_${randomUUID()}`;
  }
}

export const propertiesDao = new PropertiesDao();
