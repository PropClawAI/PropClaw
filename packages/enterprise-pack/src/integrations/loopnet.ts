import type { DealSummary } from '../data/dao/deals.js';
import { logger } from '../utils/logger.js';

/**
 * LoopNet connector using Playwright browser automation.
 * TODO (Phase 3): Implement Playwright-based scraping.
 */
export class LoopNetConnector {
  readonly name = 'loopnet';

  async searchDeals(_params: {
    location: string;
    assetClass?: string;
    maxPrice?: number;
  }): Promise<DealSummary[]> {
    // TODO: Launch Playwright, navigate to loopnet.com, scrape listings
    logger.info('LoopNet search (stub)');
    return [];
  }

  async healthCheck(): Promise<boolean> {
    return false; // Not implemented
  }
}
