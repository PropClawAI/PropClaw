---
name: underwrite
description: Build a DCF underwriting model for a deal — generates investment memo (markdown) and Excel model with IRR, equity multiple, DSCR, LTV, and sensitivity analysis
user-invocable: true
command-dispatch: true
command-tool: propclaw-underwrite
metadata:
  {
    "openclaw": {
      "requires": {
        "config": ["plugins.entries.propclaw.enabled"]
      }
    }
  }
---
# Underwrite

Generate a complete discounted cash flow (DCF) underwriting model for a real estate deal. Produces an Excel model, investment memo, and key financial metrics.

## When to use
Use after finding a deal with `/deal-search` and deciding to analyze it further. The user provides financing assumptions and the skill computes IRR, equity multiple, DSCR, and LTV.

## Parameters (pass as JSON)

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `deal_id` | string | Yes | Deal ID from `/deal-search` |
| `purchase_price` | number | Yes | Purchase price in USD |
| `hold_years` | integer | No | Hold period (default from config, typically 5) |
| `exit_cap_rate` | number | No | Exit cap rate (decimal, default from config ~5.5%) |
| `rent_growth_rate` | number | No | Annual rent growth (default 0.03 = 3%) |
| `expense_growth_rate` | number | No | Annual expense growth (default 0.02 = 2%) |
| `vacancy_rate` | number | No | Vacancy/credit loss rate (default 0.05 = 5%) |
| `capex_reserve` | number | No | CapEx reserve as % of NOI (default 0.01 = 1%) |
| `loan_amount` | number | No | Loan amount in USD (omit for all-cash) |
| `interest_rate` | number | No | Annual interest rate (decimal, e.g., 0.065) |
| `loan_term_years` | integer | No | Loan amortization period |
| `created_by` | string | No | User ID for audit trail |

## Example invocations

```
User: "Underwrite deal_abc123 at $5M with a 7-year hold, 65% LTV at 6.5% interest"
→ {
    "deal_id": "deal_abc123",
    "purchase_price": 5000000,
    "hold_years": 7,
    "loan_amount": 3250000,
    "interest_rate": 0.065,
    "loan_term_years": 25
  }
```

## Output

- **Key metrics table**: IRR, equity multiple, DSCR, LTV, cap rates
- **Investment memo**: Narrative with assumptions, analysis, and risk flags
- **Excel file path**: Location of the `.xlsx` model for download
- **HITL flag**: If DSCR < 1.1 or LTV > 75%, human approval is required before proceeding

## Risk thresholds

The model automatically flags deals requiring human review when:
- DSCR (Year 1) falls below the configured threshold (default 1.1)
- LTV exceeds the configured threshold (default 75%)

## Important notes

- All key financial figures come from the Python DCF model (deterministic computation)
- The narrative memo is generated based on those outputs — numbers are authoritative, text is illustrative
- Always disclose assumptions and data sources to stakeholders
