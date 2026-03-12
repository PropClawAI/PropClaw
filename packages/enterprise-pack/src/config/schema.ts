import { z } from 'zod';

// --- Shared primitives ---

/** Accepts either a plain string or an "env:VAR_NAME" reference */
const secretRef = z.string().min(1);

const rateLimit = z.number().int().positive().default(100);

// --- Integration configs ---

export const CoStarConfigSchema = z.object({
  apiKey: secretRef,
  baseUrl: z.string().url().default('https://api.costar.com/v2'),
  rateLimit,
  cacheHours: z.number().positive().default(24),
});

export const LoopNetConfigSchema = z.object({
  enabled: z.boolean().default(false),
  headless: z.boolean().default(true),
});

export const YardiConfigSchema = z.object({
  clientId: secretRef,
  clientSecret: secretRef,
  baseUrl: z.string().url(),
  syncIntervalHours: z.number().positive().default(6),
});

export const FredConfigSchema = z.object({
  apiKey: secretRef.optional(),
  baseUrl: z.string().url().default('https://api.stlouisfed.org/fred'),
  cacheHours: z.number().positive().default(12),
});

export const SmtpConfigSchema = z.object({
  host: z.string(),
  port: z.number().int().default(587),
  user: secretRef,
  password: secretRef,
});

export const IntegrationsConfigSchema = z.object({
  costar: CoStarConfigSchema.optional(),
  loopnet: LoopNetConfigSchema.optional(),
  yardi: YardiConfigSchema.optional(),
  fred: FredConfigSchema.optional(),
  smtp: SmtpConfigSchema.optional(),
});

// --- RBAC ---

const rolePermissions = z.object({
  skills: z.array(z.string()),
});

export const RbacConfigSchema = z.object({
  roles: z
    .record(z.string(), rolePermissions)
    .default({
      analyst: { skills: ['deal-search', 'deal-fetch', 'deal-score', 'underwrite', 'comps-pull'] },
      'fund-admin': {
        skills: ['portfolio-status', 'covenant-check', 'lp-draft', 'lp-query', 'market-pulse'],
      },
      compliance: { skills: ['covenant-check', 'doc-search', 'doc-extract', 'audit-log'] },
    }),
});

// --- Security ---

const hitlRule = z.object({
  skill: z.string(),
  condition: z.string().optional(),
  approvers: z.array(z.string()).default([]),
  channel: z.string().default('slack'),
});

export const SecurityConfigSchema = z.object({
  piiEncryptionKey: secretRef.optional(),
  auditLogPath: z.string().default('~/.openclaw/logs/propclaw-audit.jsonl'),
  auditLogToDb: z.boolean().default(true),
  hitlRules: z.array(hitlRule).default([
    { skill: 'lp-draft', condition: 'send:true' },
    { skill: 'underwrite', condition: 'dscr<1.1 || ltv>0.75' },
  ]),
});

// --- Underwriting thresholds ---

export const UnderwritingConfigSchema = z.object({
  riskThresholds: z.object({
    dscr: z.number().positive().default(1.1),
    ltv: z.number().positive().max(1).default(0.75),
  }).default({ dscr: 1.1, ltv: 0.75 }),
  defaultHoldYears: z.number().int().positive().default(5),
  defaultExitCapRate: z.number().positive().default(0.055),
  pythonBin: z.string().default('python3'),
  outputDir: z.string().default('~/.openclaw/propclaw/underwriting'),
});

// --- Deal monitor ---

export const DealMonitorConfigSchema = z.object({
  enabled: z.boolean().default(false),
  pollIntervalHours: z.number().positive().default(4),
  criteria: z
    .array(
      z.object({
        location: z.string(),
        assetClass: z.string(),
        maxPrice: z.number().positive().optional(),
        minCapRate: z.number().optional(),
      }),
    )
    .default([]),
  minScore: z.number().min(0).max(100).default(70),
});

// --- Top-level PropClaw config (lives under plugins.entries.propclaw.config) ---

export const PropClawConfigSchema = z.object({
  dbPath: z.string().default('~/.openclaw/propclaw/propclaw.db'),
  integrations: IntegrationsConfigSchema.default({}),
  rbac: RbacConfigSchema.default({}),
  security: SecurityConfigSchema.default({}),
  underwriting: UnderwritingConfigSchema.default({}),
  dealMonitor: DealMonitorConfigSchema.default({}),
});

export type PropClawConfig = z.infer<typeof PropClawConfigSchema>;
export type CoStarConfig = z.infer<typeof CoStarConfigSchema>;
export type UnderwritingConfig = z.infer<typeof UnderwritingConfigSchema>;
export type SecurityConfig = z.infer<typeof SecurityConfigSchema>;
