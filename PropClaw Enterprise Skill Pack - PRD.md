
**Version:** 1.0  
**Date:** March 11, 2026  
**Status:** Planning Phase

## 1. Executive Overview

### What is PropClaw?

- **NOT a standalone service** - it's a Skill Pack + Plugin Bundle for OpenClaw.
- Extends OpenClaw with real estate investment capabilities.
- Install via ClawHub or npm, runs within existing OpenClaw instance.
- Zero infrastructure overhead - leverages OpenClaw's runtime.

### Core Value Proposition:

- **Deploy in minutes vs months** (compared to full-stack solution).
- **Minimal cost** - no new infrastructure, just API costs.
- **Flexible** - starts as skills, scales to full automation.
- **OpenClaw-native** - works with all existing channels (Slack, Teams, WhatsApp, etc.).

### Target Users:

Real estate investment firms (PE funds, family offices, syndicators) with 5-50 person teams who already use or can adopt OpenClaw.

## 2. Architecture: How PropClaw Fits Into OpenClaw

┌─────────────────────────────────────────────┐ │ OpenClaw Runtime (Node.js) │ │ ┌────────────────────────────────────────┐ │ │ │ Gateway + Agent + Memory + Tools │ │ │ └────────────────────────────────────────┘ │ │ ↓ installs ↓ │ │ ┌────────────────────────────────────────┐ │ │ │ PropClaw Skill Pack (npm) │ │ │ │ • 12 Skills (LLM-invocable) │ │ │ │ • 5 Plugins (lifecycle hooks) │ │ │ │ • Embedded SQLite + Vector Search │ │ │ └────────────────────────────────────────┘ │ └─────────────────────────────────────────────┘ ↕ integrations ↕ CoStar | Yardi | Salesforce | Email

### Installation:

```
npm install @propclaw/enterprise-pack
# or
clawhub install propclaw-enterprise
```

### Configuration:

All settings via `~/.openclaw/openclaw.json`:

```
{
  "skills": {
    "propclaw": {
      "costar": {
        "apiKey": "env:COSTAR_API_KEY",
        "rateLimit": 100
      },
      "underwriting": {
        "riskThresholds": {
          "dscr": 1.1,
          "ltv": 0.75
        }
      }
    }
  }
}
```

## 3. Skill Catalog (12 Skills)

For each skill, provide:

- Name (slash command)
- Description (what LLM sees)
- Parameters (JSON Schema)
- Example usage
- Which OpenClaw tools it uses

### 3.1 Deal Sourcing Skills

#### Skill: `/deal-search`

```
name: deal-search
description: Search for investment properties on CoStar, LoopNet, or internal database by location, asset class, price range
user-invocable: true
parameters:
  location: string (required) - city, zip, or address
  asset_class: enum [multifamily, industrial, retail, office, mixed_use]
  min_price: number
  max_price: number
  min_cap_rate: number
```

**Uses:** `web_search`, `web_fetch`, `exec` (for API calls)

**Example:**  
User: "Find multifamily deals in Austin under $5M"  
→ Agent invokes `/deal-search location:"Austin, TX" asset_class:multifamily max_price:5000000`  
→ Returns: 12 deals with brief summaries

#### Skill: `/deal-fetch`

```
name: deal-fetch
description: Fetch full details for a specific property listing (address, price, NOI, photos, comps)
parameters:
  deal_id: string (required) - CoStar ID or internal ID
  include_comps: boolean (default: true)
```

**Uses:** `web_fetch`, `memory_get` (cache check)

#### Skill: `/deal-score`

```
name: deal-score
description: Score a deal using firm's proprietary scoring model (location, yield, market, risk)
parameters:
  deal_id: string (required)
  scoring_profile: enum [conservative, balanced, aggressive] (default: balanced)
```

**Uses:** `llm_task`, `memory_search` (for historical comps)

### 3.2 Underwriting Skills

#### Skill: `/underwrite`

```
name: underwrite
description: Build a full underwriting model (DCF, IRR, equity multiple, DSCR, sensitivity analysis)
parameters:
  deal_id: string (required)
  purchase_price: number
  loan_amount: number
  assumptions: object {
    hold_period: number (years),
    exit_cap_rate: number,
    rental_growth: number,
    opex_growth: number
  }
```

**Uses:** `exec` (runs Python financial model in sandbox), `write` (saves output), `llm_task` (summarizes results)

**Output:**

- Investment memo (Markdown)
- Excel model (attached file)
- Risk flags (DSCR < 1.1, LTV > 75%)

#### Skill: `/comps-pull`

```
name: comps-pull
description: Pull comparable sales/properties from CoStar, Yardi, public records
parameters:
  subject_address: string (required)
  radius_miles: number (default: 3)
  lookback_months: number (default: 12)
  min_comps: number (default: 5)
```

