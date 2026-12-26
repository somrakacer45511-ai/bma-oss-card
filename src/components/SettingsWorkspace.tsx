import {
  ChevronDown,
  Database,
  Download,
  Image as ImageIcon,
  Lock,
  PenTool,
  Printer,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useRef, useState } from 'react';
import {
  ART_BACKDROP_OPTIONS,
  DEFAULT_ISSUER_POSITION,
  DEFAULT_ISSUING_OFFICE,
  DEFAULT_LOGO_SRC,
  ISSUER_POSITION_PRESETS,
} from '../data/seedCards';
import type {
  AuthUserRecord,
  SecurityAuditEntry,
  SecurityPolicy,
  UserPermissions,
} from '../types/auth';
import type {
  AppSettings,
  BackdropIntensity,
  BackdropStyle,
  CutGuideStyle,
  PrintLayoutMode,
  StorageStats,
} from '../types/card';
import { ALL_PERMISSIONS_TRUE, ROLE_PRESET_META } from '../utils/auth';
import { UserPermissionsPanel } from './UserPermissionsPanel';

interface SettingsWorkspaceProps {
  settings: AppSettings;
  storageStats: StorageStats;
  savedProfilesCount?: number;
  draftVaultCount?: number;
  permissions?: UserPermissions;
  currentUser?: AuthUserRecord;
  users?: AuthUserRecord[];
  securityPolicy?: SecurityPolicy;
  auditLog?: SecurityAuditEntry[];
  onUpdateUsers?: (
    next: AuthUserRecord[],
    auditAction?: { action: 'user_created' | 'user_updated' | 'password_changed'; detail: string },
  ) => void;
  onUpdatePolicy?: (next: SecurityPolicy) => void;
  onLockNow?: () => void;
  onUpdateSettings: (next: AppSettings) => void;
  onOpenIssuerSignature: () => void;
  onManualBackup: () => void;
  onExportFullSystem?: () => void;
  onImportFullSystem?: (file: File) => void;
  onClearAllCards: () => void;
  onNotify: (type: 'success' | 'info' | 'warning' | 'error', message: string) => void;
}

const BACKDROP_OPTIONS: Array<{ id: BackdropStyle; label: string; desc: string }> = [
  { id: 'bangkok-hybrid', label: 'ตรา กทม. + ทิวทัศน์กรุงเทพฯ', desc: 'แนะนำ · หรูหราเป็นทางการ' },
  { id: 'bma-seal', label: 'เฉพาะลายน้ำตรา กทม.', desc: 'เรียบง่าย มินิมอล' },
  { id: 'bangkok-skyline', label: 'เฉพาะเส้นสถานที่กรุงเทพฯ', desc: 'วัดอรุณ · เสาชิงช้า · สะพานพระราม 8' },
  { id: 'clean', label: 'พื้นเรียบมาตรฐาน', desc: 'ไม่แสดงภาพพื้นหลัง' },
];

type SettingsTab = 'issuer' | 'backdrop' | 'print' | 'security';

