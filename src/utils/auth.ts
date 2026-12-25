import type {
  AuthSession,
  AuthUserRecord,
  LoginAttemptState,
  PermissionKey,
  SecurityAuditAction,
  SecurityAuditEntry,
  SecurityPolicy,
  UserPermissions,
  UserRolePreset,
} from '../types/auth';

const AUTH_USERS_KEY = 'bma-oss-auth-users-v1';
const AUTH_SESSION_LOCAL_KEY = 'bma-oss-auth-session-v1';
const AUTH_SESSION_TEMP_KEY = 'bma-oss-auth-session-temp-v1';
const AUTH_POLICY_KEY = 'bma-oss-security-policy-v1';
const AUTH_ATTEMPTS_KEY = 'bma-oss-login-attempts-v1';
const AUTH_AUDIT_KEY = 'bma-oss-security-audit-v1';

export const DEFAULT_SEED_USERNAME = 'acer4551';
const DEFAULT_SEED_INITIAL_SECRET = ['acer', '4551'].join('');

export const ALL_PERMISSIONS_TRUE: UserPermissions = {
  createEditCards: true,
  deleteCards: true,
  designTemplates: true,
  batchImport: true,
  printAndExport: true,
  manageIssuerSettings: true,
  backupRestore: true,
  manageUsers: true,
};

export const ROLE_PERMISSION_PRESETS: Record<Exclude<UserRolePreset, 'custom'>, UserPermissions> = {
  admin: { ...ALL_PERMISSIONS_TRUE },
  operator: {
    createEditCards: true,
    deleteCards: false,
    designTemplates: false,
    batchImport: true,
    printAndExport: true,
    manageIssuerSettings: false,
    backupRestore: false,
    manageUsers: false,
  },
  designer: {
    createEditCards: true,
    deleteCards: false,
    designTemplates: true,
    batchImport: false,
    printAndExport: true,
    manageIssuerSettings: true,
    backupRestore: false,
    manageUsers: false,
  },
  viewer: {
    createEditCards: false,
    deleteCards: false,
    designTemplates: false,
    batchImport: false,
    printAndExport: false,
    manageIssuerSettings: false,
    backupRestore: false,
    manageUsers: false,
  },
};

export const ROLE_PRESET_META: Record<
  UserRolePreset,
  { label: string; shortLabel: string; description: string; badgeTone: 'emerald' | 'blue' | 'amber' | 'slate' }
> = {
  admin: {
    label: 'ผู้ดูแลระบบทั้งหมด (Admin)',
    shortLabel: 'ผู้ดูแลระบบ',
    description: 'เข้าถึงครบทุกเมนู จัดการผู้ใช้ รหัสผ่าน ลบข้อมูล และตั้งค่าระบบ',
    badgeTone: 'emerald',
  },
  operator: {
    label: 'เจ้าหน้าที่ออกบัตรและพิมพ์',
    shortLabel: 'เจ้าหน้าที่ออกบัตร',
    description: 'เพิ่ม/แก้ไขข้อมูล นำเข้า Excel อัปโหลดรูป และสั่งพิมพ์เอกสาร',
    badgeTone: 'blue',
  },
  designer: {
    label: 'ฝ่ายออกแบบแม่แบบและตรา',
    shortLabel: 'ฝ่ายออกแบบ',
    description: 'แก้ไขรูปแบบบัตร-ใบรับรอง ตราหน่วยงาน ลายเซ็น และสั่งพิมพ์',
    badgeTone: 'amber',
  },
  viewer: {
    label: 'ผู้ตรวจสอบอย่างเดียว (Read-Only)',
    shortLabel: 'ตรวจสอบอย่างเดียว',
    description: 'ดูทะเบียนบัตรและตัวอย่างเอกสารได้อย่างเดียว ไม่สามารถแก้ไขหรือลบ',
    badgeTone: 'slate',
  },
  custom: {
    label: 'กำหนดสิทธิ์เอง (Custom)',
    shortLabel: 'กำหนดเอง',
    description: 'เลือกเปิด-ปิดสิทธิ์รายหัวข้ออย่างอิสระตามหน้าที่',
    badgeTone: 'amber',
  },
};

