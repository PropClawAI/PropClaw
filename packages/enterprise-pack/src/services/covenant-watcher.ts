import { logger } from '../utils/logger.js';

// TODO (Phase 2): Implement Covenant Watcher background service
// Runs daily at 9am, evaluates all covenants against current property metrics
// Sends Slack alerts for violated or at-risk covenants

export const covenantWatcherService = {
  id: 'propclaw-covenant-watcher',
  start: async () => {
    logger.info('CovenantWatcher service start (stub — not yet implemented)');
  },
  stop: async () => {
    logger.info('CovenantWatcher service stop');
  },
};
