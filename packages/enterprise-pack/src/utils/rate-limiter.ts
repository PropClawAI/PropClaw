/**
 * Per-integration token bucket rate limiter.
 * Tracks request counts per key and enforces a max requests per time window.
 */

interface Bucket {
  tokens: number;
  lastRefill: number;
}

export interface RateLimiterConfig {
  /** Max requests per window */
  maxRequests: number;
  /** Window size in milliseconds */
  windowMs: number;
}

export class RateLimiter {
  private buckets = new Map<string, Bucket>();

  constructor(private readonly config: RateLimiterConfig) {}

  /**
   * Attempts to consume one token for the given key.
   * Returns true if allowed, false if rate limited.
   */
  tryConsume(key: string): boolean {
    const now = Date.now();
    let bucket = this.buckets.get(key);

    if (!bucket) {
      bucket = { tokens: this.config.maxRequests, lastRefill: now };
      this.buckets.set(key, bucket);
    }

    // Refill tokens based on elapsed time
    const elapsed = now - bucket.lastRefill;
    const refill = Math.floor((elapsed / this.config.windowMs) * this.config.maxRequests);
    if (refill > 0) {
      bucket.tokens = Math.min(this.config.maxRequests, bucket.tokens + refill);
      bucket.lastRefill = now;
    }

    if (bucket.tokens <= 0) return false;
    bucket.tokens--;
    return true;
  }

  /**
   * Waits until a token is available for the given key.
   */
  async acquire(key: string): Promise<void> {
    const pollMs = Math.ceil(this.config.windowMs / this.config.maxRequests);
    while (!this.tryConsume(key)) {
      await new Promise<void>((r) => setTimeout(r, pollMs));
    }
  }
}

// Singleton per-integration rate limiters
const limiters = new Map<string, RateLimiter>();

export function getRateLimiter(integration: string, config: RateLimiterConfig): RateLimiter {
  if (!limiters.has(integration)) {
    limiters.set(integration, new RateLimiter(config));
  }
  return limiters.get(integration)!;
}
