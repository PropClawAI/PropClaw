export type ErrorCode =
  | 'CONFIG_INVALID'
  | 'CONFIG_MISSING'
  | 'PERMISSION_DENIED'
  | 'RATE_LIMITED'
  | 'CONNECTOR_ERROR'
  | 'CONNECTOR_AUTH_FAILED'
  | 'CONNECTOR_NOT_FOUND'
  | 'DB_ERROR'
  | 'VALIDATION_ERROR'
  | 'SKILL_ERROR'
  | 'HITL_REQUIRED'
  | 'PYTHON_EXEC_ERROR'
  | 'NOT_FOUND';

export class PropClawError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'PropClawError';
  }
}

export class SkillError extends PropClawError {
  constructor(message: string, cause?: unknown) {
    super('SKILL_ERROR', message, cause);
    this.name = 'SkillError';
  }
}

export class ConnectorError extends PropClawError {
  constructor(
    message: string,
    public readonly connector: string,
    cause?: unknown,
  ) {
    super('CONNECTOR_ERROR', message, cause);
    this.name = 'ConnectorError';
  }
}

export class PermissionError extends PropClawError {
  constructor(userId: string, skill: string) {
    super('PERMISSION_DENIED', `User '${userId}' does not have permission to use skill '${skill}'`);
    this.name = 'PermissionError';
  }
}

export class ValidationError extends PropClawError {
  constructor(
    message: string,
    public readonly issues?: unknown[],
  ) {
    super('VALIDATION_ERROR', message);
    this.name = 'ValidationError';
  }
}

export class HitlRequiredError extends PropClawError {
  constructor(
    public readonly skill: string,
    public readonly reason: string,
  ) {
    super('HITL_REQUIRED', `HITL approval required for skill '${skill}': ${reason}`);
    this.name = 'HitlRequiredError';
  }
}

export class NotFoundError extends PropClawError {
  constructor(resource: string, id: string) {
    super('NOT_FOUND', `${resource} not found: ${id}`);
    this.name = 'NotFoundError';
  }
}

export function isKnownError(e: unknown): e is PropClawError {
  return e instanceof PropClawError;
}
