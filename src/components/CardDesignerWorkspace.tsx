import {
  Award,
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  Copy,
  CreditCard,
  Download,
  FolderOpen,
  Lock,
  Palette,
  Printer,
  QrCode,
  RotateCcw,
  Save,
  Shield,
  Sparkles,
  Undo2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import {
  ACCENT_COLOR_TOKENS,
  CARD_STYLE_PRESETS,
  CERT_FRAME_COLORS,
  DEFAULT_TEMPLATE_CONFIG,
  type CardStylePreset,
} from '../data/seedCards';
import type {
  AppSettings,
  CardAccentColor,
  CardFontFamily,
  CardTemplateConfig,
  CardVisualTheme,
  CertFrameColor,
  CertFrameStyle,
  NumeralStyle,
  QrContentMode,
  SavedTemplateProfile,
  VolunteerCard,
} from '../types/card';
import { getCertCornerSvgMarkup, svgMarkupToDataUrl } from '../utils/thaiOrnaments';
import {
  OfficialCardBack,
  OfficialCardFront,
  OfficialCertificatePreview,
} from './OfficialDocuments';

interface CardDesignerWorkspaceProps {
  previewCard: VolunteerCard;
  allCards: VolunteerCard[];
  settings: AppSettings;
  savedProfiles: SavedTemplateProfile[];
  activeProfileId: string | null;
  hasUnsavedDesignChanges: boolean;
  lastDesignSavedAt: string | null;
  canUndoDesign: boolean;
  onSelectPreviewCard: (card: VolunteerCard) => void;
  onUpdateTemplate: (next: CardTemplateConfig) => void;
  onApplyPreset: (preset: CardStylePreset) => void;
  onSaveProfile: (name: string, includesFullSetup?: boolean) => void;
  onUpdateProfile: (profileId: string, includesFullSetup: boolean) => void;
  onDuplicateProfile: (profile: SavedTemplateProfile) => void;
  onLoadProfile: (profile: SavedTemplateProfile) => void;
  onDeleteProfile: (id: string) => void;
  onSaveAllDesign: (targetProfileName?: string, includesFullSetup?: boolean) => void;
  onUndoDesign: () => void;
  onExportDesignProfile: (profile: SavedTemplateProfile) => void;
  onImportDesignProfile: (file: File) => void;
  onAutoFixTemplate?: () => void;
  onResetTemplate: () => void;
  onPrintSingleCard: (card: VolunteerCard) => void;
  onDownloadCardPairPng: (card: VolunteerCard) => void;
  onDownloadSingleSidePng: (card: VolunteerCard, side: 'front' | 'back') => void;
  onPrintCertificate: (card: VolunteerCard) => void;
}

type DesignerSection = 'front' | 'back' | 'style' | 'certificate';

const CERT_STYLE_OPTIONS: Array<{
  id: CertFrameStyle;
  name: string;
  desc: string;
}> = [
  { id: 'kanok-ornate', name: 'กนกเปลวโบราณ (แนะนำ)', desc: 'ลายไทยกนกสามตัว & ประจำยามเต็มกรอบ' },
  { id: 'kanok-classic', name: 'กนกเถาวัลย์คลาสสิก', desc: 'เถาม้วนยอดแหลมตามฉบับต้นฉบับ' },
  { id: 'prajamyam', name: 'ประจำยาม & กระจังไทย', desc: 'ดอกประจำยามสี่กลีบประดับขอบกระจัง' },
  { id: 'minimal-gold', name: 'กรอบพิธีการเรียบหรู', desc: 'เส้นคู่เรียบคมสำหรับพิมพ์ขาวดำ/สี' },
];

function formatShortTime(iso: string | null): string {
  if (!iso) return 'อัตโนมัติในเครื่อง';
  try {
    return new Date(iso).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return 'บันทึกแล้ว';
  }
}

export function CardDesignerWorkspace({
  previewCard,
  allCards,
  settings,
  savedProfiles,
  activeProfileId,
  hasUnsavedDesignChanges,
  lastDesignSavedAt,
  canUndoDesign,
  onSelectPreviewCard,
  onUpdateTemplate,
  onApplyPreset,
  onSaveProfile,
  onUpdateProfile,
  onDuplicateProfile,
  onLoadProfile,
  onDeleteProfile,
  onSaveAllDesign,
  onUndoDesign,
  onExportDesignProfile,
  onImportDesignProfile,
  onAutoFixTemplate,
  onResetTemplate,
  onPrintSingleCard,
  onDownloadCardPairPng,
  onDownloadSingleSidePng,
  onPrintCertificate,
}: CardDesignerWorkspaceProps) {
  const [section, setSection] = useState<DesignerSection>('front');
  const [profileName, setProfileName] = useState('');
  const [previewOverride, setPreviewOverride] = useState<'auto' | 'card' | 'certificate'>('auto');
  const [includesFullSetup, setIncludesFullSetup] = useState(true);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const importFileRef = useRef<HTMLInputElement>(null);
  const tpl = settings.template;
  const activeProfile = savedProfiles.find((p) => p.id === activeProfileId) || null;

  function patch<K extends keyof CardTemplateConfig>(key: K, value: CardTemplateConfig[K]) {
    onUpdateTemplate({ ...tpl, [key]: value });
  }

  function handleCreateProfile(e: React.FormEvent) {
    e.preventDefault();
    const clean = profileName.trim();
    if (!clean) return;
    onSaveProfile(clean, includesFullSetup);
    setProfileName('');
  }

  function buildCurrentAdHocProfile(): SavedTemplateProfile {
    return {
      id: activeProfile?.id || crypto.randomUUID(),
      name: activeProfile?.name || profileName.trim() || 'ชุดออกแบบหน้า-หลังบัตร อสส.',
      createdAt: activeProfile?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      includesFullSetup,
      template: tpl,
      designBundle: includesFullSetup
        ? {
            logoSrc: settings.logoSrc,
            issuerName: settings.issuerName,
            issuerPosition: settings.issuerPosition,
            issuingOffice: settings.issuingOffice,
            issuerSignature: settings.issuerSignature,
            calibration: settings.calibration,
          }
        : undefined,
    };
  }

  return (
    <div className="studio-grid">
      {/* LEFT: TEMPLATE CUSTOMIZER */}
      <section className="panel-card" aria-label="เครื่องมือออกแบบและแก้ไขรายละเอียดบัตร">
        <div className="panel-header">
          <div>
            <div className="panel-title-row">
              <h2 className="panel-title">ออกแบบหน้า–หลังบัตร & ใบรับรอง</h2>
              <span className="cat-badge edit">หมวดแก้ไข</span>
              <span className={hasUnsavedDesignChanges ? 'designer-unsaved-dot' : 'designer-saved-dot'}>
                {hasUnsavedDesignChanges ? 'มีการแก้ไขใหม่' : `บันทึกล่าสุด ${formatShortTime(lastDesignSavedAt)}`}
              </span>
            </div>
            <p className="panel-subtitle">
              เลือกเทมเพลต ปรับข้อความหน้า–หลัง ลายไทย และบันทึกครบทุกการตั้งค่า
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={!canUndoDesign}
              onClick={onUndoDesign}
              title="ย้อนกลับการออกแบบล่าสุด (Undo สูงสุด 25 ขั้น)"
            >
              <Undo2 size={13} /> ย้อนกลับ
            </button>
            {onAutoFixTemplate && (
              <button
                type="button"
                className="btn btn-soft btn-sm"
                onClick={onAutoFixTemplate}
                title="ตรวจและแก้คำสะกดหรือช่องว่างผิดรูปในแม่แบบทั้งหมดอัตโนมัติ"
              >
                <Wand2 size={13} /> แก้คำสะกดแม่แบบ
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onResetTemplate}
              title="รีเซ็ตข้อความและการออกแบบกลับเป็นมาตรฐานเรียบง่าย กทม."
            >
              <RotateCcw size={13} /> คืนค่ามาตรฐาน
            </button>
          </div>
        </div>

        {/* 1-Click Visual Presets + Collapsible Template Archive */}
        <div
          style={{
            padding: '10px 18px',
            borderBottom: '1px solid var(--border-subtle)',
            background: '#fcfdfc',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                marginBottom: 6,
                flexWrap: 'wrap',
              }}
            >
              <div
                style={{
                  fontSize: 11.5,
                  fontWeight: 700,
                  color: 'var(--ink-muted)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <Sparkles size={12} color="var(--brand-primary)" /> เทมเพลตสำเร็จรูปแนะนำ (คลิกเดียวเปลี่ยนทันที)
              </div>
              <button
                type="button"
                className={`btn btn-xs ${archiveOpen ? 'btn-primary' : 'btn-soft'}`}
                onClick={() => setArchiveOpen((v) => !v)}
              >
                <FolderOpen size={12} />{' '}
                {archiveOpen
                  ? 'ซ่อนคลังแม่แบบ'
                  : `คลังแม่แบบ (${savedProfiles.length}) / นำเข้า .json`}{' '}
                {archiveOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
              </button>
            </div>
            <div className="preset-card-grid">
              {CARD_STYLE_PRESETS.map((preset) => {
                const isPresetActive =
                  tpl.visualTheme === preset.patch.visualTheme &&
                  (tpl.themeAccent || 'emerald') === (preset.patch.themeAccent || 'emerald') &&
                  tpl.showWatermark === Boolean(preset.patch.showWatermark) &&
                  tpl.photoShape === (preset.patch.photoShape || tpl.photoShape) &&
                  (tpl.certFrameStyle || 'kanok-ornate') ===
                    (preset.patch.certFrameStyle || 'kanok-ornate');
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={`preset-card-btn ${isPresetActive ? 'active' : ''}`}
                    onClick={() => onApplyPreset(preset)}
                  >
                    <span className="preset-card-name">
                      {isPresetActive ? '✓ ' : ''}
                      {preset.name}
                    </span>
                    <span className="preset-card-desc">{preset.description}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {archiveOpen && (
          <div className="designer-group-box">
            <div className="group-box-header" style={{ paddingBottom: 6 }}>
              <div className="group-box-title-wrap">
                <span className="group-box-num">★</span>
                <div>
                  <div className="panel-title-row" style={{ gap: 6 }}>
                    <div className="group-box-title">คลังแม่แบบที่บันทึก & นำเข้า–ส่งออก (.json)</div>
                    <span className="cat-badge upload">หมวดอัปโหลด / สำรอง .json</span>
                  </div>
                  <div className="group-box-sub">
                    {activeProfile
                      ? `กำลังใช้งาน: "${activeProfile.name}"`
                      : 'บันทึกชุดออกแบบใหม่เพื่อใช้งานซ้ำหรือส่งต่อให้เครื่องอื่น'}
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                <input
                  ref={importFileRef}
                  type="file"
                  accept=".json"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onImportDesignProfile(file);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => importFileRef.current?.click()}
                  title="นำเข้าชุดแม่แบบ (.json) จากเครื่องอื่น"
                >
                  <Upload size={12} /> นำเข้า (.json)
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onExportDesignProfile(buildCurrentAdHocProfile())}
                  title="ส่งออกการออกแบบปัจจุบันเป็นไฟล์ .json"
                >
                  <Download size={12} /> ส่งออก (.json)
                </button>
              </div>
            </div>

            <form
              onSubmit={handleCreateProfile}
              style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}
            >
              <input
                type="text"
                className="input-control"
                style={{ flex: 1, minWidth: 180, height: 32, fontSize: 12.5 }}
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                placeholder="ตั้งชื่อแม่แบบใหม่ (เช่น รุ่น 1/2569 กนกมรกต)"
                aria-label="ชื่อแม่แบบที่จะบันทึก"
              />
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={!profileName.trim()}
              >
                <BookmarkPlus size={13} /> บันทึกเป็นชุดใหม่
              </button>
              {activeProfile && (
                <button
                  type="button"
                  className="btn btn-gold btn-sm"
                  onClick={() => onUpdateProfile(activeProfile.id, includesFullSetup)}
                  title={`บันทึกทับการเปลี่ยนแปลงลงใน "${activeProfile.name}"`}
                >
                  <Save size={13} /> บันทึกทับชุดเดิม
                </button>
              )}
            </form>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 7,
                fontSize: 11.5,
                color: 'var(--ink-body)',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={includesFullSetup}
                onChange={(e) => setIncludesFullSetup(e.target.checked)}
                style={{ width: 15, height: 15, accentColor: 'var(--brand-primary)' }}
              />
              บันทึกครบชุดทั้งระบบ: ข้อความหน้า–หลัง, ลายไทย, โทนสี, ตรา กทม., ข้อมูล/ลายเซ็นผู้ออกบัตร และระยะพิมพ์ A4
            </label>

            {savedProfiles.length > 0 && (
              <div className="profile-chips-row">
                <span style={{ fontSize: 11.5, color: 'var(--ink-muted)', fontWeight: 600 }}>
                  แม่แบบที่บันทึก ({savedProfiles.length}):
                </span>
                {savedProfiles.map((prof) => {
                  const isActiveProf = prof.id === activeProfileId;
                  return (
                    <div
                      key={prof.id}
                      className="profile-chip-item"
                      style={
                        isActiveProf
                          ? { borderColor: 'var(--brand-primary)', background: '#e6f4ee' }
                          : undefined
                      }
                    >
                      <button
                        type="button"
                        className="profile-chip-load"
                        onClick={() => onLoadProfile(prof)}
                        title={`โหลดรูปแบบ "${prof.name}"`}
                      >
                        {isActiveProf ? `✓ ${prof.name}` : prof.name}
                        {prof.includesFullSetup ? ' · ครบชุด' : ''}
                      </button>
                      <button
                        type="button"
                        className="profile-chip-del"
                        onClick={() => onDuplicateProfile(prof)}
                        aria-label={`ทำสำเนาแม่แบบ ${prof.name}`}
                        title="ทำสำเนาแม่แบบนี้"
                      >
                        <Copy size={11} />
                      </button>
                      <button
                        type="button"
                        className="profile-chip-del"
                        onClick={() => onDeleteProfile(prof.id)}
                        aria-label={`ลบแม่แบบ ${prof.name}`}
                        title="ลบแม่แบบนี้"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          )}
        </div>

        {/* Clean Single-Line 4 Sub-tabs */}
        <div
          style={{
            padding: '10px 18px',
            borderBottom: '1px solid var(--border-subtle)',
            background: 'var(--bg-surface-muted)',
          }}
        >
          <div className="designer-subtabs" role="tablist" aria-label="หมวดการตั้งค่าบัตร">
            <button
              type="button"
              role="tab"
              aria-selected={section === 'front'}
              className={`designer-subtab-btn ${section === 'front' ? 'active' : ''}`}
              onClick={() => setSection('front')}
            >
              <CreditCard size={13} /> หน้าบัตร (รูปถ่าย)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={section === 'back'}
              className={`designer-subtab-btn ${section === 'back' ? 'active' : ''}`}
              onClick={() => setSection('back')}
            >
              <QrCode size={13} /> หลังบัตร (ตรา & QR)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={section === 'style'}
              className={`designer-subtab-btn ${section === 'style' ? 'active' : ''}`}
              onClick={() => setSection('style')}
            >
              <Palette size={13} /> ธีมและฟอนต์
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={section === 'certificate'}
              className={`designer-subtab-btn ${section === 'certificate' ? 'active' : ''}`}
              onClick={() => setSection('certificate')}
            >
              <Award size={13} /> ใบรับรอง
            </button>
          </div>
        </div>

        <div className="panel-body form-stack">
          {section === 'front' && (
            <>
              <div className="designer-group-box">
                <div className="group-box-header">
                  <div className="group-box-title-wrap">
                    <span className="group-box-num">1</span>
                    <div>
                      <div className="group-box-title">ป้ายกำกับข้อมูลผู้ถือบัตร & ผู้ออกบัตร (หน้าบัตร)</div>
                      <div className="group-box-sub">แก้หัวข้อทุกช่องด้านหน้าบัตรและข้อความหมายเหตุด้านล่าง</div>
                    </div>
                  </div>
                </div>
                <div className="form-grid-2">
                  <div className="field-group">
                    <label className="field-label" htmlFor="tpl-backCitizen">
                      หัวข้อเลขประชาชน
                    </label>
                    <input
                      id="tpl-backCitizen"
                      type="text"
                      className="input-control"
                      value={tpl.backCitizenLabel}
                      onChange={(e) => patch('backCitizenLabel', e.target.value)}
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="tpl-backHolderSign">
                      ป้ายลายมือชื่อผู้ถือบัตร
                    </label>
                    <input
                      id="tpl-backHolderSign"
                      type="text"
                      className="input-control"
                      value={tpl.backHolderSignLabel}
                      onChange={(e) => patch('backHolderSignLabel', e.target.value)}
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="tpl-backName">
                      ป้าย “ชื่อ - สกุล”
                    </label>
                    <input
                      id="tpl-backName"
                      type="text"
                      className="input-control"
                      value={tpl.backNameLabel}
                      onChange={(e) => patch('backNameLabel', e.target.value)}
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="tpl-backAff">
                      ป้าย “สังกัด”
                    </label>
                    <input
                      id="tpl-backAff"
                      type="text"
                      className="input-control"
                      value={tpl.backAffiliationLabel}
                      onChange={(e) => patch('backAffiliationLabel', e.target.value)}
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="tpl-backPos">
                      ป้าย “ตำแหน่ง”
                    </label>
                    <input
                      id="tpl-backPos"
                      type="text"
                      className="input-control"
                      value={tpl.backPositionLabel}
                      onChange={(e) => patch('backPositionLabel', e.target.value)}
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="tpl-backDist">
                      ป้าย “เขตพื้นที่”
                    </label>
                    <input
                      id="tpl-backDist"
                      type="text"
                      className="input-control"
                      value={tpl.backDistrictLabel}
                      onChange={(e) => patch('backDistrictLabel', e.target.value)}
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="tpl-backIssuerPosPrefix">
                      คำนำหน้าตำแหน่งผู้ออกบัตร
                    </label>
                    <input
                      id="tpl-backIssuerPosPrefix"
                      type="text"
                      className="input-control"
                      value={tpl.backIssuerPosPrefix}
                      onChange={(e) => patch('backIssuerPosPrefix', e.target.value)}
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="tpl-backIssuerRole">
                      ป้าย “ผู้ออกบัตร”
                    </label>
                    <input
                      id="tpl-backIssuerRole"
                      type="text"
                      className="input-control"
                      value={tpl.backIssuerRoleLabel}
                      onChange={(e) => patch('backIssuerRoleLabel', e.target.value)}
                    />
                  </div>
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="tpl-backFootnote">
                    ข้อความหมายเหตุท้ายบัตร (หน้าบัตร)
                  </label>
                  <textarea
                    id="tpl-backFootnote"
                    rows={2}
                    className="input-control"
                    style={{ height: 'auto', padding: '8px 11px', resize: 'vertical' }}
                    value={tpl.backFootnote}
                    onChange={(e) => patch('backFootnote', e.target.value)}
                  />
                </div>
              </div>

              <div className="designer-group-box">
                <div className="group-box-header">
                  <div className="group-box-title-wrap">
                    <span className="group-box-num">2</span>
                    <div>
                      <div className="group-box-title">รูปถ่าย 24 × 29 มม. & ช่องเพิ่มเติมบนหน้าบัตร</div>
                      <div className="group-box-sub">เลือกทรงกรอบรูปถ่าย เปิด/ปิดเส้นประ และช่องตำแหน่ง/เขตพื้นที่</div>
                    </div>
                  </div>
                </div>
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 9,
                  }}
                >
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      fontSize: 13,
                      fontWeight: 500,
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={tpl.showDottedGuides}
                      onChange={(e) => patch('showDottedGuides', e.target.checked)}
                      style={{ width: 16, height: 16, accentColor: 'var(--brand-primary)' }}
                    />
                    แสดงเส้นประนำสายตาใต้ช่องข้อมูลและชื่อผู้ออกบัตร
                  </label>

                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      fontSize: 13,
                      fontWeight: 500,
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={tpl.showHolderPositionOnBack}
                      onChange={(e) => patch('showHolderPositionOnBack', e.target.checked)}
                      style={{ width: 16, height: 16, accentColor: 'var(--brand-primary)' }}
                    />
                    แสดงบรรทัด “ตำแหน่งผู้ถือบัตร” ใต้สังกัดบนหน้าบัตร
                  </label>

                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      fontSize: 13,
                      fontWeight: 500,
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={tpl.showDistrictOnBack}
                      onChange={(e) => patch('showDistrictOnBack', e.target.checked)}
                      style={{ width: 16, height: 16, accentColor: 'var(--brand-primary)' }}
                    />
                    แสดงบรรทัด “เขตพื้นที่ปฏิบัติงาน” บนหน้าบัตร
                  </label>
                </div>

                <div className="field-group">
                  <span className="field-label">รูปทรงกรอบรูปถ่าย (24 × 29 มม.)</span>
                  <div className="segmented-control">
                    <button
                      type="button"
                      className={`segmented-btn ${tpl.photoShape === 'square' ? 'active' : ''}`}
                      onClick={() => patch('photoShape', 'square')}
                    >
                      สี่เหลี่ยมมุมคม (ราชการ)
                    </button>
                    <button
                      type="button"
                      className={`segmented-btn ${tpl.photoShape === 'rounded' ? 'active' : ''}`}
                      onClick={() => patch('photoShape', 'rounded')}
                    >
                      ขอบมนทันสมัย
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {section === 'back' && (
            <>
              <div className="designer-group-box">
                <div className="group-box-header">
                  <div className="group-box-title-wrap">
                    <span className="group-box-num">1</span>
                    <div>
                      <div className="group-box-title">ข้อความหัวบัตร & ชื่อโครงการ (หลังบัตร)</div>
                      <div className="group-box-sub">กำหนดข้อความส่วนบนสุด ระเบียบกฎหมาย และชื่อโครงการด้านหลังบัตร</div>
                    </div>
                  </div>
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="tpl-frontTitle1">
                    หัวเรื่องบัตร (บรรทัดที่ 1)
                  </label>
                  <input
                    id="tpl-frontTitle1"
                    type="text"
                    className="input-control"
                    value={tpl.frontTitle1}
                    onChange={(e) => patch('frontTitle1', e.target.value)}
                  />
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="tpl-frontTitle2">
                    อ้างอิงกฎหมาย / ระเบียบ (บรรทัดที่ 2)
                  </label>
                  <input
                    id="tpl-frontTitle2"
                    type="text"
                    className="input-control"
                    value={tpl.frontTitle2}
                    onChange={(e) => patch('frontTitle2', e.target.value)}
                  />
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="tpl-frontProjectLine1">
                    ชื่อโครงการ (บรรทัดที่ 1)
                  </label>
                  <input
                    id="tpl-frontProjectLine1"
                    type="text"
                    className="input-control"
                    value={tpl.frontProjectLine1}
                    onChange={(e) => patch('frontProjectLine1', e.target.value)}
                  />
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="tpl-frontProjectLine2">
                    ชื่อโครงการ (บรรทัดที่ 2)
                  </label>
                  <input
                    id="tpl-frontProjectLine2"
                    type="text"
                    className="input-control"
                    value={tpl.frontProjectLine2}
                    onChange={(e) => patch('frontProjectLine2', e.target.value)}
                  />
                </div>
              </div>

              <div className="designer-group-box">
                <div className="group-box-header">
                  <div className="group-box-title-wrap">
                    <span className="group-box-num">2</span>
                    <div>
                      <div className="group-box-title">หน่วยงานสังกัด, วันหมดอายุ & QR Code หลังบัตร</div>
                      <div className="group-box-sub">ปรับหน่วยงานล่างซ้าย ป้ายวันที่ และ QR Code ข้างบนหัวข้อ “บัตรหมดอายุ”</div>
                    </div>
                  </div>
                </div>
                <div className="form-grid-2">
                  <div className="field-group">
                    <label className="field-label" htmlFor="tpl-frontDept">
                      หน่วยงานหลัก (ล่างซ้าย)
                    </label>
                    <input
                      id="tpl-frontDept"
                      type="text"
                      className="input-control"
                      value={tpl.frontDepartment}
                      onChange={(e) => patch('frontDepartment', e.target.value)}
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="tpl-frontSubDept">
                      สำนัก / สังกัดกลาง (ล่างซ้าย)
                    </label>
                    <input
                      id="tpl-frontSubDept"
                      type="text"
                      className="input-control"
                      value={tpl.frontSubDepartment}
                      onChange={(e) => patch('frontSubDepartment', e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-grid-2">
                  <div className="field-group">
                    <label className="field-label" htmlFor="tpl-lblCardNo">
                      ป้าย “เลขที่”
                    </label>
                    <input
                      id="tpl-lblCardNo"
                      type="text"
                      className="input-control"
                      value={tpl.labelCardNumber}
                      onChange={(e) => patch('labelCardNumber', e.target.value)}
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="tpl-lblIssue">
                      ป้าย “วันที่ออกบัตร”
                    </label>
                    <input
                      id="tpl-lblIssue"
                      type="text"
                      className="input-control"
                      value={tpl.labelIssueDate}
                      onChange={(e) => patch('labelIssueDate', e.target.value)}
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="tpl-lblExpiry">
                      ป้าย “บัตรหมดอายุ”
                    </label>
                    <input
                      id="tpl-lblExpiry"
                      type="text"
                      className="input-control"
                      value={tpl.labelExpiryDate}
                      onChange={(e) => patch('labelExpiryDate', e.target.value)}
                    />
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 9,
                    paddingTop: 4,
                  }}
                >
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={tpl.showQrCode}
                      onChange={(e) => patch('showQrCode', e.target.checked)}
                      style={{ width: 16, height: 16, accentColor: 'var(--brand-primary)' }}
                    />
                    แสดง QR Code ตรวจสอบบัตร (ด้านหลังบัตร ข้างบนหัวข้อ “บัตรหมดอายุ”)
                  </label>

                  {tpl.showQrCode && (
                    <div style={{ paddingLeft: 26 }}>
                      <span className="field-label" style={{ display: 'block', marginBottom: 4 }}>
                        ข้อมูลที่บรรจุใน QR Code
                      </span>
                      <div className="segmented-control">
                        {(
                          [
                            ['official', 'มาตรฐาน (เลขบัตร/ชื่อ/สังกัด/หมดอายุ)'],
                            ['full', 'ละเอียด (+เขต/วันออกบัตร/ผู้ออกบัตร)'],
                          ] as [QrContentMode, string][]
                        ).map(([modeId, label]) => (
                          <button
                            key={modeId}
                            type="button"
                            className={`segmented-btn ${
                              (tpl.qrContentMode || 'official') === modeId ? 'active' : ''
                            }`}
                            onClick={() => patch('qrContentMode', modeId)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="designer-group-box">
                <div className="group-box-header">
                  <div className="group-box-title-wrap">
                    <span className="group-box-num">3</span>
                    <div>
                      <div className="group-box-title">ตราสัญลักษณ์หลังบัตร & ขนาด</div>
                      <div className="group-box-sub">กำหนดขนาด มม. และตำแหน่งวางตราประจำหน่วยงาน</div>
                    </div>
                  </div>
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="tpl-logoSize">
                    ขนาดตราหน่วยงาน ({tpl.logoSizeMm} มม.)
                  </label>
                  <input
                    id="tpl-logoSize"
                    type="range"
                    className="range-slider"
                    min={9}
                    max={14.5}
                    step={0.5}
                    value={tpl.logoSizeMm}
                    onChange={(e) => patch('logoSizeMm', Number(e.target.value))}
                  />
                </div>

                <div className="field-group">
                  <span className="field-label">การจัดวางตราสัญลักษณ์หลังบัตร</span>
                  <div className="segmented-control">
                    <button
                      type="button"
                      className={`segmented-btn ${tpl.logoAlign === 'center' ? 'active' : ''}`}
                      onClick={() => patch('logoAlign', 'center')}
                    >
                      กึ่งกลางบน (มาตรฐาน กทม.)
                    </button>
                    <button
                      type="button"
                      className={`segmented-btn ${tpl.logoAlign === 'top-left' ? 'active' : ''}`}
                      onClick={() => patch('logoAlign', 'top-left')}
                    >
                      มุมบนซ้ายคู่หัวเรื่อง
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {section === 'style' && (
            <>
              <div className="designer-group-box">
                <div className="group-box-header">
                  <div className="group-box-title-wrap">
                    <span className="group-box-num">1</span>
                    <div>
                      <div className="group-box-title">โครงสร้างกรอบ, โทนสีหลัก & ลายน้ำ</div>
                      <div className="group-box-sub">เลือกรูปแบบกรอบ สีประจำหน่วยงาน และตราจางพื้นหลัง</div>
                    </div>
                  </div>
                </div>
                <div className="field-group">
                  <span className="field-label">รูปแบบกรอบและหัวบัตร (Visual Accent)</span>
                  <div style={{ display: 'grid', gap: 8 }}>
                    {(
                      [
                        ['classic', 'ขาว-ดำ ราชการมาตรฐาน', 'เน้นพื้นขาวสะอาดตามต้นฉบับสำนักงานสัตวแพทย์ฯ'],
                        ['emerald-header', 'แถบหัวสีทางการ + เส้นทอง', 'เพิ่มแถบสีประจำหน่วยงานด้านบนบัตรทั้ง 2 ด้าน'],
                        ['emerald-double', 'กรอบคู่สองชั้นรอบใบ', 'ล้อมกรอบสองชั้นให้ความรู้สึกบัตรทางการระดับองค์กร'],
                      ] as [CardVisualTheme, string, string][]
                    ).map(([themeId, title, desc]) => (
                      <button
                        key={themeId}
                        type="button"
                        onClick={() => patch('visualTheme', themeId)}
                        style={{
                          textAlign: 'left',
                          padding: '9px 12px',
                          borderRadius: 9,
                          border:
                            tpl.visualTheme === themeId
                              ? '1.5px solid var(--brand-primary)'
                              : '1px solid var(--border-subtle)',
                          background:
                            tpl.visualTheme === themeId ? 'var(--brand-primary-soft)' : '#ffffff',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--ink-strong)' }}>
                          {title}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>{desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="field-group">
                  <span className="field-label">โทนสีเน้นสำหรับแถบ/กรอบบัตร และกรอบใบรับรอง</span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
                    {(Object.keys(ACCENT_COLOR_TOKENS) as CardAccentColor[]).map((colorKey) => {
                      const token = ACCENT_COLOR_TOKENS[colorKey];
                      const selected = (tpl.themeAccent || 'emerald') === colorKey;
                      return (
                        <button
                          key={colorKey}
                          type="button"
                          onClick={() => patch('themeAccent', colorKey)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            padding: '8px 10px',
                            borderRadius: 8,
                            border: selected
                              ? '1.5px solid var(--brand-primary)'
                              : '1px solid var(--border-subtle)',
                            background: selected ? 'var(--brand-primary-soft)' : '#ffffff',
                            cursor: 'pointer',
                            fontSize: 12.5,
                            fontWeight: 600,
                            color: 'var(--ink-strong)',
                          }}
                        >
                          <span
                            style={{
                              width: 16,
                              height: 16,
                              borderRadius: 4,
                              background: token.primary,
                              border: `2px solid ${token.gold}`,
                              flexShrink: 0,
                            }}
                          />
                          {token.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div
                  style={{
                    padding: 10,
                    borderRadius: 10,
                    background: '#ffffff',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={tpl.showWatermark}
                      onChange={(e) => patch('showWatermark', e.target.checked)}
                      style={{ width: 16, height: 16, accentColor: 'var(--brand-primary)' }}
                    />
                    <Shield size={15} color="var(--brand-primary)" /> เปิดลายน้ำตราหน่วยงานโปร่งแสงกลางบัตร
                  </label>

                  {tpl.showWatermark && (
                    <div className="field-group" style={{ paddingLeft: 26 }}>
                      <span className="field-label">
                        ความเข้มลายน้ำ ({Math.round((tpl.watermarkOpacity ?? 0.065) * 100)}%)
                      </span>
                      <input
                        type="range"
                        className="range-slider"
                        min={0.03}
                        max={0.14}
                        step={0.005}
                        value={tpl.watermarkOpacity ?? 0.065}
                        onChange={(e) => patch('watermarkOpacity', Number(e.target.value))}
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="designer-group-box">
                <div className="group-box-header">
                  <div className="group-box-title-wrap">
                    <span className="group-box-num">2</span>
                    <div>
                      <div className="group-box-title">ฟอนต์, รูปแบบตัวเลข, วันที่ & สัดส่วน</div>
                      <div className="group-box-sub">ปรับฟอนต์ราชการ/สมัยใหม่ ขนาดข้อความ และขนาดลายเซ็น</div>
                    </div>
                  </div>
                </div>

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    fontSize: 13,
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={tpl.shortMonthPeriod}
                    onChange={(e) => patch('shortMonthPeriod', e.target.checked)}
                    style={{ width: 16, height: 16, accentColor: 'var(--brand-primary)' }}
                  />
                  ใส่จุดหลังเดือนย่อตามหลักภาษาไทย (เช่น ๑๕ ม.ค. ๖๙)
                </label>

                <div className="field-group">
                  <span className="field-label">ฟอนต์บนบัตร</span>
                  <div className="segmented-control" style={{ width: '100%' }}>
                    {(
                      [
                        ['THSarabunIT9', 'THSarabunIT9 (ราชการ)'],
                        ['Sarabun', 'Sarabun สมัยใหม่'],
                      ] as [CardFontFamily, string][]
                    ).map(([fontId, label]) => (
                      <button
                        key={fontId}
                        type="button"
                        className={`segmented-btn ${tpl.cardFont === fontId ? 'active' : ''}`}
                        style={{ flex: 1 }}
                        onClick={() => patch('cardFont', fontId)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="field-group">
                  <span className="field-label">ระบบตัวเลขบนบัตร</span>
                  <div className="segmented-control" style={{ width: '100%' }}>
                    {(
                      [
                        ['thai', 'เลขไทย (๐-๙)'],
                        ['arabic', 'เลขอารบิก (0-9)'],
                      ] as [NumeralStyle, string][]
                    ).map(([numId, label]) => (
                      <button
                        key={numId}
                        type="button"
                        className={`segmented-btn ${tpl.numeralStyle === numId ? 'active' : ''}`}
                        style={{ flex: 1 }}
                        onClick={() => patch('numeralStyle', numId)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {tpl.cardFont === 'THSarabunIT9' && tpl.numeralStyle === 'arabic' && (
                    <span className="field-hint">
                      หมายเหตุ: ฟอนต์ THSarabunIT9 แปลงตัวเลขเป็นเลขไทยเสมอ — เลือก “Sarabun สมัยใหม่”
                      หากต้องการแสดงเลขอารบิก 0-9
                    </span>
                  )}
                </div>

                <div className="form-grid-2">
                  <div className="field-group">
                    <div className="field-label-row">
                      <span className="field-label">
                        ขนาดตัวอักษร ({Math.round(tpl.fontScale * 100)}%)
                      </span>
                      <button
                        type="button"
                        className="field-action-link"
                        onClick={() => patch('fontScale', DEFAULT_TEMPLATE_CONFIG.fontScale)}
                      >
                        100%
                      </button>
                    </div>
                    <input
                      type="range"
                      className="range-slider"
                      min={0.9}
                      max={1.12}
                      step={0.02}
                      value={tpl.fontScale}
                      onChange={(e) => patch('fontScale', Number(e.target.value))}
                    />
                  </div>

                  <div className="field-group">
                    <div className="field-label-row">
                      <span className="field-label">
                        ขนาดลายเซ็นผู้ออก ({Math.round((tpl.issuerSigScale ?? 1) * 100)}%)
                      </span>
                      <button
                        type="button"
                        className="field-action-link"
                        onClick={() => patch('issuerSigScale', 1)}
                      >
                        100%
                      </button>
                    </div>
                    <input
                      type="range"
                      className="range-slider"
                      min={0.75}
                      max={1.25}
                      step={0.05}
                      value={tpl.issuerSigScale ?? 1}
                      onChange={(e) => patch('issuerSigScale', Number(e.target.value))}
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {section === 'certificate' && (
            <>
              <div className="designer-group-box">
                <div className="group-box-header">
                  <div className="group-box-title-wrap">
                    <span className="group-box-num">1</span>
                    <div>
                      <div className="group-box-title">ลวดลายไทยกรอบมุมกระดาษ & สีขอบ (A4 คงที่)</div>
                      <div className="group-box-sub">คงขนาดพิมพ์ A4 แนวนอน 297×210 มม. อย่างแม่นยำ</div>
                    </div>
                  </div>
                  <span className="size-lock-badge">
                    <Lock size={11} /> A4 ล็อกขนาด
                  </span>
                </div>

                <div className="field-group">
                  <span className="field-label">ลวดลายกรอบมุมกระดาษลายไทย (เลือกเปลี่ยนได้ 4 แบบ)</span>
                  <div className="ornament-style-grid">
                    {CERT_STYLE_OPTIONS.map((opt) => {
                      const currentColor =
                        CERT_FRAME_COLORS[tpl.certFrameColor || 'gold'] || CERT_FRAME_COLORS.gold;
                      const thumbUrl = svgMarkupToDataUrl(
                        getCertCornerSvgMarkup(opt.id, currentColor.primary),
                      );
                      const isActive = (tpl.certFrameStyle || 'kanok-ornate') === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          className={`ornament-style-card ${isActive ? 'active' : ''}`}
                          onClick={() => patch('certFrameStyle', opt.id)}
                        >
                          <img
                            className="ornament-mini-thumb"
                            src={thumbUrl}
                            alt={opt.name}
                          />
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ink-strong)' }}>
                              {opt.name}
                            </div>
                            <div style={{ fontSize: 11, color: 'var(--ink-muted)', lineHeight: 1.35 }}>
                              {opt.desc}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="field-group">
                  <span className="field-label">โทนสีลายไทยและเส้นขอบใบรับรอง</span>
                  <div className="color-swatch-row">
                    {(Object.keys(CERT_FRAME_COLORS) as CertFrameColor[]).map((colorId) => {
                      const token = CERT_FRAME_COLORS[colorId];
                      const isActive = (tpl.certFrameColor || 'gold') === colorId;
                      return (
                        <button
                          key={colorId}
                          type="button"
                          className={`color-swatch-pill ${isActive ? 'active' : ''}`}
                          onClick={() => patch('certFrameColor', colorId)}
                        >
                          <span
                            className="color-swatch-dot"
                            style={{ background: token.primary }}
                          />
                          {token.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="form-grid-2">
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '9px 11px',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border-subtle)',
                      background: '#ffffff',
                      fontSize: 12.5,
                      fontWeight: 500,
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(tpl.certWatermark)}
                      onChange={(e) => patch('certWatermark', e.target.checked)}
                      style={{ width: 16, height: 16, accentColor: 'var(--brand-primary)' }}
                    />
                    ลายน้ำตรา กทม. จางกลางใบรับรอง
                  </label>

                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '9px 11px',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border-subtle)',
                      background: '#ffffff',
                      fontSize: 12.5,
                      fontWeight: 500,
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(tpl.certShowCardNumber)}
                      onChange={(e) => patch('certShowCardNumber', e.target.checked)}
                      style={{ width: 16, height: 16, accentColor: 'var(--brand-primary)' }}
                    />
                    แสดงเลขที่บัตรมุมขวาบนใบรับรอง
                  </label>
                </div>

                <div className="field-group">
                  <div className="field-label-row">
                    <span className="field-label">
                      ขนาดตัวอักษรบนใบรับรอง ({Math.round((tpl.certFontScale ?? 1) * 100)}%)
                    </span>
                    <button
                      type="button"
                      className="field-action-link"
                      onClick={() => patch('certFontScale', 1)}
                    >
                      100%
                    </button>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={0.85}
                    max={1.12}
                    step={0.01}
                    value={tpl.certFontScale ?? 1}
                    onChange={(e) => patch('certFontScale', Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="designer-group-box">
                <div className="group-box-header">
                  <div className="group-box-title-wrap">
                    <span className="group-box-num">2</span>
                    <div>
                      <div className="group-box-title">ข้อความบนใบประกาศนียบัตร</div>
                      <div className="group-box-sub">ปรับชื่อหน่วยงาน ชื่อหลักสูตร คำอวยพร และหมายเหตุท้ายหน้า</div>
                    </div>
                  </div>
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="tpl-certOrg">
                    ชื่อหน่วยงานหัวใบรับรอง
                  </label>
                  <input
                    id="tpl-certOrg"
                    type="text"
                    className="input-control"
                    value={tpl.certOrgTitle}
                    onChange={(e) => patch('certOrgTitle', e.target.value)}
                  />
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="tpl-certCourse1">
                    ชื่อหลักสูตร / โครงการ (บรรทัดที่ 1)
                  </label>
                  <input
                    id="tpl-certCourse1"
                    type="text"
                    className="input-control"
                    value={tpl.certCourseLine1}
                    onChange={(e) => patch('certCourseLine1', e.target.value)}
                  />
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="tpl-certCourse2">
                    ชื่อหลักสูตร / โครงการ (บรรทัดที่ 2)
                  </label>
                  <input
                    id="tpl-certCourse2"
                    type="text"
                    className="input-control"
                    value={tpl.certCourseLine2}
                    onChange={(e) => patch('certCourseLine2', e.target.value)}
                  />
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="tpl-certWish1">
                    คำอวยพร (บรรทัดที่ 1)
                  </label>
                  <input
                    id="tpl-certWish1"
                    type="text"
                    className="input-control"
                    value={tpl.certWishLine1}
                    onChange={(e) => patch('certWishLine1', e.target.value)}
                  />
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="tpl-certWish2">
                    คำอวยพร (บรรทัดที่ 2)
                  </label>
                  <input
                    id="tpl-certWish2"
                    type="text"
                    className="input-control"
                    value={tpl.certWishLine2}
                    onChange={(e) => patch('certWishLine2', e.target.value)}
                  />
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="tpl-certNote">
                    หมายเหตุด้านล่างใบรับรอง
                  </label>
                  <input
                    id="tpl-certNote"
                    type="text"
                    className="input-control"
                    value={tpl.certFootnote}
                    onChange={(e) => patch('certFootnote', e.target.value)}
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {/* STICKY SAVE-ALL DESIGNER BAR */}
        <div className="designer-save-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className={hasUnsavedDesignChanges ? 'designer-unsaved-dot' : 'designer-saved-dot'}>
              {hasUnsavedDesignChanges
                ? '● ยังไม่ได้กดบันทึกทับแม่แบบ'
                : `✓ บันทึกแล้ว (${formatShortTime(lastDesignSavedAt)})`}
            </span>
            {activeProfile && (
              <span style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                แม่แบบ: <strong>{activeProfile.name}</strong>
              </span>
            )}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={!canUndoDesign}
              onClick={onUndoDesign}
            >
              <Undo2 size={13} /> ย้อนกลับ
            </button>
            {activeProfile && (
              <button
                type="button"
                className="btn btn-gold btn-sm"
                onClick={() => onUpdateProfile(activeProfile.id, includesFullSetup)}
              >
                <Save size={13} /> บันทึกทับชุดเดิม
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onSaveAllDesign(profileName.trim() || undefined, includesFullSetup)}
              title="บันทึกการออกแบบทั้งหมด, ข้อมูลผู้ออกบัตร, ตราหน่วยงาน และระยะพิมพ์ทันที (Ctrl+S)"
            >
              <Save size={14} /> บันทึกการออกแบบทั้งหมด (Ctrl+S)
            </button>
          </div>
        </div>
      </section>

      {/* RIGHT: LIVE PREVIEW OF TEMPLATE */}
      <section className="panel-card preview-panel" aria-label="ผลลัพธ์การออกแบบสด">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">ผลลัพธ์แบบเรียลไทม์ (แม่แบบที่ใช้กับทุกบัตร)</h2>
            <p className="panel-subtitle">
              ตัวอย่างแสดงจากข้อมูล: {previewCard.fullName || 'ตัวอย่างบัตร อสส.'}
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <div className="segmented-control">
              <button
                type="button"
                className={`segmented-btn ${
                  previewOverride === 'card' || (previewOverride === 'auto' && section !== 'certificate')
                    ? 'active'
                    : ''
                }`}
                onClick={() => setPreviewOverride('card')}
              >
                บัตร 8.5×5.5
              </button>
              <button
                type="button"
                className={`segmented-btn ${
                  previewOverride === 'certificate' ||
                  (previewOverride === 'auto' && section === 'certificate')
                    ? 'active'
                    : ''
                }`}
                onClick={() => setPreviewOverride('certificate')}
              >
                ใบรับรอง A4
              </button>
            </div>
            {allCards.length > 0 && (
              <select
                className="input-control"
                style={{ width: 'auto', minWidth: 175, height: 32, fontSize: 12.5 }}
                value={allCards.some((c) => c.id === previewCard.id) ? previewCard.id : ''}
                onChange={(e) => {
                  const chosen = allCards.find((c) => c.id === e.target.value);
                  if (chosen) onSelectPreviewCard(chosen);
                }}
                aria-label="เลือกรายชื่อสำหรับแสดงตัวอย่างการออกแบบ"
              >
                {allCards.map((c) => (
                  <option key={c.id} value={c.id}>
                    ตัวอย่าง: {c.cardNumber} {c.fullName}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="preview-canvas-stage">
          {previewOverride === 'certificate' ||
          (previewOverride === 'auto' && section === 'certificate') ? (
            <div style={{ width: '100%', maxWidth: 760 }}>
              <OfficialCertificatePreview card={previewCard} settings={settings} />
            </div>
          ) : (
            <div className="card-pair-stage">
              <div className="card-stage-item">
                <span className="card-stage-caption">ด้านหน้า (Front · 8.5 × 5.5 ซม.)</span>
                <div className="card-shadow-frame">
                  <OfficialCardFront card={previewCard} settings={settings} />
                </div>
              </div>

              <div className="card-stage-item">
                <span className="card-stage-caption">ด้านหลัง (Back · 8.5 × 5.5 ซม.)</span>
                <div className="card-shadow-frame">
                  <OfficialCardBack card={previewCard} settings={settings} />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="preview-footer-bar">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <button
              type="button"
              className="btn btn-dark btn-sm"
              onClick={() => onPrintSingleCard(previewCard)}
            >
              <Printer size={14} /> พิมพ์บัตรตัวอย่าง
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onDownloadCardPairPng(previewCard)}
            >
              <Download size={14} /> โหลดคู่หน้า-หลัง PNG
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onDownloadSingleSidePng(previewCard, 'front')}
            >
              หน้าบัตร PNG
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onDownloadSingleSidePng(previewCard, 'back')}
            >
              หลังบัตร PNG
            </button>
          </div>

          <button
            type="button"
            className="btn btn-gold btn-sm"
            disabled={!previewCard.fullName.trim()}
            onClick={() => onPrintCertificate(previewCard)}
          >
            <Printer size={14} /> พิมพ์ใบรับรอง A4
          </button>
        </div>
      </section>
    </div>
  );
}
