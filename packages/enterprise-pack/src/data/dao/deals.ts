import { getDb } from '../db.js';
import { randomUUID } from 'node:crypto';

export interface Deal {
  deal_id: string;
  source: 'costar' | 'loopnet' | 'internal';
  address?: string;
  city?: string;
  state?: string;
  zip?: string;
  asset_class?: string;
  price?: number;
  noi?: number;
  cap_rate?: number;
  raw_json: string;
  first_seen_at: string;
  fetched_at: string;
  expires_at?: string;
}

export interface DealSummary {
  deal_id: string;
  source: string;
  address?: string;
  city?: string;
  state?: string;
  asset_class?: string;
  price?: number;
  noi?: number;
  cap_rate?: number;
  fetched_at: string;
}

export interface DealSearchCriteria {
  state?: string;
  city?: string;
  asset_class?: string;
  minPrice?: number;
  maxPrice?: number;
  minCapRate?: number;
  maxCapRate?: number;
  limit?: number;
}

export class DealsDao {
  upsert(deal: Omit<Deal, 'first_seen_at'>): string {
    const db = getDb();
    const existing = db
      .prepare('SELECT deal_id, first_seen_at FROM deals WHERE deal_id = ?')
      .get(deal.deal_id) as { deal_id: string; first_seen_at: string } | undefined;

    // Provide null defaults for all optional named parameters
    const row = {
      address: null, city: null, state: null, zip: null,
      asset_class: null, price: null, noi: null, cap_rate: null, expires_at: null,
      ...deal,
    };

    if (existing) {
      db.prepare(`
        UPDATE deals SET
          address = @address, city = @city, state = @state, zip = @zip,
          asset_class = @asset_class, price = @price, noi = @noi,
          cap_rate = @cap_rate, raw_json = @raw_json, source = @source,
          fetched_at = @fetched_at, expires_at = @expires_at
        WHERE deal_id = @deal_id
      `).run(row);
    } else {
      db.prepare(`
        INSERT INTO deals (deal_id, source, address, city, state, zip, asset_class,
          price, noi, cap_rate, raw_json, fetched_at, expires_at)
        VALUES (@deal_id, @source, @address, @city, @state, @zip, @asset_class,
          @price, @noi, @cap_rate, @raw_json, @fetched_at, @expires_at)
      `).run(row);
    }

    return deal.deal_id;
  }

  findById(dealId: string): Deal | undefined {
    return getDb()
      .prepare('SELECT * FROM deals WHERE deal_id = ?')
      .get(dealId) as Deal | undefined;
  }

  search(criteria: DealSearchCriteria): DealSummary[] {
    const db = getDb();
    const conditions: string[] = ['1=1'];
    const params: Record<string, unknown> = {};

    if (criteria.state) {
      conditions.push('state = @state');
      params.state = criteria.state;
    }
    if (criteria.city) {
      conditions.push('LOWER(city) LIKE @city');
      params.city = `%${criteria.city.toLowerCase()}%`;
    }
    if (criteria.asset_class) {
      conditions.push('asset_class = @asset_class');
      params.asset_class = criteria.asset_class;
    }
    if (criteria.minPrice != null) {
      conditions.push('price >= @minPrice');
      params.minPrice = criteria.minPrice;
    }
    if (criteria.maxPrice != null) {
      conditions.push('price <= @maxPrice');
      params.maxPrice = criteria.maxPrice;
    }
    if (criteria.minCapRate != null) {
      conditions.push('cap_rate >= @minCapRate');
      params.minCapRate = criteria.minCapRate;
    }
    if (criteria.maxCapRate != null) {
      conditions.push('cap_rate <= @maxCapRate');
      params.maxCapRate = criteria.maxCapRate;
    }

    // Only return non-expired deals
    conditions.push("(expires_at IS NULL OR expires_at > datetime('now'))");

    const limit = criteria.limit ?? 50;
    const sql = `
      SELECT deal_id, source, address, city, state, asset_class, price, noi, cap_rate, fetched_at
      FROM deals
      WHERE ${conditions.join(' AND ')}
      ORDER BY fetched_at DESC
      LIMIT ${limit}
    `;

    return db.prepare(sql).all(params) as DealSummary[];
  }

  createId(): string {
    return `deal_${randomUUID()}`;
  }
}

export const dealsDao = new DealsDao();
