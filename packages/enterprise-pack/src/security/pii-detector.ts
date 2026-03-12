const PII_PATTERNS: { name: string; pattern: RegExp }[] = [
  { name: 'email', pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g },
  { name: 'phone_us', pattern: /\b(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g },
  { name: 'ssn', pattern: /\b\d{3}-\d{2}-\d{4}\b/g },
  { name: 'credit_card', pattern: /\b(?:\d{4}[-\s]?){3}\d{4}\b/g },
  { name: 'bank_account', pattern: /\b\d{8,17}\b(?=\s*(?:account|acct|routing))/gi },
];

export interface PiiDetectionResult {
  hasPii: boolean;
  types: string[];
  redacted: string;
}

/**
 * Scans text for PII patterns and replaces matches with [REDACTED:<type>].
 */
export function detectAndRedact(
  text: string,
  allowlist: string[] = [],
): PiiDetectionResult {
  const foundTypes: string[] = [];
  let redacted = text;

  for (const { name, pattern } of PII_PATTERNS) {
    pattern.lastIndex = 0;
    const matches = text.match(pattern);
    if (!matches) continue;

    // Filter out allowlisted values
    const sensitiveMatches = matches.filter((m) => !allowlist.includes(m));
    if (sensitiveMatches.length === 0) continue;

    foundTypes.push(name);
    redacted = redacted.replace(pattern, (match) =>
      allowlist.includes(match) ? match : `[REDACTED:${name.toUpperCase()}]`,
    );
  }

  return {
    hasPii: foundTypes.length > 0,
    types: foundTypes,
    redacted,
  };
}

/** Scan-only (returns boolean) */
export function hasPii(text: string): boolean {
  for (const { pattern } of PII_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(text)) return true;
  }
  return false;
}

/** Redact an entire object tree (JSON-serializable) */
export function redactObject(obj: unknown, allowlist: string[] = []): unknown {
  if (typeof obj === 'string') return detectAndRedact(obj, allowlist).redacted;
  if (Array.isArray(obj)) return obj.map((v) => redactObject(v, allowlist));
  if (obj !== null && typeof obj === 'object') {
    return Object.fromEntries(
      Object.entries(obj as Record<string, unknown>).map(([k, v]) => [k, redactObject(v, allowlist)]),
    );
  }
  return obj;
}