### 3.3 Portfolio Management Skills

#### Skill: `/portfolio-status`

```
name: portfolio-status
description: Get current portfolio snapshot (NOI, occupancy, DSCR, valuations, RAG status)
parameters:
  fund_id: string (optional - defaults to all)
  format: enum [summary, detailed, csv]
```

**Uses:** `memory_search`, `exec` (queries SQLite)

**Example Output:**

```
📊 Portfolio Summary (as of Mar 11, 2026)

Total Properties: 23
Aggregate Value: $187.4M
Weighted Avg NOI: $12.1M (6.5% yield)
Occupancy: 94.2%
Avg DSCR: 1.42

⚠️ Alerts:
• Riverdale Apts (Dallas) - DSCR fell to 1.08 (covenant: 1.15)
• Oak Street Retail - Lease expiry in 60 days (45% of NRA)
```

#### Skill: `/covenant-check`

```
name: covenant-check
description: Check if any properties are violating loan covenants (DSCR, LTV, occupancy)
parameters:
  property_id: string (optional - defaults to all)
```

### 3.4 LP Relations Skills

#### Skill: `/lp-draft`

```
name: lp-draft
description: Draft LP communication (quarterly report, capital call notice, distribution notice)
parameters:
  communication_type: enum [quarterly_report, capital_call, distribution, annual_letter]
  fund_id: string (required)
  recipients: array of LP IDs (optional)
  data_cutoff_date: date (default: today)
```

**Uses:** `llm_task`, `memory_search` (historical letters), `write` (saves draft)

**Output:** Draft email/PDF (saved to `~/.openclaw/drafts/`) - **requires HITL approval before sending**

#### Skill: `/lp-query`

```
name: lp-query
description: Answer LP questions about their investment (capital account, distributions, tax docs)
parameters:
  lp_id: string (required)
  question: string (required)
```

**Security:** Only returns data the authenticated user has access to

### 3.5 Market Intelligence Skills

#### Skill: `/market-pulse`

```
name: market-pulse
description: Get real-time market data (cap rates, interest rates, employment, permits, pricing trends)
parameters:
  market: string (required) - MSA name
  asset_class: enum [multifamily, industrial, retail, office]
  metrics: array [cap_rate, interest_rate, permits, absorption, pricing]
```

**Uses:** `web_search`, `web_fetch` (FRED API, CoStar data)

#### Skill: `/alert-subscribe`

```
name: alert-subscribe
description: Subscribe to market alerts (e.g., "notify me when Austin MF cap rates exceed 5.5%")
parameters:
  condition: string (natural language)
  channel: enum [slack, email, sms]
```

### 3.6 Document Intelligence Skills

#### Skill: `/doc-search`

```
name: doc-search
description: Semantic search across investment documents (memos, leases, K-1s, appraisals)
parameters:
  query: string (required)
  document_types: array [investment_memo, lease, appraisal, k1, ppm]
  fund_id: string (optional)
```

**Uses:** `memory_search` (vector search over indexed docs)

#### Skill: `/doc-extract`

```
name: doc-extract
description: Extract structured data from a document (e.g., key terms from lease)
parameters:
  document_id: string (required)
  extract_schema: object (JSON Schema of fields to extract)
```

## 4. Plugin Catalog (5 Plugins)

Plugins run automatically in the background or as middleware.

### 4.1 Deal Monitor Plugin

**Type:** Background Service (`registerService`)

**What it does:**

- Polls CoStar/LoopNet every 4 hours for new deals matching saved criteria.
- When new deal found → scores it → if score > threshold → notifies team in Slack.

**Configuration:**

```
{
  "plugins": {
    "deal-monitor": {
      "enabled": true,
      "pollInterval": "4h",
      "criteria": [
        {
          "name": "Austin MF",
          "location": "Austin, TX",
          "asset_class": "multifamily",
          "max_price": 10000000,
          "min_score": 75
        }
      ],
      "notifications": {
        "slack": "#deal-pipeline"
      }
    }
  }
}
```

**Lifecycle:**

- `start()`: Establishes polling loop, loads criteria from config.
- `stop()`: Gracefully stops polling.

### 4.2 Covenant Watcher Plugin

**Type:** Background Service

**What it does:**

- Checks portfolio covenants daily at 9am.
- If violation detected → alerts compliance team + flags in memory.

**Example Alert:**

```
⚠️ Covenant Violation Detected

Property: Riverdale Apartments (Dallas, TX)
Loan: Wells Fargo Senior (Loan #WF-2024-0891)
Covenant: DSCR ≥ 1.15
Current DSCR: 1.08 (as of Q4 2025)

Action Required:
• File waiver request with lender
• Prepare corrective action plan
• Update monthly monitoring

/covenant-details property_id:RIV-DAL-001
```

