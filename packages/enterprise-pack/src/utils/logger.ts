export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogContext {
  traceId?: string;
  sessionId?: string;
  skill?: string;
  userId?: string;
  [key: string]: unknown;
}

export interface LogEntry extends LogContext {
  level: LogLevel;
  timestamp: string;
  message: string;
}

function log(level: LogLevel, message: string, ctx: LogContext = {}): void {
  const entry: LogEntry = {
    level,
    timestamp: new Date().toISOString(),
    message,
    ...ctx,
  };
  const line = JSON.stringify(entry);
  if (level === 'error' || level === 'warn') {
    process.stderr.write(line + '\n');
  } else {
    process.stdout.write(line + '\n');
  }
}

export const logger = {
  debug: (msg: string, ctx?: LogContext) => log('debug', msg, ctx),
  info: (msg: string, ctx?: LogContext) => log('info', msg, ctx),
  warn: (msg: string, ctx?: LogContext) => log('warn', msg, ctx),
  error: (msg: string, ctx?: LogContext) => log('error', msg, ctx),
  child: (defaults: LogContext) => ({
    debug: (msg: string, ctx?: LogContext) => log('debug', msg, { ...defaults, ...ctx }),
    info: (msg: string, ctx?: LogContext) => log('info', msg, { ...defaults, ...ctx }),
    warn: (msg: string, ctx?: LogContext) => log('warn', msg, { ...defaults, ...ctx }),
    error: (msg: string, ctx?: LogContext) => log('error', msg, { ...defaults, ...ctx }),
  }),
};
