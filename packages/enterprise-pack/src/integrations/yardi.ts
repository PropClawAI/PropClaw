import { logger } from '../utils/logger.js';

/**
 * Yardi connector for portfolio data synchronization.
 * TODO (Phase 2): Implement OAuth2 + Yardi Voyager API.
 */
export class YardiConnector {
  readonly name = 'yardi';

  async syncPortfolio(_fundId: string): Promise<void> {
    // TODO: Authenticate via OAuth2, fetch property/financial data, upsert to properties table
    logger.info('Yardi syncPortfolio (stub)');
  }

  async healthCheck(): Promise<boolean> {
    return false;
  }
}
