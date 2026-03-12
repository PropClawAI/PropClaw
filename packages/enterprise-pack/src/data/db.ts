import Database from 'better-sqlite3';
import { readFileSync, readdirSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ConfigLoader } from '../config/loader.js';
import { PropClawError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

let _migrationsDir: string | null = null;

/**
 * Must be called before getDb() to set the migrations directory.
 * Called from src/index.ts (plugin entry) using import.meta.url.
 * Not needed in tests that use resetDbForTest().
 */
export function configureDb(opts: { migrationsDir: string }): void {
  _migrationsDir = opts.migrationsDir;
}

let _db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (_db) return _db;

  const config = new ConfigLoader().load();
  const dbPath = ConfigLoader.resolvePath(config.dbPath);

  // Ensure the directory exists
  mkdirSync(dirname(dbPath), { recursive: true });

  try {
    _db = new Database(dbPath);
  } catch (err) {
    throw new PropClawError('DB_ERROR', `Failed to open database at ${dbPath}`, err);
  }

  // Performance and safety pragmas
  _db.pragma('journal_mode = WAL');
  _db.pragma('foreign_keys = ON');
  _db.pragma('synchronous = NORMAL');
  _db.pragma('cache_size = -64000'); // 64MB cache

  runMigrations(_db);
  logger.info('Database initialized', { dbPath });
  return _db;
}

function runMigrations(db: Database.Database): void {
  // Create migrations tracking table
  db.exec(`
    CREATE TABLE IF NOT EXISTS _migrations (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      name       TEXT    NOT NULL UNIQUE,
      applied_at TEXT    NOT NULL DEFAULT (datetime('now'))
    )
  `);

  const applied = new Set(
    (db.prepare('SELECT name FROM _migrations').all() as { name: string }[]).map((r) => r.name),
  );

  if (!_migrationsDir) {
    throw new PropClawError('DB_ERROR', 'configureDb() must be called before getDb(). Use configureDb({ migrationsDir }) in your plugin entry point.');
  }

  const files = readdirSync(_migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = readFileSync(join(_migrationsDir, file), 'utf-8');
    const applyMigration = db.transaction(() => {
      db.exec(sql);
      db.prepare('INSERT INTO _migrations (name) VALUES (?)').run(file);
    });
    applyMigration();
    logger.info(`Applied migration: ${file}`);
  }
}

/** Close the database (mainly for tests). */
export function closeDb(): void {
  _db?.close();
  _db = null;
}

/** Reset singleton (for testing with a different DB path). */
export function resetDbForTest(db: Database.Database): void {
  _db = db;
}