export const PERMISSION_META: Array<{
  key: PermissionKey;
  label: string;
  description: string;
  category: 'work' | 'edit' | 'upload' | 'security';
}> = [
  {
    key: 'createEditCards',
    label: 'เพิ่ม / แก้ไขข้อมูลบัตร อสส.',
    description: 'กรอกฟอร์ม อัปโหลดรูปผู้ถือบัตร บันทึกลงทะเบียน เก็บร่าง และทำสำเนา',
    category: 'work',
  },
  {
    key: 'printAndExport',
    label: 'สั่งพิมพ์ A4 และโหลด PNG / ZIP',
    description: 'พิมพ์บัตรประจำตัว พิมพ์ใบรับรอง A4 และส่งออกภาพความละเอียดสูง',
    category: 'work',
  },
  {
    key: 'deleteCards',
    label: 'ลบรายการบัตร / ล้างทะเบียน',
    description: 'ลบข้อมูลผู้ถือบัตรรายบุคคล แบบกลุ่ม หรือล้างข้อมูลทั้งหมด',
    category: 'security',
  },
  {
    key: 'designTemplates',
    label: 'ออกแบบหน้า–หลัง & แม่แบบใบรับรอง',
    description: 'ปรับแก้ข้อความ โทนสี กรอบลายไทย QR Code และบันทึกชุดแม่แบบ',
    category: 'edit',
  },
  {
    key: 'batchImport',
    label: 'นำเข้า Excel / LINE & รูปชุดใหญ่',
    description: 'นำเข้าข้อมูลจำนวนมาก จับคู่รูปถ่ายหลายคน และรันเลขที่บัตรอัตโนมัติ',
    category: 'upload',
  },
  {
    key: 'manageIssuerSettings',
    label: 'ตั้งค่าตราหน่วยงาน ลายเซ็น และพื้นหลัง',
    description: 'เปลี่ยนตรา กทม. ชื่อผู้ออกบัตร ระยะพิมพ์ X/Y และภาพพื้นหลังเว็บ',
    category: 'edit',
  },
  {
    key: 'backupRestore',
    label: 'สำรองและกู้คืนข้อมูลทั้งระบบ (.json)',
    description: 'ส่งออกไฟล์สำรองเต็มระบบ และนำเข้าไฟล์กู้คืนข้อมูลทั้งหมด',
    category: 'upload',
  },
  {
    key: 'manageUsers',
    label: 'จัดการบัญชีผู้ใช้ รหัสผ่าน และสิทธิ์ (RBAC)',
    description: 'เพิ่ม/ระงับผู้ใช้ เปลี่ยนรหัสผ่าน ตั้งนโยบายความปลอดภัย และกำหนดสิทธิ์',
    category: 'security',
  },
];

export const DEFAULT_SECURITY_POLICY: SecurityPolicy = {
  idleLockMinutes: 30,
  maxFailedAttempts: 5,
  lockoutSeconds: 30,
};

