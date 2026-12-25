import {
  AlertTriangle,
  Archive,
  CameraOff,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Download,
  FileSpreadsheet,
  IdCard,
  ImagePlus,
  Palette,
  PenTool,
  Plus,
  Printer,
  Save,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
  Wand2,
  XCircle,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BatchImportWorkspace } from './components/BatchImportWorkspace';
import { CardDesignerWorkspace } from './components/CardDesignerWorkspace';
import { ConfirmDialog } from './components/ConfirmDialog';
import { BatchPrintSheets } from './components/OfficialDocuments';
import { PhotoCropModal } from './components/PhotoCropModal';
import { RegistryWorkspace } from './components/RegistryWorkspace';
import { SettingsWorkspace } from './components/SettingsWorkspace';
import { SignatureModal } from './components/SignatureModal';
import { StudioWorkspace } from './components/StudioWorkspace';
import {
  DEFAULT_LOGO_SRC,
  DEFAULT_TEMPLATE_CONFIG,
  type CardStylePreset,
  createBlankCard,
  createDemoCards,
} from './data/seedCards';
import type {
  AppSettings,
  CardStatus,
  CardTemplateConfig,
  RememberedDefaults,
  SavedFormDraft,
  SavedTemplateProfile,
  ToastItem,
  VolunteerCard,
  WorkspaceTab,
} from './types/card';
import {
  downloadCardPairPng,
  downloadCardSidePng,
  downloadCardsAsPngZip,
  downloadCertificatesAsPngOrZip,
  printCertificatesWindow,
  renderCertificatePngBlob,
} from './utils/canvasExport';
import {
  exportBackupJson,
  exportDesignProfileJson,
  exportFullSystemJson,
  mergeImportedCards,
  parseDesignProfileJson,
  parseFullSystemJson,
} from './utils/excelAndBackup';
import {
  getStorageStats,
  loadActiveProfileId,
  loadAllCards,
  loadDraftVault,
  loadRememberedDefaults,
  loadSavedTemplateProfiles,
  loadSettings,
  loadWorkingDraft,
  saveActiveProfileId,
  saveAllCards,
  saveDraftVault,
  saveRememberedDefaults,
  saveSavedTemplateProfiles,
  saveSettings,
  saveWorkingDraft,
} from './utils/storage';
import {
  addYearsMinusOneDay,
  autoFixCardTypography,
  autoFixTemplateTypography,
  buildCardVerificationQrText,
  extractDigits,
  getDaysUntilExpiry,
  getNextCardNumber,
  normalizeCardNumberParts,
  parseCardDateToIso,
  toArabicDigits,
} from './utils/thaiFormat';

interface ConfirmState {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  danger: boolean;
  onConfirm: () => void;
}

function QrPreviewLarge({ payload }: { payload: string }) {
  const pathData = useMemo(() => {
    const qr = QRCode.create(payload, { errorCorrectionLevel: 'M' });
    const size = qr.modules.size;
    const data = qr.modules.data;
    const cells: string[] = [];
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        if (data[y * size + x]) {
          cells.push(`M${x},${y}h1v1h-1z`);
        }
      }
    }
    return { size, d: cells.join('') };
  }, [payload]);

  return (
    <div
      style={{
        width: 184,
        height: 184,
        padding: 12,
        background: '#ffffff',
        border: '1px solid var(--border-strong)',
        borderRadius: 12,
      }}
    >
      <svg
        viewBox={`0 0 ${pathData.size} ${pathData.size}`}
        shapeRendering="crispEdges"
        style={{ width: '100%', height: '100%', display: 'block' }}
        aria-label="QR Code สำหรับสแกนตรวจสอบบัตร"
      >
        <path d={pathData.d} fill="#000000" />
      </svg>
    </div>
  );
}

type ToolCategory = 'work' | 'edit' | 'upload';

interface SidebarStepMeta {
  id: WorkspaceTab;
  num: string;
  category: ToolCategory;
  categoryLabel: string;
  title: string;
  shortTitle: string;
  subtitle: string;
}

const WORKSPACE_STEPS: SidebarStepMeta[] = [
  {
    id: 'studio',
    num: '01',
    category: 'work',
    categoryLabel: 'ทำงาน',
    title: 'ออกบัตร & กรอกข้อมูล',
    shortTitle: 'ออกบัตร',
    subtitle: 'บันทึกข้อมูล ดูตัวอย่าง เก็บร่าง',
  },
  {
    id: 'designer',
    num: '02',
    category: 'edit',
    categoryLabel: 'แก้ไข',
    title: 'ออกแบบหน้า–หลัง & เทมเพลต',
    shortTitle: 'ออกแบบ',
    subtitle: 'เลือกแบบเรียบง่าย ลายไทย บันทึกทั้งชุด',
  },
  {
    id: 'registry',
    num: '03',
    category: 'work',
    categoryLabel: 'ทำงาน',
    title: 'ทะเบียนบัตร & สั่งพิมพ์ A4',
    shortTitle: 'ทะเบียนพิมพ์',
    subtitle: 'ค้นหา เลือกชุดพิมพ์ โหลด PNG',
  },
  {
    id: 'batch',
    num: '04',
    category: 'upload',
    categoryLabel: 'อัปโหลด',
    title: 'นำเข้า Excel & รูปชุดใหญ่',
    shortTitle: 'นำเข้า/รูป',
    subtitle: 'Excel / LINE / จับคู่รูปหลายคน',
  },
  {
    id: 'settings',
    num: '05',
    category: 'edit',
    categoryLabel: 'แก้ไข',
    title: 'ตั้งค่าหน่วยงาน & ระยะพิมพ์',
    shortTitle: 'ตั้งค่า',
    subtitle: 'ผู้ออกบัตร ลายเซ็น ระยะ X/Y',
  },
];

