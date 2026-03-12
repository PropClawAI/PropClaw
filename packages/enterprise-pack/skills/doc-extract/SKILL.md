---
name: doc-extract
description: Extract structured data from investment documents using a provided JSON schema — leases, rent rolls, financials, term sheets
user-invocable: true
command-dispatch: true
command-tool: propclaw-doc-extract
metadata:
  {
    "openclaw": {
      "requires": { "config": ["plugins.entries.propclaw.enabled"] }
    }
  }
---
# Document Extract

Extract structured data from investment documents by providing a target JSON schema.

> **Status**: Coming in Phase 3.

## Parameters
- `document_id` (required): Document ID from the documents table
- `extract_schema` (required): JSON Schema describing the data to extract
- `output_format` (optional): `json` (default) or `markdown`
