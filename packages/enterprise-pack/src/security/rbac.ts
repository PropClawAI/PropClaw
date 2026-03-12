import type { PropClawConfig } from '../config/schema.js';
import { PermissionError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

/**
 * Checks whether the given user (by their roles) is allowed to invoke a skill.
 * Throws PermissionError if not authorized.
 */
export function checkPermission(
  userId: string,
  userRoles: string[],
  skill: string,
  rbacConfig: PropClawConfig['rbac'],
): void {
  for (const role of userRoles) {
    const roleConfig = rbacConfig.roles[role];
    if (roleConfig?.skills.includes(skill) || roleConfig?.skills.includes('*')) {
      return; // authorized
    }
  }

  logger.warn('Permission denied', { userId, userRoles, skill });
  throw new PermissionError(userId, skill);
}

/**
 * Returns true if the user has permission (no-throw variant).
 */
export function hasPermission(
  userId: string,
  userRoles: string[],
  skill: string,
  rbacConfig: PropClawConfig['rbac'],
): boolean {
  try {
    checkPermission(userId, userRoles, skill, rbacConfig);
    return true;
  } catch {
    return false;
  }
}
