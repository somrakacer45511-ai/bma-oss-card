export type PermissionKey =
  | 'createEditCards'
  | 'deleteCards'
  | 'designTemplates'
  | 'batchImport'
  | 'printAndExport'
  | 'manageIssuerSettings'
  | 'backupRestore'
  | 'manageUsers';

export type UserPermissions = Record<PermissionKey, boolean>;

export type UserRolePreset = 'admin' | 'operator' | 'designer' | 'viewer' | 'custom';

export interface AuthUserRecord {
  id: string;
  username: string;
  displayName: string;
  positionTitle: string;
  rolePreset: UserRolePreset;
  salt: string;
  passwordHash: string;
  isActive: boolean;
  permissions: UserPermissions;
  createdAt: string;
  lastLoginAt?: string;
  passwordUpdatedAt?: string;
}

export interface AuthSession {
  userId: string;
  username: string;
  loggedInAt: string;
  lastActiveAt: string;
  rememberMe: boolean;
}

export interface SecurityPolicy {
  idleLockMinutes: 0 | 15 | 30 | 60;
  maxFailedAttempts: number;
  lockoutSeconds: number;
}

export type SecurityAuditAction =
  | 'login_success'
  | 'login_failed'
  | 'logout'
  | 'lock_screen'
  | 'user_created'
  | 'user_updated'
  | 'password_changed'
  | 'card_saved'
  | 'card_deleted'
  | 'printed'
  | 'backup_restored';

export interface SecurityAuditEntry {
  id: string;
  timestamp: string;
  username: string;
  action: SecurityAuditAction;
  detail: string;
}

export interface LoginAttemptState {
  failedCount: number;
  lockedUntilMs: number;
}
