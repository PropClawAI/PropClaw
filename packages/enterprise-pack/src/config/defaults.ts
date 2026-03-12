import { homedir } from 'node:os';
import { join } from 'node:path';

export const PROPCLAW_DIR = join(homedir(), '.openclaw', 'propclaw');
export const DEFAULT_DB_PATH = join(PROPCLAW_DIR, 'propclaw.db');
export const DEFAULT_AUDIT_LOG_PATH = join(homedir(), '.openclaw', 'logs', 'propclaw-audit.jsonl');
export const DEFAULT_UNDERWRITING_OUTPUT_DIR = join(PROPCLAW_DIR, 'underwriting');
export const DEFAULT_DRAFTS_DIR = join(PROPCLAW_DIR, 'drafts');