### 4.3 Audit Logger Plugin

**Type:** Middleware (`onResponseGenerated`, `onToolCall`)

**What it does:**

- Logs every agent action to immutable audit trail.
- Captures: timestamp, user, action, input, output, cost.

**Storage:** Writes to `~/.openclaw/logs/propclaw-audit.jsonl` (append-only)

**Example Log Entry:**

```
{
  "timestamp": "2026-03-11T10:23:45Z",
  "user_id": "alice@fundco.com",
  "skill": "underwrite",
  "input": { "deal_id": "CS-ATX-9921", "purchase_price": 4750000 },
  "output_summary": "Generated investment memo, IRR: 14.2%, risk: medium",
  "tokens_used": 8420,
  "cost_usd": 0.032,
  "hitl_approval_required": false
}
```

### 4.4 PII Filter Plugin

**Type:** Middleware (`onResponseGenerated`)

**What it does:**

- Scrubs PII from all agent responses before they reach the user.
- Patterns: SSN, phone numbers, emails, credit card numbers.

**Example:**  
Raw: "LP John Doe (SSN: 123-45-6789, email: john@example.com) has $500K committed"  
Filtered: "LP John Doe (SSN: [REDACTED], email: [REDACTED]) has $500K committed"

### 4.5 HITL Gate Plugin

**Type:** Middleware (`onToolCall`)

**What it does:**

- Intercepts high-risk operations before execution.
- Requires human approval via Slack interactive message.

**Gated Operations:**

- `/lp-draft` with `send: true` (sending LP communications).
- Capital call/distribution execution.
- Any underwriting with DSCR < 1.1 or LTV > 75%.

**Approval Flow:**

```
Agent attempts: /lp-draft type:capital_call fund:FUND-A send:true
↓
Plugin intercepts → sends Slack approval request to CFO
↓
CFO clicks "Approve" → agent proceeds
CFO clicks "Reject" → agent cancels, notifies user
```

## 5. Data Requirements

PropClaw uses **embedded SQLite** by default (enterprise can upgrade to PostgreSQL).

**Tables (8):**

1. `deals` - Property listings cache
2. `underwriting_models` - Saved financial models
3. `properties` - Portfolio holdings
4. `limited_partners` - LP registry (encrypted PII)
5. `funds` - Fund metadata
6. `documents` - Document index
7. `covenants` - Covenant tracking
8. `audit_log` - Action history

**Vector Store:**

- Uses OpenClaw's native `memory` tool.
- Indexes: investment memos, leases, market reports.
- Embeddings: OpenAI text-embedding-3-small (or local model).

## 6. Integration Connectors

PropClaw includes pre-built connectors (using `web_fetch` and `exec`):

|Connector|Purpose|Auth Method|
|---|---|---|
|CoStar API|Property data, comps|API Key|
|LoopNet|Deal sourcing|Scraper (Playwright)|
|Yardi|Portfolio data sync|OAuth 2.0|
|DealPath|Pipeline management|API Key|
|Salesforce|CRM sync|OAuth 2.0|
|FRED API|Macro data (rates, employment)|API Key|
|Email (SMTP)|LP notifications|SMTP credentials|

**Configuration:**  
All credentials stored in `~/.openclaw/openclaw.json` with `env:` prefix for secrets:

```
{
  "integrations": {
    "costar": {
      "apiKey": "env:COSTAR_API_KEY",
      "baseUrl": "https://api.costar.com/v2"
    }
  }
}
```

## 7. Security Model

**Leverages OpenClaw's native security:**

1. **Sandboxing:** All `exec` calls run in Docker containers (`sandbox: "all"`).
2. **Authentication:** Inherits OpenClaw's SSO (via gateway auth).
3. **RBAC:** Skill-level permissions via `~/.openclaw/openclaw.json`:
    
    ```
    {
      "rbac": {
        "roles": {
          "analyst": {
            "skills": ["deal-search", "underwrite", "comps-pull"]
          },
          "fund-admin": {
            "skills": ["lp-draft", "lp-query", "portfolio-status"]
          },
          "compliance": {
            "skills": ["covenant-check", "doc-search"]
          }
        }
      }
    }
    ```
    
4. **Audit:** All actions logged by Audit Logger plugin.
5. **HITL Gates:** High-risk ops require approval.
6. **PII Encryption:** LP data encrypted at rest (AES-256, key in Vault or env var).

## 8. Deployment Options

### Option A: Self-Hosted (Recommended)

- Install on existing OpenClaw instance (Mac Mini, VPS, on-prem server).
- Data stays local.
- Estimated cost: $50-200/month (LLM APIs + data APIs).

