import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  scryptSync,
} from 'node:crypto';
import { PropClawError } from '../utils/errors.js';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // 96-bit IV for GCM
const SALT_LENGTH = 32;
const KEY_LENGTH = 32; // 256-bit key

/**
 * Derives a 256-bit key from the raw key string using scrypt.
 * Uses a deterministic salt derived from the key itself for simplicity
 * (in production, store the salt alongside the ciphertext for full PBKDF).
 */
function deriveKey(rawKey: string): Buffer {
  const salt = scryptSync(rawKey, 'propclaw-salt-v1', SALT_LENGTH);
  return scryptSync(rawKey, salt, KEY_LENGTH) as Buffer;
}

export interface EncryptedPayload {
  /** Base64-encoded IV */
  iv: string;
  /** Base64-encoded auth tag */
  tag: string;
  /** Base64-encoded ciphertext */
  ciphertext: string;
}

/**
 * Encrypts plaintext with AES-256-GCM.
 * Returns a JSON-serializable payload containing iv, tag, and ciphertext.
 */
export function encrypt(plaintext: string, rawKey: string): EncryptedPayload {
  const key = deriveKey(rawKey);
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf-8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    ciphertext: encrypted.toString('base64'),
  };
}

/**
 * Decrypts a payload produced by `encrypt`.
 */
export function decrypt(payload: EncryptedPayload, rawKey: string): string {
  try {
    const key = deriveKey(rawKey);
    const iv = Buffer.from(payload.iv, 'base64');
    const tag = Buffer.from(payload.tag, 'base64');
    const ciphertext = Buffer.from(payload.ciphertext, 'base64');
    const decipher = createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf-8');
  } catch (err) {
    throw new PropClawError('CONFIG_INVALID', 'Decryption failed — wrong key or corrupted payload', err);
  }
}

/** Convenience: encrypt an object to JSON string */
export function encryptObject(obj: unknown, rawKey: string): string {
  return JSON.stringify(encrypt(JSON.stringify(obj), rawKey));
}

/** Convenience: decrypt a JSON string back to an object */
export function decryptObject<T>(encrypted: string, rawKey: string): T {
  const payload = JSON.parse(encrypted) as EncryptedPayload;
  return JSON.parse(decrypt(payload, rawKey)) as T;
}
