---
name: lp-draft
description: Draft LP communications including quarterly reports, capital call notices, and distribution notices. Requires human approval before sending.
user-invocable: true
command-dispatch: true
command-tool: propclaw-lp-draft
metadata:
  {
    "openclaw": {
      "requires": { "config": ["plugins.entries.propclaw.enabled"] }
    }
  }
---
# LP Draft

Generate limited partner communications for quarterly reporting, capital calls, and distributions.

> **Status**: Coming in Phase 2. All send operations require HITL approval.

## Parameters
- `fund_id` (required): Fund to report on
- `document_type` (required): `quarterly_report`, `capital_call`, or `distribution_notice`
- `quarter` (optional): e.g., "Q3 2026"
- `send` (optional, boolean): If true, triggers HITL gate for approval before sending

## Security note
LP PII (email, SSN, address) is encrypted at rest and filtered from output. Send operations are always gated by HITL approval.