export function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [savedProfiles, setSavedProfiles] = useState<SavedTemplateProfile[]>(() =>
    loadSavedTemplateProfiles(),
  );
  const [activeProfileId, setActiveProfileId] = useState<string | null>(() => loadActiveProfileId());
  const [draftVault, setDraftVault] = useState<SavedFormDraft[]>(() => loadDraftVault());
  const [rememberedDefaults, setRememberedDefaults] = useState<RememberedDefaults>(() =>
    loadRememberedDefaults(),
  );
  const [designHistory, setDesignHistory] = useState<AppSettings[]>([]);
  const [hasUnsavedDesignChanges, setHasUnsavedDesignChanges] = useState(false);
  const [lastDesignSavedAt, setLastDesignSavedAt] = useState<string | null>(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const systemImportInputRef = useRef<HTMLInputElement | null>(null);
  const quickPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const quickLogoInputRef = useRef<HTMLInputElement | null>(null);
  const lastHistoryPushTimeRef = useRef<number>(0);

  const [cards, setCards] = useState<VolunteerCard[]>([]);
  const [storageEngine, setStorageEngine] = useState<'IndexedDB + LocalMirror' | 'localStorage'>(
    'IndexedDB + LocalMirror',
  );
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('studio');
  const [registryFilterHint, setRegistryFilterHint] = useState<'all' | CardStatus | 'no_photo'>('all');
  const [registryMountKey, setRegistryMountKey] = useState(0);

  const [draft, setDraft] = useState<VolunteerCard>(() => {
    const working = loadWorkingDraft();
    if (working && (working.fullName || working.cardNumber || working.citizenId || working.photo)) {
      return working;
    }
    const defs = loadRememberedDefaults();
    const blank = createBlankCard();
    return {
      ...blank,
      affiliation: defs.affiliation || blank.affiliation,
      position: defs.position || blank.position,
      district: defs.district || blank.district,
      issuingOffice: defs.issuingOffice || blank.issuingOffice,
      issuerName: defs.issuerName || blank.issuerName,
      issuerPosition: defs.issuerPosition || blank.issuerPosition,
    };
  });
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [printQueue, setPrintQueue] = useState<VolunteerCard[] | null>(null);

  const [cropRawImage, setCropRawImage] = useState<string | null>(null);
  const [signatureTarget, setSignatureTarget] = useState<'holder' | 'issuer' | null>(null);
  const [qrInspectCard, setQrInspectCard] = useState<VolunteerCard | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmState>({
    open: false,
    title: '',
    message: '',
    confirmLabel: 'ยืนยัน',
    danger: false,
    onConfirm: () => {},
  });

  const notify = useCallback((type: ToastItem['type'], message: string) => {
    const id = crypto.randomUUID();
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3200);
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      const loaded = await loadAllCards();
      if (!active) return;

      setCards(loaded.cards);
      setStorageEngine(loaded.engine);
      const working = loadWorkingDraft();
      const hasWorkingProgress = Boolean(
        working && (working.fullName || working.cardNumber || working.citizenId || working.photo),
      );
      if (!hasWorkingProgress) {
        if (loaded.cards.length > 0) {
          setDraft({ ...loaded.cards[0] });
        } else {
          setDraft(createBlankCard());
        }
      }
      if (loaded.cards.length > 0) {
        setSelectedIds(loaded.cards.slice(0, 5).map((c) => c.id));
      }
      setHydrated(true);

      if (loaded.migratedFromLegacy) {
        notify('success', `โอนย้ายข้อมูลเดิม ${loaded.cards.length} รายการเข้าสู่ IndexedDB สำเร็จ`);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [notify]);

  useEffect(() => {
    if (!hydrated) return;
    let active = true;
    void saveAllCards(cards).then((res) => {
      if (active && res.ok) setLastSavedAt(res.lastSavedAt);
    });
    return () => {
      active = false;
    };
  }, [cards, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    saveWorkingDraft(draft);
  }, [draft, hydrated]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveSavedTemplateProfiles(savedProfiles);
  }, [savedProfiles]);

  useEffect(() => {
    saveActiveProfileId(activeProfileId);
  }, [activeProfileId]);

  useEffect(() => {
    saveDraftVault(draftVault);
  }, [draftVault]);

  useEffect(() => {
    saveRememberedDefaults(rememberedDefaults);
  }, [rememberedDefaults]);

  const validSelectedIds = useMemo(() => {
    const idSet = new Set(cards.map((c) => c.id));
    return selectedIds.filter((id) => idSet.has(id));
  }, [cards, selectedIds]);

  useEffect(() => {
    const handleAfterPrint = () => setPrintQueue(null);
    window.addEventListener('afterprint', handleAfterPrint);
    return () => window.removeEventListener('afterprint', handleAfterPrint);
  }, []);

  const isEditingExisting = useMemo(
    () => cards.some((c) => c.id === draft.id),
    [cards, draft.id],
  );

  const selectedCards = useMemo(() => {
    const map = new Set(validSelectedIds);
    return cards.filter((c) => map.has(c.id));
  }, [cards, validSelectedIds]);

  const kpiCounts = useMemo(() => {
    let attention = 0;
    let missingPhoto = 0;
    for (const c of cards) {
      if (!c.photo) missingPhoto += 1;
      const days = getDaysUntilExpiry(c.expiryDate);
      if (days !== null && days <= 90) attention += 1;
    }
    return { attention, missingPhoto };
  }, [cards]);

  const storageStats = useMemo(
    () => getStorageStats(cards, storageEngine, lastSavedAt, null),
    [cards, storageEngine, lastSavedAt],
  );

  const printPerPage = settings.calibration.printLayout === 'duplex-separate' ? 10 : 5;

  function triggerPrintCards(targetCards: VolunteerCard[]) {
    if (targetCards.length === 0) {
      notify('warning', 'กรุณาเลือกรายการบัตรที่ต้องการพิมพ์ก่อน');
      return;
    }
    setPrintQueue(targetCards);
    if (targetCards.length > printPerPage) {
      notify(
        'info',
        `กำลังเตรียมพิมพ์ ${targetCards.length} รายการ (${Math.ceil(targetCards.length / printPerPage)} ชุดหน้า A4)`,
      );
    }
    window.setTimeout(() => {
      window.print();
    }, 180);
  }

  function handleSaveDraft(asNew = false) {
    if (!draft.fullName.trim()) {
      notify('warning', 'กรุณาระบุชื่อ - สกุลก่อนบันทึก');
      return;
    }

    const recordId = asNew ? crypto.randomUUID() : draft.id;
    const normalizedNum = toArabicDigits(draft.cardNumber.trim()).replace(/\s+/g, '');

    if (normalizedNum) {
      const dup = cards.find(
        (c) =>
          toArabicDigits(c.cardNumber.trim()).replace(/\s+/g, '') === normalizedNum &&
          c.id !== recordId,
      );
      if (dup) {
        notify('error', `เลขที่บัตร "${draft.cardNumber}" ซ้ำกับ "${dup.fullName}"`);
        return;
      }
    }

    const nextRecord: VolunteerCard = {
      ...draft,
      id: recordId,
      updatedAt: new Date().toISOString(),
    };

    const exists = cards.some((c) => c.id === recordId);
    setCards((prev) =>
      exists ? prev.map((c) => (c.id === recordId ? nextRecord : c)) : [nextRecord, ...prev],
    );
    setDraft(nextRecord);
    setSelectedIds((prev) => (prev.includes(recordId) ? prev : [recordId, ...prev]));
    notify(
      'success',
      exists ? `อัปเดตข้อมูล "${nextRecord.fullName}" แล้ว` : `บันทึก "${nextRecord.fullName}" ลงทะเบียนแล้ว`,
    );
  }

  function buildBlankCardWithDefaults(): VolunteerCard {
    const blank = createBlankCard();
    return {
      ...blank,
      affiliation: rememberedDefaults.affiliation || blank.affiliation,
      position: rememberedDefaults.position || blank.position,
      district: rememberedDefaults.district || blank.district,
      issuingOffice: rememberedDefaults.issuingOffice || blank.issuingOffice,
      issuerName: rememberedDefaults.issuerName || blank.issuerName,
      issuerPosition: rememberedDefaults.issuerPosition || blank.issuerPosition,
    };
  }

  function handleResetForm() {
    setDraft(buildBlankCardWithDefaults());
    notify('info', 'เปิดแบบฟอร์มสำหรับบันทึกรายการใหม่แล้ว');
  }

  function handleLoadDemoOne() {
    const sample = createDemoCards()[0];
    setDraft({
      ...sample,
      id: crypto.randomUUID(),
      cardNumber: getNextCardNumber(cards, sample.issueDate),
    });
    notify('info', 'โหลดข้อมูลตัวอย่างลงในแบบฟอร์มแล้ว');
  }

  function handleLoadDemo5() {
    const samples = createDemoCards();
    setCards((prev) => [...samples, ...prev]);
    setSelectedIds(samples.map((c) => c.id));
    setDraft(samples[0]);
    notify('success', 'เพิ่มชุดข้อมูลตัวอย่าง 5 รายการและเลือกพิมพ์ 1 หน้า A4 แล้ว');
  }

  function handleGenerateNextNumberForDraft() {
    const nextNum = getNextCardNumber(cards, draft.issueDate);
    setDraft((prev) => ({ ...prev, cardNumber: nextNum }));
    notify('success', `สร้างเลขที่บัตรอัตโนมัติ: ${nextNum}`);
  }

  function handleAutoNumberMissing() {
    const beYear = new Date().getFullYear() + 543;
    const suffix = `/${beYear}`;
    let maxSeq = 0;

    for (const c of cards) {
      const parsed = normalizeCardNumberParts(c.cardNumber);
      if (parsed.yearSuffix === suffix && parsed.seq !== null && parsed.seq > maxSeq) {
        maxSeq = parsed.seq;
      }
    }

    let filled = 0;
    const updated = cards.map((c) => {
      if (c.cardNumber.trim()) return c;
      maxSeq += 1;
      filled += 1;
      return {
        ...c,
        cardNumber: `${String(maxSeq).padStart(4, '0')}${suffix}`,
        updatedAt: new Date().toISOString(),
      };
    });

    if (filled === 0) {
      notify('info', 'บัตรทุกรายการมีเลขที่บัตรครบถ้วนแล้ว');
      return;
    }

    setCards(updated);
    setDraft((prev) => updated.find((u) => u.id === prev.id) || prev);
    notify('success', `เติมเลขที่บัตรให้ ${filled} รายการสำเร็จ`);
  }

  function handleComputeMissingExpiry() {
    let updatedCount = 0;
    const updated = cards.map((c) => {
      if (!c.issueDate || c.expiryDate) return c;
      const computed = addYearsMinusOneDay(c.issueDate, 3);
      if (!computed) return c;
      updatedCount += 1;
      return { ...c, expiryDate: computed, updatedAt: new Date().toISOString() };
    });

    if (updatedCount === 0) {
      notify('info', 'ไม่พบรายการที่ขาดวันหมดอายุ');
      return;
    }
    setCards(updated);
    notify('success', `คำนวณวันหมดอายุ +3 ปีให้ ${updatedCount} รายการแล้ว`);
  }

  function handleExtendExpirySelected() {
    if (validSelectedIds.length === 0) return;
    const selectedSet = new Set(validSelectedIds);
    const updated = cards.map((c) => {
      if (!selectedSet.has(c.id)) return c;
      const exp = parseCardDateToIso(c.expiryDate);
      if (exp) {
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(exp);
        if (m) {
          return {
            ...c,
            expiryDate: `${Number(m[1]) + 3}-${m[2]}-${m[3]}`,
            updatedAt: new Date().toISOString(),
          };
        }
      }
      const iss = parseCardDateToIso(c.issueDate);
      const nextExp = addYearsMinusOneDay(iss, 3);
      return nextExp
        ? { ...c, expiryDate: nextExp, updatedAt: new Date().toISOString() }
        : c;
    });
    setCards(updated);
    setDraft((prev) => updated.find((u) => u.id === prev.id) || prev);
    notify('success', `ต่ออายุบัตร +3 ปีให้ ${validSelectedIds.length} รายการแล้ว`);
  }

  function handleCheckDuplicates() {
    const seen = new Set<string>();
    const dupNames: string[] = [];
    for (const c of cards) {
      const cid = extractDigits(c.citizenId);
      if (!cid) continue;
      if (seen.has(cid)) dupNames.push(c.fullName);
      else seen.add(cid);
    }
    if (dupNames.length === 0) {
      notify('success', 'ไม่พบเลขประจำตัวประชาชนซ้ำในระบบ');
    } else {
      notify('warning', `พบเลขประชาชนซ้ำ ${dupNames.length} รายการ: ${dupNames.slice(0, 3).join(', ')}`);
    }
  }

  function handleDeleteCard(card: VolunteerCard) {
    setConfirmState({
      open: true,
      title: 'ยืนยันการลบข้อมูลบัตร',
      message: `ต้องการลบข้อมูลของ "${card.fullName}" ออกจากทะเบียนหรือไม่?\nการลบไม่สามารถกู้คืนได้`,
      confirmLabel: 'ลบรายการนี้',
      danger: true,
      onConfirm: () => {
        setCards((prev) => prev.filter((c) => c.id !== card.id));
        if (draft.id === card.id) setDraft(createBlankCard());
        setConfirmState((s) => ({ ...s, open: false }));
        notify('info', `ลบข้อมูลของ "${card.fullName}" แล้ว`);
      },
    });
  }

  function handleDeleteSelected() {
    if (validSelectedIds.length === 0) return;
    const count = validSelectedIds.length;
    setConfirmState({
      open: true,
      title: `ยืนยันการลบ ${count} รายการที่เลือก`,
      message: `คุณกำลังจะลบรายการบัตรที่เลือกทั้งหมด ${count} รายการ\nการดำเนินการนี้ไม่สามารถย้อนกลับได้`,
      confirmLabel: `ลบ ${count} รายการ`,
      danger: true,
      onConfirm: () => {
        const dropSet = new Set(validSelectedIds);
        setCards((prev) => prev.filter((c) => !dropSet.has(c.id)));
        setSelectedIds([]);
        setConfirmState((s) => ({ ...s, open: false }));
        notify('info', `ลบข้อมูล ${count} รายการแล้ว`);
      },
    });
  }

  function handleClearAllCards() {
    if (cards.length === 0) return;
    const count = cards.length;
    setConfirmState({
      open: true,
      title: 'ล้างข้อมูลทั้งหมดในระบบ',
      message: `ยืนยันการลบข้อมูลบัตรทั้งหมด ${count} รายการ?\nแนะนำให้ดาวน์โหลดไฟล์สำรอง JSON ก่อนดำเนินการ`,
      confirmLabel: 'ล้างข้อมูลทั้งหมด',
      danger: true,
      onConfirm: () => {
        setCards([]);
        setSelectedIds([]);
        setDraft(createBlankCard());
        setConfirmState((s) => ({ ...s, open: false }));
        notify('warning', `ล้างรายการบัตรทั้งหมด ${count} รายการแล้ว`);
      },
    });
  }

  async function handleDownloadSingleCertPng(card: VolunteerCard) {
    try {
      const blob = await renderCertificatePngBlob(card, settings);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ใบรับรอง-${(card.fullName || 'อสส').replace(/[\\/:*?"<>|]+/g, '-')}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify('success', `ดาวน์โหลดใบรับรอง PNG ของ ${card.fullName} แล้ว`);
    } catch (err) {
      console.error(err);
      notify('error', 'สร้างไฟล์ PNG ใบรับรองไม่สำเร็จ');
    }
  }

  async function handleDownloadSelectedCertsZip() {
    if (selectedCards.length === 0) return;
    try {
      notify('info', `กำลังสร้างไฟล์ภาพใบรับรอง ${selectedCards.length} รายการ...`);
      await downloadCertificatesAsPngOrZip(selectedCards, settings);
      notify(
        'success',
        selectedCards.length === 1
          ? 'ดาวน์โหลดใบรับรอง PNG แล้ว'
          : `ดาวน์โหลด ZIP ใบรับรอง ${selectedCards.length} รายการสำเร็จ`,
      );
    } catch (err) {
      console.error(err);
      notify('error', 'ไม่สามารถส่งออกไฟล์ใบรับรองได้');
    }
  }

  async function handleDownloadSelectedCardsZip() {
    if (selectedCards.length === 0) return;
    try {
      notify('info', `กำลังสร้างไฟล์ภาพบัตร 300 DPI ${selectedCards.length} รายการ...`);
      await downloadCardsAsPngZip(selectedCards, settings);
      notify(
        'success',
        selectedCards.length === 1
          ? 'ดาวน์โหลดภาพบัตร PNG แล้ว'
          : `ดาวน์โหลด ZIP บัตร ${selectedCards.length} รายการสำเร็จ`,
      );
    } catch (err) {
      console.error(err);
      notify('error', 'ไม่สามารถส่งออกไฟล์ภาพบัตรได้');
    }
  }

  async function handleDownloadCardPng(card: VolunteerCard) {
    try {
      await downloadCardPairPng(card, settings);
      notify('success', `ดาวน์โหลดภาพบัตร 300 DPI ของ ${card.fullName || 'ผู้ถือบัตร'} แล้ว`);
    } catch (err) {
      console.error(err);
      notify('error', 'สร้างไฟล์ภาพบัตร PNG ไม่สำเร็จ');
    }
  }

  async function handleDownloadCardSidePng(card: VolunteerCard, side: 'front' | 'back') {
    try {
      await downloadCardSidePng(card, settings, side);
      notify('success', `ดาวน์โหลด${side === 'front' ? 'หน้าบัตร' : 'หลังบัตร'} PNG สำเร็จ`);
    } catch (err) {
      console.error(err);
      notify('error', 'สร้างไฟล์ PNG ไม่สำเร็จ');
    }
  }

  function handlePrintCertificate(list: VolunteerCard[]) {
    const res = printCertificatesWindow(list, settings);
    if (!res.ok && res.error) notify('error', res.error);
  }

  function jumpToRegistryFilter(filter: 'all' | CardStatus | 'no_photo') {
    setRegistryFilterHint(filter);
    setRegistryMountKey((k) => k + 1);
    setActiveTab('registry');
  }

  function updateSettingsWithHistory(
    updater: (prev: AppSettings) => AppSettings,
    forceNewCheckpoint = false,
  ) {
    const now = Date.now();
    if (forceNewCheckpoint || now - lastHistoryPushTimeRef.current > 800) {
      setDesignHistory((hist) => [...hist.slice(-24), settings]);
      lastHistoryPushTimeRef.current = now;
    }
    setHasUnsavedDesignChanges(true);
    setSettings(updater);
  }

  function handleUndoDesign() {
    if (designHistory.length === 0) return;
    const previous = designHistory[designHistory.length - 1];
    lastHistoryPushTimeRef.current = 0;
    setDesignHistory((hist) => hist.slice(0, -1));
    setSettings(previous);
    setHasUnsavedDesignChanges(true);
    notify('info', 'ย้อนกลับการตั้งค่าการออกแบบ 1 ขั้นแล้ว');
  }

  function handlePatchTemplate<K extends keyof CardTemplateConfig>(
    key: K,
    value: CardTemplateConfig[K],
  ) {
    const isDiscreteControl = typeof value === 'boolean' || key === 'certFrameStyle' || key === 'certFrameColor' || key === 'visualTheme' || key === 'themeAccent' || key === 'logoAlign' || key === 'photoShape' || key === 'cardFont' || key === 'numeralStyle' || key === 'qrContentMode';
    updateSettingsWithHistory(
      (prev) => ({
        ...prev,
        issuingOffice: key === 'frontSubDepartment' ? String(value) : prev.issuingOffice,
        template: {
          ...prev.template,
          [key]: value,
        },
      }),
      isDiscreteControl,
    );
  }

  function handleApplyPreset(preset: CardStylePreset) {
    updateSettingsWithHistory(
      (prev) => ({
        ...prev,
        template: {
          ...prev.template,
          ...preset.patch,
        },
      }),
      true,
    );
    notify('success', `ใช้รูปแบบ "${preset.name}" แล้ว`);
  }

  function captureDesignBundle(current: AppSettings) {
    return {
      logoSrc: current.logoSrc,
      issuerName: current.issuerName,
      issuerPosition: current.issuerPosition,
      issuingOffice: current.issuingOffice,
      issuerSignature: current.issuerSignature,
      calibration: current.calibration,
    };
  }

  function handleSaveTemplateProfile(name: string, includesFullSetup = true) {
    const now = new Date().toISOString();
    const newProfile: SavedTemplateProfile = {
      id: crypto.randomUUID(),
      name,
      createdAt: now,
      updatedAt: now,
      includesFullSetup,
      template: { ...settings.template },
      designBundle: includesFullSetup ? captureDesignBundle(settings) : undefined,
    };
    setSavedProfiles((prev) => [newProfile, ...prev.filter((p) => p.name !== name)]);
    setActiveProfileId(newProfile.id);
    setHasUnsavedDesignChanges(false);
    setLastDesignSavedAt(now);
    saveSettings(settings);
    notify(
      'success',
      `บันทึกแม่แบบ "${name}" ${includesFullSetup ? '(ครบทั้งระบบ)' : ''} เรียบร้อยแล้ว`,
    );
  }

  function handleUpdateTemplateProfile(profileId: string, includesFullSetup = true) {
    const now = new Date().toISOString();
    let updatedName = '';
    setSavedProfiles((prev) =>
      prev.map((prof) => {
        if (prof.id !== profileId) return prof;
        updatedName = prof.name;
        return {
          ...prof,
          updatedAt: now,
          includesFullSetup,
          template: { ...settings.template },
          designBundle: includesFullSetup ? captureDesignBundle(settings) : undefined,
        };
      }),
    );
    saveSettings(settings);
    setHasUnsavedDesignChanges(false);
    setLastDesignSavedAt(now);
    if (updatedName) {
      notify('success', `บันทึกทับแม่แบบ "${updatedName}" เรียบร้อยแล้ว`);
    } else {
      notify('success', 'บันทึกการออกแบบปัจจุบันลงระบบแล้ว');
    }
  }

  function handleDuplicateTemplateProfile(profile: SavedTemplateProfile) {
    const now = new Date().toISOString();
    const copy: SavedTemplateProfile = {
      ...profile,
      id: crypto.randomUUID(),
      name: `${profile.name} (สำเนา)`,
      createdAt: now,
      updatedAt: now,
    };
    setSavedProfiles((prev) => [copy, ...prev]);
    setActiveProfileId(copy.id);
    notify('success', `ทำสำเนาแม่แบบ "${copy.name}" แล้ว`);
  }

  function handleLoadTemplateProfile(profile: SavedTemplateProfile) {
    setDesignHistory((hist) => [...hist.slice(-24), settings]);
    const bundle = profile.designBundle;
    setSettings((prev) => ({
      ...prev,
      logoSrc: bundle?.logoSrc ?? prev.logoSrc,
      issuerName: bundle?.issuerName ?? prev.issuerName,
      issuerPosition: bundle?.issuerPosition ?? prev.issuerPosition,
      issuingOffice: bundle?.issuingOffice ?? profile.template.frontSubDepartment ?? prev.issuingOffice,
      issuerSignature: bundle?.issuerSignature ?? prev.issuerSignature,
      calibration: bundle?.calibration ? { ...prev.calibration, ...bundle.calibration } : prev.calibration,
      template: {
        ...DEFAULT_TEMPLATE_CONFIG,
        ...profile.template,
      },
    }));
    setActiveProfileId(profile.id);
    setHasUnsavedDesignChanges(false);
    notify(
      'success',
      `โหลดรูปแบบ "${profile.name}" ${bundle ? 'พร้อมตั้งค่าทั้งระบบ' : ''} แล้ว`,
    );
  }

  function handleDeleteTemplateProfile(id: string) {
    setSavedProfiles((prev) => prev.filter((p) => p.id !== id));
    if (activeProfileId === id) setActiveProfileId(null);
    notify('info', 'ลบแม่แบบที่บันทึกไว้แล้ว');
  }

  function handleSaveAllDesign(targetProfileName?: string, includesFullSetup = true) {
    saveSettings(settings);
    const trimmed = targetProfileName?.trim();
    if (trimmed) {
      handleSaveTemplateProfile(trimmed, includesFullSetup);
      return;
    }
    if (activeProfileId && savedProfiles.some((p) => p.id === activeProfileId)) {
      handleUpdateTemplateProfile(activeProfileId, includesFullSetup);
      return;
    }
    const now = new Date().toISOString();
    setHasUnsavedDesignChanges(false);
    setLastDesignSavedAt(now);
    notify('success', 'บันทึกการออกแบบหน้า–หลัง ใบรับรอง ผู้ออกบัตร และระยะพิมพ์ทั้งหมดแล้ว');
  }

  function handleExportDesignProfile(profile: SavedTemplateProfile) {
    exportDesignProfileJson(profile);
    notify('success', `ส่งออกชุดแม่แบบ "${profile.name}.json" สำเร็จ`);
  }

  async function handleImportDesignProfile(file: File) {
    try {
      const parsed = await parseDesignProfileJson(file);
      if (!parsed) {
        notify('error', 'ไฟล์ .json ไม่ใช่รูปแบบแม่แบบบัตร อสส. ที่ถูกต้อง');
        return;
      }
      setSavedProfiles((prev) => [parsed, ...prev]);
      handleLoadTemplateProfile(parsed);
      setLastDesignSavedAt(new Date().toISOString());
      notify('success', `นำเข้าและใช้งานแม่แบบ "${parsed.name}" สำเร็จ`);
    } catch {
      notify('error', 'ไม่สามารถอ่านไฟล์ชุดแม่แบบ .json ได้');
    }
  }

  function handleSaveToDraftVault(title?: string) {
    const cleanTitle =
      title?.trim() || draft.fullName.trim() || `แบบร่าง ${draftVault.length + 1}`;
    const item: SavedFormDraft = {
      id: crypto.randomUUID(),
      title: cleanTitle,
      savedAt: new Date().toISOString(),
      card: { ...draft },
    };
    setDraftVault((prev) => [item, ...prev.slice(0, 29)]);
    notify('success', `เก็บข้อมูลร่าง "${cleanTitle}" ไว้ในคลังร่างแล้ว`);
  }

  function handleLoadFromDraftVault(item: SavedFormDraft) {
    setDraft({ ...item.card });
    setActiveTab('studio');
    notify('info', `โหลดข้อมูลร่าง "${item.title}" ขึ้นแบบฟอร์มแล้ว`);
  }

  function handleDeleteFromDraftVault(id: string) {
    setDraftVault((prev) => prev.filter((d) => d.id !== id));
    notify('info', 'ลบข้อมูลร่างออกจากคลังแล้ว');
  }

  function handleSaveRememberedDefaults() {
    const nextDefaults: RememberedDefaults = {
      affiliation: draft.affiliation.trim() || undefined,
      position: draft.position.trim() || undefined,
      district: draft.district?.trim() || undefined,
      issuingOffice: draft.issuingOffice.trim() || undefined,
      issuerName: draft.issuerName.trim() || undefined,
      issuerPosition: draft.issuerPosition.trim() || undefined,
    };
    setRememberedDefaults(nextDefaults);
    notify('success', 'จดจำค่าสังกัด ตำแหน่ง เขต และผู้ออกบัตรสำหรับฟอร์มถัดไปแล้ว');
  }

  function handleApplyRememberedDefaults() {
    setDraft((prev) => ({
      ...prev,
      affiliation: rememberedDefaults.affiliation || prev.affiliation,
      position: rememberedDefaults.position || prev.position,
      district: rememberedDefaults.district || prev.district,
      issuingOffice: rememberedDefaults.issuingOffice || prev.issuingOffice,
      issuerName: rememberedDefaults.issuerName || prev.issuerName,
      issuerPosition: rememberedDefaults.issuerPosition || prev.issuerPosition,
    }));
    notify('success', 'เติมค่าหน่วยงานและสังกัดที่จำไว้อัตโนมัติแล้ว');
  }

  function handleExportFullSystem() {
    exportFullSystemJson({
      cards,
      settings,
      savedProfiles,
      draftVault,
      rememberedDefaults,
    });
    notify('success', 'ส่งออกไฟล์สำรองข้อมูล + การออกแบบทั้งระบบ (.json) แล้ว');
  }

  async function handleImportFullSystem(file: File) {
    try {
      const bundle = await parseFullSystemJson(file);
      if (!bundle) {
        notify('error', 'ไฟล์ .json ไม่ใช่ไฟล์สำรองทั้งระบบ (bma-oss-full-system)');
        return;
      }
      setCards(bundle.cards);
      if (bundle.settings) setSettings(bundle.settings);
      if (Array.isArray(bundle.savedProfiles)) setSavedProfiles(bundle.savedProfiles);
      if (Array.isArray(bundle.draftVault)) setDraftVault(bundle.draftVault);
      if (bundle.rememberedDefaults) setRememberedDefaults(bundle.rememberedDefaults);
      if (bundle.cards[0]) {
        setDraft(bundle.cards[0]);
        setSelectedIds(bundle.cards.slice(0, 5).map((c) => c.id));
      }
      setHasUnsavedDesignChanges(false);
      setLastDesignSavedAt(new Date().toISOString());
      notify(
        'success',
        `กู้คืนระบบทั้งหมดสำเร็จ (${bundle.cards.length} บัตร, ${bundle.savedProfiles?.length ?? 0} แม่แบบ)`,
      );
    } catch {
      notify('error', 'ไม่สามารถนำเข้าไฟล์สำรองทั้งระบบได้');
    }
  }

  const shortcutSaveRef = useRef<() => void>(() => {});
  useEffect(() => {
    shortcutSaveRef.current = () => {
      if (activeTab === 'designer') {
        handleSaveAllDesign();
      } else if (activeTab === 'studio') {
        if (draft.fullName.trim()) {
          handleSaveDraft(false);
        } else {
          handleSaveToDraftVault();
        }
      } else {
        saveSettings(settings);
        notify('success', 'บันทึกการตั้งค่าล่าสุดเรียบร้อยแล้ว');
      }
    };
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        shortcutSaveRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  function handleAutoFixDraftAndTemplate() {
    const cardRes = autoFixCardTypography(draft);
    const tplRes = autoFixTemplateTypography(settings.template);
    const allFixed = [...cardRes.changedFields, ...tplRes.changedFields];

    if (allFixed.length === 0) {
      notify('success', 'ข้อความ ช่องว่าง และตัวสะกดภาษาไทยถูกต้องครบถ้วนอยู่แล้ว');
      return;
    }

    if (cardRes.changedFields.length > 0) {
      setDraft(cardRes.card);
    }
    if (tplRes.changedFields.length > 0) {
      updateSettingsWithHistory((prev) => ({
        ...prev,
        issuingOffice: tplRes.template.frontSubDepartment || prev.issuingOffice,
        template: tplRes.template,
      }));
    }
    notify('success', `ปรับแก้ข้อความ/ตัวสะกดอัตโนมัติ ${allFixed.length} จุด (${allFixed.slice(0, 3).join(', ')})`);
  }

  function handleAutoFixTemplateOnly() {
    const tplRes = autoFixTemplateTypography(settings.template);
    if (tplRes.changedFields.length === 0) {
      notify('success', 'ข้อความในแม่แบบทั้งหมดถูกต้องครบถ้วนแล้ว');
      return;
    }
    updateSettingsWithHistory((prev) => ({
      ...prev,
      issuingOffice: tplRes.template.frontSubDepartment || prev.issuingOffice,
      template: tplRes.template,
    }));
    notify('success', `แก้ไขตัวสะกด/ช่องว่างในแม่แบบ ${tplRes.changedFields.length} จุดแล้ว`);
  }

  function handleBatchAttachPhotos(updates: Array<{ id: string; photo: string }>) {
    if (updates.length === 0) return;
    const byId = new Map(updates.map((u) => [u.id, u.photo]));
    const now = new Date().toISOString();
    setCards((prev) =>
      prev.map((c) => {
        const nextPhoto = byId.get(c.id);
        return nextPhoto ? { ...c, photo: nextPhoto, updatedAt: now } : c;
      }),
    );
    const draftPhoto = byId.get(draft.id);
    if (draftPhoto) {
      setDraft((prev) => ({ ...prev, photo: draftPhoto, updatedAt: now }));
    }
  }

  function handleQuickPhotoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setActiveTab('studio');
        setCropRawImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  function handleQuickLogoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      notify('error', 'ขนาดไฟล์โลโก้ต้องไม่เกิน 2 MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const nextSrc = reader.result;
        updateSettingsWithHistory((prev) => ({ ...prev, logoSrc: nextSrc }), true);
        notify('success', 'อัปโหลดและเปลี่ยนตราประจำหน่วยงานบนบัตรและใบรับรองแล้ว');
      }
    };
    reader.readAsDataURL(file);
  }

  const effectivePrintCards = printQueue ?? selectedCards;

  return (
    <div className="app-shell">
      {/* FORMAL BMA AUTHORITY HEADER */}
      <header className="app-header no-print">
        <div className="app-header-inner">
          <div className="brand-lockup">
            <div className="brand-seal-wrap">
              <img src={settings.logoSrc || DEFAULT_LOGO_SRC} alt="ตราประจำกรุงเทพมหานคร" />
            </div>
            <div className="brand-text">
              <h1 className="brand-title">ระบบออกบัตรและใบรับรอง อสส.</h1>
              <p className="brand-subtitle">
                สำนักงานสัตวแพทย์สาธารณสุข สำนักอนามัย กรุงเทพมหานคร · พิมพ์ A4 ได้ {printPerPage}{' '}
                {printPerPage === 10 ? 'ใบ/หน้า (สองหน้า)' : 'คน/แผ่น'}
              </p>
            </div>
          </div>

          <div className="header-actions">
            <span
              className={`header-autosave-pill ${hasUnsavedDesignChanges ? 'unsaved' : ''}`}
              title={
                hasUnsavedDesignChanges
                  ? 'มีการแก้ไขแม่แบบที่ยังไม่ได้กดบันทึกทับ'
                  : 'บันทึกข้อมูลแบบร่างและฐานข้อมูลในเครื่องอัตโนมัติ'
              }
            >
              <CheckCircle2 size={12} />
              <span>{hasUnsavedDesignChanges ? 'รอกดบันทึกแม่แบบ' : 'บันทึกอัตโนมัติแล้ว'}</span>
            </span>

            <button
              type="button"
              className="issuer-chip"
              onClick={() => setActiveTab('settings')}
              title="คลิกเพื่อแก้ไขผู้ออกบัตรและลายเซ็นกลาง"
            >
              <span>ผู้ออกบัตร:</span>
              <strong>{settings.issuerName || 'ยังไม่ระบุชื่อผู้ออกบัตร'}</strong>
            </button>

            <button
              type="button"
              className="btn btn-header-ghost btn-hide-label-xs"
              onClick={() => {
                setDraft(buildBlankCardWithDefaults());
                setActiveTab('studio');
              }}
            >
              <Plus size={15} />
              <span className="btn-label-full">เพิ่มบัตรใหม่</span>
              <span className="btn-label-short">ใหม่</span>
            </button>

            <button
              type="button"
              className="btn btn-header-gold btn-hide-label-xs"
              disabled={selectedCards.length === 0}
              onClick={() => triggerPrintCards(selectedCards)}
            >
              <Printer size={15} />
              <span className="btn-label-full">พิมพ์บัตรที่เลือก</span>
              <span className="btn-label-short">พิมพ์</span>
              {selectedCards.length > 0 && (
                <span className="badge-count">{selectedCards.length}</span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* MOBILE SEQUENCED WORKFLOW BAR (< 1024px) */}
      <div className="mobile-nav-shell no-print">
        <div className="mobile-step-strip" role="navigation" aria-label="ลำดับเมนูหลัก">
          {WORKSPACE_STEPS.map((step) => (
            <button
              key={step.id}
              type="button"
              className={`mobile-step-btn ${activeTab === step.id ? 'active' : ''}`}
              onClick={() => {
                setActiveTab(step.id);
                setMobileDrawerOpen(false);
              }}
            >
              <span className="mobile-step-num">{step.num}</span>
              <span>{step.shortTitle}</span>
              <span className={`mobile-step-cat ${step.category}`}>{step.categoryLabel}</span>
              {step.id === 'registry' && <span>({cards.length})</span>}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="mobile-tools-toggle"
          onClick={() => setMobileDrawerOpen((v) => !v)}
          aria-expanded={mobileDrawerOpen}
        >
          <span>
            แยก 3 หมวดเครื่องมือ: ทำงาน · แก้ไข · อัปโหลด ({draftVault.length} ร่าง)
          </span>
          {mobileDrawerOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </button>
      </div>

      {/* HIDDEN QUICK UPLOAD & SYSTEM RESTORE INPUTS */}
      <input
        ref={systemImportInputRef}
        type="file"
        accept=".json"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleImportFullSystem(file);
          e.target.value = '';
        }}
      />
      <input
        ref={quickPhotoInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleQuickPhotoSelect}
      />
      <input
        ref={quickLogoInputRef}
        type="file"
        accept="image/png,image/jpeg,image/svg+xml"
        style={{ display: 'none' }}
        onChange={handleQuickLogoSelect}
      />

      {/* LEFT SIDEBAR (3 BEGINNER CATEGORIES) + WORKSPACE MAIN SHELL */}
      <div className="app-layout no-print">
        <aside
          className={`app-sidebar ${mobileDrawerOpen ? 'mobile-open' : ''}`}
          aria-label="แถบเมนูด้านซ้ายแยกหมวดทำงาน แก้ไข และอัปโหลด"
        >
          {(['work', 'edit', 'upload'] as ToolCategory[]).map((catKey) => {
            const meta =
              catKey === 'work'
                ? {
                    title: '1. หมวดทำงาน (ออกบัตร & พิมพ์)',
                    badge: 'ทำงาน',
                    sub: 'กรอกข้อมูล ดูตัวอย่าง เลือกรายการ และสั่งพิมพ์ A4',
                    cardClass: 'cat-work',
                  }
                : catKey === 'edit'
                  ? {
                      title: '2. หมวดแก้ไข & ปรับแต่ง',
                      badge: 'แก้ไข',
                      sub: 'แต่งหน้า–หลังบัตร เปลี่ยนเทมเพลต แก้คำสะกด ตั้งค่าระบบ',
                      cardClass: 'cat-edit',
                    }
                  : {
                      title: '3. หมวดอัปโหลด & สำรองไฟล์',
                      badge: 'อัปโหลด',
                      sub: 'อัปโหลดรูปผู้ถือบัตร ตราหน่วยงาน Excel และไฟล์ .json',
                      cardClass: 'cat-upload',
                    };

            const catSteps = WORKSPACE_STEPS.filter((s) => s.category === catKey);
            const iconMap: Record<WorkspaceTab, React.ReactNode> = {
              studio: <IdCard size={13} />,
              designer: <Palette size={13} />,
              registry: <ClipboardList size={13} />,
              batch: <FileSpreadsheet size={13} />,
              settings: <Settings size={13} />,
            };

            return (
              <div key={catKey} className={`sidebar-card ${meta.cardClass}`}>
                <div className="sidebar-section-title">
                  <span>{meta.title}</span>
                  <span className={`cat-badge ${catKey}`}>{meta.badge}</span>
                </div>
                <div className="sidebar-cat-sub">{meta.sub}</div>

                <nav className="sidebar-steps" aria-label={meta.title}>
                  {catSteps.map((step) => {
                    const pillValue =
                      step.id === 'registry'
                        ? cards.length
                        : step.id === 'studio' && draftVault.length > 0
                          ? `${draftVault.length} ร่าง`
                          : step.id === 'designer' && hasUnsavedDesignChanges
                            ? 'รอกดบันทึก'
                            : null;

                    return (
                      <button
                        key={step.id}
                        type="button"
                        className={`sidebar-step-btn ${activeTab === step.id ? 'active' : ''}`}
                        onClick={() => {
                          setActiveTab(step.id);
                          setMobileDrawerOpen(false);
                        }}
                      >
                        <span className="sidebar-step-num">{step.num}</span>
                        <div className="sidebar-step-text">
                          <span
                            className="sidebar-step-title"
                            style={{ display: 'flex', alignItems: 'center', gap: 5 }}
                          >
                            {iconMap[step.id]}
                            <span>{step.title}</span>
                          </span>
                          <span className="sidebar-step-sub">{step.subtitle}</span>
                        </div>
                        {pillValue !== null && <span className="sidebar-step-pill">{pillValue}</span>}
                      </button>
                    );
                  })}
                </nav>

                {catKey === 'work' && (
                  <div className="sidebar-quick-grid">
                    <button
                      type="button"
                      className="sidebar-tool-btn accent"
                      onClick={() => {
                        setDraft(buildBlankCardWithDefaults());
                        setActiveTab('studio');
                        setMobileDrawerOpen(false);
                      }}
                    >
                      <Plus size={13} />
                      <span>เพิ่มบัตรใหม่</span>
                    </button>
                    <button
                      type="button"
                      className="sidebar-tool-btn"
                      onClick={() => {
                        handleSaveToDraftVault();
                        setMobileDrawerOpen(false);
                      }}
                    >
                      <Archive size={13} color="#15803d" />
                      <span>เก็บร่าง ({draftVault.length})</span>
                    </button>
                    <button
                      type="button"
                      className="sidebar-tool-btn full-span warn"
                      disabled={selectedCards.length === 0}
                      onClick={() => {
                        triggerPrintCards(selectedCards);
                        setMobileDrawerOpen(false);
                      }}
                    >
                      <Printer size={13} />
                      <span>สั่งพิมพ์บัตรที่เลือก ({selectedCards.length} ใบ)</span>
                    </button>
                  </div>
                )}

                {catKey === 'edit' && (
                  <div className="sidebar-quick-grid">
                    <button
                      type="button"
                      className="sidebar-tool-btn warn"
                      onClick={() => {
                        handleAutoFixDraftAndTemplate();
                        setMobileDrawerOpen(false);
                      }}
                      title="ตรวจสอบและแก้คำสะกดหน้า–หลังบัตรอัตโนมัติ"
                    >
                      <Wand2 size={13} />
                      <span>แก้คำสะกด</span>
                    </button>
                    <button
                      type="button"
                      className={`sidebar-tool-btn ${hasUnsavedDesignChanges ? 'warn' : 'accent'}`}
                      onClick={() => {
                        handleSaveAllDesign();
                        setMobileDrawerOpen(false);
                      }}
                      title="บันทึกการออกแบบหน้า–หลังและตั้งค่าทั้งหมด"
                    >
                      <Save size={13} />
                      <span>{hasUnsavedDesignChanges ? 'บันทึกแบบ*' : 'บันทึกแบบแล้ว'}</span>
                    </button>
                  </div>
                )}

                {catKey === 'upload' && (
                  <div className="sidebar-quick-grid">
                    <button
                      type="button"
                      className="sidebar-tool-btn info"
                      onClick={() => {
                        quickPhotoInputRef.current?.click();
                        setMobileDrawerOpen(false);
                      }}
                      title="อัปโหลดและครอปรูปถ่ายผู้ถือบัตรลงแบบฟอร์ม"
                    >
                      <ImagePlus size={13} />
                      <span>อัปโหลดรูปบัตร</span>
                    </button>
                    <button
                      type="button"
                      className="sidebar-tool-btn info"
                      onClick={() => {
                        quickLogoInputRef.current?.click();
                        setMobileDrawerOpen(false);
                      }}
                      title="เปลี่ยนตราสัญลักษณ์หน่วยงานบนบัตรและใบรับรอง"
                    >
                      <Upload size={13} />
                      <span>อัปโหลดโลโก้</span>
                    </button>
                    <button
                      type="button"
                      className="sidebar-tool-btn"
                      onClick={() => {
                        systemImportInputRef.current?.click();
                        setMobileDrawerOpen(false);
                      }}
                    >
                      <Upload size={13} color="#1d4ed8" />
                      <span>กู้คืน (.json)</span>
                    </button>
                    <button
                      type="button"
                      className="sidebar-tool-btn"
                      onClick={() => {
                        handleExportFullSystem();
                        setMobileDrawerOpen(false);
                      }}
                    >
                      <Download size={13} color="var(--brand-primary)" />
                      <span>สำรอง (.json)</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}

          {/* 4. Compact Active Template Status */}
          <div className="sidebar-card">
            <div className="sidebar-section-title">
              <span>แม่แบบที่ใช้งานปัจจุบัน</span>
              <ShieldCheck size={14} color="var(--brand-primary)" />
            </div>
            <div className="sidebar-status-box">
              <div>
                ชุดแม่แบบ:{' '}
                <strong>
                  {savedProfiles.find((p) => p.id === activeProfileId)?.name || 'เรียบง่าย ทางการ (ปัจจุบัน)'}
                </strong>
              </div>
              <div style={{ color: hasUnsavedDesignChanges ? '#b45309' : '#15803d', fontWeight: 600 }}>
                {hasUnsavedDesignChanges ? '● มีการแก้ไขแบบ (รอกดบันทึก)' : '✓ บันทึกการออกแบบล่าสุดแล้ว'}
              </div>
              <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                ทะเบียน: {cards.length} บัตร · คลังร่าง: {draftVault.length} ใบ
              </div>
            </div>
          </div>
        </aside>

        {/* MAIN CONTENT */}
        <main className="app-main">
        {/* Mobile Issuer Quick Access Bar */}
        <div className="mobile-issuer-bar">
          <div style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            <span style={{ color: 'var(--ink-muted)' }}>ผู้ออกบัตร: </span>
            <strong style={{ color: settings.issuerName ? 'var(--brand-primary)' : 'var(--status-warning-ink)' }}>
              {settings.issuerName || 'ยังไม่ระบุ'}
            </strong>
          </div>
          <button
            type="button"
            className="btn btn-soft btn-sm"
            onClick={() => setActiveTab('settings')}
          >
            <PenTool size={12} /> ตั้งค่าผู้ออกบัตร
          </button>
        </div>

        {/* COMPACT FORMAL KPI SUMMARY STRIP */}
        <div className="kpi-strip" aria-label="สรุปสถานะบัตรในระบบ">
          <button
            type="button"
            className="kpi-card accent-emerald"
            onClick={() => jumpToRegistryFilter('all')}
          >
            <div className="kpi-meta">
              <span className="kpi-label">บัตรทั้งหมดในทะเบียน</span>
              <div className="kpi-value-row">
                <span className="kpi-value">{cards.length}</span>
              </div>
              <span className="kpi-sub">คลิกเพื่อดูทะเบียนทั้งหมด</span>
            </div>
            <div className="kpi-icon-box emerald">
              <IdCard size={18} />
            </div>
          </button>

          <button
            type="button"
            className="kpi-card accent-navy"
            onClick={() => setActiveTab('registry')}
          >
            <div className="kpi-meta">
              <span className="kpi-label">รายการที่เลือกสั่งพิมพ์</span>
              <div className="kpi-value-row">
                <span className="kpi-value">{selectedCards.length}</span>
              </div>
              <span className="kpi-sub">
                {selectedCards.length > 0
                  ? `จัดพิมพ์ได้ ${Math.ceil(selectedCards.length / printPerPage)} หน้า A4`
                  : 'ยังไม่ได้เลือกรายการ'}
              </span>
            </div>
            <div className="kpi-icon-box slate">
              <Printer size={18} />
            </div>
          </button>

          <button
            type="button"
            className="kpi-card accent-amber"
            onClick={() => jumpToRegistryFilter('expiring_soon')}
          >
            <div className="kpi-meta">
              <span className="kpi-label">ใกล้หมดอายุ / หมดอายุ</span>
              <div className="kpi-value-row">
                <span className="kpi-value">{kpiCounts.attention}</span>
              </div>
              <span className="kpi-sub">ตรวจสอบวันหมดอายุ ≤ 90 วัน</span>
            </div>
            <div className="kpi-icon-box amber">
              <AlertTriangle size={18} />
            </div>
          </button>

          <button
            type="button"
            className="kpi-card accent-neutral"
            onClick={() => jumpToRegistryFilter('no_photo')}
          >
            <div className="kpi-meta">
              <span className="kpi-label">ยังไม่มีรูปถ่ายติดบัตร</span>
              <div className="kpi-value-row">
                <span className="kpi-value">{kpiCounts.missingPhoto}</span>
              </div>
              <span className="kpi-sub">อัปโหลดรูปสัดส่วน 3:4</span>
            </div>
            <div className="kpi-icon-box rose">
              <CameraOff size={18} />
            </div>
          </button>
        </div>

        {/* ACTIVE WORKSPACE VIEW */}
        {activeTab === 'studio' && (
          <StudioWorkspace
            draft={draft}
            allCards={cards}
            selectedIds={validSelectedIds}
            settings={settings}
            isEditingExisting={isEditingExisting}
            draftVault={draftVault}
            rememberedDefaults={rememberedDefaults}
            onDraftChange={setDraft}
            onSelectExistingCard={(card) => {
              setDraft({ ...card });
              notify('info', `เปลี่ยนมาแสดงข้อมูลของ "${card.fullName}" แล้ว`);
            }}
            onSaveCard={handleSaveDraft}
            onSaveToDraftVault={handleSaveToDraftVault}
            onLoadFromDraftVault={handleLoadFromDraftVault}
            onDeleteFromDraftVault={handleDeleteFromDraftVault}
            onSaveRememberedDefaults={handleSaveRememberedDefaults}
            onApplyRememberedDefaults={handleApplyRememberedDefaults}
            onResetForm={handleResetForm}
            onLoadDemoOne={handleLoadDemoOne}
            onGenerateNextNumber={handleGenerateNextNumberForDraft}
            onOpenCropModal={(raw) => setCropRawImage(raw)}
            onOpenHolderSignature={() => setSignatureTarget('holder')}
            onOpenIssuerSignature={() => setActiveTab('settings')}
            onOpenDesigner={() => setActiveTab('designer')}
            onPatchTemplate={handlePatchTemplate}
            onAutoFixText={handleAutoFixDraftAndTemplate}
            onInspectQr={(card) => setQrInspectCard(card)}
            onPrintSingleCard={(card) => triggerPrintCards([card])}
            onDownloadCardPng={(card) => void handleDownloadCardPng(card)}
            onDownloadCardSidePng={(card, side) => void handleDownloadCardSidePng(card, side)}
            onPrintCertificate={(card) => handlePrintCertificate([card])}
            onDownloadCertificatePng={(card) => void handleDownloadSingleCertPng(card)}
            onPrintBatchCards={() => triggerPrintCards(selectedCards)}
          />
        )}

        {activeTab === 'designer' && (
          <CardDesignerWorkspace
            previewCard={draft}
            allCards={cards}
            settings={settings}
            savedProfiles={savedProfiles}
            activeProfileId={activeProfileId}
            hasUnsavedDesignChanges={hasUnsavedDesignChanges}
            lastDesignSavedAt={lastDesignSavedAt}
            canUndoDesign={designHistory.length > 0}
            onSelectPreviewCard={(card) => setDraft({ ...card })}
            onUpdateTemplate={(nextTpl) =>
              updateSettingsWithHistory((prev) => ({
                ...prev,
                issuingOffice: nextTpl.frontSubDepartment || prev.issuingOffice,
                template: nextTpl,
              }))
            }
            onApplyPreset={handleApplyPreset}
            onSaveProfile={handleSaveTemplateProfile}
            onUpdateProfile={handleUpdateTemplateProfile}
            onDuplicateProfile={handleDuplicateTemplateProfile}
            onLoadProfile={handleLoadTemplateProfile}
            onDeleteProfile={handleDeleteTemplateProfile}
            onSaveAllDesign={handleSaveAllDesign}
            onUndoDesign={handleUndoDesign}
            onExportDesignProfile={handleExportDesignProfile}
            onImportDesignProfile={(file) => void handleImportDesignProfile(file)}
            onAutoFixTemplate={handleAutoFixTemplateOnly}
            onResetTemplate={() => {
              updateSettingsWithHistory((prev) => ({
                ...prev,
                template: DEFAULT_TEMPLATE_CONFIG,
              }));
              notify('info', 'คืนค่าข้อความและรูปแบบมาตรฐาน กทม. เรียบร้อยแล้ว');
            }}
            onPrintSingleCard={(card) => triggerPrintCards([card])}
            onDownloadCardPairPng={(card) => void handleDownloadCardPng(card)}
            onDownloadSingleSidePng={(card, side) => void handleDownloadCardSidePng(card, side)}
            onPrintCertificate={(card) => handlePrintCertificate([card])}
          />
        )}

        {activeTab === 'registry' && (
          <RegistryWorkspace
            key={registryMountKey}
            cards={cards}
            selectedIds={validSelectedIds}
            printLayout={settings.calibration.printLayout}
            initialFilter={registryFilterHint}
            onEditCard={(card) => {
              setDraft({ ...card });
              setActiveTab('studio');
              notify('info', `โหลดข้อมูลของ "${card.fullName}" เข้าสู่สตูดิโอแล้ว`);
            }}
            onDuplicateCard={(card) => {
              const copy: VolunteerCard = {
                ...card,
                id: crypto.randomUUID(),
                cardNumber: getNextCardNumber(cards, card.issueDate),
                fullName: `${card.fullName} (สำเนา)`,
                updatedAt: new Date().toISOString(),
              };
              setDraft(copy);
              setActiveTab('studio');
              notify('info', 'สร้างสำเนาขึ้นแบบฟอร์มแล้ว — กดบันทึกเพื่อเพิ่มลงทะเบียน');
            }}
            onDeleteCard={handleDeleteCard}
            onDeleteSelected={handleDeleteSelected}
            onToggleSelect={(id) =>
              setSelectedIds((prev) =>
                prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
              )
            }
            onSetSelection={setSelectedIds}
            onPrintSelectedCards={() => triggerPrintCards(selectedCards)}
            onPrintSelectedCertificates={() => handlePrintCertificate(selectedCards)}
            onDownloadSelectedCardsZip={() => void handleDownloadSelectedCardsZip()}
            onDownloadSelectedCertificatesZip={() => void handleDownloadSelectedCertsZip()}
            onDownloadSingleCertificatePng={(card) => void handleDownloadSingleCertPng(card)}
            onPrintSingleCertificate={(card) => handlePrintCertificate([card])}
            onDownloadCardPairPng={(card) => void handleDownloadCardPng(card)}
            onAutoNumberMissing={handleAutoNumberMissing}
            onExtendExpirySelected={handleExtendExpirySelected}
            onLoadDemoBatch={handleLoadDemo5}
          />
        )}

        {activeTab === 'batch' && (
          <BatchImportWorkspace
            cards={cards}
            settings={settings}
            onCommitImport={(incoming) => {
              const merged = mergeImportedCards(cards, incoming);
              setCards(merged);
              setSelectedIds(incoming.slice(0, 5).map((c) => c.id));
              if (incoming[0]) setDraft(incoming[0]);
              setActiveTab('registry');
              notify('success', `นำเข้าข้อมูลสำเร็จ ${incoming.length} รายการ`);
            }}
            onBatchAttachPhotos={handleBatchAttachPhotos}
            onAutoNumberAll={handleAutoNumberMissing}
            onComputeMissingExpiry={handleComputeMissingExpiry}
            onCheckDuplicates={handleCheckDuplicates}
            onLoadDemo5={handleLoadDemo5}
            onNotify={notify}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsWorkspace
            settings={settings}
            storageStats={storageStats}
            savedProfilesCount={savedProfiles.length}
            draftVaultCount={draftVault.length}
            onUpdateSettings={(next) => updateSettingsWithHistory(() => next)}
            onOpenIssuerSignature={() => setSignatureTarget('issuer')}
            onManualBackup={() => {
              exportBackupJson(cards);
              notify('success', `ดาวน์โหลดไฟล์สำรองข้อมูล ${cards.length} รายการแล้ว`);
            }}
            onExportFullSystem={handleExportFullSystem}
            onImportFullSystem={(file) => void handleImportFullSystem(file)}
            onClearAllCards={handleClearAllCards}
            onNotify={notify}
          />
        )}
        </main>
      </div>

      {/* PRINT-ONLY A4 SHEETS */}
      <BatchPrintSheets cards={effectivePrintCards} settings={settings} />

      {/* PHOTO CROP MODAL */}
      {cropRawImage && (
        <PhotoCropModal
          imageSrc={cropRawImage}
          onCancel={() => setCropRawImage(null)}
          onConfirm={(cropped) => {
            setDraft((prev) => ({ ...prev, photo: cropped }));
            setCropRawImage(null);
            notify('success', 'ปรับขนาดและบันทึกรูปถ่ายติดบัตรแล้ว');
          }}
        />
      )}

      {/* SIGNATURE STUDIO MODAL */}
      {signatureTarget && (
        <SignatureModal
          title={
            signatureTarget === 'issuer'
              ? 'ลายเซ็นผู้ออกบัตร (ใช้ร่วมกันทุกบัตร)'
              : 'ลายมือชื่อผู้ถือบัตร'
          }
          initialValue={
            signatureTarget === 'issuer' ? settings.issuerSignature : draft.holderSignature
          }
          onCancel={() => setSignatureTarget(null)}
          onSave={(dataUrl) => {
            if (signatureTarget === 'issuer') {
              setSettings((prev) => ({ ...prev, issuerSignature: dataUrl }));
              notify('success', 'บันทึกลายเซ็นผู้ออกบัตรแล้ว');
            } else {
              setDraft((prev) => ({ ...prev, holderSignature: dataUrl }));
              notify('success', 'บันทึกลายมือชื่อผู้ถือบัตรแล้ว');
            }
            setSignatureTarget(null);
          }}
        />
      )}

      {/* QR VERIFICATION INSPECTOR MODAL */}
      {qrInspectCard && (
        <div
          className="modal-backdrop no-print"
          role="dialog"
          aria-modal="true"
          aria-label="ตรวจสอบข้อมูลบัตรในรหัส QR"
          onClick={() => setQrInspectCard(null)}
        >
          <div className="modal-dialog" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">ตรวจสอบรหัส QR ยืนยันตัวตน</h3>
                <p className="panel-subtitle">
                  {qrInspectCard.fullName || 'ไม่ระบุชื่อ'} · เลขที่ {qrInspectCard.cardNumber || '—'}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setQrInspectCard(null)}
              >
                ปิด
              </button>
            </div>
            <div className="modal-body form-stack" style={{ alignItems: 'center' }}>
              <QrPreviewLarge
                payload={buildCardVerificationQrText(
                  qrInspectCard,
                  settings.template.qrContentMode || 'official',
                )}
              />
              <div
                style={{
                  width: '100%',
                  background: 'var(--bg-surface-muted)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-lg)',
                  padding: '10px 12px',
                  fontSize: 12.5,
                  lineHeight: 1.6,
                }}
              >
                <div><strong>เลขที่บัตร:</strong> {qrInspectCard.cardNumber || '—'}</div>
                <div><strong>ชื่อ-สกุล:</strong> {qrInspectCard.fullName || '—'}</div>
                <div><strong>สังกัด:</strong> {qrInspectCard.affiliation || '—'}</div>
                <div><strong>วันหมดอายุ (ISO):</strong> {parseCardDateToIso(qrInspectCard.expiryDate) || '—'}</div>
                <div style={{ marginTop: 6, wordBreak: 'break-all' }}>
                  <strong>สตริงใน QR:</strong>{' '}
                  <span className="mono" style={{ fontSize: 11.5 }}>
                    {buildCardVerificationQrText(
                      qrInspectCard,
                      settings.template.qrContentMode || 'official',
                    )}
                  </span>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, width: '100%' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                  onClick={() => {
                    const txt = buildCardVerificationQrText(
                      qrInspectCard,
                      settings.template.qrContentMode || 'official',
                    );
                    void navigator.clipboard?.writeText(txt);
                    notify('success', 'คัดลอกข้อมูลใน QR แล้ว');
                  }}
                >
                  คัดลอกรหัส QR
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setQrInspectCard(null)}
                >
                  ตกลง
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRMATION DIALOG */}
      <ConfirmDialog
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        confirmLabel={confirmState.confirmLabel}
        danger={confirmState.danger}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState((s) => ({ ...s, open: false }))}
      />

      {/* TOAST NOTIFICATIONS */}
      {toasts.length > 0 && (
        <div className="toast-stack no-print" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`toast-item ${t.type}`}>
              {t.type === 'success' && <CheckCircle2 size={16} />}
              {t.type === 'warning' && <AlertTriangle size={16} />}
              {t.type === 'error' && <XCircle size={16} />}
              {t.type === 'info' && <SlidersHorizontal size={16} />}
              <span>{t.message}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default App;
