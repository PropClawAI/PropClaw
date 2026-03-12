---
name: deal-search
description: Search for commercial real estate investment opportunities by location, asset class, price range, and cap rate
user-invocable: true
command-dispatch: true
command-tool: propclaw-deal-search
metadata:
  {
    "openclaw": {
      "requires": {
        "config": ["plugins.entries.propclaw.enabled"]
      }
    }
  }
---
# Deal Search

Search for commercial real estate deals from CoStar and cached local data.

## When to use
Use this skill when the user wants to find deals matching location, price, cap rate, or asset class criteria.

## Parameters (pass as JSON to the command)

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `location` | string | Yes | City, state, or address (e.g., "Austin, TX") |
| `asset_class` | string | No | `office`, `retail`, `industrial`, `multifamily`, `mixed-use`, `hospitality`, `land` |
| `min_price` | number | No | Minimum asking price in USD |
| `max_price` | number | No | Maximum asking price in USD |
| `min_cap_rate` | number | No | Minimum cap rate (decimal, e.g., 0.05 for 5%) |
| `max_cap_rate` | number | No | Maximum cap rate |
| `limit` | integer | No | Max results (default 20, max 100) |
| `use_cache` | boolean | No | Use cached deals first (default true) |

## Example invocations

```
User: "Find multifamily deals in Austin under $10M"
→ {"location": "Austin, TX", "asset_class": "multifamily", "max_price": 10000000}

User: "Show me industrial properties in Dallas with cap rates above 6%"
→ {"location": "Dallas, TX", "asset_class": "industrial", "min_cap_rate": 0.06}
```

## Output interpretation

Results include deal ID, address, price, NOI, and cap rate. Use the `deal_id` values with `/deal-fetch` to get full property details and `/underwrite` to build a DCF model.

## Data freshness

Results are cached in local SQLite for a configurable number of hours (default 24h). Pass `use_cache: false` to force a live CoStar API call.

## Confidence note

Data comes from CoStar API (if configured) or local cache. Coverage depends on your CoStar subscription.
