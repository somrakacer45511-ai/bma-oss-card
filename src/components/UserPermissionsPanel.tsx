import {
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  History,
  KeyRound,
  Lock,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserCog,
  UserPlus,
} from 'lucide-react';
import { useState } from 'react';
import type {
  AuthUserRecord,
  PermissionKey,
  SecurityAuditEntry,
  SecurityPolicy,
  UserPermissions,
  UserRolePreset,
} from '../types/auth';
import {
  PERMISSION_META,
  ROLE_PERMISSION_PRESETS,
  ROLE_PRESET_META,
  createUserRecord,
  generateSaltHex,
  hashPassword,
  inferRolePreset,
} from '../utils/auth';

interface UserPermissionsPanelProps {
  currentUser: AuthUserRecord;
  users: AuthUserRecord[];
  securityPolicy: SecurityPolicy;
  auditLog: SecurityAuditEntry[];
  onUpdateUsers: (next: AuthUserRecord[], auditAction?: { action: 'user_created' | 'user_updated' | 'password_changed'; detail: string }) => void;
  onUpdatePolicy: (next: SecurityPolicy) => void;
  onLockNow: () => void;
  onNotify: (type: 'success' | 'info' | 'warning' | 'error', message: string) => void;
}

const AUDIT_ACTION_LABELS: Record<SecurityAuditEntry['action'], string> = {
  login_success: 'เข้าสู่ระบบสำเร็จ',
  login_failed: 'รหัสผ่านไม่ถูกต้อง',
  logout: 'ออกจากระบบ',
  lock_screen: 'ล็อกหน้าจอ',
  user_created: 'เพิ่มผู้ใช้ใหม่',
  user_updated: 'ปรับสิทธิ์/ข้อมูลผู้ใช้',
  password_changed: 'เปลี่ยนรหัสผ่าน',
  card_saved: 'บันทึกข้อมูลบัตร',
  card_deleted: 'ลบข้อมูลบัตร',
  printed: 'สั่งพิมพ์เอกสาร',
  backup_restored: 'กู้คืนไฟล์ระบบ',
};

