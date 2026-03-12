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

## Using the Skills

Skills are invoked by talking to OpenClaw naturally. The AI maps your request to the right skill and passes the parameters automatically.

### deal-search

Find commercial real estate deals from CoStar by location, asset class, and price criteria.

```
"Find multifamily deals in Austin under $10M"
"Show me industrial properties in Dallas with cap rates above 6%"
"Search for office deals in Manhattan between $20M and $50M"
```

| Parameter | Type | Description |
|---|---|---|
| `location` | string | City, state, or address — e.g. `"Austin, TX"` |
| `asset_class` | string | `office`, `retail`, `industrial`, `multifamily`, `mixed-use`, `hospitality`, `land` |
| `min_price` / `max_price` | number | Price range in USD |
| `min_cap_rate` / `max_cap_rate` | number | Cap rate range as decimal — e.g. `0.06` for 6% |
| `limit` | integer | Max results (default 20, max 100) |
| `use_cache` | boolean | Use cached deals first; set `false` to force a live CoStar call (default `true`) |

Results include deal ID, address, price, NOI, and cap rate. Pass a `deal_id` to `underwrite` to build a DCF model.

---

### underwrite

Run a full DCF model on a deal. Produces IRR, equity multiple, DSCR, LTV, a sensitivity matrix, an investment memo, and an Excel file.

```
"Underwrite deal_abc123 at $5M with a 7-year hold, 65% LTV at 6.5% interest"
"Run an all-cash underwriting on deal_xyz at $8.5M with a 5% exit cap"
```

| Parameter | Type | Description |
|---|---|---|
| `deal_id` | string | **Required.** Deal ID from `deal-search` |
| `purchase_price` | number | **Required.** Purchase price in USD |
| `hold_years` | integer | Hold period in years (default from config) |
| `exit_cap_rate` | number | Exit cap rate as decimal (default ~5.5%) |
| `rent_growth_rate` | number | Annual rent growth — e.g. `0.03` for 3% (default) |
| `vacancy_rate` | number | Vacancy/credit loss rate (default `0.05`) |
| `loan_amount` | number | Loan amount in USD; omit for all-cash |
| `interest_rate` | number | Annual interest rate as decimal — e.g. `0.065` |
| `loan_term_years` | integer | Loan amortization period |

**Risk flags:** if Year 1 DSCR falls below 1.1 or LTV exceeds 75%, the skill sets a `hitlRequired` flag and pauses for human approval before saving results.

---

### portfolio-status

Get a snapshot of portfolio health across all funds or a specific fund.

```
"How is my portfolio performing?"
"Show detailed status for fund_xyz"
"Export my portfolio to CSV"
```

| Parameter | Type | Description |
|---|---|---|
| `fund_id` | string | Limit to one fund; omit for all funds |
| `output_format` | string | `summary` (default), `detailed` (with per-property table), or `csv` |

Output includes total NOI, average occupancy, average DSCR, and a RAG status breakdown:
- 🟢 **Green** — all metrics within normal range
- 🟡 **Amber** — one or more metrics approaching thresholds
- 🔴 **Red** — covenant at risk or already violated

---

### Typical workflow

```
1. "Find multifamily deals in Austin under $10M"         ← deal-search
2. "Underwrite deal_abc123 at $4.8M, 65% LTV at 6.5%"  ← underwrite
3. "How does this compare to my current portfolio?"      ← portfolio-status
```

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