export function SettingsWorkspace({
  settings,
  storageStats,
  savedProfilesCount = 0,
  draftVaultCount = 0,
  permissions = ALL_PERMISSIONS_TRUE,
  currentUser,
  users,
  securityPolicy,
  auditLog = [],
  onUpdateUsers,
  onUpdatePolicy,
  onLockNow,
  onUpdateSettings,
  onOpenIssuerSignature,
  onManualBackup,
  onExportFullSystem,
  onImportFullSystem,
  onClearAllCards,
  onNotify,
}: SettingsWorkspaceProps) {
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const systemImportRef = useRef<HTMLInputElement | null>(null);
  const [posDropdownOpen, setPosDropdownOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<SettingsTab>('issuer');

  const canManageUsers = Boolean(permissions.manageUsers);
  const canManageIssuer = Boolean(permissions.manageIssuerSettings);
  const canBackup = Boolean(permissions.backupRestore);
  const canDelete = Boolean(permissions.deleteCards);
  const canChangeBackdrop = canManageIssuer || Boolean(permissions.designTemplates);

  function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    if (!canManageIssuer) {
      onNotify('warning', 'บัญชีของคุณไม่มีสิทธิ์เปลี่ยนตราหน่วยงาน');
      return;
    }
    const file = e.target.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      onNotify('error', 'ขนาดไฟล์โลโก้ต้องไม่เกิน 2 MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateSettings({ ...settings, logoSrc: reader.result });
        onNotify('success', 'อัปเดตตราสัญลักษณ์บนบัตรและใบรับรองแล้ว');
      }
    };
    reader.readAsDataURL(file);
  }

  function updateCalibration<K extends keyof AppSettings['calibration']>(
    key: K,
    val: AppSettings['calibration'][K],
  ) {
    if (!canManageIssuer) {
      onNotify('warning', 'บัญชีของคุณไม่มีสิทธิ์ปรับตั้งค่าระยะพิมพ์');
      return;
    }
    onUpdateSettings({
      ...settings,
      calibration: {
        ...settings.calibration,
        [key]: val,
      },
    });
  }

  function updateIssuingOffice(nextOffice: string) {
    if (!canManageIssuer) return;
    onUpdateSettings({
      ...settings,
      issuingOffice: nextOffice,
      template: {
        ...settings.template,
        frontSubDepartment: nextOffice,
      },
    });
  }

  const usedKb = Math.round(storageStats.estimatedBytes / 1024);

  return (
    <div className="form-stack">
      <div className="settings-tabs-bar" role="tablist" aria-label="หมวดหมู่ตั้งค่าระบบ">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'issuer'}
          className={`settings-tab-btn ${activeTab === 'issuer' ? 'active' : ''}`}
          onClick={() => setActiveTab('issuer')}
        >
          <PenTool size={15} /> ข้อมูลผู้ออกบัตร &amp; ตรา
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'backdrop'}
          className={`settings-tab-btn ${activeTab === 'backdrop' ? 'active' : ''}`}
          onClick={() => setActiveTab('backdrop')}
        >
          <Sparkles size={15} /> ภาพพื้นหลัง กทม. (10 แบบ)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'print'}
          className={`settings-tab-btn ${activeTab === 'print' ? 'active' : ''}`}
          onClick={() => setActiveTab('print')}
        >
          <Printer size={15} /> ปรับระยะพิมพ์ A4
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'security'}
          className={`settings-tab-btn ${activeTab === 'security' ? 'active' : ''}`}
          onClick={() => setActiveTab('security')}
        >
          <ShieldCheck size={15} /> ผู้ใช้ &amp; สำรองฐานข้อมูล
        </button>
      </div>

      {/* FULL-WIDTH RBAC & SECURITY PANEL */}
      {activeTab === 'security' && (
        canManageUsers && currentUser && users && securityPolicy && onUpdateUsers && onUpdatePolicy && onLockNow ? (
          <UserPermissionsPanel
            currentUser={currentUser}
            users={users}
            securityPolicy={securityPolicy}
            auditLog={auditLog}
            onUpdateUsers={onUpdateUsers}
            onUpdatePolicy={onUpdatePolicy}
            onLockNow={onLockNow}
            onNotify={onNotify}
          />
        ) : (
          currentUser && (
            <section className="panel-card" aria-label="สถานะสิทธิ์บัญชีของคุณ">
              <div className="panel-header">
                <div>
                  <div className="panel-title-row">
                    <h2 className="panel-title">บัญชีที่กำลังใช้งาน: {currentUser.username}</h2>
                    <span className="cat-badge upload">
                      {ROLE_PRESET_META[currentUser.rolePreset].shortLabel}
                    </span>
                  </div>
                  <p className="panel-subtitle">
                    บัญชีของคุณไม่ได้รับสิทธิ์จัดการผู้ใช้รายอื่น (Manage Users) สามารถใช้งานตามสิทธิ์ที่ได้รับมอบหมายได้ทันที
                  </p>
                </div>
                {onLockNow && (
                  <button type="button" className="btn btn-soft btn-sm" onClick={onLockNow}>
                    <Lock size={13} /> ล็อกหน้าจอ
                  </button>
                )}
              </div>
            </section>
          )
        )
      )}

      <div
        className={
          activeTab === 'issuer' || activeTab === 'security' ? 'settings-grid' : 'form-stack'
        }
        style={activeTab === 'print' ? { maxWidth: 860 } : undefined}
      >
      {activeTab === 'issuer' && (
        <section className="panel-card">
          <div className="panel-header">
            <div>
              <div className="panel-title-row">
                <h2 className="panel-title">ตราสัญลักษณ์ประจำหน่วยงาน</h2>
                <span className="cat-badge upload">หมวดอัปโหลดตรา</span>
              </div>
              <p className="panel-subtitle">
                ค่าเริ่มต้นคือตรากรุงเทพมหานครความละเอียดสูง รองรับ PNG / JPG / SVG
              </p>
            </div>
            <div
              style={{
                width: 54,
                height: 54,
                borderRadius: 10,
                border: '1px solid var(--border-subtle)',
                padding: 4,
                background: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <img
                src={settings.logoSrc || DEFAULT_LOGO_SRC}
                alt="ตราหน่วยงาน"
                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
              />
            </div>
          </div>

          <div className="panel-body form-stack">
            <input
              ref={logoInputRef}
              type="file"
              accept="image/png,image/jpeg,image/svg+xml"
              style={{ display: 'none' }}
              onChange={handleLogoUpload}
            />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!canManageIssuer}
                onClick={() => logoInputRef.current?.click()}
              >
                <ImageIcon size={15} /> เปลี่ยนตราสัญลักษณ์
              </button>
              {settings.logoSrc !== DEFAULT_LOGO_SRC && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={!canManageIssuer}
                  onClick={() => {
                    onUpdateSettings({ ...settings, logoSrc: DEFAULT_LOGO_SRC });
                    onNotify('info', 'กลับไปใช้ตรากรุงเทพมหานครตั้งต้นแล้ว');
                  }}
                >
                  <RotateCcw size={14} /> ใช้ตรา กทม. ตั้งต้น
                </button>
              )}
            </div>
            <p className="field-hint">
              ตราสัญลักษณ์นี้จะแสดงทั้งบนด้านหลังบัตรประจำตัว ส่วนหัวใบรับรอง A4 และลายน้ำพื้นหลังเว็บ
            </p>
          </div>
        </section>
      )}

      {/* WEBSITE BACKDROP UX/UI SETTINGS */}
      {activeTab === 'backdrop' && (
        <section className="panel-card">
          <div className="panel-header">
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="panel-title-row">
                <h2 className="panel-title">ภาพพื้นหลังหน้าเว็บ กทม. (UX / UI)</h2>
                <span className="cat-badge edit">ธีมหน้าเว็บ</span>
              </div>
              <p className="panel-subtitle">
                เลือกภาพพื้นหลังชุด กทม. &amp; สัตว์ 10 แบบ หรือลายเส้นเวกเตอร์ (ไม่ติดเวลาพิมพ์ A4)
              </p>
            </div>
            <Sparkles size={18} color="var(--brand-primary)" style={{ flexShrink: 0 }} />
          </div>

          <div className="panel-body form-stack">
            <div className="backdrop-section-label">
              ชุดภาพศิลปะ กทม. &amp; สัตว์ (10 แบบ)
            </div>
            <div className="backdrop-art-grid">
              {ART_BACKDROP_OPTIONS.map((opt) => {
                const currentStyle = settings.backdropStyle || 'art-papercut';
                const active = currentStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!canChangeBackdrop}
                    aria-pressed={active}
                    className={`backdrop-art-card ${active ? 'active' : ''}`}
                    onClick={() => {
                      onUpdateSettings({ ...settings, backdropStyle: opt.id });
                      onNotify('info', `เปลี่ยนภาพพื้นหลังเป็น "แบบที่ ${opt.num}: ${opt.label}" แล้ว`);
                    }}
                  >
                    <div className="backdrop-art-thumb-wrap">
                      <img
                        className="backdrop-art-thumb"
                        src={opt.src}
                        loading="lazy"
                        alt={`แบบที่ ${opt.num} ${opt.label}`}
                      />
                      <span className="backdrop-art-badge">แบบที่ {opt.num}</span>
                      {active && <span className="backdrop-art-active-pill">ใช้งานอยู่</span>}
                    </div>
                    <div className="backdrop-art-meta">
                      <strong>{opt.label}</strong>
                      <span>{opt.desc}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="backdrop-section-label">รูปแบบลายเส้นเวกเตอร์ / พื้นเรียบ</div>
            <div className="backdrop-picker-grid">
              {BACKDROP_OPTIONS.map((opt) => {
                const active = (settings.backdropStyle || 'art-papercut') === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!canChangeBackdrop}
                    className={`backdrop-option-btn ${active ? 'active' : ''}`}
                    onClick={() => {
                      onUpdateSettings({ ...settings, backdropStyle: opt.id });
                      onNotify('info', `เปลี่ยนภาพพื้นหลังเป็น "${opt.label}" แล้ว`);
                    }}
                  >
                    <strong>{opt.label}</strong>
                    <span>{opt.desc}</span>
                  </button>
                );
              })}
            </div>

            <div className="field-group">
              <span className="field-label">ระดับความชัดเจนของภาพพื้นหลัง</span>
              <div className="segmented-control" style={{ width: '100%' }}>
                {(
                  [
                    ['subtle', 'อ่อนนุ่ม (มินิมอล)'],
                    ['balanced', 'ปานกลาง (แนะนำ)'],
                    ['rich', 'คมชัดเด่น'],
                  ] as [BackdropIntensity, string][]
                ).map(([lvl, label]) => (
                  <button
                    key={lvl}
                    type="button"
                    disabled={!canChangeBackdrop}
                    className={`segmented-btn ${
                      (settings.backdropIntensity || 'balanced') === lvl ? 'active' : ''
                    }`}
                    style={{ flex: 1 }}
                    onClick={() => onUpdateSettings({ ...settings, backdropIntensity: lvl })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* PRINT CALIBRATION */}
      {activeTab === 'print' && (
        <section className="panel-card">
          <div className="panel-header">
            <div>
              <div className="panel-title-row">
                <h2 className="panel-title">ปรับเทียบระยะพิมพ์ A4 & เส้นตัดบัตร</h2>
                <span className="cat-badge edit">หมวดแก้ไข</span>
              </div>
              <p className="panel-subtitle">
                ชดเชยระยะเครื่องพิมพ์ (mm) และเลือกรูปแบบเส้นตัดบัตรขนาด 8.5 × 5.5 ซม.
              </p>
            </div>
            <Sliders size={18} color="var(--brand-primary)" />
          </div>

          <div className="panel-body form-stack">
            <div className="form-grid-2">
              <div className="field-group">
                <label className="field-label" htmlFor="cal-x">
                  ชดเชยแนวนอน ({settings.calibration.offsetXmm > 0 ? '+' : ''}
                  {settings.calibration.offsetXmm} มม.)
                </label>
                <input
                  id="cal-x"
                  type="range"
                  className="range-slider"
                  min={-6}
                  max={6}
                  step={0.5}
                  disabled={!canManageIssuer}
                  value={settings.calibration.offsetXmm}
                  onChange={(e) => updateCalibration('offsetXmm', Number(e.target.value))}
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="cal-y">
                  ชดเชยแนวตั้ง ({settings.calibration.offsetYmm > 0 ? '+' : ''}
                  {settings.calibration.offsetYmm} มม.)
                </label>
                <input
                  id="cal-y"
                  type="range"
                  className="range-slider"
                  min={-6}
                  max={6}
                  step={0.5}
                  disabled={!canManageIssuer}
                  value={settings.calibration.offsetYmm}
                  onChange={(e) => updateCalibration('offsetYmm', Number(e.target.value))}
                />
              </div>
            </div>

            <div className="field-group">
              <span className="field-label">รูปแบบการจัดวางหน้ากระดาษ A4</span>
              <div className="segmented-control" style={{ width: '100%', flexWrap: 'wrap' }}>
                {(
                  [
                    ['paired', 'หน้า-หลังคู่กัน (5 คน/แผ่น)'],
                    ['duplex-separate', 'พิมพ์สองหน้าแยกแผ่น (10 ใบ/หน้า)'],
                  ] as [PrintLayoutMode, string][]
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    disabled={!canManageIssuer}
                    className={`segmented-btn ${
                      settings.calibration.printLayout === mode ? 'active' : ''
                    }`}
                    style={{ flex: 1 }}
                    onClick={() => updateCalibration('printLayout', mode)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <span className="field-hint">
                โหมดแยกแผ่นจะจัดหน้าบัตร 10 ใบในแผ่นที่ 1 และสลับด้านหลังซ้าย-ขวาอัตโนมัติในแผ่นที่ 2 เพื่อพิมพ์กลับหน้า
              </span>
            </div>

            <div className="field-group">
              <span className="field-label">รูปแบบเส้นนำตัดบัตร (Cut Guides)</span>
              <div className="segmented-control" style={{ width: '100%', flexWrap: 'wrap' }}>
                {(
                  [
                    ['dotted', 'เส้นประรอบใบ'],
                    ['crop', 'มาร์กตัดมุม'],
                    ['none', 'ไม่แสดงเส้นขอบ'],
                  ] as [CutGuideStyle, string][]
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    disabled={!canManageIssuer}
                    className={`segmented-btn ${
                      settings.calibration.cutGuide === mode ? 'active' : ''
                    }`}
                    style={{ flex: 1 }}
                    onClick={() => updateCalibration('cutGuide', mode)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                fontSize: 13,
                fontWeight: 500,
                color: 'var(--ink-body)',
                cursor: canManageIssuer ? 'pointer' : 'not-allowed',
              }}
            >
              <input
                type="checkbox"
                disabled={!canManageIssuer}
                checked={settings.calibration.showSignatureOnCert}
                onChange={(e) => updateCalibration('showSignatureOnCert', e.target.checked)}
                style={{ width: 16, height: 16, accentColor: 'var(--brand-primary)' }}
              />
              แสดงภาพลายเซ็นผู้ออกบัตรบนใบรับรอง A4 ด้วย (สำหรับใบรับรองอิเล็กทรอนิกส์)
            </label>

            <div
              style={{
                padding: 12,
                borderRadius: 10,
                background: 'var(--bg-surface-muted)',
                border: '1px solid var(--border-subtle)',
                fontSize: 12.5,
                color: 'var(--ink-body)',
              }}
            >
              <div
                style={{
                  fontWeight: 700,
                  marginBottom: 4,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Printer size={14} /> คำแนะนำการตั้งค่าพิมพ์ให้ตรงขนาด 8.5 × 5.5 ซม.
              </div>
              <div>
                1. พิมพ์บัตรเลือก <strong>A4 แนวตั้ง (Portrait)</strong> — พิมพ์ใบรับรองเลือก{' '}
                <strong>A4 แนวนอน (Landscape)</strong>
              </div>
              <div>
                2. ตั้งค่า Scale เป็น <strong>Actual size / 100%</strong> (ห้ามใช้ Fit to page)
              </div>
              <div>
                3. ตั้งค่า Margins เป็น <strong>None</strong> หรือ <strong>Default</strong>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* RIGHT COLUMN: GLOBAL ISSUER PROFILE */}
      {activeTab === 'issuer' && (
        <section className="panel-card">
          <div className="panel-header">
            <div>
              <div className="panel-title-row">
                <h2 className="panel-title">ข้อมูลผู้ออกบัตรกลาง (ใช้ร่วมกันทุกบัตร)</h2>
                <span className="cat-badge edit">หมวดแก้ไข</span>
              </div>
              <p className="panel-subtitle">
                ชื่อ ตำแหน่ง และลายเซ็นอิเล็กทรอนิกส์จะถูกนำไปแสดงอัตโนมัติ
              </p>
            </div>
          </div>

          <div className="panel-body form-stack">
            <div className="field-group">
              <label className="field-label" htmlFor="setting-issuerName">
                ชื่อ - สกุล ผู้ออกบัตร (แสดงภายในวงเล็บ)
              </label>
              <input
                id="setting-issuerName"
                type="text"
                className="input-control"
                disabled={!canManageIssuer}
                value={settings.issuerName}
                onChange={(e) => onUpdateSettings({ ...settings, issuerName: e.target.value })}
                placeholder="เช่น นางสาวสมหญิง ใจดี"
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="setting-issuerPosition">
                ตำแหน่งผู้ออกบัตรเริ่มต้น (พิมพ์เองหรือเลือกจากรายการ)
              </label>
              <div className="combobox-wrap">
                <input
                  id="setting-issuerPosition"
                  type="text"
                  role="combobox"
                  aria-expanded={posDropdownOpen}
                  aria-controls="settings-issuer-pos-listbox"
                  className="input-control"
                  disabled={!canManageIssuer}
                  value={settings.issuerPosition}
                  onFocus={() => canManageIssuer && setPosDropdownOpen(true)}
                  onBlur={() => setTimeout(() => setPosDropdownOpen(false), 180)}
                  onChange={(e) => {
                    onUpdateSettings({ ...settings, issuerPosition: e.target.value });
                    setPosDropdownOpen(true);
                  }}
                  placeholder={DEFAULT_ISSUER_POSITION}
                />
                <button
                  type="button"
                  className="combobox-toggle-btn"
                  disabled={!canManageIssuer}
                  aria-label="แสดงรายการตำแหน่งผู้ออกบัตร"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    if (canManageIssuer) setPosDropdownOpen((v) => !v);
                  }}
                >
                  <ChevronDown size={15} />
                </button>
                {posDropdownOpen && canManageIssuer && (
                  <ul id="settings-issuer-pos-listbox" role="listbox" className="combobox-menu">
                    {ISSUER_POSITION_PRESETS.map((pos) => (
                      <li key={pos} role="presentation">
                        <button
                          type="button"
                          role="option"
                          aria-selected={pos === settings.issuerPosition}
                          className={`combobox-option ${
                            pos === settings.issuerPosition ? 'selected' : ''
                          }`}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            onUpdateSettings({ ...settings, issuerPosition: pos });
                            setPosDropdownOpen(false);
                          }}
                        >
                          {pos}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="setting-issuingOffice">
                สังกัดหน่วยงานผู้ออกบัตร (ด้านหลังบัตร)
              </label>
              <input
                id="setting-issuingOffice"
                type="text"
                className="input-control"
                disabled={!canManageIssuer}
                value={settings.issuingOffice}
                onChange={(e) => updateIssuingOffice(e.target.value)}
                placeholder={DEFAULT_ISSUING_OFFICE}
              />
            </div>

            <div className="field-group">
              <div className="field-label-row">
                <span className="field-label">ลายเซ็นผู้ออกบัตร (ใช้กับทุกบัตร)</span>
                {settings.issuerSignature && canManageIssuer && (
                  <button
                    type="button"
                    className="field-action-link"
                    style={{ color: '#991b1b' }}
                    onClick={() => {
                      onUpdateSettings({ ...settings, issuerSignature: '' });
                      onNotify('info', 'ลบลายเซ็นผู้ออกบัตรแล้ว');
                    }}
                  >
                    ลบลายเซ็น
                  </button>
                )}
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: 10,
                  borderRadius: 10,
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-surface-muted)',
                }}
              >
                <div
                  style={{
                    width: 110,
                    height: 46,
                    borderRadius: 7,
                    border: '1px solid var(--border-strong)',
                    background: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                    flexShrink: 0,
                  }}
                >
                  {settings.issuerSignature ? (
                    <img
                      src={settings.issuerSignature}
                      alt="ลายเซ็นผู้ออกบัตร"
                      style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }}
                    />
                  ) : (
                    <span style={{ fontSize: 11, color: 'var(--ink-subtle)' }}>ยังไม่มีลายเซ็น</span>
                  )}
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={!canManageIssuer}
                  onClick={onOpenIssuerSignature}
                >
                  <PenTool size={14} />{' '}
                  {settings.issuerSignature ? 'แก้ไข / เปลี่ยนลายเซ็น' : 'เซ็นชื่อหรืออัปโหลดลายเซ็น'}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {activeTab === 'security' && (
        <section className="panel-card">
          <div className="panel-header">
            <div>
              <div className="panel-title-row">
                <h2 className="panel-title">ความปลอดภัยและสถานะการจัดเก็บข้อมูล</h2>
                <span className="cat-badge upload">หมวดอัปโหลด & สำรอง</span>
              </div>
              <p className="panel-subtitle">
                จัดเก็บถาวรใน IndexedDB ภายในเครื่อง รองรับรูปถ่ายความละเอียดสูงหลายร้อยใบ
              </p>
            </div>
            <ShieldCheck size={20} color="var(--brand-primary)" />
          </div>

          <div className="panel-body form-stack">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '9px 12px',
                borderRadius: 9,
                background:
                  storageStats.engine !== 'localStorage'
                    ? 'var(--status-success-bg)'
                    : 'var(--status-warn-bg, #fffbeb)',
                border:
                  storageStats.engine !== 'localStorage'
                    ? '1px solid var(--status-success-border)'
                    : '1px solid var(--status-warn-border, #fde68a)',
                color:
                  storageStats.engine !== 'localStorage'
                    ? 'var(--status-success-ink)'
                    : 'var(--status-warn-ink, #92400e)',
                fontSize: 12.5,
                fontWeight: 600,
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Database size={14} /> {storageStats.engine}
              </span>
              <span>
                {storageStats.engine !== 'localStorage'
                  ? 'พร้อมใช้งานปกติ (ถาวรในเบราว์เซอร์)'
                  : 'โหมดสำรองชั่วคราว (ความจุจำกัด — ควรสำรอง JSON)'}
              </span>
            </div>

            <div className="form-grid-2">
              <div
                style={{
                  padding: 10,
                  borderRadius: 9,
                  background: 'var(--bg-surface-muted)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>จำนวนบัตรในฐานข้อมูล</div>
                <div style={{ fontSize: 19, fontWeight: 700 }}>{storageStats.cardCount} รายการ</div>
              </div>
              <div
                style={{
                  padding: 10,
                  borderRadius: 9,
                  background: 'var(--bg-surface-muted)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>ขนาดข้อมูลรวมรูปภาพ</div>
                <div style={{ fontSize: 19, fontWeight: 700 }}>{usedKb.toLocaleString()} KB</div>
              </div>
            </div>

            <div style={{ fontSize: 12, color: 'var(--ink-muted)', lineHeight: 1.55 }}>
              บันทึกล่าสุด:{' '}
              {storageStats.lastSavedAt
                ? new Date(storageStats.lastSavedAt).toLocaleString('th-TH')
                : 'อัปเดตอัตโนมัติ'}{' '}
              {storageStats.lastAutoBackupAt && (
                <>
                  · สำรอง JSON ล่าสุด:{' '}
                  {new Date(storageStats.lastAutoBackupAt).toLocaleString('th-TH')}{' '}
                </>
              )}
              · แม่แบบ {savedProfilesCount} ชุด · ข้อมูลร่าง {draftVaultCount} รายการ
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button
                type="button"
                className="btn btn-soft"
                disabled={!canBackup || storageStats.cardCount === 0}
                onClick={onManualBackup}
              >
                <Download size={15} /> ดาวน์โหลดสำรองรายชื่อบัตร (JSON)
              </button>

              {onExportFullSystem && (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!canBackup}
                  onClick={onExportFullSystem}
                >
                  <Download size={15} /> สำรองข้อมูล + การออกแบบทั้งระบบ (.json)
                </button>
              )}

              {onImportFullSystem && (
                <>
                  <input
                    ref={systemImportRef}
                    type="file"
                    accept=".json"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) onImportFullSystem(file);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={!canBackup}
                    onClick={() => systemImportRef.current?.click()}
                  >
                    <Upload size={15} /> กู้คืนทั้งระบบจากไฟล์สำรอง (.json)
                  </button>
                </>
              )}
            </div>
          </div>
        </section>
      )}

      {activeTab === 'security' && (
        <section
          className="panel-card"
          style={{ borderColor: 'var(--status-danger-border)', background: '#fffafa' }}
        >
          <div className="panel-header" style={{ borderBottomColor: 'var(--status-danger-border)', background: '#fff7f7' }}>
            <div>
              <h2 className="panel-title" style={{ color: 'var(--status-danger-ink)' }}>
                ล้างข้อมูลทั้งหมด (Danger Zone)
              </h2>
              <p className="panel-subtitle" style={{ color: '#991b1b' }}>
                การลบรายการทั้งหมดไม่สามารถย้อนกลับได้ กรุณาดาวน์โหลดไฟล์สำรองก่อนดำเนินการ
              </p>
            </div>
          </div>
          <div className="panel-body">
            <button
              type="button"
              className="btn btn-danger-outline"
              style={{ width: '100%' }}
              disabled={!canDelete || storageStats.cardCount === 0}
              onClick={onClearAllCards}
            >
              <Trash2 size={15} /> ล้างรายการบัตรทั้งหมด ({storageStats.cardCount} รายการ)
            </button>
          </div>
        </section>
      )}
      </div>
    </div>
  );
}
