import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { execSync } from 'node:child_process';
import { configLoader, ConfigLoader } from '@propclaw/enterprise-pack/config/loader.js';
import type { PropClawConfig } from '@propclaw/enterprise-pack/config/schema.js';

type CheckStatus = 'ok' | 'warn' | 'error';

interface CheckResult {
  label: string;
  status: CheckStatus;
  message: string;
}

function runCheck(label: string, fn: () => CheckStatus | void): CheckResult {
  try {
    const status = fn() ?? 'ok';
    return { label, status, message: status === 'ok' ? 'OK' : 'See warning above' };
  } catch (err) {
    return { label, status: 'error', message: String(err) };
  }
}

export async function runDoctor(): Promise<void> {
  console.log('🩺 PropClaw Doctor\n');

  const results: CheckResult[] = [];
  let config: PropClawConfig | null = null;

  // 1. Config load
  results.push(
    runCheck('Config: load openclaw.json', () => {
      config = configLoader.load();
    }),
  );

  // 2. DB file exists
  results.push(
    runCheck('Database: file exists', () => {
      if (!config) return 'error';
      const dbPath = ConfigLoader.resolvePath(config.dbPath);
      if (!existsSync(dbPath)) return 'warn';
      return 'ok';
    }),
  );

  // 3. Audit log directory
  results.push(
    runCheck('Audit: log directory exists', () => {
      const logsDir = join(homedir(), '.openclaw', 'logs');
      return existsSync(logsDir) ? 'ok' : 'warn';
    }),
  );

  // 4. CoStar API key
  results.push(
    runCheck('Integration: CoStar API key', () => {
      return config?.integrations.costar ? 'ok' : 'warn';
    }),
  );

  // 5. PII encryption key
  results.push(
    runCheck('Security: PII encryption key', () => {
      return config?.security.piiEncryptionKey ? 'ok' : 'warn';
    }),
  );

  // 6. Python availability
  results.push(
    runCheck('Runtime: python3 available', () => {
      try {
        execSync('python3 --version', { stdio: 'ignore' });
        return 'ok';
      } catch {
        return 'warn';
      }
    }),
  );

  // Print results
  const icons: Record<CheckStatus, string> = { ok: '✅', warn: '⚠️ ', error: '❌' };
  let hasError = false;
  for (const r of results) {
    const icon = icons[r.status];
    const suffix = r.status !== 'ok' ? ` — ${r.message}` : '';
    console.log(`  ${icon} ${r.label}${suffix}`);
    if (r.status === 'error') hasError = true;
  }

  const ok = results.filter((r) => r.status === 'ok').length;
  const warn = results.filter((r) => r.status === 'warn').length;
  const err = results.filter((r) => r.status === 'error').length;

  console.log(`\n  ${ok} passed, ${warn} warnings, ${err} errors`);

  if (hasError) {
    console.log('\n❌ PropClaw has configuration errors. Run `propclaw init` or fix the issues above.');
    process.exitCode = 1;
  } else if (warn > 0) {
    console.log('\n⚠️  PropClaw is partially configured. Some features may not work.');
  } else {
    console.log('\n✅ PropClaw is fully configured and ready to use!');
  }
}