### Option B: OpenClaw Cloud + PropClaw Plugin

- Use managed OpenClaw service.
- Install PropClaw via ClawHub.
- Estimated cost: $200-500/month (includes OpenClaw hosting).

### Option C: Enterprise On-Premise

- Deploy on firm's K8s cluster.
- PostgreSQL instead of SQLite.
- Dedicated vector DB (Qdrant).
- SSO integration (SAML 2.0).
- Estimated cost: $1,000-3,000/month (infra + support).

## 9. Installation & Setup Guide

**Prerequisites:**

- OpenClaw v1.5+ installed
- Node.js 22+
- API keys for: OpenAI/Anthropic (LLM), CoStar, Yardi (optional)

**Step 1: Install PropClaw**

```
npm install -g @propclaw/enterprise-pack
# or via ClawHub
clawhub install propclaw-enterprise
```

**Step 2: Initialize Configuration**

```
propclaw init
# Creates ~/.openclaw/openclaw.json with PropClaw config template
```

**Step 3: Add API Keys**

```
export COSTAR_API_KEY="your_key"
export YARDI_CLIENT_ID="your_id"
# etc.
```

**Step 4: Verify Installation**

```
openclaw skill list | grep propclaw
# Should show 12 skills

openclaw plugin list | grep propclaw
# Should show 5 plugins
```

**Step 5: Test a Skill**  
In Slack/WhatsApp/Terminal:

```
User: /deal-search location:"Austin, TX" asset_class:multifamily
Agent: Found 8 deals matching criteria:
1. Riverside Apartments - $4.2M, 6.8% cap, 48 units
2. Oak Street Lofts - $6.5M, 6.2% cap, 72 units
...
```

## 10. Implementation Roadmap

### Phase 1: MVP (Months 1-2)

- Install core skills: deal-search, underwrite, portfolio-status.
- Enable Audit Logger plugin.
- Connect CoStar API.
- Test with 1-2 pilot users.

**Deliverables:**

- Basic deal sourcing + underwriting workflow functional.
- Audit trail operational.

### Phase 2: Portfolio & LP Features (Months 3-4)

- Add LP skills: lp-draft, lp-query.
- Enable HITL Gate plugin.
- Connect Yardi for portfolio sync.
- Add Covenant Watcher plugin.

**Deliverables:**

- Quarterly LP report generation (with approval flow).
- Automated covenant monitoring.

### Phase 3: Intelligence & Scale (Months 5-6)

- Add Deal Monitor plugin (automated sourcing).
- Enable market-pulse skill.
- Document indexing (investment memos, leases).
- Performance optimization.

**Deliverables:**

- Proactive deal alerts.
- Searchable document library.
- <500ms response times.

## 11. Success Metrics

**Technical KPIs:**

- Skill invocation success rate > 95%.
- Average response time < 3 seconds.
- API cost per user < $100/month.
- Zero data breaches.

**Business KPIs:**

- Deal sourcing time reduced by 40% (8 hours → 4.8 hours).
- Underwriting time reduced by 60% (12 hours → 4.8 hours).
- LP report generation time reduced by 80% (6 hours → 1.2 hours).
- User satisfaction > 4.2/5.

## 12. Risk & Mitigation

|Risk|Impact|Mitigation|
|---|---|---|
|CoStar API rate limits|High|Implement exponential backoff + caching|
|LLM hallucination in underwriting|Critical|Always show confidence scores + require HITL for final approval|
|User oversharing in Slack|Medium|PII Filter plugin + user training|
|OpenClaw security vulnerability|High|Keep OpenClaw updated, subscribe to security advisories|
|Data loss (SQLite corruption)|Medium|Daily backups to S3/MinIO|

## 13. Pricing Model

**PropClaw Skill Pack:** Free & Open Source (MIT License)

**Costs:**

- LLM API (OpenAI/Anthropic): $50-300/month depending on usage.
- CoStar API: $500-2,000/month (negotiated contract).
- Yardi API: $200-500/month.
- Optional: PropClaw Enterprise Support: $1,000/month (SLA, priority support, custom skills).

**Total estimated cost:** $750-4,000/month (vs $10,000-30,000/month for custom build).

## Appendix A: Skill Manifest Reference

Complete JSON schemas for all 12 skills (reference for developers extending PropClaw).

## Appendix B: Plugin Hook Reference

All available lifecycle hooks:

- `onMessageReceived(context, message)`
- `onResponseGenerated(context, response)`
- `onToolCall(context, toolName, params)`
- `onSessionStart(context)`
- `onSessionEnd(context)`

## Appendix C: Configuration Schema

Full JSON Schema for `~/.openclaw/openclaw.json` PropClaw section.