export function generateSaltHex(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteLength; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function bytesToHex(buf: ArrayBuffer | Uint8Array): string {
  const view = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  return Array.from(view, (b) => b.toString(16).padStart(2, '0')).join('');
}

function fallbackIterativeHashHex(password: string, salt: string): string {
  // Pure JS fallback when crypto.subtle is unavailable (e.g., insecure non-localhost HTTP)
  const encoder = new TextEncoder();
  const data = encoder.encode(`${salt}::bma-oss-kdf::${password}`);
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let round = 0; round < 4096; round += 1) {
    h1 ^= round;
    for (let i = 0; i < data.length; i += 1) {
      h1 ^= data[i];
      h1 = Math.imul(h1, 0x01000193);
      h2 = Math.imul(h2 ^ data[i] ^ (h1 >>> 16), 0x85ebca6b);
    }
  }
  return `fb2_${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export async function hashPassword(password: string, salt: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const encoder = new TextEncoder();
      const keyMaterial = await crypto.subtle.importKey(
        'raw',
        encoder.encode(password),
        'PBKDF2',
        false,
        ['deriveBits'],
      );
      const derived = await crypto.subtle.deriveBits(
        {
          name: 'PBKDF2',
          salt: encoder.encode(`${salt}:bma-oss-v1`),
          iterations: 60000,
          hash: 'SHA-256',
        },
        keyMaterial,
        256,
      );
      return `pbkdf2_${bytesToHex(derived)}`;
    } catch {
      return fallbackIterativeHashHex(password, salt);
    }
  }
  return fallbackIterativeHashHex(password, salt);
}

function timingSafeEqualString(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function inferRolePreset(permissions: UserPermissions): UserRolePreset {
  const keys = Object.keys(ALL_PERMISSIONS_TRUE) as PermissionKey[];
  for (const preset of ['admin', 'operator', 'designer', 'viewer'] as const) {
    const target = ROLE_PERMISSION_PRESETS[preset];
    if (keys.every((k) => Boolean(permissions[k]) === Boolean(target[k]))) {
      return preset;
    }
  }
  return 'custom';
}

export function loadAuthUsers(): AuthUserRecord[] {
  try {
    const raw = localStorage.getItem(AUTH_USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (u): u is AuthUserRecord =>
          Boolean(u && typeof u === 'object' && u.id && u.username && u.salt && u.passwordHash),
      )
      .map((u) => {
        const normalizedPerms: UserPermissions = {
          ...ROLE_PERMISSION_PRESETS.viewer,
          ...(u.permissions || {}),
        };
        return {
          ...u,
          isActive: u.isActive !== false,
          permissions: normalizedPerms,
          rolePreset: inferRolePreset(normalizedPerms),
        };
      });
  } catch {
    return [];
  }
}

export function saveAuthUsers(users: AuthUserRecord[]): boolean {
  try {
    localStorage.setItem(AUTH_USERS_KEY, JSON.stringify(users));
    return true;
  } catch {
    return false;
  }
}

export async function ensureSeededAuthUsers(): Promise<AuthUserRecord[]> {
  const existing = loadAuthUsers();
  if (existing.length > 0) return existing;

  const salt = generateSaltHex();
  const passwordHash = await hashPassword(DEFAULT_SEED_INITIAL_SECRET, salt);
  const now = new Date().toISOString();
  const seededAdmin: AuthUserRecord = {
    id: 'bma-default-acer4551',
    username: DEFAULT_SEED_USERNAME,
    displayName: 'ผู้ดูแลระบบหลัก (acer4551)',
    positionTitle: 'เจ้าหน้าที่ดูแลระบบออกบัตร สพส.',
    rolePreset: 'admin',
    salt,
    passwordHash,
    isActive: true,
    permissions: { ...ALL_PERMISSIONS_TRUE },
    createdAt: now,
    passwordUpdatedAt: now,
  };
  saveAuthUsers([seededAdmin]);
  return [seededAdmin];
}

export async function createUserRecord(params: {
  username: string;
  password: string;
  displayName: string;
  positionTitle: string;
  permissions: UserPermissions;
}): Promise<AuthUserRecord> {
  const salt = generateSaltHex();
  const passwordHash = await hashPassword(params.password, salt);
  const now = new Date().toISOString();
  const normalizedPerms = { ...params.permissions };
  return {
    id: crypto.randomUUID(),
    username: params.username.trim(),
    displayName: params.displayName.trim() || params.username.trim(),
    positionTitle: params.positionTitle.trim() || 'เจ้าหน้าที่ปฏิบัติงาน',
    rolePreset: inferRolePreset(normalizedPerms),
    salt,
    passwordHash,
    isActive: true,
    permissions: normalizedPerms,
    createdAt: now,
    passwordUpdatedAt: now,
  };
}

export async function verifyUserPassword(user: AuthUserRecord, candidate: string): Promise<boolean> {
  const candidateHash = await hashPassword(candidate, user.salt);
  return timingSafeEqualString(candidateHash, user.passwordHash);
}

export function loadActiveSession(): AuthSession | null {
  try {
    const temp = sessionStorage.getItem(AUTH_SESSION_TEMP_KEY);
    if (temp) {
      const parsed = JSON.parse(temp) as AuthSession;
      if (parsed?.userId && parsed?.username) return parsed;
    }
    const persisted = localStorage.getItem(AUTH_SESSION_LOCAL_KEY);
    if (persisted) {
      const parsed = JSON.parse(persisted) as AuthSession;
      if (parsed?.userId && parsed?.username) return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveActiveSession(session: AuthSession): void {
  try {
    if (session.rememberMe) {
      localStorage.setItem(AUTH_SESSION_LOCAL_KEY, JSON.stringify(session));
      sessionStorage.removeItem(AUTH_SESSION_TEMP_KEY);
    } else {
      sessionStorage.setItem(AUTH_SESSION_TEMP_KEY, JSON.stringify(session));
      localStorage.removeItem(AUTH_SESSION_LOCAL_KEY);
    }
  } catch {
    // ignore storage quota errors
  }
}

export function clearActiveSession(): void {
  try {
    localStorage.removeItem(AUTH_SESSION_LOCAL_KEY);
    sessionStorage.removeItem(AUTH_SESSION_TEMP_KEY);
  } catch {
    // ignore
  }
}

export function loadSecurityPolicy(): SecurityPolicy {
  try {
    const raw = localStorage.getItem(AUTH_POLICY_KEY);
    if (!raw) return DEFAULT_SECURITY_POLICY;
    const parsed = JSON.parse(raw) as Partial<SecurityPolicy>;
    return {
      idleLockMinutes:
        parsed.idleLockMinutes === 0 ||
        parsed.idleLockMinutes === 15 ||
        parsed.idleLockMinutes === 30 ||
        parsed.idleLockMinutes === 60
          ? parsed.idleLockMinutes
          : DEFAULT_SECURITY_POLICY.idleLockMinutes,
      maxFailedAttempts:
        typeof parsed.maxFailedAttempts === 'number' && parsed.maxFailedAttempts >= 3
          ? parsed.maxFailedAttempts
          : DEFAULT_SECURITY_POLICY.maxFailedAttempts,
      lockoutSeconds:
        typeof parsed.lockoutSeconds === 'number' && parsed.lockoutSeconds >= 10
          ? parsed.lockoutSeconds
          : DEFAULT_SECURITY_POLICY.lockoutSeconds,
    };
  } catch {
    return DEFAULT_SECURITY_POLICY;
  }
}

export function saveSecurityPolicy(policy: SecurityPolicy): void {
  try {
    localStorage.setItem(AUTH_POLICY_KEY, JSON.stringify(policy));
  } catch {
    // ignore
  }
}

export function loadLoginAttemptState(): LoginAttemptState {
  try {
    const raw = localStorage.getItem(AUTH_ATTEMPTS_KEY);
    if (!raw) return { failedCount: 0, lockedUntilMs: 0 };
    const parsed = JSON.parse(raw) as Partial<LoginAttemptState>;
    const now = Date.now();
    const lockedUntilMs = typeof parsed.lockedUntilMs === 'number' ? parsed.lockedUntilMs : 0;
    if (lockedUntilMs > 0 && now >= lockedUntilMs) {
      return { failedCount: 0, lockedUntilMs: 0 };
    }
    return {
      failedCount: typeof parsed.failedCount === 'number' ? parsed.failedCount : 0,
      lockedUntilMs,
    };
  } catch {
    return { failedCount: 0, lockedUntilMs: 0 };
  }
}

export function saveLoginAttemptState(state: LoginAttemptState): void {
  try {
    localStorage.setItem(AUTH_ATTEMPTS_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function loadAuditLog(): SecurityAuditEntry[] {
  try {
    const raw = localStorage.getItem(AUTH_AUDIT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, 60);
  } catch {
    return [];
  }
}

export function appendAuditLog(
  username: string,
  action: SecurityAuditAction,
  detail: string,
): SecurityAuditEntry[] {
  const entry: SecurityAuditEntry = {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    username,
    action,
    detail,
  };
  const next = [entry, ...loadAuditLog()].slice(0, 60);
  try {
    localStorage.setItem(AUTH_AUDIT_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
