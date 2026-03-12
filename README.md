# PropClaw

Real estate investment intelligence delivered as an **OpenClaw plugin**. PropClaw gives fund managers and analysts an AI-powered research assistant inside OpenClaw that can source deals, run underwriting models, monitor portfolios, and draft LP communications.

## Skills

| Skill | Status | Description |
|---|---|---|
| `deal-search` | ✅ Full | Search CoStar for deals by location, asset class, price range |
| `underwrite` | ✅ Full | Run DCF model — IRR, equity multiple, DSCR, LTV, sensitivity analysis |
| `portfolio-status` | ✅ Full | Portfolio health summary with RAG status, NOI, occupancy aggregates |
| `deal-fetch` | 🔧 Stub | Fetch full deal details and cache locally |
| `deal-score` | 🔧 Stub | Score deals against fund investment criteria |
| `comps-pull` | 🔧 Stub | Pull comparable transactions for a subject property |
| `covenant-check` | 🔧 Stub | Check loan covenant compliance across the portfolio |
| `lp-draft` | 🔧 Stub | Draft LP communications (capital call notices, updates) |
| `lp-query` | 🔧 Stub | Answer questions about LP commitments and distributions |
| `market-pulse` | 🔧 Stub | Macro market data and cap rate trends via FRED |
| `alert-subscribe` | 🔧 Stub | Subscribe to deal flow and covenant breach alerts |
| `doc-search` | 🔧 Stub | Semantic search across uploaded deal documents |
| `doc-extract` | 🔧 Stub | Extract structured data from rent rolls, financials, OM |

## Requirements

- Node.js 22+
- pnpm 10+
- Python 3 (for `underwrite` DCF model; optional: `openpyxl` for Excel output)
- OpenClaw runtime

## Installation

```bash
# 1. Install dependencies
pnpm install

# 2. Initialize PropClaw (creates ~/.openclaw/propclaw/, config template, and SQLite DB)
node packages/cli/dist/index.js init

# 3. Edit config to add API keys
#    ~/.openclaw/openclaw.json → plugins.entries.propclaw.config
nano ~/.openclaw/openclaw.json

# 4. Verify setup
node packages/cli/dist/index.js doctor

# 5. Register the plugin with OpenClaw
openclaw plugins install @propclaw/enterprise-pack
```

## Configuration

Config lives in `~/.openclaw/openclaw.json` under `plugins.entries.propclaw.config`. Use `env:VAR_NAME` to reference environment variables.

```json
{
  "plugins": {
    "entries": {
      "propclaw": {
        "enabled": true,
        "config": {
          "integrations": {
            "costar": {
              "apiKey": "env:COSTAR_API_KEY",
              "rateLimit": { "requestsPerMinute": 60 }
            }
          },
          "security": {
            "piiEncryptionKey": "env:PROPCLAW_PII_KEY"
          }
        }
      }
    }
  }
}
```

See `packages/enterprise-pack/assets/config/propclaw.example.json` for the full config template.

## Development

```bash
pnpm build                          # compile all packages
pnpm test                           # run unit tests (28 tests)
pnpm lint                           # eslint
pnpm test -- --testPathPattern=dao  # run a single test file
```

## Architecture

PropClaw follows the OpenClaw plugin model:

- **`plugin.json`** — manifest declaring the 13 skill names
- **`src/index.ts`** — plugin entry; calls `registerPlugin(api)` to register commands, hooks, and background services with the OpenClaw runtime
- **Skills** = `skills/<name>/SKILL.md` (LLM instructions) + `src/commands/<name>.ts` (execution backend)
- **Data** = SQLite at `~/.openclaw/propclaw/propclaw.db` with 8 tables; migrations auto-run on startup
- **Audit** = every tool call logged to `~/.openclaw/logs/propclaw-audit.jsonl` and the `audit_log` table

### Adding a new skill

1. Create `skills/<skill-name>/SKILL.md` with `command-dispatch: true` and `command-tool: propclaw-<skill>` in the YAML frontmatter
2. Create `src/commands/<skill-name>.ts` and export `<skillName>Command`
3. Import and register in `src/index.ts` via `api.registerCommand()`
4. Add the skill name to `plugin.json`

## Monorepo

```
packages/
  enterprise-pack/    @propclaw/enterprise-pack — the OpenClaw plugin
  cli/                @propclaw/cli — propclaw init / doctor / migrate
tests/
  unit/               config, encryption, PII detector, DAO tests
```
