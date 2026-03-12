import { logger } from '../utils/logger.js';

// TODO (Phase 3): Implement Deal Monitor background service
// Polls for new deals matching configured criteria every N hours
// Scores deals and sends Slack notifications for high-scoring ones

export const dealMonitorService = {
  id: 'propclaw-deal-monitor',
  start: async () => {
    logger.info('DealMonitor service start (stub — not yet implemented)');
  },
  stop: async () => {
    logger.info('DealMonitor service stop');
  },
};
