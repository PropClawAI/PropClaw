---
name: deal-fetch
description: Fetch full property details, financials, and comparable sales for a specific deal
user-invocable: true
command-dispatch: true
command-tool: propclaw-deal-fetch
metadata:
  {
    "openclaw": {
      "requires": { "config": ["plugins.entries.propclaw.enabled"] }
    }
  }
---
# Deal Fetch

Retrieve complete property details for a deal, including financials and comparable sales.

> **Status**: Coming in Phase 3. Use `/deal-search` to find deals and `/underwrite` for analysis.

## Parameters
- `deal_id` (required): Deal ID from deal-search results
- `include_comps` (optional, boolean): Include comparable sales (default true)
- `force_refresh` (optional, boolean): Bypass cache and fetch live data
