-- PropClaw initial schema
-- Migration: 001_initial

CREATE TABLE IF NOT EXISTS _migrations (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  name     TEXT    NOT NULL UNIQUE,
  applied_at TEXT  NOT NULL DEFAULT (datetime('now'))
);

-- 1. deals
CREATE TABLE IF NOT EXISTS deals (
  deal_id       TEXT PRIMARY KEY,
  source        TEXT NOT NULL CHECK(source IN ('costar', 'loopnet', 'internal')),
  address       TEXT,
  city          TEXT,
  state         TEXT,
  zip           TEXT,
  asset_class   TEXT,
  price         REAL,
  noi           REAL,
  cap_rate      REAL,
  raw_json      TEXT NOT NULL DEFAULT '{}',
  first_seen_at TEXT NOT NULL DEFAULT (datetime('now')),
  fetched_at    TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at    TEXT
);

CREATE INDEX IF NOT EXISTS idx_deals_state_asset ON deals(state, asset_class);
CREATE INDEX IF NOT EXISTS idx_deals_expires ON deals(expires_at);

-- 2. underwriting_models
CREATE TABLE IF NOT EXISTS underwriting_models (
  model_id         TEXT PRIMARY KEY,
  deal_id          TEXT NOT NULL REFERENCES deals(deal_id) ON DELETE CASCADE,
  assumptions_json TEXT NOT NULL DEFAULT '{}',
  outputs_json     TEXT NOT NULL DEFAULT '{}',
  xlsx_path        TEXT,
  memo_path        TEXT,
  created_by       TEXT,
  created_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_uw_deal ON underwriting_models(deal_id);

-- 3. funds
CREATE TABLE IF NOT EXISTS funds (
  fund_id       TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  vintage_year  INTEGER,
  currency      TEXT NOT NULL DEFAULT 'USD',
  metadata_json TEXT NOT NULL DEFAULT '{}'
);

-- 4. properties
CREATE TABLE IF NOT EXISTS properties (
  property_id   TEXT PRIMARY KEY,
  fund_id       TEXT REFERENCES funds(fund_id),
  address       TEXT,
  city          TEXT,
  state         TEXT,
  zip           TEXT,
  asset_class   TEXT,
  occupancy     REAL,
  noi_ttm       REAL,
  valuation     REAL,
  dscr_current  REAL,
  ltv_current   REAL,
  rag_status    TEXT NOT NULL DEFAULT 'green' CHECK(rag_status IN ('green', 'amber', 'red')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_props_fund ON properties(fund_id);
CREATE INDEX IF NOT EXISTS idx_props_rag ON properties(rag_status);

-- 5. limited_partners
CREATE TABLE IF NOT EXISTS limited_partners (
  lp_id                TEXT PRIMARY KEY,
  fund_id              TEXT REFERENCES funds(fund_id),
  name                 TEXT NOT NULL,
  pii_encrypted_json   TEXT NOT NULL DEFAULT '{}',
  access_scope_json    TEXT NOT NULL DEFAULT '{}',
  created_at           TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at           TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_lp_fund ON limited_partners(fund_id);

-- 6. documents
CREATE TABLE IF NOT EXISTS documents (
  document_id   TEXT PRIMARY KEY,
  type          TEXT NOT NULL,
  fund_id       TEXT REFERENCES funds(fund_id),
  property_id   TEXT REFERENCES properties(property_id),
  title         TEXT NOT NULL,
  source_url    TEXT,
  file_path     TEXT,
  hash_sha256   TEXT,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_docs_type ON documents(type);
CREATE INDEX IF NOT EXISTS idx_docs_fund ON documents(fund_id);
CREATE INDEX IF NOT EXISTS idx_docs_property ON documents(property_id);

-- 7. covenants
CREATE TABLE IF NOT EXISTS covenants (
  covenant_id          TEXT PRIMARY KEY,
  property_id          TEXT NOT NULL REFERENCES properties(property_id) ON DELETE CASCADE,
  loan_name            TEXT,
  lender               TEXT,
  loan_number          TEXT,
  metric               TEXT NOT NULL,
  operator             TEXT NOT NULL CHECK(operator IN ('>=', '<=', '>', '<', 'between')),
  threshold_value_json TEXT NOT NULL,
  current_value        REAL,
  as_of_date           TEXT,
  status               TEXT NOT NULL DEFAULT 'unknown' CHECK(status IN ('ok', 'violated', 'unknown'))
);

CREATE INDEX IF NOT EXISTS idx_cov_property ON covenants(property_id);
CREATE INDEX IF NOT EXISTS idx_cov_status ON covenants(status);

-- 8. audit_log
CREATE TABLE IF NOT EXISTS audit_log (
  event_id        INTEGER PRIMARY KEY AUTOINCREMENT,
  timestamp       TEXT NOT NULL DEFAULT (datetime('now')),
  user_id         TEXT,
  action_type     TEXT NOT NULL,
  skill           TEXT,
  input_json      TEXT NOT NULL DEFAULT '{}',
  output_summary  TEXT,
  tokens_used     INTEGER,
  cost_usd        REAL,
  hitl_required   INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON audit_log(timestamp);
CREATE INDEX IF NOT EXISTS idx_audit_skill ON audit_log(skill);
CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_log(user_id);
