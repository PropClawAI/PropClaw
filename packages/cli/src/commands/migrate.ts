import { getDb, closeDb } from '@propclaw/enterprise-pack/data/db.js';

export async function runMigrate(): Promise<void> {
  console.log('🗄  Running PropClaw database migrations...\n');
  try {
    getDb(); // triggers migration runner
    closeDb();
    console.log('✅ Migrations complete.');
  } catch (err) {
    console.error(`❌ Migration failed: ${String(err)}`);
    process.exit(1);
  }
}