export function UserPermissionsPanel({
  currentUser,
  users,
  securityPolicy,
  auditLog,
  onUpdateUsers,
  onUpdatePolicy,
  onLockNow,
  onNotify,
}: UserPermissionsPanelProps) {
  const [selectedUserId, setSelectedUserId] = useState<string>(() => currentUser.id);
  const [creatingNew, setCreatingNew] = useState(false);

  // Create user state
  const [newUsername, setNewUsername] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newPositionTitle, setNewPositionTitle] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRolePreset, setNewRolePreset] = useState<Exclude<UserRolePreset, 'custom'>>('operator');
  const [showNewPassword, setShowNewPassword] = useState(false);

  // Password reset state
  const [pwOpenForId, setPwOpenForId] = useState<string | null>(null);
  const [nextPw, setNextPw] = useState('');
  const [nextPwConfirm, setNextPwConfirm] = useState('');
  const [showNextPw, setShowNextPw] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);

  const selectedUser = users.find((u) => u.id === selectedUserId) || users[0] || currentUser;

  function countEnabledPermissions(perms: UserPermissions): number {
    return Object.values(perms).filter(Boolean).length;
  }

  function hasOtherActiveAdmin(targetId: string): boolean {
    return users.some((u) => u.id !== targetId && u.isActive && u.permissions.manageUsers);
  }

  function handleTogglePermission(user: AuthUserRecord, key: PermissionKey) {
    const nextVal = !user.permissions[key];
    if (key === 'manageUsers' && !nextVal && !hasOtherActiveAdmin(user.id)) {
      onNotify(
        'warning',
        'ต้องมีผู้ดูแลระบบที่เปิดสิทธิ์จัดการผู้ใช้อย่างน้อย 1 บัญชี (กรุณาเพิ่มบัญชีแอดมินอื่นก่อนปิดสิทธิ์นี้)',
      );
      return;
    }

    const nextPerms: UserPermissions = {
      ...user.permissions,
      [key]: nextVal,
    };
    const nextRole = inferRolePreset(nextPerms);
    const updated = users.map((u) =>
      u.id === user.id ? { ...u, permissions: nextPerms, rolePreset: nextRole } : u,
    );
    const permLabel = PERMISSION_META.find((m) => m.key === key)?.label || key;
    onUpdateUsers(updated, {
      action: 'user_updated',
      detail: `${nextVal ? 'เปิด' : 'ปิด'}สิทธิ์ "${permLabel}" ให้บัญชี ${user.username}`,
    });
    onNotify('info', `${nextVal ? 'เปิดใช้งาน' : 'ปิดสิทธิ์'} "${permLabel}" สำหรับ ${user.username} แล้ว`);
  }

  function handleApplyRolePreset(user: AuthUserRecord, preset: Exclude<UserRolePreset, 'custom'>) {
    const presetPerms = { ...ROLE_PERMISSION_PRESETS[preset] };
    if (!presetPerms.manageUsers && !hasOtherActiveAdmin(user.id)) {
      onNotify(
        'warning',
        'ไม่สามารถลดสิทธิ์ผู้ดูแลระบบคนสุดท้ายได้ กรุณาสร้างผู้ดูแลระบบเพิ่มอีก 1 บัญชีก่อน',
      );
      return;
    }

    const updated = users.map((u) =>
      u.id === user.id ? { ...u, permissions: presetPerms, rolePreset: preset } : u,
    );
    onUpdateUsers(updated, {
      action: 'user_updated',
      detail: `ปรับกลุ่มสิทธิ์ "${ROLE_PRESET_META[preset].shortLabel}" ให้บัญชี ${user.username}`,
    });
    onNotify('success', `ตั้งค่ากลุ่มสิทธิ์ "${ROLE_PRESET_META[preset].label}" ให้ ${user.username} แล้ว`);
  }

  function handleToggleActive(user: AuthUserRecord) {
    const nextActive = !user.isActive;
    if (!nextActive && user.id === currentUser.id) {
      onNotify('warning', 'ไม่สามารถระงับบัญชีที่กำลังล็อกอินใช้งานอยู่ได้');
      return;
    }
    if (!nextActive && user.permissions.manageUsers && !hasOtherActiveAdmin(user.id)) {
      onNotify('warning', 'ต้องมีผู้ดูแลระบบที่เปิดใช้งานอยู่อย่างน้อย 1 บัญชี');
      return;
    }
    const updated = users.map((u) => (u.id === user.id ? { ...u, isActive: nextActive } : u));
    onUpdateUsers(updated, {
      action: 'user_updated',
      detail: `${nextActive ? 'เปิดใช้งาน' : 'ระงับการใช้งาน'}บัญชี ${user.username}`,
    });
    onNotify('info', `${nextActive ? 'เปิดใช้งาน' : 'ระงับ'}บัญชี ${user.username} แล้ว`);
  }

  function handleUpdateProfileMeta(user: AuthUserRecord, patch: { displayName?: string; positionTitle?: string }) {
    const updated = users.map((u) => (u.id === user.id ? { ...u, ...patch } : u));
    onUpdateUsers(updated);
  }

  async function handleSavePassword(user: AuthUserRecord) {
    if (nextPw.trim().length < 4) {
      onNotify('error', 'รหัสผ่านต้องมีอย่างน้อย 4 ตัวอักษร');
      return;
    }
    if (nextPw !== nextPwConfirm) {
      onNotify('error', 'รหัสผ่านใหม่และการยืนยันรหัสผ่านไม่ตรงกัน');
      return;
    }
    const salt = generateSaltHex();
    const passwordHash = await hashPassword(nextPw, salt);
    const now = new Date().toISOString();
    const updated = users.map((u) =>
      u.id === user.id ? { ...u, salt, passwordHash, passwordUpdatedAt: now } : u,
    );
    onUpdateUsers(updated, {
      action: 'password_changed',
      detail: `อัปเดตรหัสผ่านใหม่ให้บัญชี ${user.username}`,
    });
    setPwOpenForId(null);
    setNextPw('');
    setNextPwConfirm('');
    onNotify('success', `บันทึกรหัสผ่านใหม่ของ ${user.username} เรียบร้อยแล้ว`);
  }

  async function handleCreateNewUser(e: React.FormEvent) {
    e.preventDefault();
    const cleanUser = newUsername.trim();
    if (!/^[a-zA-Z0-9._-]{3,32}$/.test(cleanUser)) {
      onNotify('error', 'ชื่อผู้ใช้งานควรเป็นภาษาอังกฤษหรือตัวเลข 3–32 ตัวอักษร');
      return;
    }
    if (users.some((u) => u.username.toLowerCase() === cleanUser.toLowerCase())) {
      onNotify('error', `มีชื่อผู้ใช้งาน "${cleanUser}" อยู่ในระบบแล้ว`);
      return;
    }
    if (newPassword.length < 4) {
      onNotify('error', 'กรุณาตั้งรหัสผ่านอย่างน้อย 4 ตัวอักษร');
      return;
    }
    const created = await createUserRecord({
      username: cleanUser,
      password: newPassword,
      displayName: newDisplayName.trim() || cleanUser,
      positionTitle: newPositionTitle.trim() || 'เจ้าหน้าที่ปฏิบัติงาน',
      permissions: { ...ROLE_PERMISSION_PRESETS[newRolePreset] },
    });
    onUpdateUsers([...users, created], {
      action: 'user_created',
      detail: `สร้างบัญชีผู้ใช้ใหม่ ${created.username} (${ROLE_PRESET_META[newRolePreset].shortLabel})`,
    });
    setSelectedUserId(created.id);
    setCreatingNew(false);
    setNewUsername('');
    setNewDisplayName('');
    setNewPositionTitle('');
    setNewPassword('');
    onNotify('success', `สร้างบัญชี "${created.username}" สำเร็จแล้ว`);
  }

  function handleDeleteUser(user: AuthUserRecord) {
    if (user.id === currentUser.id) {
      onNotify('warning', 'ไม่สามารถลบบัญชีที่กำลังใช้งานอยู่ได้');
      return;
    }
    if (user.permissions.manageUsers && !hasOtherActiveAdmin(user.id)) {
      onNotify('warning', 'ไม่สามารถลบผู้ดูแลระบบคนสุดท้ายได้');
      return;
    }
    const next = users.filter((u) => u.id !== user.id);
    onUpdateUsers(next, {
      action: 'user_updated',
      detail: `ลบบัญชีผู้ใช้ ${user.username}`,
    });
    setSelectedUserId(currentUser.id);
    onNotify('info', `ลบบัญชี ${user.username} แล้ว`);
  }

  return (
    <section className="panel-card rbac-panel-card" aria-label="การจัดการผู้ใช้งานและสิทธิ์">
      <div className="panel-header">
        <div>
          <div className="panel-title-row">
            <h2 className="panel-title">ความปลอดภัย บัญชีผู้ใช้ & การกำหนดสิทธิ์ (RBAC)</h2>
            <span className="cat-badge edit">ความปลอดภัย</span>
          </div>
          <p className="panel-subtitle">
            ตั้งค่าว่าแต่ละบัญชี (เช่น <strong>{currentUser.username}</strong>) สามารถเพิ่ม แก้ไข ลบ ออกแบบ นำเข้า หรือสั่งพิมพ์อะไรได้บ้าง
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          <button
            type="button"
            className="btn btn-soft btn-sm"
            onClick={onLockNow}
            title="ล็อกหน้าจอทันทีเมื่อไม่ได้อยู่หน้าเครื่อง"
          >
            <Lock size={13} /> ล็อกหน้าจอทันที
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setCreatingNew((v) => !v)}
          >
            <UserPlus size={14} /> {creatingNew ? 'ปิดฟอร์มเพิ่มผู้ใช้' : 'เพิ่มผู้ใช้งานใหม่'}
          </button>
        </div>
      </div>

      <div className="panel-body form-stack">
        {/* CREATE NEW USER FORM */}
        {creatingNew && (
          <form onSubmit={(e) => void handleCreateNewUser(e)} className="rbac-create-card">
            <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--ink-strong)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
              <UserPlus size={15} color="var(--brand-primary)" /> สร้างบัญชีเจ้าหน้าที่ใหม่
            </div>
            <div className="form-grid-2">
              <div className="field-group">
                <label className="field-label" htmlFor="new-user-username">
                  ชื่อผู้ใช้งาน (Username) <span className="required-star">*</span>
                </label>
                <input
                  id="new-user-username"
                  type="text"
                  className="input-control"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="เช่น staff01"
                  required
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="new-user-pw">
                  รหัสผ่านตั้งต้น <span className="required-star">*</span>
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="new-user-pw"
                    type={showNewPassword ? 'text' : 'password'}
                    className="input-control"
                    style={{ paddingRight: 36 }}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="อย่างน้อย 4 ตัวอักษร"
                    required
                  />
                  <button
                    type="button"
                    className="login-eye-btn"
                    onClick={() => setShowNewPassword((v) => !v)}
                    aria-label="แสดง/ซ่อนรหัสผ่าน"
                  >
                    {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="new-user-display">
                  ชื่อที่แสดงในระบบ
                </label>
                <input
                  id="new-user-display"
                  type="text"
                  className="input-control"
                  value={newDisplayName}
                  onChange={(e) => setNewDisplayName(e.target.value)}
                  placeholder="เช่น เจ้าหน้าที่กลุ่มงานควบคุมโรค"
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="new-user-role">
                  กลุ่มสิทธิ์เริ่มต้น
                </label>
                <select
                  id="new-user-role"
                  className="input-control"
                  value={newRolePreset}
                  onChange={(e) => setNewRolePreset(e.target.value as Exclude<UserRolePreset, 'custom'>)}
                >
                  <option value="operator">{ROLE_PRESET_META.operator.label}</option>
                  <option value="designer">{ROLE_PRESET_META.designer.label}</option>
                  <option value="viewer">{ROLE_PRESET_META.viewer.label}</option>
                  <option value="admin">{ROLE_PRESET_META.admin.label}</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 10 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setCreatingNew(false)}
              >
                ยกเลิก
              </button>
              <button type="submit" className="btn btn-primary btn-sm">
                <Plus size={14} /> บันทึกบัญชีใหม่
              </button>
            </div>
          </form>
        )}

        {/* USER LIST + SELECTED PERMISSIONS EDITOR */}
        <div className="rbac-split-layout">
          {/* LEFT: ACCOUNTS LIST */}
          <div className="rbac-user-list">
            <div className="field-label" style={{ marginBottom: 4 }}>
              บัญชีผู้ใช้งาน ({users.length} บัญชี)
            </div>
            {users.map((u) => {
              const isSelected = u.id === selectedUser.id;
              const isCurrent = u.id === currentUser.id;
              const enabledCount = countEnabledPermissions(u.permissions);
              const presetMeta = ROLE_PRESET_META[u.rolePreset];
              return (
                <button
                  key={u.id}
                  type="button"
                  className={`rbac-user-item ${isSelected ? 'active' : ''} ${!u.isActive ? 'is-disabled' : ''}`}
                  onClick={() => setSelectedUserId(u.id)}
                >
                  <div className="rbac-avatar">
                    {u.username.slice(0, 2).toUpperCase()}
                  </div>
                  <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 13, color: 'var(--ink-strong)' }}>{u.username}</strong>
                      {isCurrent && <span className="rbac-mini-tag self">กำลังใช้งาน</span>}
                      {!u.isActive && <span className="rbac-mini-tag suspended">ระงับ</span>}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {u.displayName}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--brand-primary)', fontWeight: 600, marginTop: 2 }}>
                      {presetMeta.shortLabel} · {enabledCount}/8 สิทธิ์
                    </div>
                  </div>
                </button>
              );
            })}

            {/* AUTO-LOCK POLICY SELECTOR */}
            <div className="rbac-policy-box">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 12.5, color: 'var(--ink-strong)' }}>
                <Clock size={14} color="var(--brand-primary)" /> ล็อกหน้าจออัตโนมัติเมื่อไม่ใช้งาน
              </div>
              <select
                className="input-control"
                style={{ marginTop: 6, height: 34, fontSize: 12.5 }}
                value={securityPolicy.idleLockMinutes}
                onChange={(e) => {
                  const mins = Number(e.target.value) as SecurityPolicy['idleLockMinutes'];
                  onUpdatePolicy({ ...securityPolicy, idleLockMinutes: mins });
                  onNotify('info', mins === 0 ? 'ปิดการล็อกหน้าจออัตโนมัติแล้ว' : `ตั้งเวลาล็อกหน้าจออัตโนมัติเมื่อไม่เคลื่อนไหว ${mins} นาที`);
                }}
                aria-label="ระยะเวลาล็อกหน้าจออัตโนมัติ"
              >
                <option value={15}>ไม่เคลื่อนไหวเกิน 15 นาที</option>
                <option value={30}>ไม่เคลื่อนไหวเกิน 30 นาที (แนะนำ)</option>
                <option value={60}>ไม่เคลื่อนไหวเกิน 60 นาที</option>
                <option value={0}>ปิดการล็อกอัตโนมัติ</option>
              </select>
            </div>
          </div>

          {/* RIGHT: SELECTED USER PERMISSIONS & PASSWORD */}
          <div className="rbac-editor-card">
            <div className="rbac-editor-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className="rbac-avatar lg">
                  {selectedUser.username.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <h3 style={{ margin: 0, fontSize: 15.5, color: 'var(--ink-strong)' }}>
                      {selectedUser.username}
                    </h3>
                    <span className={`cat-badge ${selectedUser.permissions.manageUsers ? 'work' : 'upload'}`}>
                      {ROLE_PRESET_META[selectedUser.rolePreset].shortLabel}
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                    เข้าสู่ระบบล่าสุด:{' '}
                    {selectedUser.lastLoginAt
                      ? new Date(selectedUser.lastLoginAt).toLocaleString('th-TH')
                      : 'ยังไม่มีประวัติ'}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-soft btn-xs"
                  onClick={() => {
                    setPwOpenForId((prev) => (prev === selectedUser.id ? null : selectedUser.id));
                    setNextPw('');
                    setNextPwConfirm('');
                  }}
                >
                  <KeyRound size={12} /> เปลี่ยนรหัสผ่าน
                </button>
                <button
                  type="button"
                  className={`btn btn-xs ${selectedUser.isActive ? 'btn-secondary' : 'btn-primary'}`}
                  onClick={() => handleToggleActive(selectedUser)}
                >
                  <UserCheck size={12} /> {selectedUser.isActive ? 'ระงับบัญชี' : 'เปิดใช้งาน'}
                </button>
                {selectedUser.id !== currentUser.id && (
                  <button
                    type="button"
                    className="btn btn-danger-outline btn-xs"
                    onClick={() => handleDeleteUser(selectedUser)}
                    aria-label="ลบบัญชีผู้ใช้"
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
            </div>

            {/* CHANGE PASSWORD COLLAPSIBLE */}
            {pwOpenForId === selectedUser.id && (
              <div className="rbac-password-box">
                <div style={{ fontWeight: 700, fontSize: 12.5, marginBottom: 6, color: 'var(--ink-strong)' }}>
                  กำหนดรหัสผ่านใหม่สำหรับ {selectedUser.username} (เข้ารหัส PBKDF2 + Salt อัตโนมัติ)
                </div>
                <div className="form-grid-2">
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showNextPw ? 'text' : 'password'}
                      className="input-control"
                      style={{ paddingRight: 36 }}
                      value={nextPw}
                      onChange={(e) => setNextPw(e.target.value)}
                      placeholder="รหัสผ่านใหม่ (อย่างน้อย 4 ตัว)"
                    />
                    <button
                      type="button"
                      className="login-eye-btn"
                      onClick={() => setShowNextPw((v) => !v)}
                      aria-label="แสดง/ซ่อนรหัสผ่านใหม่"
                    >
                      {showNextPw ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  <input
                    type={showNextPw ? 'text' : 'password'}
                    className="input-control"
                    value={nextPwConfirm}
                    onChange={(e) => setNextPwConfirm(e.target.value)}
                    placeholder="พิมพ์รหัสผ่านใหม่อีกครั้ง"
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6, marginTop: 8 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-xs"
                    onClick={() => setPwOpenForId(null)}
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-xs"
                    onClick={() => void handleSavePassword(selectedUser)}
                  >
                    <ShieldCheck size={12} /> บันทึกรหัสผ่านใหม่
                  </button>
                </div>
              </div>
            )}

            {/* USER DISPLAY NAME / POSITION */}
            <div className="form-grid-2">
              <div className="field-group">
                <label className="field-label" htmlFor="rbac-display-name">
                  ชื่อที่แสดงในระบบ
                </label>
                <input
                  id="rbac-display-name"
                  type="text"
                  className="input-control"
                  value={selectedUser.displayName}
                  onChange={(e) => handleUpdateProfileMeta(selectedUser, { displayName: e.target.value })}
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="rbac-pos-title">
                  ตำแหน่ง / หน้าที่รับผิดชอบ
                </label>
                <input
                  id="rbac-pos-title"
                  type="text"
                  className="input-control"
                  value={selectedUser.positionTitle}
                  onChange={(e) => handleUpdateProfileMeta(selectedUser, { positionTitle: e.target.value })}
                />
              </div>
            </div>

            {/* QUICK ROLE PRESETS */}
            <div className="field-group">
              <span className="field-label">
                <UserCog size={13} style={{ verticalAlign: 'text-bottom', marginRight: 4 }} />
                กำหนดชุดสิทธิ์สำเร็จรูป (คลิกเปลี่ยนได้ทันที)
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {(['admin', 'operator', 'designer', 'viewer'] as const).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className={`filter-pill ${selectedUser.rolePreset === preset ? 'active' : ''}`}
                    onClick={() => handleApplyRolePreset(selectedUser, preset)}
                  >
                    {ROLE_PRESET_META[preset].shortLabel}
                  </button>
                ))}
              </div>
            </div>

            {/* 8 GRANULAR PERMISSION SWITCHES */}
            <div className="field-group">
              <div className="field-label-row">
                <span className="field-label">กำหนดสิทธิ์อนุญาตเฉพาะด้าน ({countEnabledPermissions(selectedUser.permissions)}/8)</span>
                <span style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                  มีผลบังคับใช้ทันทีกับเมนูและปุ่มทำงานทั้งหมด
                </span>
              </div>

              <div className="rbac-permissions-grid">
                {PERMISSION_META.map((perm) => {
                  const checked = Boolean(selectedUser.permissions[perm.key]);
                  return (
                    <label
                      key={perm.key}
                      className={`rbac-perm-tile ${checked ? 'is-on' : 'is-off'}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleTogglePermission(selectedUser, perm.key)}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                          <strong style={{ fontSize: 12.5, color: 'var(--ink-strong)' }}>{perm.label}</strong>
                          {checked ? (
                            <CheckCircle2 size={14} color="var(--brand-primary)" style={{ flexShrink: 0 }} />
                          ) : (
                            <ShieldAlert size={14} color="#94a3b8" style={{ flexShrink: 0 }} />
                          )}
                        </div>
                        <p style={{ margin: '2px 0 0', fontSize: 11, color: 'var(--ink-muted)', lineHeight: 1.4 }}>
                          {perm.description}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* SECURITY AUDIT LOG COLLAPSIBLE */}
        <div className="rbac-audit-box">
          <button
            type="button"
            className="btn btn-soft btn-xs"
            onClick={() => setAuditOpen((v) => !v)}
            style={{ width: '100%', justifyContent: 'space-between' }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <History size={13} /> บันทึกประวัติการใช้งานและความปลอดภัยล่าสุด ({auditLog.length} เหตุการณ์)
            </span>
            <span>{auditOpen ? 'ซ่อนรายการ' : 'เปิดดูประวัติ'}</span>
          </button>

          {auditOpen && (
            <div className="rbac-audit-list">
              {auditLog.length === 0 ? (
                <div style={{ padding: 12, textAlign: 'center', fontSize: 12, color: 'var(--ink-muted)' }}>
                  ยังไม่มีรายการบันทึกกิจกรรม
                </div>
              ) : (
                auditLog.slice(0, 20).map((entry) => (
                  <div key={entry.id} className="rbac-audit-row">
                    <span className={`rbac-audit-badge ${entry.action === 'login_failed' || entry.action === 'card_deleted' ? 'warn' : 'ok'}`}>
                      {AUDIT_ACTION_LABELS[entry.action]}
                    </span>
                    <span style={{ fontWeight: 600, color: 'var(--ink-strong)' }}>{entry.username}</span>
                    <span style={{ flex: 1, color: 'var(--ink-body)' }}>{entry.detail}</span>
                    <span style={{ fontSize: 11, color: 'var(--ink-subtle)', whiteSpace: 'nowrap' }}>
                      {new Date(entry.timestamp).toLocaleString('th-TH')}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
