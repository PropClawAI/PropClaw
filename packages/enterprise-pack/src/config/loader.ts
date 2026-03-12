import { readFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { ZodError } from 'zod';
import { PropClawConfigSchema, type PropClawConfig } from './schema.js';
import { PropClawError } from '../utils/errors.js';

const OPENCLAW_CONFIG_PATH = join(homedir(), '.openclaw', 'openclaw.json');

/**
 * Recursively resolves "env:VAR_NAME" strings to the corresponding
 * environment variable value.
 */
function resolveEnvRefs(value: unknown): unknown {
  if (typeof value === 'string' && value.startsWith('env:')) {
    const varName = value.slice(4);
    const resolved = process.env[varName];
    if (resolved === undefined) {
      throw new PropClawError(
        'CONFIG_MISSING',
        `Environment variable '${varName}' is not set (referenced as '${value}')`,
      );
    }
    return resolved;
  }
  if (Array.isArray(value)) return value.map(resolveEnvRefs);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, resolveEnvRefs(v)]),
    );
  }
  return value;
}

export class ConfigLoader {
  private config: PropClawConfig | null = null;

  /**
   * Loads and validates the PropClaw config from openclaw.json.
   * Accepts an optional raw config object (e.g., passed by the OpenClaw plugin host)
   * instead of reading from disk.
   */
  load(raw?: unknown): PropClawConfig {
    if (this.config) return this.config;

    let rawConfig: unknown = raw ?? this.readFromDisk();
    rawConfig = resolveEnvRefs(rawConfig);

    try {
      this.config = PropClawConfigSchema.parse(rawConfig);
      return this.config;
    } catch (err) {
      const zodErr = err as ZodError;
      const issues = zodErr.issues?.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
      throw new PropClawError(
        'CONFIG_INVALID',
        `PropClaw config validation failed: ${issues ?? String(err)}`,
        err,
      );
    }
  }

  private readFromDisk(): unknown {
    if (!existsSync(OPENCLAW_CONFIG_PATH)) return {};
    try {
      const text = readFileSync(OPENCLAW_CONFIG_PATH, 'utf-8');
      const full = JSON.parse(text) as Record<string, unknown>;
      // Extract the propclaw-specific section
      const plugins = full.plugins as Record<string, unknown> | undefined;
      const entries = plugins?.entries as Record<string, unknown> | undefined;
      const propclaw = entries?.propclaw as Record<string, unknown> | undefined;
      return propclaw?.config ?? {};
    } catch (err) {
      throw new PropClawError('CONFIG_INVALID', `Failed to read openclaw.json: ${String(err)}`, err);
    }
  }

  /** Returns the resolved absolute path for a path that may start with ~ */
  static resolvePath(p: string): string {
    if (p.startsWith('~/')) return join(homedir(), p.slice(2));
    return p;
  }

  /** Resets the cached config (useful for testing) */
  reset(): void {
    this.config = null;
  }
}

// Singleton loader
export const configLoader = new ConfigLoader();
