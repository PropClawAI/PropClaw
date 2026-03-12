---
name: comps-pull
description: Pull comparable sales for a location and asset class from CoStar or Yardi
user-invocable: true
command-dispatch: true
command-tool: propclaw-comps-pull
metadata:
  {
    "openclaw": {
      "requires": { "config": ["plugins.entries.propclaw.enabled"] }
    }
  }
---
# Comps Pull

Retrieve comparable sales to benchmark pricing and cap rates.

> **Status**: Coming in Phase 3.

## Parameters
- `location` (required): City/state or address
- `asset_class` (required): Property type
- `radius_miles` (optional): Search radius (default 5)
- `max_results` (optional): Max number of comps (default 20)
