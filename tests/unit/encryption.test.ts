import { encrypt, decrypt, encryptObject, decryptObject } from '../../packages/enterprise-pack/src/security/encryption';

const TEST_KEY = 'test-encryption-key-propclaw-2026';

describe('AES-256-GCM encryption', () => {
  it('encrypts and decrypts plaintext', () => {
    const plaintext = 'Hello, PropClaw!';
    const payload = encrypt(plaintext, TEST_KEY);
    expect(payload.iv).toBeTruthy();
    expect(payload.tag).toBeTruthy();
    expect(payload.ciphertext).toBeTruthy();
    expect(payload.ciphertext).not.toContain(plaintext);
    const decrypted = decrypt(payload, TEST_KEY);
    expect(decrypted).toBe(plaintext);
  });

  it('produces different ciphertext each time (random IV)', () => {
    const plaintext = 'same message';
    const p1 = encrypt(plaintext, TEST_KEY);
    const p2 = encrypt(plaintext, TEST_KEY);
    expect(p1.iv).not.toBe(p2.iv);
    expect(p1.ciphertext).not.toBe(p2.ciphertext);
  });

  it('fails decryption with wrong key', () => {
    const payload = encrypt('sensitive data', TEST_KEY);
    expect(() => decrypt(payload, 'wrong-key')).toThrow();
  });

  it('fails decryption with tampered ciphertext', () => {
    const payload = encrypt('sensitive data', TEST_KEY);
    const tampered = {
      ...payload,
      ciphertext: Buffer.from('tampered').toString('base64'),
    };
    expect(() => decrypt(tampered, TEST_KEY)).toThrow();
  });

  it('round-trips LP PII object', () => {
    const pii = {
      email: 'lp@example.com',
      ssn: '123-45-6789',
      phone: '555-123-4567',
      address: '123 Main St, Austin, TX 78701',
    };
    const encrypted = encryptObject(pii, TEST_KEY);
    const decrypted = decryptObject<typeof pii>(encrypted, TEST_KEY);
    expect(decrypted.email).toBe(pii.email);
    expect(decrypted.ssn).toBe(pii.ssn);
    expect(decrypted.address).toBe(pii.address);
  });
});
