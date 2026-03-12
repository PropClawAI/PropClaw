# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

PropClaw is a real estate investment intelligence platform delivered as an **OpenClaw plugin** (`@propclaw/enterprise-pack`). It runs inside the OpenClaw runtime and is not a standalone service.

Key design docs:
- `PropClaw Enterprise Skill Pack - PRD.md` — product requirements, skill catalog
- `PropClaw 实现方案v1.0.md` — implementation plan (Chinese), architecture details
- `propclaw_erd_part1.png`, `propclaw_erd_part2.png` — database ERD

## Development Commands

```bash
# From repo root
pnpm install               # install all workspace dependencies
pnpm build                 # build all packages (tsc)
pnpm test                  # run all unit tests (jest)
pnpm test:integration      # run integration tests only
pnpm lint                  # eslint all TypeScript
pnpm type-check            # tsc --noEmit across all packages

# Single package
pnpm -F @propclaw/enterprise-pack build
pnpm -F @propclaw/cli build

# CLI (after build)
node packages/cli/dist/index.js init      # initialize dirs + config + DB
node packages/cli/dist/index.js doctor    # validate config and report issues
node packages/cli/dist/index.js migrate   # run pending DB migrations

# Run a single test file
pnpm test -- --testPathPattern=config
pnpm test -- --testPathPattern=dao
```

## Monorepo Structure

```
packages/
  enterprise-pack/          # @propclaw/enterprise-pack — the OpenClaw plugin
    plugin.json             # PluginManifest (id, skills[], configSchema)
    src/
      index.ts              # Plugin entry: registerPlugin(api) registers all commands/hooks/services
      config/               # zod schema (schema.ts) + ConfigLoader (loader.ts)
      data/                 # SQLite: db.ts + migrations/001_initial.sql + dao/ (8 DAOs)
      security/             # rbac.ts, encryption.ts (AES-256-GCM), pii-detector.ts
      memory/               # index-service.ts, search-service.ts (OpenClaw memory tool wrappers)
      integrations/         # base.ts (BaseConnector), costar.ts (full), others stub
      commands/             # 13 skill execution backends (deal-search, underwrite, portfolio-status full)
      hooks/                # audit-logger.ts (full), pii-filter.ts, hitl-gate.ts (stubs)
      services/             # deal-monitor.ts, covenant-watcher.ts (background service stubs)
      python/               # dcf_model.py — Python DCF computation for /underwrite
      utils/                # logger.ts, errors.ts, rate-limiter.ts, retry.ts
    skills/                 # 13 SKILL.md files (LLM instructions + command-dispatch)
    assets/config/          # propclaw.example.json
  cli/                      # @propclaw/cli — propclaw init/doctor/migrate/index-docs
tests/
  unit/                     # config.test.ts, pii-detector.test.ts, encryption.test.ts, dao.test.ts
```

## Architecture

**OpenClaw plugin model:**
- `plugin.json` — PluginManifest declaring skill names and config schema
- `src/index.ts` exports `registerPlugin(api: PluginAPI)` — called by the OpenClaw runtime
- Each skill = a `SKILL.md` file (LLM instructions) + a TypeScript command handler
- SKILL.md uses `command-dispatch: true` + `command-tool: propclaw-<skill>` to invoke the handler
- Handlers are registered via `api.registerCommand()` in `index.ts`
- Middleware hooks via `api.registerHook(name, handler)`
- Background services via `api.registerService({id, start, stop})`
- SDK import: `openclaw/plugin-sdk/core` (peer dependency: `openclaw`)

**Config:** Lives in `~/.openclaw/openclaw.json` under `plugins.entries.propclaw.config`. Loaded by `ConfigLoader` which resolves `env:VAR_NAME` references. Validated with zod in `config/schema.ts`.

**Data:** SQLite at `~/.openclaw/propclaw/propclaw.db`. 8 tables + `_migrations`. Migration runner in `db.ts` reads `migrations/*.sql` files ordered by prefix. All DAOs in `data/dao/`.

**Security:** RBAC enforced per-command (`security/rbac.ts`). LP PII encrypted with AES-256-GCM (`security/encryption.ts`). PII scrubbing regex (`security/pii-detector.ts`). Audit log appended to JSONL + optionally `audit_log` table.

## Implementation Status

**Phase 1 (implemented):** `deal-search`, `underwrite`, `portfolio-status` commands; `audit-logger` hook; CoStar HTTP connector; SQLite data layer; config system; CLI init/doctor.

**Phase 2 (stubbed, TODO):** `covenant-check`, `lp-draft`, `lp-query`; `pii-filter`, `hitl-gate` hooks; `covenant-watcher` service; Yardi integration; SMTP.

**Phase 3 (stubbed, TODO):** `deal-fetch`, `deal-score`, `comps-pull`, `market-pulse`, `alert-subscribe`, `doc-search`, `doc-extract`; `deal-monitor` service; LoopNet Playwright; FRED integration; memory indexing.

## Key Patterns

**Adding a new skill:**
1. Create `skills/<skill-name>/SKILL.md` with YAML frontmatter (`command-dispatch: true`, `command-tool: propclaw-<skill>`)
2. Create `src/commands/<skill-name>.ts` with handler + export `<skillName>Command`
3. Import and register in `src/index.ts`
4. Add to `plugin.json` `skills[]` array

**Error handling:** Use typed errors from `src/utils/errors.ts` (`SkillError`, `ConnectorError`, `ValidationError`, `PermissionError`, `HitlRequiredError`).

**Config access:** Always use `configLoader.load()` singleton (never read config file directly).

**DB access:** Always use `getDb()` from `data/db.ts` (manages singleton + WAL setup).

## Testing

Tests use `better-sqlite3` in-memory DB via `resetDbForTest(db)`. No mocking of the DB layer — tests run against real SQLite migrations. External APIs (CoStar, FRED) are not called in unit tests.

Node 22+ required. Package manager: pnpm 10+.
