---
name: lp-query
description: Answer LP questions about their fund investments, returns, and distributions (with RBAC and PII protection)
user-invocable: true
command-dispatch: true
command-tool: propclaw-lp-query
metadata:
  {
    "openclaw": {
      "requires": { "config": ["plugins.entries.propclaw.enabled"] }
    }
  }
---
# LP Query

Answer limited partner questions about their investment returns, distributions, and fund performance.

> **Status**: Coming in Phase 2.

## Parameters
- `lp_id` (required): LP ID to query
- `question` (required): Natural language question about their investment
- `fund_id` (optional): Limit to a specific fund

## Security
RBAC required: only users with `fund-admin` role or explicit LP access can query LP data. Output is PII-filtered.
