import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { getDb, closeDb, configureDb } from '@propclaw/enterprise-pack/data/db.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const EXAMPLE_CONFIG = join(__dirname, '..', '..', '..', 'enterprise-pack', 'assets', 'config', 'propclaw.example.json');

const PROPCLAW_DIR = join(homedir(), '.openclaw', 'propclaw');
const LOGS_DIR = join(homedir(), '.openclaw', 'logs');
const OPENCLAW_CONFIG = join(homedir(), '.openclaw', 'openclaw.json');

export async function runInit(): Promise<void> {
  console.log('🏗  Initializing PropClaw...\n');

  // 1. Create directories
  const dirs = [
    PROPCLAW_DIR,
    join(PROPCLAW_DIR, 'underwriting'),
    join(PROPCLAW_DIR, 'drafts'),
    LOGS_DIR,
  ];
  for (const dir of dirs) {
    mkdirSync(dir, { recursive: true });
    console.log(`  ✅ ${dir}`);
  }

  // 2. Write example config into openclaw.json under plugins.entries.propclaw.config
  if (!existsSync(OPENCLAW_CONFIG)) {
    let exampleConfig: unknown = {};
    if (existsSync(EXAMPLE_CONFIG)) {
      exampleConfig = JSON.parse(readFileSync(EXAMPLE_CONFIG, 'utf-8')) as unknown;
    }
    const openclawJson = {
      plugins: {
        entries: {
          propclaw: {
            enabled: true,
            config: exampleConfig,
          },
        },
      },
    };
    writeFileSync(OPENCLAW_CONFIG, JSON.stringify(openclawJson, null, 2));
    console.log(`\n  📝 Created ${OPENCLAW_CONFIG} with example PropClaw config`);
    console.log('  ⚠️  Edit this file to add your API keys and settings.');
  } else {
    console.log(`\n  ⏭  ${OPENCLAW_CONFIG} already exists — skipping (edit manually to add PropClaw config)`);
  }

  // 3. Initialize database + run migrations
  console.log('\n  🗄  Initializing SQLite database...');
  try {
    process.env['PROPCLAW_DB_OVERRIDE'] = join(PROPCLAW_DIR, 'propclaw.db');
    configureDb({ migrationsDir: join(__dirname, '..', '..', '..', 'enterprise-pack', 'src', 'data', 'migrations') });
    getDb(); // triggers migration runner
    closeDb();
    console.log(`  ✅ Database initialized at ${join(PROPCLAW_DIR, 'propclaw.db')}`);
  } catch (err) {
    console.error(`  ❌ Database initialization failed: ${String(err)}`);
    process.exit(1);
  }

  console.log('\n✅ PropClaw initialized successfully!\n');
  console.log('Next steps:');
  console.log(`  1. Edit ${OPENCLAW_CONFIG} to add your COSTAR_API_KEY and other settings`);
  console.log('  2. Run: propclaw doctor   (verify configuration)');
  console.log('  3. Install plugin in OpenClaw: openclaw plugins install @propclaw/enterprise-pack');
}
