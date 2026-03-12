import { fetch } from 'undici';
import type { RetryConfig } from '../utils/retry.js';
import { withRetry, DEFAULT_RETRY } from '../utils/retry.js';
import { getRateLimiter } from '../utils/rate-limiter.js';
import { ConnectorError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

export interface Connector {
  readonly name: string;
  healthCheck(): Promise<boolean>;
}

export interface FetchOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  headers?: Record<string, string>;
  body?: unknown;
  timeoutMs?: number;
}

/**
 * Base HTTP client with rate limiting, retries, and circuit breaking.
 */
export abstract class BaseConnector implements Connector {
  abstract readonly name: string;

  constructor(
    protected readonly baseUrl: string,
    protected readonly rateLimitPerMinute: number = 60,
    protected readonly retryConfig: RetryConfig = DEFAULT_RETRY,
  ) {}

  protected async request<T>(path: string, opts: FetchOptions = {}): Promise<T> {
    const limiter = getRateLimiter(this.name, {
      maxRequests: this.rateLimitPerMinute,
      windowMs: 60_000,
    });
    await limiter.acquire(this.name);

    const url = `${this.baseUrl}${path}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), opts.timeoutMs ?? 30_000);

    try {
      return await withRetry(async () => {
        const response = await fetch(url, {
          method: opts.method ?? 'GET',
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': 'PropClaw/1.0',
            ...opts.headers,
          },
          body: opts.body ? JSON.stringify(opts.body) : undefined,
          signal: controller.signal,
        });

        if (!response.ok) {
          const text = await response.text().catch(() => '');
          throw new ConnectorError(
            `HTTP ${response.status}: ${text.slice(0, 200)}`,
            this.name,
          );
        }

        return response.json() as T;
      }, this.retryConfig);
    } catch (err) {
      if (err instanceof ConnectorError) throw err;
      throw new ConnectorError(String(err), this.name, err);
    } finally {
      clearTimeout(timeout);
    }
  }

  async healthCheck(): Promise<boolean> {
    try {
      await this.request('/health');
      return true;
    } catch {
      logger.warn(`Health check failed for ${this.name}`);
      return false;
    }
  }
}
