import {
  AlertCircle,
  Archive,
  Bookmark,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Circle,
  CreditCard,
  Download,
  FileCheck,
  FolderOpen,
  ImagePlus,
  LayoutGrid,
  Lock,
  Maximize2,
  Palette,
  PenTool,
  Printer,
  QrCode,
  RotateCcw,
  Save,
  SearchCheck,
  Shield,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_ISSUER_POSITION,
  DEFAULT_ISSUING_OFFICE,
  ISSUER_POSITION_PRESETS,
  resolveCardWithSettings,
} from '../data/seedCards';
import type { UserPermissions } from '../types/auth';
import type {
  AppSettings,
  CardSideFocus,
  CardTemplateConfig,
  PreviewMode,
  RememberedDefaults,
  SavedFormDraft,
  VolunteerCard,
} from '../types/card';
import { ALL_PERMISSIONS_TRUE } from '../utils/auth';
import {
  addYearsMinusOneDay,
  auditCardText,
  extractDigits,
  formatCitizenId,
  formatDisplayDateBE,
  getTodayIso,
  toArabicDigits,
  validateThaiCitizenId,
} from '../utils/thaiFormat';
import {
  OfficialCardBack,
  OfficialCardFront,
  OfficialCertificatePreview,
} from './OfficialDocuments';

interface StudioWorkspaceProps {
  draft: VolunteerCard;
  allCards: VolunteerCard[];
  selectedIds: string[];
  settings: AppSettings;
  permissions?: UserPermissions;
  isEditingExisting: boolean;
  draftVault: SavedFormDraft[];
  rememberedDefaults: RememberedDefaults;
  onDraftChange: (next: VolunteerCard) => void;
  onSelectExistingCard: (card: VolunteerCard) => void;
  onSaveCard: (asNew?: boolean) => void;
  onSaveToDraftVault: (title?: string) => void;
  onLoadFromDraftVault: (item: SavedFormDraft) => void;
  onDeleteFromDraftVault: (id: string) => void;
  onSaveRememberedDefaults: () => void;
  onApplyRememberedDefaults: () => void;
  onResetForm: () => void;
  onLoadDemoOne: () => void;
  onGenerateNextNumber: () => void;
  onOpenCropModal: (rawDataUrl: string) => void;
  onOpenHolderSignature: () => void;
  onOpenIssuerSignature: () => void;
  onOpenDesigner: () => void;
  onPatchTemplate: <K extends keyof CardTemplateConfig>(
    key: K,
    value: CardTemplateConfig[K],
  ) => void;
  onAutoFixText?: () => void;
  onInspectQr?: (card: VolunteerCard) => void;
  onPrintSingleCard: (card: VolunteerCard) => void;
  onDownloadCardPng: (card: VolunteerCard) => void;
  onDownloadCardSidePng: (card: VolunteerCard, side: 'front' | 'back') => void;
  onPrintCertificate: (card: VolunteerCard) => void;
  onDownloadCertificatePng: (card: VolunteerCard) => void;
  onPrintBatchCards: () => void;
}

