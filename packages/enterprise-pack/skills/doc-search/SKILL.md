---
name: doc-search
description: Semantic search across indexed investment documents including memos, leases, appraisals, K-1s, and market reports
user-invocable: true
command-dispatch: true
command-tool: propclaw-doc-search
metadata:
  {
    "openclaw": {
      "requires": { "config": ["plugins.entries.propclaw.enabled"] }
    }
  }
---
# Document Search

Search investment documents using natural language queries with semantic (vector) matching.

> **Status**: Coming in Phase 3. Requires documents to be indexed via `propclaw index-docs`.

## Parameters
- `query` (required): Natural language search query
- `doc_type` (optional): Filter by document type (`investment_memo`, `lease`, `appraisal`, `k1`, `ppm`, etc.)
- `fund_id` (optional): Limit to a specific fund's documents
- `top_k` (optional): Number of results (default 5)
