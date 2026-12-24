import {
  Award,
  CreditCard,
  Download,
  Palette,
  Printer,
  QrCode,
  RotateCcw,
  Shield,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import {
  ACCENT_COLOR_TOKENS,
  CARD_STYLE_PRESETS,
  DEFAULT_TEMPLATE_CONFIG,
  type CardStylePreset,
} from '../data/seedCards';
import type {
  AppSettings,
  CardAccentColor,
  CardFontFamily,
  CardTemplateConfig,
  CardVisualTheme,
  NumeralStyle,
  QrContentMode,
  VolunteerCard,
} from '../types/card';
import {
  OfficialCardBack,
  OfficialCardFront,
  OfficialCertificatePreview,
} from './OfficialDocuments';

interface CardDesignerWorkspaceProps {
  previewCard: VolunteerCard;
  allCards: VolunteerCard[];
  settings: AppSettings;
  onSelectPreviewCard: (card: VolunteerCard) => void;
  onUpdateTemplate: (next: CardTemplateConfig) => void;
  onApplyPreset: (preset: CardStylePreset) => void;
  onResetTemplate: () => void;
  onPrintSingleCard: (card: VolunteerCard) => void;
  onDownloadCardPairPng: (card: VolunteerCard) => void;
  onDownloadSingleSidePng: (card: VolunteerCard, side: 'front' | 'back') => void;
  onPrintCertificate: (card: VolunteerCard) => void;
}

type DesignerSection = 'front' | 'back' | 'style' | 'certificate';

export function CardDesignerWorkspace({
  previewCard,
  allCards,
  settings,
  onSelectPreviewCard,
  onUpdateTemplate,
  onApplyPreset,
  onResetTemplate,
  onPrintSingleCard,
  onDownloadCardPairPng,
  onDownloadSingleSidePng,
  onPrintCertificate,
}: CardDesignerWorkspaceProps) {
  const [section, setSection] = useState<DesignerSection>('front');
  const tpl = settings.template;

  function patch<K extends keyof CardTemplateConfig>(key: K, value: CardTemplateConfig[K]) {
    onUpdateTemplate({ ...tpl, [key]: value });
  }

  return (
    <div className="studio-grid">
      {/* LEFT: TEMPLATE CUSTOMIZER */}
      <section className="panel-card" aria-label="เครื่องมือออกแบบและแก้ไขรายละเอียดบัตร">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">ออกแบบรายละเอียดบัตร & ใบรับรอง</h2>
            <p className="panel-subtitle">
              เลือกแม่แบบสำเร็จรูป 1 คลิก หรือปรับแต่งข้อความหน้า-หลังบัตรได้ทุกจุด
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onResetTemplate}
            title="รีเซ็ตข้อความและการออกแบบกลับเป็นมาตรฐาน กทม."
          >
            <RotateCcw size={13} /> คืนค่ามาตรฐาน
          </button>
        </div>

        {/* 1-Click Official Presets */}
        <div
          style={{
            padding: '10px 18px',
            borderBottom: '1px solid var(--border-subtle)',
            background: '#fcfdfc',
          }}
        >
          <div
            style={{
              fontSize: 11.5,
              fontWeight: 700,
              color: 'var(--ink-muted)',
              marginBottom: 6,
              display: 'flex',
              alignItems: 'center',
              gap: 5,
            }}
          >
            <Sparkles size={12} color="var(--brand-primary)" /> ชุดรูปแบบสำเร็จรูป (คลิกใช้ทันที)
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {CARD_STYLE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="btn btn-secondary btn-sm"
                title={preset.description}
                onClick={() => onApplyPreset(preset)}
              >
                {preset.name}
              </button>
            ))}
          </div>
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
              <CreditCard size={13} /> หน้าบัตร
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={section === 'back'}
              className={`designer-subtab-btn ${section === 'back' ? 'active' : ''}`}
              onClick={() => setSection('back')}
            >
              <QrCode size={13} /> หลังบัตร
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
              </div>

              <div className="field-group">
                <span className="field-label">การจัดวางตราสัญลักษณ์หน้าบัตร</span>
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
            </>
          )}

          {section === 'back' && (
            <>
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
                  ข้อความหมายเหตุท้ายบัตร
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

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 9,
                  padding: 12,
                  borderRadius: 10,
                  background: 'var(--bg-surface-muted)',
                  border: '1px solid var(--border-subtle)',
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
                  แสดงบรรทัด “ตำแหน่งผู้ถือบัตร” ใต้สังกัด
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
                  แสดงบรรทัด “เขตพื้นที่ปฏิบัติงาน” บนหลังบัตร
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
                    checked={tpl.showQrCode}
                    onChange={(e) => patch('showQrCode', e.target.checked)}
                    style={{ width: 16, height: 16, accentColor: 'var(--brand-primary)' }}
                  />
                  แสดง QR Code ตรวจสอบบัตรมุมขวาล่าง (สแกนดูข้อมูลยืนยันได้จริง)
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
            </>
          )}

          {section === 'style' && (
            <>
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
                  padding: 12,
                  borderRadius: 10,
                  background: 'var(--bg-surface-muted)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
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
              </div>

              {/* Stacked Full-Width Font & Numeral Controls — Zero Clipping */}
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
            </>
          )}

          {section === 'certificate' && (
            <>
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
            </>
          )}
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
          {allCards.length > 0 && (
            <select
              className="input-control"
              style={{ width: 'auto', minWidth: 190, height: 32, fontSize: 12.5 }}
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

        <div className="preview-canvas-stage">
          {section === 'certificate' ? (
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
