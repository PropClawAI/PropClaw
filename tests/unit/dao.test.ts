import Database from 'better-sqlite3';
import { resetDbForTest, closeDb } from '../../packages/enterprise-pack/src/data/db';
import { dealsDao } from '../../packages/enterprise-pack/src/data/dao/deals';
import { fundsDao } from '../../packages/enterprise-pack/src/data/dao/funds';
import { propertiesDao } from '../../packages/enterprise-pack/src/data/dao/properties';
import { auditLogDao } from '../../packages/enterprise-pack/src/data/dao/audit-log';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

function createTestDb(): Database.Database {
  const db = new Database(':memory:');
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  const sql = readFileSync(
    join(__dirname, '../../packages/enterprise-pack/src/data/migrations/001_initial.sql'),
    'utf-8',
  );
  db.exec(sql);
  return db;
}

describe('DealsDao', () => {
  let db: Database.Database;

  beforeEach(() => {
    db = createTestDb();
    resetDbForTest(db);
  });

  afterEach(() => {
    closeDb();
  });

  it('upserts a new deal', () => {
    const id = dealsDao.createId();
    dealsDao.upsert({
      deal_id: id,
      source: 'costar',
      address: '123 Main St',
      city: 'Austin',
      state: 'TX',
      asset_class: 'multifamily',
      price: 5_000_000,
      noi: 250_000,
      cap_rate: 0.05,
      raw_json: '{}',
      fetched_at: new Date().toISOString(),
    });
    const deal = dealsDao.findById(id);
    expect(deal).toBeDefined();
    expect(deal?.city).toBe('Austin');
    expect(deal?.cap_rate).toBe(0.05);
  });

  it('upserts (updates) existing deal', () => {
    const id = dealsDao.createId();
    dealsDao.upsert({
      deal_id: id, source: 'costar', raw_json: '{}', fetched_at: new Date().toISOString(),
      price: 4_000_000,
    });
    dealsDao.upsert({
      deal_id: id, source: 'costar', raw_json: '{}', fetched_at: new Date().toISOString(),
      price: 5_000_000,
    });
    const deal = dealsDao.findById(id);
    expect(deal?.price).toBe(5_000_000);
  });

  it('searches deals by state and asset class', () => {
    dealsDao.upsert({
      deal_id: 'deal_1', source: 'costar', state: 'TX', asset_class: 'office',
      raw_json: '{}', fetched_at: new Date().toISOString(),
    });
    dealsDao.upsert({
      deal_id: 'deal_2', source: 'loopnet', state: 'CA', asset_class: 'retail',
      raw_json: '{}', fetched_at: new Date().toISOString(),
    });
    const results = dealsDao.search({ state: 'TX', asset_class: 'office' });
    expect(results).toHaveLength(1);
    expect(results[0]?.deal_id).toBe('deal_1');
  });
});

describe('FundsDao + PropertiesDao', () => {
  let db: Database.Database;

  beforeEach(() => {
    db = createTestDb();
    resetDbForTest(db);
  });

  afterEach(() => { closeDb(); });

  it('creates a fund and retrieves it', () => {
    const id = fundsDao.create('Test Fund I', 2024, 'USD');
    const fund = fundsDao.findById(id);
    expect(fund?.name).toBe('Test Fund I');
    expect(fund?.vintage_year).toBe(2024);
  });

  it('creates properties and returns portfolio summary', () => {
    const fundId = fundsDao.create('Fund A', 2023);
    propertiesDao.upsert({
      property_id: 'prop_1', fund_id: fundId,
      address: '1 Main', city: 'Austin', state: 'TX', asset_class: 'multifamily',
      occupancy: 0.95, noi_ttm: 500_000, dscr_current: 1.4, ltv_current: 0.60,
      rag_status: 'green',
    });
    propertiesDao.upsert({
      property_id: 'prop_2', fund_id: fundId,
      address: '2 Oak', city: 'Austin', state: 'TX', asset_class: 'office',
      occupancy: 0.80, noi_ttm: 300_000, dscr_current: 0.9, ltv_current: 0.80,
      rag_status: 'red',
    });

    const summary = propertiesDao.getPortfolioSummary(fundId);
    expect(summary.count).toBe(2);
    expect(summary.totalNoi).toBe(800_000);
    expect(summary.ragCounts.green).toBe(1);
    expect(summary.ragCounts.red).toBe(1);
  });
});

describe('AuditLogDao', () => {
  let db: Database.Database;

  beforeEach(() => {
    db = createTestDb();
    resetDbForTest(db);
  });

  afterEach(() => { closeDb(); });

  it('inserts and retrieves audit entries', () => {
    auditLogDao.insert({
      user_id: 'user_123',
      action_type: 'tool_call',
      skill: 'deal-search',
      input_json: '{"location":"Austin"}',
      output_summary: '5 deals found',
      tokens_used: 150,
    });

    const entries = auditLogDao.findBySkill('deal-search');
    expect(entries).toHaveLength(1);
    expect(entries[0]?.user_id).toBe('user_123');
    expect(entries[0]?.output_summary).toBe('5 deals found');
  });
});
