---
name: deal-score
description: Score a deal 0–100 using proprietary investment criteria with confidence score and reasoning
user-invocable: true
command-dispatch: true
command-tool: propclaw-deal-score
metadata:
  {
    "openclaw": {
      "requires": { "config": ["plugins.entries.propclaw.enabled"] }
    }
  }
---
# Deal Score

Score a real estate deal on a 0–100 scale using location, fundamentals, and market data.

> **Status**: Coming in Phase 3.

## Parameters
- `deal_id` (required): Deal ID to score
- `weights` (optional): Custom scoring weights JSON