export function StudioWorkspace({
  draft,
  allCards,
  selectedIds,
  settings,
  permissions = ALL_PERMISSIONS_TRUE,
  isEditingExisting,
  draftVault,
  rememberedDefaults,
  onDraftChange,
  onSelectExistingCard,
  onSaveCard,
  onSaveToDraftVault,
  onLoadFromDraftVault,
  onDeleteFromDraftVault,
  onSaveRememberedDefaults,
  onApplyRememberedDefaults,
  onResetForm,
  onLoadDemoOne,
  onGenerateNextNumber,
  onOpenCropModal,
  onOpenHolderSignature,
  onOpenIssuerSignature,
  onOpenDesigner,
  onPatchTemplate,
  onAutoFixText,
  onInspectQr,
  onPrintSingleCard,
  onDownloadCardPng,
  onDownloadCardSidePng,
  onPrintCertificate,
  onDownloadCertificatePng,
  onPrintBatchCards,
}: StudioWorkspaceProps) {
  const canEdit = Boolean(permissions.createEditCards);
  const canPrint = Boolean(permissions.printAndExport);
  const canDesign = Boolean(permissions.designTemplates);
  const canManageSettings = Boolean(permissions.manageIssuerSettings);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const a4ViewportRef = useRef<HTMLDivElement | null>(null);
  const [a4Scale, setA4Scale] = useState(0.75);
  const [previewMode, setPreviewMode] = useState<PreviewMode>('card');
  const [sideFocus, setSideFocus] = useState<CardSideFocus>('both');
  const [previewZoom, setPreviewZoom] = useState(1);
  const [realSizeMode, setRealSizeMode] = useState(false);
  const [certZoom, setCertZoom] = useState(1);
  const [showCertSignGuide, setShowCertSignGuide] = useState(false);
  const [auditExpanded, setAuditExpanded] = useState(false);
  const [readinessDetailsOpen, setReadinessDetailsOpen] = useState(false);
  const [positionDropdownOpen, setPositionDropdownOpen] = useState(false);
  const [showExtraFields, setShowExtraFields] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [draftTitleInput, setDraftTitleInput] = useState('');

  useEffect(() => {
    if (previewMode !== 'a4sheet' || !a4ViewportRef.current) return;
    const el = a4ViewportRef.current;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) {
        setA4Scale(Math.min(1, Math.max(0.35, (w - 8) / 794)));
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [previewMode]);

  const currentCardIndex = useMemo(
    () => allCards.findIndex((c) => c.id === draft.id),
    [allCards, draft.id],
  );

  const selectedBatchCards = useMemo(
    () => allCards.filter((c) => selectedIds.includes(c.id)),
    [allCards, selectedIds],
  );

  const effectivePreviewCard = useMemo(
    () => resolveCardWithSettings(draft, settings),
    [draft, settings],
  );

  const citizenCheck = useMemo(
    () => validateThaiCitizenId(draft.citizenId),
    [draft.citizenId],
  );

  const duplicateCitizenOwner = useMemo(() => {
    const digits = extractDigits(draft.citizenId);
    if (digits.length < 13) return null;
    return (
      allCards.find((c) => c.id !== draft.id && extractDigits(c.citizenId) === digits) || null
    );
  }, [allCards, draft.citizenId, draft.id]);

  const duplicateCardNumberOwner = useMemo(() => {
    const num = toArabicDigits(draft.cardNumber).trim().replace(/\s+/g, '');
    if (!num) return null;
    return (
      allCards.find(
        (c) =>
          c.id !== draft.id &&
          toArabicDigits(c.cardNumber).trim().replace(/\s+/g, '') === num,
      ) || null
    );
  }, [allCards, draft.cardNumber, draft.id]);

  const affiliationSuggestions = useMemo(() => {
    const unique = new Set<string>();
    allCards.forEach((c) => {
      if (c.affiliation.trim()) unique.add(c.affiliation.trim());
    });
    return Array.from(unique);
  }, [allCards]);

  function updateField<K extends keyof VolunteerCard>(key: K, value: VolunteerCard[K]) {
    onDraftChange({ ...draft, [key]: value });
  }

  function handlePhotoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onOpenCropModal(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  const filteredPositions = ISSUER_POSITION_PRESETS.filter((p) =>
    p.toLowerCase().includes((draft.issuerPosition || '').toLowerCase()),
  );

  const isDuplex = settings.calibration.printLayout === 'duplex-separate';
  const a4PageCount = isDuplex
    ? Math.max(1, Math.ceil(selectedBatchCards.length / 10))
    : Math.max(1, Math.ceil(selectedBatchCards.length / 5));

  const hasIssuerName = Boolean((draft.issuerName || settings.issuerName).trim());
  const tpl = settings.template;

  const readinessStepsCompleted = [
    Boolean(draft.fullName.trim()),
    Boolean(draft.cardNumber.trim()),
    citizenCheck.isComplete && citizenCheck.isValid,
    Boolean(draft.photo),
    hasIssuerName,
  ].filter(Boolean).length;
  const readinessPercent = readinessStepsCompleted * 20;

  const hasRememberedDefaults = Boolean(
    rememberedDefaults.affiliation ||
      rememberedDefaults.position ||
      rememberedDefaults.district ||
      rememberedDefaults.issuingOffice ||
      rememberedDefaults.issuerName ||
      rememberedDefaults.issuerPosition,
  );

  const auditIssues = useMemo(() => auditCardText(draft, settings), [draft, settings]);
  const auditErrorsCount = auditIssues.filter((i) => i.severity === 'error').length;
  const auditClass =
    auditErrorsCount > 0 ? 'has-errors' : auditIssues.length > 0 ? 'has-warnings' : '';

  return (
    <div className="studio-grid">
      {/* LEFT: DATA ENTRY FORM */}
      <section className="panel-card" aria-label="แบบฟอร์มข้อมูลบัตร อสส.">
        <div className="panel-header">
          <div>
            <div className="panel-title-row">
              <h2 className="panel-title">
                {isEditingExisting ? 'แก้ไขข้อมูลบัตร อสส.' : 'บันทึกข้อมูลบัตร อสส. ใหม่'}
              </h2>
              <span className="cat-badge work">หมวดทำงาน</span>
            </div>
            <p className="panel-subtitle">
              จัดกลุ่มขั้นตอนกรอกข้อมูล พร้อมบันทึกข้อมูลร่างอัตโนมัติในเครื่อง
            </p>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn btn-sm ${vaultOpen ? 'btn-primary' : 'btn-soft'}`}
              onClick={() => setVaultOpen((v) => !v)}
              title="เปิดคลังข้อมูลร่างที่บันทึกเก็บไว้"
            >
              <FolderOpen size={13} /> คลังร่าง ({draftVault.length})
            </button>
            <button
              type="button"
              className="btn btn-gold btn-sm"
              disabled={!canEdit}
              onClick={onLoadDemoOne}
              title="เติมข้อมูลตัวอย่างลงในแบบฟอร์ม"
            >
              <Sparkles size={13} /> ตัวอย่าง
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={!canEdit}
              onClick={onResetForm}
              title="สร้างรายการใหม่ / ล้างฟอร์ม"
            >
              <RotateCcw size={13} /> รายการใหม่
            </button>
          </div>
        </div>

        {/* Quick Record Switcher Bar */}
        {allCards.length > 0 && (
          <div className="record-switcher-bar" aria-label="เลือกสลับรายชื่อในสตูดิโอ">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ width: 32, padding: 0 }}
              disabled={allCards.length <= 1}
              onClick={() => {
                const idx =
                  currentCardIndex <= 0 ? allCards.length - 1 : currentCardIndex - 1;
                onSelectExistingCard(allCards[idx]);
              }}
              aria-label="รายชื่อก่อนหน้า"
              title="รายชื่อก่อนหน้า"
            >
              <ChevronLeft size={15} />
            </button>

            <select
              className="record-switcher-select"
              value={currentCardIndex >= 0 ? draft.id : '__new__'}
              onChange={(e) => {
                if (e.target.value === '__new__') {
                  if (canEdit) onResetForm();
                } else {
                  const target = allCards.find((c) => c.id === e.target.value);
                  if (target) onSelectExistingCard(target);
                }
              }}
              aria-label="เลือกรายชื่ออาสาสมัครเพื่อแก้ไข"
            >
              {currentCardIndex < 0 && (
                <option value="__new__">+ กำลังสร้างบัตรใบใหม่...</option>
              )}
              {allCards.map((c, idx) => (
                <option key={c.id} value={c.id}>
                  {idx + 1}/{allCards.length}: {c.cardNumber || 'ไม่มีเลข'} · {c.fullName}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ width: 32, padding: 0 }}
              disabled={allCards.length <= 1}
              onClick={() => {
                const idx =
                  currentCardIndex < 0 || currentCardIndex >= allCards.length - 1
                    ? 0
                    : currentCardIndex + 1;
                onSelectExistingCard(allCards[idx]);
              }}
              aria-label="รายชื่อถัดไป"
              title="รายชื่อถัดไป"
            >
              <ChevronRight size={15} />
            </button>
          </div>
        )}

        <div className="panel-body form-stack">
          {!canEdit && (
            <div className="permission-readonly-banner" role="status">
              <Lock size={15} />
              <span>
                บัญชีนี้ไม่มีสิทธิ์ <strong>เพิ่ม/แก้ไขข้อมูลบัตร</strong> — สามารถเลือกดูข้อมูลและตัวอย่างเอกสารได้เท่านั้น
              </span>
            </div>
          )}
          <fieldset
            disabled={!canEdit}
            style={{
              border: 0,
              padding: 0,
              margin: 0,
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
          {/* Collapsible Saved Form Draft Vault */}
          {vaultOpen && (
            <div className="draft-vault-card" aria-label="คลังข้อมูลร่างที่บันทึกไว้">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <div style={{ fontSize: 12.5, fontWeight: 700, color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Archive size={14} /> คลังข้อมูลร่างที่ยังกรอกไม่เสร็จ ({draftVault.length})
                </div>
                <span style={{ fontSize: 11, color: '#475569' }}>
                  เก็บแยกจากทะเบียนจริงเพื่อกลับมากรอกต่อภายหลัง
                </span>
              </div>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <input
                  type="text"
                  className="input-control"
                  style={{ flex: 1, minWidth: 160, height: 32, fontSize: 12.5 }}
                  value={draftTitleInput}
                  onChange={(e) => setDraftTitleInput(e.target.value)}
                  placeholder={draft.fullName ? `ชื่อร่าง: ${draft.fullName}` : 'ตั้งชื่อร่าง (ไม่ใส่จะใช้ชื่อผู้ถือบัตร)'}
                  aria-label="ตั้งชื่อข้อมูลร่าง"
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    onSaveToDraftVault(draftTitleInput.trim() || undefined);
                    setDraftTitleInput('');
                  }}
                >
                  <Bookmark size={13} /> เก็บร่างนี้ไว้ก่อน
                </button>
              </div>

              {draftVault.length === 0 ? (
                <div style={{ fontSize: 12, color: '#64748b', padding: '6px 2px' }}>
                  ยังไม่มีข้อมูลร่างที่เก็บไว้ กด “เก็บร่างนี้ไว้ก่อน” เพื่อพักรายการระหว่างรอยืนยันข้อมูลหรือรูปถ่าย
                </div>
              ) : (
                <div className="draft-vault-list">
                  {draftVault.map((item) => (
                    <div key={item.id} className="draft-vault-item">
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ink-strong)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {item.title}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                          {item.card.cardNumber || 'ยังไม่ระบุเลขบัตร'} · บันทึก{' '}
                          {new Date(item.savedAt).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                        <button
                          type="button"
                          className="btn btn-soft btn-sm"
                          onClick={() => onLoadFromDraftVault(item)}
                        >
                          เปิดกรอกต่อ
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-sm"
                          onClick={() => onDeleteFromDraftVault(item.id)}
                          aria-label={`ลบร่าง ${item.title}`}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* GROUP 1: Readiness, Spelling Guard & Portrait Photo */}
          <div className="studio-group-box">
            <div className="group-box-header">
              <div className="group-box-title-wrap">
                <span className="group-box-num">1</span>
                <div>
                  <div className="group-box-title">รูปถ่าย & ความพร้อมเอกสารก่อนพิมพ์</div>
                  <div className="group-box-sub">ตรวจสอบคำสะกดอัตโนมัติ อัปโหลดรูป และดูเปอร์เซ็นต์ความสมบูรณ์</div>
                </div>
              </div>
              <span style={{ fontSize: 12, fontWeight: 700, color: readinessPercent === 100 ? '#15803d' : '#095236' }}>
                {readinessPercent}%
              </span>
            </div>

            <div className={`studio-health-compact ${auditClass}`} aria-label="สถานะความพร้อมเอกสารและตัวสะกด">
              <div className="studio-health-top">
                <div className="studio-health-progress-col">
                  <div className="readiness-progress-head" style={{ marginBottom: 4 }}>
                    <span>ความพร้อม ({readinessStepsCompleted}/5 รายการ)</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <SearchCheck
                        size={13}
                        color={
                          auditErrorsCount > 0
                            ? '#dc2626'
                            : auditIssues.length > 0
                              ? '#b45309'
                              : 'var(--brand-primary)'
                        }
                      />
                      {auditIssues.length === 0
                        ? 'ตัวสะกด 0 จุด'
                        : `ตรวจสะกด ${auditIssues.length} จุด`}
                    </span>
                  </div>
                  <div className="readiness-progress-track">
                    <div
                      className={`readiness-progress-fill ${readinessPercent === 100 ? 'is-complete' : ''}`}
                      style={{ width: `${readinessPercent}%` }}
                    />
                  </div>
                </div>

                <div className="studio-health-actions">
                  {onAutoFixText && (
                    <button
                      type="button"
                      className="btn btn-soft btn-sm"
                      style={{ height: 26, padding: '0 8px', fontSize: 11.5 }}
                      onClick={onAutoFixText}
                      title="แก้ไขช่องว่างซ้อน สระลอย และคำสะกดผิดทั่วไปบนหน้า/หลังบัตรและแม่แบบอัตโนมัติ"
                    >
                      <Wand2 size={12} /> แก้คำอัตโนมัติ
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ height: 26, padding: '0 8px', fontSize: 11.5 }}
                    onClick={() => setReadinessDetailsOpen((v) => !v)}
                  >
                    {readinessDetailsOpen ? 'ย่อเช็กลิสต์' : 'เช็กลิสต์ 5 ข้อ'}
                  </button>
                  {auditIssues.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ height: 26, padding: '0 8px', fontSize: 11.5 }}
                      onClick={() => setAuditExpanded((v) => !v)}
                    >
                      {auditExpanded ? 'ซ่อนคำผิด' : `ดูคำผิด (${auditIssues.length})`}
                    </button>
                  )}
                </div>
              </div>

              {(readinessDetailsOpen || readinessStepsCompleted < 5) && (
                <div className="readiness-strip" aria-label="ความครบถ้วนของเอกสาร">
                  {(readinessDetailsOpen || !draft.fullName.trim()) && (
                    <span className={`readiness-pill ${draft.fullName.trim() ? 'ok' : 'missing'}`}>
                      {draft.fullName.trim() ? <CheckCircle2 size={11} /> : <Circle size={11} />}
                      ชื่อ-สกุล
                    </span>
                  )}
                  {(readinessDetailsOpen || !draft.cardNumber.trim()) && (
                    <span
                      className={`readiness-pill ${draft.cardNumber.trim() ? 'ok' : 'missing'}`}
                      onClick={!draft.cardNumber.trim() ? onGenerateNextNumber : undefined}
                      title={!draft.cardNumber.trim() ? 'คลิกเพื่อรันเลขที่บัตรอัตโนมัติ' : undefined}
                    >
                      {draft.cardNumber.trim() ? <CheckCircle2 size={11} /> : <Circle size={11} />}
                      เลขที่บัตร
                    </span>
                  )}
                  {(readinessDetailsOpen || !(citizenCheck.isComplete && citizenCheck.isValid)) && (
                    <span
                      className={`readiness-pill ${
                        citizenCheck.isComplete && citizenCheck.isValid ? 'ok' : 'missing'
                      }`}
                    >
                      {citizenCheck.isComplete && citizenCheck.isValid ? (
                        <CheckCircle2 size={11} />
                      ) : (
                        <Circle size={11} />
                      )}
                      เลข ปชช.
                    </span>
                  )}
                  {(readinessDetailsOpen || !draft.photo) && (
                    <button
                      type="button"
                      className={`readiness-pill ${draft.photo ? 'ok' : 'missing'}`}
                      onClick={() => !draft.photo && photoInputRef.current?.click()}
                      title={!draft.photo ? 'คลิกเพื่ออัปโหลดรูปถ่าย' : undefined}
                    >
                      {draft.photo ? <CheckCircle2 size={11} /> : <Circle size={11} />}
                      รูปถ่าย
                    </button>
                  )}
                  {(readinessDetailsOpen || !hasIssuerName) && (
                    <button
                      type="button"
                      className={`readiness-pill ${hasIssuerName ? 'ok' : 'missing'}`}
                      onClick={!hasIssuerName ? onOpenIssuerSignature : undefined}
                      title={!hasIssuerName ? 'คลิกเพื่อตั้งค่าชื่อ/ลายเซ็นผู้ออกบัตร' : undefined}
                    >
                      {hasIssuerName ? <CheckCircle2 size={11} /> : <Circle size={11} />}
                      ผู้ออกบัตร
                    </button>
                  )}
                </div>
              )}

              {auditExpanded && auditIssues.length > 0 && (
                <div className="audit-guard-list">
                  {auditIssues.map((issue) => (
                    <div key={issue.id} className="audit-issue-row">
                      <span className={`audit-scope-badge ${issue.scope}`}>
                        {issue.scope === 'front'
                          ? 'หน้าบัตร'
                          : issue.scope === 'back'
                            ? 'หลังบัตร'
                            : 'ใบรับรอง'}
                      </span>
                      <div>
                        <strong>{issue.fieldLabel}:</strong> {issue.message}
                        {issue.suggestion && (
                          <span style={{ color: 'var(--ink-muted)', marginLeft: 4 }}>
                            ({issue.suggestion})
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

          {/* Portrait Photo + Cropper Trigger */}
          <div className="photo-upload-box">
            <div className="photo-thumb-34">
              {draft.photo ? (
                <img src={draft.photo} alt="รูปผู้ถือบัตร" />
              ) : (
                <ImagePlus size={20} />
              )}
            </div>
            <div className="photo-upload-controls">
              <div className="panel-title-row" style={{ gap: 6 }}>
                <div className="field-label" style={{ margin: 0 }}>
                  รูปถ่ายผู้ถือบัตร (สัดส่วน 24 × 29 มม.)
                </div>
                <span className="cat-badge upload">หมวดอัปโหลด</span>
              </div>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoSelect}
                style={{ display: 'none' }}
              />
              <div className="photo-upload-buttons">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => photoInputRef.current?.click()}
                >
                  <ImagePlus size={13} /> {draft.photo ? 'เปลี่ยน / ครอปรูป' : 'อัปโหลดและครอปรูป'}
                </button>
                {draft.photo && (
                  <>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => onOpenCropModal(draft.photo)}
                    >
                      จัดกรอบใหม่
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-outline btn-sm"
                      onClick={() => updateField('photo', '')}
                    >
                      <Trash2 size={13} /> ลบรูป
                    </button>
                  </>
                )}
              </div>
              <span className="field-hint">ปรับสัดส่วนอัตโนมัติสำหรับพิมพ์คมชัด 300 DPI</span>
            </div>
          </div>
          </div>

          {/* GROUP 2: Primary Identity, Agency & Card Dates */}
          <div className="studio-group-box">
            <div className="group-box-header">
              <div className="group-box-title-wrap">
                <span className="group-box-num">2</span>
                <div>
                  <div className="group-box-title">ข้อมูลบัตร, อาสาสมัคร & อายุบัตร</div>
                  <div className="group-box-sub">กรอกเลขที่บัตร เลขประจำตัว ชื่อ-สกุล และสังกัด</div>
                </div>
              </div>
              <div className="studio-defaults-actions" aria-label="ตัวช่วยจำค่าที่กรอกประจำ">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ height: 26, fontSize: 11.5, padding: '0 8px' }}
                  onClick={onSaveRememberedDefaults}
                  title="จดจำ สังกัด, ตำแหน่ง, เขต และผู้ออกบัตรจากฟอร์มนี้ไว้ใช้รอบหน้า"
                >
                  จำค่าประจำ
                </button>
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  style={{ height: 26, fontSize: 11.5, padding: '0 8px' }}
                  disabled={!hasRememberedDefaults}
                  onClick={onApplyRememberedDefaults}
                  title={
                    hasRememberedDefaults
                      ? `เติมค่าประจำ (${rememberedDefaults.affiliation || rememberedDefaults.district || rememberedDefaults.position || 'ตั้งค่าแล้ว'})`
                      : 'ยังไม่ได้ตั้งค่าประจำสำหรับเติมฟอร์มด่วน'
                  }
                >
                  เติมค่าที่จำไว้
                </button>
              </div>
            </div>

            {/* Form Grid */}
            <div className="form-grid-2">
            {/* Card Number */}
            <div className="field-group">
              <div className="field-label-row">
                <label className="field-label" htmlFor="field-cardNumber">
                  เลขที่บัตร
                </label>
                <button
                  type="button"
                  className="field-action-link"
                  onClick={onGenerateNextNumber}
                >
                  <Sparkles size={12} /> รันเลขถัดไป
                </button>
              </div>
              <input
                id="field-cardNumber"
                type="text"
                className={`input-control ${duplicateCardNumberOwner ? 'is-invalid' : ''}`}
                value={draft.cardNumber}
                onChange={(e) => updateField('cardNumber', e.target.value)}
                placeholder="0001/2569"
              />
              {duplicateCardNumberOwner && (
                <span className="field-hint error">
                  <AlertCircle size={12} /> เลขซ้ำกับ {duplicateCardNumberOwner.fullName}
                </span>
              )}
            </div>

            {/* Citizen ID */}
            <div className="field-group">
              <label className="field-label" htmlFor="field-citizenId">
                เลขประจำตัวประชาชน
              </label>
              <input
                id="field-citizenId"
                type="text"
                inputMode="numeric"
                className={`input-control ${
                  citizenCheck.isComplete
                    ? citizenCheck.isValid && !duplicateCitizenOwner
                      ? 'is-valid'
                      : 'is-invalid'
                    : ''
                }`}
                value={draft.citizenId}
                onChange={(e) => updateField('citizenId', formatCitizenId(e.target.value))}
                placeholder="1-2345-67890-12-3"
              />
              {citizenCheck.isComplete ? (
                duplicateCitizenOwner ? (
                  <span className="field-hint warning">
                    <AlertCircle size={12} /> ซ้ำกับ {duplicateCitizenOwner.fullName}
                  </span>
                ) : citizenCheck.isValid ? (
                  <span className="field-hint success">
                    <CheckCircle2 size={12} /> เลข 13 หลักถูกต้อง
                  </span>
                ) : (
                  <span className="field-hint error">
                    <AlertCircle size={12} /> หลักตรวจสอบ (Check Digit) ไม่ถูกต้อง
                  </span>
                )
              ) : (
                draft.citizenId && (
                  <span className="field-hint">
                    กรอกแล้ว {citizenCheck.digits.length}/13 หลัก
                  </span>
                )
              )}
            </div>

            {/* Full Name */}
            <div className="field-group col-span-2">
              <label className="field-label" htmlFor="field-fullName">
                ชื่อ - สกุล <span className="field-required">*</span>
              </label>
              <input
                id="field-fullName"
                type="text"
                className="input-control"
                value={draft.fullName}
                onChange={(e) => updateField('fullName', e.target.value)}
                placeholder="เช่น นางสาวสมใจ รักสุขภาพ"
              />
            </div>

            {/* Affiliation */}
            <div className="field-group col-span-2">
              <label className="field-label" htmlFor="field-affiliation">
                สังกัด / หน่วยงาน / ชุมชน
              </label>
              <input
                id="field-affiliation"
                type="text"
                list="affiliation-suggestions"
                className="input-control"
                value={draft.affiliation}
                onChange={(e) => updateField('affiliation', e.target.value)}
                placeholder="เช่น ศูนย์บริการสาธารณสุข 12 / สำนักงานเขตคลองเตย"
              />
              <datalist id="affiliation-suggestions">
                {affiliationSuggestions.map((aff) => (
                  <option key={aff} value={aff} />
                ))}
              </datalist>
            </div>

            {/* Issue Date with Buddhist Era live indicator */}
            <div className="field-group">
              <div className="field-label-row">
                <label className="field-label" htmlFor="field-issueDate">
                  วันที่ออกบัตร
                </label>
                <button
                  type="button"
                  className="field-action-link"
                  onClick={() => {
                    const today = getTodayIso();
                    onDraftChange({
                      ...draft,
                      issueDate: today,
                      expiryDate: addYearsMinusOneDay(today, 3),
                    });
                  }}
                >
                  วันนี้ (+3 ปี)
                </button>
              </div>
              <input
                id="field-issueDate"
                type="date"
                className="input-control"
                value={draft.issueDate}
                onChange={(e) => updateField('issueDate', e.target.value)}
              />
              {draft.issueDate && (
                <span className="field-hint be-date-badge">
                  พ.ศ.: {formatDisplayDateBE(draft.issueDate)}
                </span>
              )}
            </div>

            {/* Expiry Date with presets + BE indicator */}
            <div className="field-group">
              <div className="field-label-row">
                <label className="field-label" htmlFor="field-expiryDate">
                  วันหมดอายุ
                </label>
                <div style={{ display: 'flex', gap: 2 }}>
                  <button
                    type="button"
                    className="field-action-link"
                    onClick={() => {
                      const base = draft.issueDate || getTodayIso();
                      const nextExp = addYearsMinusOneDay(base, 1);
                      if (nextExp) updateField('expiryDate', nextExp);
                    }}
                  >
                    +1 ปี
                  </button>
                  <button
                    type="button"
                    className="field-action-link"
                    onClick={() => {
                      const base = draft.issueDate || getTodayIso();
                      const nextExp = addYearsMinusOneDay(base, 3);
                      if (nextExp) updateField('expiryDate', nextExp);
                    }}
                  >
                    <CalendarPlus size={12} /> +3 ปี
                  </button>
                </div>
              </div>
              <input
                id="field-expiryDate"
                type="date"
                className="input-control"
                value={draft.expiryDate}
                onChange={(e) => updateField('expiryDate', e.target.value)}
              />
              {draft.expiryDate && (
                <span className="field-hint be-date-badge">
                  พ.ศ.: {formatDisplayDateBE(draft.expiryDate)}
                </span>
              )}
            </div>

            {/* Optional Holder Signature */}
            <div className="field-group col-span-2">
              <div className="field-label-row">
                <span className="field-label">ลายมือชื่อผู้ถือบัตร (ไม่บังคับ)</span>
                {draft.holderSignature && (
                  <button
                    type="button"
                    className="field-action-link"
                    style={{ color: '#991b1b' }}
                    onClick={() => updateField('holderSignature', '')}
                  >
                    ล้างลายมือชื่อ
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={onOpenHolderSignature}
                >
                  <PenTool size={13} />{' '}
                  {draft.holderSignature ? 'แก้ไขลายเซ็นผู้ถือบัตร' : 'เซ็นชื่อผู้ถือบัตรบนหน้าจอ'}
                </button>
                {draft.holderSignature && (
                  <img
                    src={draft.holderSignature}
                    alt="ลายเซ็นผู้ถือบัตร"
                    style={{
                      height: 28,
                      maxWidth: 120,
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 5,
                      padding: '2px 6px',
                      background: '#fff',
                    }}
                  />
                )}
              </div>
            </div>
          </div>
          </div>

          {/* GROUP 3: Expandable Per-Card Overrides & Extra Metadata */}
          <div className="studio-group-box">
            <div className="group-box-header" style={{ paddingBottom: showExtraFields ? 8 : 0, borderBottom: showExtraFields ? '1px solid var(--border-subtle)' : 'none' }}>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ width: '100%', justifyContent: 'space-between', padding: '0 2px', height: 'auto' }}
                onClick={() => setShowExtraFields((v) => !v)}
              >
                <span className="group-box-title-wrap">
                  <span className="group-box-num">3</span>
                  <span style={{ textAlign: 'left' }}>
                    <div className="group-box-title">รายละเอียดเพิ่มเติม / กำหนดค่าเฉพาะบัตรใบนี้</div>
                    <div className="group-box-sub">ตำแหน่ง เขตพื้นที่ เบอร์โทร ผู้ออกบัตรเฉพาะใบ และหมายเหตุ</div>
                  </span>
                </span>
                {showExtraFields ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>
            </div>

            {showExtraFields && (
              <div className="form-grid-2" style={{ marginTop: 10 }}>
                <div className="field-group">
                  <label className="field-label" htmlFor="field-position">
                    ตำแหน่งผู้ถือบัตร
                  </label>
                  <input
                    id="field-position"
                    type="text"
                    className="input-control"
                    value={draft.position}
                    onChange={(e) => updateField('position', e.target.value)}
                    placeholder="อาสาสมัครสาธารณสุข (อสส.)"
                  />
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="field-district">
                    เขตพื้นที่
                  </label>
                  <input
                    id="field-district"
                    type="text"
                    className="input-control"
                    value={draft.district || ''}
                    onChange={(e) => updateField('district', e.target.value)}
                    placeholder="เช่น คลองเตย / สาทร"
                  />
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="field-phone">
                    เบอร์โทรศัพท์
                  </label>
                  <input
                    id="field-phone"
                    type="tel"
                    className="input-control"
                    value={draft.phone || ''}
                    onChange={(e) => updateField('phone', e.target.value)}
                    placeholder="08x-xxx-xxxx"
                  />
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="field-issuingOffice">
                    หน่วยงานหลังบัตร (ว่าง = ใช้ค่ากลาง)
                  </label>
                  <input
                    id="field-issuingOffice"
                    type="text"
                    className="input-control"
                    value={draft.issuingOffice}
                    onChange={(e) => updateField('issuingOffice', e.target.value)}
                    placeholder={settings.issuingOffice || DEFAULT_ISSUING_OFFICE}
                  />
                </div>

                <div className="field-group col-span-2">
                  <label className="field-label" htmlFor="field-issuerNameOverride">
                    ชื่อผู้ออกบัตรเฉพาะใบนี้ (ว่าง = ใช้ค่ากลาง “{settings.issuerName || 'ยังไม่ระบุ'}”)
                  </label>
                  <input
                    id="field-issuerNameOverride"
                    type="text"
                    className="input-control"
                    value={draft.issuerName}
                    onChange={(e) => updateField('issuerName', e.target.value)}
                    placeholder="เว้นว่างเพื่อใช้ชื่อผู้ออกบัตรกลาง"
                  />
                </div>

                <div className="field-group col-span-2">
                  <label className="field-label" htmlFor="field-issuerPosition">
                    ตำแหน่งผู้ออกบัตรเฉพาะใบนี้ (ว่าง = ใช้ค่ากลาง)
                  </label>
                  <div className="combobox-wrap">
                    <input
                      id="field-issuerPosition"
                      type="text"
                      role="combobox"
                      aria-expanded={positionDropdownOpen}
                      aria-controls="studio-issuer-pos-listbox"
                      className="input-control"
                      value={draft.issuerPosition}
                      onFocus={() => setPositionDropdownOpen(true)}
                      onBlur={() => setTimeout(() => setPositionDropdownOpen(false), 180)}
                      onChange={(e) => {
                        updateField('issuerPosition', e.target.value);
                        setPositionDropdownOpen(true);
                      }}
                      placeholder={settings.issuerPosition || DEFAULT_ISSUER_POSITION}
                    />
                    <button
                      type="button"
                      className="combobox-toggle-btn"
                      aria-label="แสดงรายการตำแหน่งผู้ออกบัตร"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setPositionDropdownOpen((v) => !v);
                      }}
                    >
                      <ChevronDown size={15} />
                    </button>
                    {positionDropdownOpen && (
                      <ul id="studio-issuer-pos-listbox" role="listbox" className="combobox-menu">
                        {(filteredPositions.length > 0
                          ? filteredPositions
                          : ISSUER_POSITION_PRESETS
                        ).map((pos) => (
                          <li key={pos} role="presentation">
                            <button
                              type="button"
                              role="option"
                              aria-selected={pos === draft.issuerPosition}
                              className={`combobox-option ${
                                pos === draft.issuerPosition ? 'selected' : ''
                              }`}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                updateField('issuerPosition', pos);
                                setPositionDropdownOpen(false);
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

                <div className="field-group col-span-2">
                  <label className="field-label" htmlFor="field-notes">
                    หมายเหตุเพิ่มเติม (บันทึกช่วยจำภายใน)
                  </label>
                  <input
                    id="field-notes"
                    type="text"
                    className="input-control"
                    value={draft.notes || ''}
                    onChange={(e) => updateField('notes', e.target.value)}
                    placeholder="เช่น รุ่นอบรม 1/2569"
                  />
                </div>
              </div>
            )}
          </div>
          </fieldset>
        </div>

        {/* Always-Visible Sticky Save Footer */}
        <div className="sticky-save-bar">
          <button
            type="button"
            className="btn btn-secondary btn-lg"
            disabled={!canEdit}
            onClick={() => onSaveToDraftVault(draftTitleInput.trim() || undefined)}
            title="บันทึกพักข้อมูลฟอร์มนี้ไว้ในคลังร่าง (ยังไม่ลงทะเบียน)"
          >
            <Archive size={15} /> เก็บเป็นร่าง
          </button>
          <button
            type="button"
            className="btn btn-primary btn-lg"
            style={{ flex: 1 }}
            disabled={!canEdit || !draft.fullName.trim()}
            onClick={() => onSaveCard(false)}
          >
            <Save size={15} />
            {isEditingExisting ? 'อัปเดตข้อมูลบัตร' : 'บันทึกลงทะเบียน'}
          </button>
          {isEditingExisting && (
            <button
              type="button"
              className="btn btn-soft btn-lg"
              disabled={!canEdit || !draft.fullName.trim()}
              onClick={() => onSaveCard(true)}
              title="บันทึกเป็นบัตรใบใหม่โดยไม่ทับรายการเดิม"
            >
              บันทึกเป็นใบใหม่
            </button>
          )}
        </div>
      </section>

      {/* RIGHT: LIVE PREVIEW STAGE */}
      <section className="panel-card preview-panel" aria-label="ตัวอย่างเอกสารแบบเรียลไทม์">
        <div className="panel-header">
          <div>
            <div className="panel-title-row">
              <h2 className="panel-title">
                {previewMode === 'card'
                  ? 'ตัวอย่างบัตรประจำตัว (8.5 × 5.5 ซม.)'
                  : previewMode === 'certificate'
                    ? 'ตัวอย่างใบรับรองการฝึกอบรม (A4 แนวนอน)'
                    : `ผังพิมพ์ A4 ${isDuplex ? 'สองหน้าแยกแผ่น (10 ใบ/หน้า)' : 'หน้า-หลังคู่กัน (5 คน/หน้า)'}`}
              </h2>
              <span className="cat-badge work">ตัวอย่างงานจริง</span>
            </div>
            <p className="panel-subtitle">
              {draft.fullName
                ? `กำลังแสดง: ${draft.fullName}${draft.cardNumber ? ` · เลขที่ ${draft.cardNumber}` : ''}`
                : 'กรอกชื่อ-สกุล เพื่อดูตัวอย่างเอกสารจริงแบบเรียลไทม์'}
            </p>
          </div>

          <div className="segmented-control" role="tablist" aria-label="เลือกโหมดตัวอย่าง">
            <button
              type="button"
              role="tab"
              aria-selected={previewMode === 'card'}
              className={`segmented-btn ${previewMode === 'card' ? 'active' : ''}`}
              onClick={() => setPreviewMode('card')}
            >
              <CreditCard size={14} /> บัตร อสส.
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={previewMode === 'certificate'}
              className={`segmented-btn ${previewMode === 'certificate' ? 'active' : ''}`}
              onClick={() => setPreviewMode('certificate')}
            >
              <FileCheck size={14} /> ใบรับรอง
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={previewMode === 'a4sheet'}
              className={`segmented-btn ${previewMode === 'a4sheet' ? 'active' : ''}`}
              onClick={() => setPreviewMode('a4sheet')}
            >
              <LayoutGrid size={14} /> ผัง A4 ({selectedBatchCards.length})
            </button>
          </div>
        </div>

        {/* Sub-toolbar for quick card toggles, zoom, and Designer shortcut */}
        {previewMode === 'card' && (
          <div
            style={{
              padding: '9px 18px',
              borderBottom: '1px solid var(--border-subtle)',
              background: 'var(--bg-surface-muted)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <div className="segmented-control">
                <button
                  type="button"
                  className={`segmented-btn ${sideFocus === 'both' ? 'active' : ''}`}
                  onClick={() => setSideFocus('both')}
                >
                  หน้า-หลัง
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${sideFocus === 'front' ? 'active' : ''}`}
                  onClick={() => setSideFocus('front')}
                >
                  ด้านหน้า
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${sideFocus === 'back' ? 'active' : ''}`}
                  onClick={() => setSideFocus('back')}
                >
                  ด้านหลัง
                </button>
              </div>

              {/* Direct Quick Toggles right on Preview */}
              <button
                type="button"
                className={`btn btn-sm ${tpl.showQrCode ? 'btn-primary' : 'btn-secondary'}`}
                disabled={!canDesign}
                onClick={() => onPatchTemplate('showQrCode', !tpl.showQrCode)}
                title="เปิด/ปิด QR Code ด้านหลังบัตร (ข้างบนหัวข้อ บัตรหมดอายุ)"
              >
                <QrCode size={13} /> QR หลังบัตร
              </button>
              <button
                type="button"
                className={`btn btn-sm ${tpl.showWatermark ? 'btn-primary' : 'btn-secondary'}`}
                disabled={!canDesign}
                onClick={() => onPatchTemplate('showWatermark', !tpl.showWatermark)}
                title="เปิด/ปิด ลายน้ำตรา กทม. กลางบัตร"
              >
                <Shield size={13} /> ลายน้ำ
              </button>
              <button
                type="button"
                className={`btn btn-sm ${realSizeMode ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => {
                  const next = !realSizeMode;
                  setRealSizeMode(next);
                  if (next) setPreviewZoom(1);
                }}
                title="ล็อกขนาดหน้าจอเท่าขนาดบัตรจริง 8.5 × 5.5 ซม. (100%)"
              >
                <Maximize2 size={13} /> 1:1 จริง
              </button>
              {onInspectQr && (
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  onClick={() => onInspectQr(effectivePreviewCard)}
                  title="เปิดสแกนและคัดลอกข้อมูลรหัส QR ของบัตรนี้"
                >
                  ตรวจรหัส QR
                </button>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <span style={{ fontSize: 11.5, color: 'var(--ink-muted)', fontWeight: 600 }}>
                  {realSizeMode ? '1:1 (8.5×5.5 ซม.)' : `${Math.round(previewZoom * 100)}%`}
                </span>
                <input
                  type="range"
                  className="range-slider"
                  min={0.85}
                  max={1.2}
                  step={0.05}
                  value={realSizeMode ? 1 : previewZoom}
                  onChange={(e) => {
                    setRealSizeMode(false);
                    setPreviewZoom(Number(e.target.value));
                  }}
                  style={{ width: 72 }}
                  aria-label="ปรับขนาดการแสดงผลบัตร"
                />
              </div>

              <button
                type="button"
                className="btn btn-soft btn-sm"
                disabled={!canDesign}
                onClick={onOpenDesigner}
              >
                <Palette size={13} /> แต่งบัตร
              </button>
            </div>
          </div>
        )}

        {previewMode === 'certificate' && (
          <div className="preview-subtoolbar preview-subtoolbar-cert">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn btn-xs ${showCertSignGuide ? 'btn-primary' : 'btn-soft'}`}
                onClick={() => setShowCertSignGuide((prev) => !prev)}
                aria-pressed={showCertSignGuide}
                title="แสดงกรอบพื้นที่เซ็นชื่อมุมขวามือบนหน้าจอสำหรับตรวจระยะก่อนพิมพ์ (ไม่แสดงตอนพิมพ์จริง)"
              >
                <PenTool size={12} /> {showCertSignGuide ? 'ซ่อนกรอบเซ็นชื่อ' : 'กรอบเซ็นชื่อ'}
              </button>
              <button
                type="button"
                className="btn btn-soft btn-xs"
                disabled={!canManageSettings}
                onClick={onOpenIssuerSignature}
              >
                <PenTool size={12} /> ลายเซ็นผู้ออกบัตร
              </button>
              <button
                type="button"
                className="btn btn-soft btn-xs"
                disabled={!canDesign}
                onClick={onOpenDesigner}
              >
                <Palette size={12} /> แต่งใบรับรอง
              </button>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="zoom-inline-label">ขยาย {Math.round(certZoom * 100)}%</span>
              <input
                type="range"
                min={75}
                max={125}
                step={5}
                value={Math.round(certZoom * 100)}
                onChange={(e) => setCertZoom(Number(e.target.value) / 100)}
                className="range-slider"
                style={{ width: 92 }}
                aria-label="ซูมพรีวิวใบรับรอง A4"
              />
              {certZoom !== 1 && (
                <button
                  type="button"
                  className="btn btn-soft btn-xs"
                  onClick={() => setCertZoom(1)}
                  title="รีเซ็ตขนาด 100%"
                >
                  <RotateCcw size={11} />
                </button>
              )}
            </div>
          </div>
        )}

        <div className={`preview-canvas-stage ${previewMode === 'certificate' && certZoom > 1 ? 'is-zoomed-stage' : ''}`}>
          {previewMode === 'card' && (
            <>
              <div
                className="card-pair-stage"
                style={{ transform: `scale(${realSizeMode ? 1 : previewZoom})` }}
              >
                <div
                  className={`card-stage-item is-interactive ${sideFocus === 'front' ? 'is-focused' : ''} ${sideFocus === 'back' ? 'dimmed' : ''}`}
                  onClick={() => setSideFocus((prev) => (prev === 'front' ? 'both' : 'front'))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSideFocus((prev) => (prev === 'front' ? 'both' : 'front'));
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  title={sideFocus === 'front' ? 'คลิกเพื่อแสดงทั้ง 2 ด้าน' : 'คลิกเพื่อโฟกัสเฉพาะด้านหน้า'}
                >
                  <span className="card-stage-caption">ด้านหน้า (Front · 8.5 × 5.5 ซม.)</span>
                  <div className="card-shadow-frame">
                    <OfficialCardFront card={effectivePreviewCard} settings={settings} />
                  </div>
                </div>

                <div
                  className={`card-stage-item is-interactive ${sideFocus === 'back' ? 'is-focused' : ''} ${sideFocus === 'front' ? 'dimmed' : ''}`}
                  onClick={() => setSideFocus((prev) => (prev === 'back' ? 'both' : 'back'))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSideFocus((prev) => (prev === 'back' ? 'both' : 'back'));
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  title={sideFocus === 'back' ? 'คลิกเพื่อแสดงทั้ง 2 ด้าน' : 'คลิกเพื่อโฟกัสเฉพาะด้านหลัง'}
                >
                  <span className="card-stage-caption">ด้านหลัง (Back · 8.5 × 5.5 ซม.)</span>
                  <div className="card-shadow-frame">
                    <OfficialCardBack card={effectivePreviewCard} settings={settings} />
                  </div>
                </div>
              </div>
            </>
          )}

          {previewMode === 'certificate' && (
            <div
              className={`cert-sign-guide-host ${showCertSignGuide ? 'show-sign-guide' : ''}`}
              style={{
                width: `${Math.round(certZoom * 100)}%`,
                maxWidth: certZoom > 1 ? 'none' : Math.round(760 * certZoom),
                margin: certZoom <= 1 ? '0 auto' : undefined,
                flexShrink: 0,
                transition: 'width 0.2s cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <OfficialCertificatePreview card={effectivePreviewCard} settings={settings} />
            </div>
          )}

          {previewMode === 'a4sheet' && (
            <div style={{ width: '100%' }}>
              {selectedBatchCards.length === 0 ? (
                <div className="empty-state" style={{ background: '#fff' }}>
                  <p style={{ margin: 0, fontWeight: 600, color: 'var(--ink-body)' }}>
                    ยังไม่มีรายการที่เลือกพิมพ์แบบชุด
                  </p>
                  <p style={{ margin: '6px 0 0', fontSize: 12.5, color: 'var(--ink-muted)' }}>
                    บันทึกบัตรนี้หรือไปที่แท็บ “ทะเบียนบัตร อสส.” เพื่อติ๊กเลือกรายชื่อ
                  </p>
                </div>
              ) : (
                <div className="a4-screen-sheet">
                  <div className="a4-screen-viewport" ref={a4ViewportRef}>
                    <div
                      style={{
                        width: Math.round(794 * a4Scale),
                        height: Math.round(1123 * a4Scale),
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        className="a4-paper-mockup"
                        style={{
                          transform: `scale(${a4Scale})`,
                          transformOrigin: 'top left',
                        }}
                      >
                        {isDuplex ? (
                          <div className="a4-duplex-grid">
                            {selectedBatchCards.slice(0, 10).map((item) => (
                              <OfficialCardFront key={item.id} card={item} settings={settings} />
                            ))}
                          </div>
                        ) : (
                          selectedBatchCards.slice(0, 5).map((item) => (
                            <div className="a4-person-pair" key={item.id}>
                              <OfficialCardFront card={item} settings={settings} />
                              <OfficialCardBack card={item} settings={settings} />
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                  <p
                    style={{
                      margin: '10px 0 0',
                      fontSize: 12,
                      color: 'var(--ink-muted)',
                      textAlign: 'center',
                    }}
                  >
                    {isDuplex
                      ? `ตัวอย่างแผ่นหน้า (แสดง 10 ใบ/หน้า จาก ${selectedBatchCards.length} รายการ · แผ่นหลังสลับซ้าย-ขวาอัตโนมัติเวลาพิมพ์)`
                      : `แสดงตัวอย่างแผ่นที่ 1 (${Math.min(5, selectedBatchCards.length)} คนแรกจากทั้งหมด ${selectedBatchCards.length} คน = ${a4PageCount} หน้า A4)`}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Export Actions */}
        <div className="preview-footer-bar">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <button
              type="button"
              className="btn btn-dark btn-sm"
              disabled={!canPrint}
              onClick={() => onPrintSingleCard(effectivePreviewCard)}
            >
              <Printer size={14} /> พิมพ์บัตรนี้
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={!canPrint}
              onClick={() => onDownloadCardPng(effectivePreviewCard)}
            >
              <Download size={14} /> บัตรคู่ PNG
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={!canPrint}
              onClick={() => onDownloadCardSidePng(effectivePreviewCard, 'front')}
            >
              หน้าบัตร PNG
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={!canPrint}
              onClick={() => onDownloadCardSidePng(effectivePreviewCard, 'back')}
            >
              หลังบัตร PNG
            </button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <button
              type="button"
              className="btn btn-gold btn-sm"
              disabled={!canPrint || !effectivePreviewCard.fullName.trim()}
              onClick={() => onPrintCertificate(effectivePreviewCard)}
            >
              <Printer size={14} /> พิมพ์ใบรับรอง A4
            </button>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              disabled={!canPrint || !effectivePreviewCard.fullName.trim()}
              onClick={() => onDownloadCertificatePng(effectivePreviewCard)}
            >
              <Download size={14} /> ใบรับรอง PNG
            </button>
            {previewMode === 'a4sheet' && selectedBatchCards.length > 0 && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!canPrint}
                onClick={onPrintBatchCards}
              >
                <Printer size={14} /> พิมพ์ชุด ({selectedBatchCards.length})
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
