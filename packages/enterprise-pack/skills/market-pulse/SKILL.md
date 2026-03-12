---
name: market-pulse
description: Get real-time market intelligence including cap rates, interest rates (10Y treasury, SOFR), permit activity, and market trends
user-invocable: true
command-dispatch: true
command-tool: propclaw-market-pulse
metadata:
  {
    "openclaw": {
      "requires": { "config": ["plugins.entries.propclaw.enabled"] }
    }
  }
---
# Market Pulse

Retrieve current market data to inform investment decisions.

> **Status**: Coming in Phase 3.

## Parameters
- `market` (optional): Geographic market (e.g., "Austin, TX")
- `asset_class` (optional): Property type for cap rate data
- `metrics` (optional, array): Specific metrics to include (`cap_rates`, `interest_rates`, `vacancy`, `permits`)
