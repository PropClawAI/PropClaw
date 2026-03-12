---
name: alert-subscribe
description: Subscribe to market condition alerts — receive automatic notifications when conditions like cap rates, occupancy, or covenant metrics cross thresholds
user-invocable: true
command-dispatch: true
command-tool: propclaw-alert-subscribe
metadata:
  {
    "openclaw": {
      "requires": { "config": ["plugins.entries.propclaw.enabled"] }
    }
  }
---
# Alert Subscribe

Create subscription alerts for market and portfolio conditions.

> **Status**: Coming in Phase 3.

## Parameters
- `condition` (required): Natural language condition (e.g., "cap rates in Austin multifamily exceed 6%")
- `channel` (optional): Notification channel (default: configured Slack channel)
- `name` (optional): Human-readable name for this alert
