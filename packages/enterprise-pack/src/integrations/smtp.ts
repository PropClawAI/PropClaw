import { logger } from '../utils/logger.js';

export interface EmailMessage {
  to: string[];
  cc?: string[];
  subject: string;
  bodyHtml: string;
  bodyText?: string;
  attachments?: { filename: string; path: string }[];
}

/**
 * SMTP connector for email delivery.
 * All send operations MUST go through HITL gate before execution.
 * TODO (Phase 2): Implement nodemailer integration.
 */
export class SmtpConnector {
  readonly name = 'smtp';

  async sendEmail(_message: EmailMessage): Promise<void> {
    // IMPORTANT: This method should only be called after HITL approval.
    // TODO: Use nodemailer to send email
    logger.info('SMTP sendEmail (stub — HITL required before use)');
  }

  async healthCheck(): Promise<boolean> {
    return false;
  }
}
