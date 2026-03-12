---
name: portfolio-status
description: Get a portfolio snapshot showing total NOI, average occupancy, DSCR, and RAG status across all properties or a specific fund
user-invocable: true
command-dispatch: true
command-tool: propclaw-portfolio-status
metadata:
  {
    "openclaw": {
      "requires": {
        "config": ["plugins.entries.propclaw.enabled"]
      }
    }
  }
---
# Portfolio Status

Get a real-time snapshot of your real estate portfolio with key performance metrics.

## When to use
Use to answer questions about overall portfolio health, NOI performance, occupancy trends, or DSCR coverage.

## Parameters (pass as JSON)

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `fund_id` | string | No | Limit to a specific fund (omit for all funds) |
| `output_format` | string | No | `summary` (default), `detailed` (with property table), or `csv` |

## Example invocations

```
User: "How is my portfolio performing?"
→ {}

User: "Show detailed status for fund_xyz"
→ {"fund_id": "fund_xyz", "output_format": "detailed"}

User: "Export portfolio to CSV"
→ {"output_format": "csv"}
```

## Output

- **Summary**: Total NOI, average occupancy, average DSCR, RAG status distribution (🟢/🟡/🔴)
- **Detailed**: Same + per-property table with individual metrics
- **CSV**: Spreadsheet-friendly format for all properties

## RAG status key

- 🟢 Green: All metrics within normal range
- 🟡 Amber: One or more metrics approaching thresholds
- 🔴 Red: One or more covenants at risk or already violated

## Data source

Data is read from the local SQLite database. Keep it current by running Yardi sync (when configured) or manually updating property records via `propclaw migrate`.
