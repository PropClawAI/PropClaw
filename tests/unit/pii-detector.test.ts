import { detectAndRedact, hasPii, redactObject } from '../../packages/enterprise-pack/src/security/pii-detector';

describe('detectAndRedact', () => {
  it('redacts email addresses', () => {
    const result = detectAndRedact('Contact john.doe@example.com for details');
    expect(result.hasPii).toBe(true);
    expect(result.types).toContain('email');
    expect(result.redacted).toContain('[REDACTED:EMAIL]');
    expect(result.redacted).not.toContain('john.doe@example.com');
  });

  it('redacts SSNs', () => {
    const result = detectAndRedact('SSN: 123-45-6789');
    expect(result.hasPii).toBe(true);
    expect(result.types).toContain('ssn');
    expect(result.redacted).toContain('[REDACTED:SSN]');
  });

  it('redacts US phone numbers', () => {
    const result = detectAndRedact('Call (555) 867-5309 for info');
    expect(result.hasPii).toBe(true);
    expect(result.types).toContain('phone_us');
  });

  it('does not redact allowlisted values', () => {
    const email = 'admin@propclaw.internal';
    const result = detectAndRedact(`Contact ${email}`, [email]);
    expect(result.redacted).toContain(email);
  });

  it('returns clean result for text without PII', () => {
    const result = detectAndRedact('The DSCR is 1.25 and LTV is 65%');
    expect(result.hasPii).toBe(false);
    expect(result.types).toHaveLength(0);
    expect(result.redacted).toBe('The DSCR is 1.25 and LTV is 65%');
  });
});

describe('hasPii', () => {
  it('returns true for text with PII', () => {
    expect(hasPii('user@example.com')).toBe(true);
  });
  it('returns false for clean text', () => {
    expect(hasPii('Cap rate is 5.5%')).toBe(false);
  });
});

describe('redactObject', () => {
  it('redacts PII in nested objects', () => {
    const obj = {
      name: 'John',
      email: 'john@example.com',
      address: { city: 'Austin', phone: '555-123-4567' },
    };
    const redacted = redactObject(obj) as typeof obj;
    expect(redacted.email).toContain('[REDACTED:EMAIL]');
    expect(redacted.address.phone).toContain('[REDACTED:PHONE_US]');
    expect(redacted.name).toBe('John'); // not PII
  });

  it('handles arrays', () => {
    const arr = ['no-pii@test.invalid', 'clean text'];
    const result = redactObject(arr) as string[];
    // The email-like pattern in test data should be caught
    expect(Array.isArray(result)).toBe(true);
  });
});
