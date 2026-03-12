---
name: covenant-check
description: Check loan covenant compliance for portfolio properties against current DSCR, LTV, and occupancy metrics
user-invocable: true
command-dispatch: true
command-tool: propclaw-covenant-check
metadata:
  {
    "openclaw": {
      "requires": { "config": ["plugins.entries.propclaw.enabled"] }
    }
  }
---
# Covenant Check

Evaluate all loan covenants for a property or the entire portfolio against current metrics.

> **Status**: Coming in Phase 2.

## Parameters
- `property_id` (optional): Check a specific property (omit for all)
- `fund_id` (optional): Check all properties in a fund
