import {
  AlertTriangle,
  CameraOff,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Download,
  FileSpreadsheet,
  History,
  IdCard,
  Lock,
  LogOut,
  Palette,
  PenTool,
  Plus,
  Printer,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  User,
  XCircle,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppBackdrop } from './components/AppBackdrop';
import { BatchImportWorkspace } from './components/BatchImportWorkspace';
import { CardDesignerWorkspace } from './components/CardDesignerWorkspace';
import { ConfirmDialog } from './components/ConfirmDialog';
import { HistoryWorkspace } from './components/HistoryWorkspace';
import { LoginScreen } from './components/LoginScreen';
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
  AuthSession,
  AuthUserRecord,
  LoginAttemptState,
  PermissionKey,
  SecurityAuditAction,
  SecurityAuditEntry,
  SecurityPolicy,
  UserPermissions,
} from './types/auth';
import type {
  AppSettings,
  CardStatus,
  CardTemplateConfig,
  IssuanceDocumentType,
  IssuanceLogEntry,
  RememberedDefaults,
  SavedFormDraft,
  SavedTemplateProfile,
  ToastItem,
  VolunteerCard,
  WorkspaceTab,
} from './types/card';
import {
  ALL_PERMISSIONS_TRUE,
  ROLE_PRESET_META,
  appendAuditLog,
  clearActiveSession,
  ensureSeededAuthUsers,
  loadActiveSession,
  loadAuditLog,
  loadLoginAttemptState,
  loadSecurityPolicy,
  saveActiveSession,
  saveAuthUsers,
  saveLoginAttemptState,
  saveSecurityPolicy,
  verifyUserPassword,
} from './utils/auth';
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
  loadAllIssuanceLogs,
  loadDraftVault,
  loadLastBackupAt,
  loadRememberedDefaults,
  loadSavedTemplateProfiles,
  loadSettings,
  loadWorkingDraft,
  saveActiveProfileId,
  saveAllCards,
  saveAllIssuanceLogs,
  saveDraftVault,
  saveLastBackupAt,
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
  computeYearlyIssuanceSummaries,
  createIssuanceLogEntry,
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
    subtitle: 'กรอกข้อมูล ดูตัวอย่าง บันทึกลงทะเบียน',
  },
  {
    id: 'registry',
    num: '02',
    category: 'work',
    categoryLabel: 'ทำงาน',
    title: 'ทะเบียนบัตร & พิมพ์ A4',
    shortTitle: 'ทะเบียนพิมพ์',
    subtitle: 'ค้นหา จัดชุดพิมพ์ โหลด PNG',
  },
  {
    id: 'history',
    num: '03',
    category: 'work',
    categoryLabel: 'ทำงาน',
    title: 'ประวัติ & ยอดรายปี',
    shortTitle: 'สถิติรายปี',
    subtitle: 'ตรวจย้อนหลัง & นับยอดคนแต่ละปี พ.ศ.',
  },
  {
    id: 'designer',
    num: '04',
    category: 'edit',
    categoryLabel: 'แก้ไข',
    title: 'ออกแบบหน้า–หลัง & เทมเพลต',
    shortTitle: 'ออกแบบ',
    subtitle: 'แต่งกรอบ ลายไทย บันทึกเทมเพลต',
  },
  {
    id: 'settings',
    num: '05',
    category: 'edit',
    categoryLabel: 'แก้ไข',
    title: 'ตั้งค่า & สิทธิ์ผู้ใช้งาน',
    shortTitle: 'ตั้งค่า/สิทธิ์',
    subtitle: 'ผู้ออกบัตร พื้นหลัง ระยะพิมพ์ สำรองฐานข้อมูล',
  },
  {
    id: 'batch',
    num: '06',
    category: 'upload',
    categoryLabel: 'อัปโหลด',
    title: 'นำเข้า Excel & รูปชุดใหญ่',
    shortTitle: 'นำเข้า/รูป',
    subtitle: 'Excel / LINE / จับคู่รูปหลายคน',
  },
];

export function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());

  // Authentication & RBAC state
  const [authReady, setAuthReady] = useState(false);
  const [authUsers, setAuthUsers] = useState<AuthUserRecord[]>([]);
  const [activeSession, setActiveSession] = useState<AuthSession | null>(() => loadActiveSession());
  const [securityPolicy, setSecurityPolicy] = useState<SecurityPolicy>(() => loadSecurityPolicy());
  const [loginAttempts, setLoginAttempts] = useState<LoginAttemptState>(() => loadLoginAttemptState());
  const [auditLog, setAuditLog] = useState<SecurityAuditEntry[]>(() => loadAuditLog());
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);
  const lastActivityRef = useRef<number>(0);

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
  const lastHistoryPushTimeRef = useRef<number>(0);

  const [cards, setCards] = useState<VolunteerCard[]>([]);
  const [issuanceLogs, setIssuanceLogs] = useState<IssuanceLogEntry[]>([]);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(() => loadLastBackupAt());
  const [storageEngine, setStorageEngine] = useState<'IndexedDB + LocalMirror' | 'localStorage'>(
    'IndexedDB + LocalMirror',
  );
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('studio');
  const [registryFilterHint, setRegistryFilterHint] = useState<
    'all' | 'attention' | CardStatus | 'no_photo'
  >('all');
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

  const recordAudit = useCallback(
    (username: string, action: SecurityAuditAction, detail: string) => {
      setAuditLog(appendAuditLog(username, action, detail));
    },
    [],
  );

  const appendHistoryLogs = useCallback((entries: IssuanceLogEntry[]) => {
    if (entries.length === 0) return;
    setIssuanceLogs((prev) => {
      const next = [...entries, ...prev].slice(0, 5000);
      void saveAllIssuanceLogs(next);
      return next;
    });
  }, []);

  useEffect(() => {
    let active = true;
    void ensureSeededAuthUsers().then((seeded) => {
      if (!active) return;
      setAuthUsers(seeded);
      setAuthReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const currentUser = useMemo<AuthUserRecord | null>(() => {
    if (!activeSession) return null;
    return authUsers.find((u) => u.id === activeSession.userId && u.isActive) || null;
  }, [activeSession, authUsers]);

  const permissions = useMemo<UserPermissions>(
    () => (currentUser ? currentUser.permissions : ALL_PERMISSIONS_TRUE),
    [currentUser],
  );

  const can = useCallback(
    (perm: PermissionKey) => Boolean(currentUser && currentUser.permissions[perm]),
    [currentUser],
  );

  const canAccessTab = useCallback(
    (tab: WorkspaceTab) => {
      if (!currentUser) return false;
      if (tab === 'studio' || tab === 'registry' || tab === 'history') return true;
      if (tab === 'designer') return can('designTemplates');
      if (tab === 'batch') return can('batchImport');
      if (tab === 'settings') {
        return can('manageIssuerSettings') || can('backupRestore') || can('manageUsers');
      }
      return true;
    },
    [can, currentUser],
  );

  const handleLockScreen = useCallback(
    (reason: 'manual' | 'idle' = 'manual') => {
      if (currentUser) {
        recordAudit(
          currentUser.username,
          'lock_screen',
          reason === 'idle' ? 'ล็อกหน้าจออัตโนมัติเมื่อไม่ได้ใช้งาน' : 'ผู้ใช้งานสั่งล็อกหน้าจอชั่วคราว',
        );
      }
      clearActiveSession();
      setActiveSession(null);
      setLockedNotice(
        reason === 'idle'
          ? `ระบบล็อกหน้าจออัตโนมัติเนื่องจากไม่มีการเคลื่อนไหวเกิน ${securityPolicy.idleLockMinutes} นาที`
          : 'ล็อกหน้าจอเพื่อความปลอดภัยแล้ว กรุณากรอกรหัสผ่านเพื่อใช้งานต่อ',
      );
    },
    [currentUser, recordAudit, securityPolicy.idleLockMinutes],
  );

  const handleLogout = useCallback(() => {
    if (currentUser) {
      recordAudit(currentUser.username, 'logout', 'ออกจากระบบอย่างปลอดภัย');
    }
    clearActiveSession();
    setActiveSession(null);
    setLockedNotice(null);
  }, [currentUser, recordAudit]);

  useEffect(() => {
    if (!currentUser || securityPolicy.idleLockMinutes <= 0) return;
    lastActivityRef.current = Date.now();
    const touch = () => {
      lastActivityRef.current = Date.now();
    };
    const events: Array<keyof WindowEventMap> = [
      'mousemove',
      'mousedown',
      'keydown',
      'scroll',
      'touchstart',
    ];
    events.forEach((evt) => window.addEventListener(evt, touch, { passive: true }));
    const timer = window.setInterval(() => {
      const limitMs = securityPolicy.idleLockMinutes * 60_000;
      if (Date.now() - lastActivityRef.current >= limitMs) {
        handleLockScreen('idle');
      }
    }, 15_000);
    return () => {
      events.forEach((evt) => window.removeEventListener(evt, touch));
      window.clearInterval(timer);
    };
  }, [currentUser, securityPolicy.idleLockMinutes, handleLockScreen]);

  async function handleLogin(
    username: string,
    password: string,
    rememberMe: boolean,
  ): Promise<{ ok: boolean; error?: string }> {
    const nowMs = Date.now();
    const cleanAttempt =
      loginAttempts.lockedUntilMs > 0 && nowMs >= loginAttempts.lockedUntilMs
        ? { failedCount: 0, lockedUntilMs: 0 }
        : loginAttempts;

    if (cleanAttempt.lockedUntilMs > nowMs) {
      const secLeft = Math.ceil((cleanAttempt.lockedUntilMs - nowMs) / 1000);
      return { ok: false, error: `บัญชีถูกล็อกชั่วคราว กรุณารออีก ${secLeft} วินาที` };
    }

    const usersList = authUsers.length > 0 ? authUsers : await ensureSeededAuthUsers();
    const target = usersList.find(
      (u) => u.username.toLowerCase() === username.trim().toLowerCase(),
    );

    if (!target) {
      const nextCount = cleanAttempt.failedCount + 1;
      const shouldLock = nextCount >= securityPolicy.maxFailedAttempts;
      const nextAttempt: LoginAttemptState = {
        failedCount: shouldLock ? 0 : nextCount,
        lockedUntilMs: shouldLock ? nowMs + securityPolicy.lockoutSeconds * 1000 : 0,
      };
      setLoginAttempts(nextAttempt);
      saveLoginAttemptState(nextAttempt);
      recordAudit(username.trim() || 'unknown', 'login_failed', 'ไม่พบบัญชีผู้ใช้งานนี้ในระบบ');
      return { ok: false, error: 'ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง' };
    }

    if (!target.isActive) {
      recordAudit(target.username, 'login_failed', 'พยายามเข้าสู่ระบบด้วยบัญชีที่ถูกระงับ');
      return {
        ok: false,
        error: 'บัญชีผู้ใช้งานนี้ถูกระงับการใช้งานชั่วคราว กรุณาติดต่อผู้ดูแลระบบ',
      };
    }

    const verified = await verifyUserPassword(target, password);
    if (!verified) {
      const nextCount = cleanAttempt.failedCount + 1;
      const shouldLock = nextCount >= securityPolicy.maxFailedAttempts;
      const nextAttempt: LoginAttemptState = {
        failedCount: shouldLock ? 0 : nextCount,
        lockedUntilMs: shouldLock ? nowMs + securityPolicy.lockoutSeconds * 1000 : 0,
      };
      setLoginAttempts(nextAttempt);
      saveLoginAttemptState(nextAttempt);
      recordAudit(target.username, 'login_failed', 'รหัสผ่านไม่ถูกต้อง');
      return { ok: false, error: 'ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง' };
    }

    const nowIso = new Date().toISOString();
    const resetAttempts: LoginAttemptState = { failedCount: 0, lockedUntilMs: 0 };
    setLoginAttempts(resetAttempts);
    saveLoginAttemptState(resetAttempts);

    const updatedUsers = usersList.map((u) =>
      u.id === target.id ? { ...u, lastLoginAt: nowIso } : u,
    );
    setAuthUsers(updatedUsers);
    saveAuthUsers(updatedUsers);

    const session: AuthSession = {
      userId: target.id,
      username: target.username,
      loggedInAt: nowIso,
      lastActiveAt: nowIso,
      rememberMe,
    };
    saveActiveSession(session);
    setActiveSession(session);
    setLockedNotice(null);
    lastActivityRef.current = nowMs;
    recordAudit(
      target.username,
      'login_success',
      `เข้าสู่ระบบสำเร็จ (${ROLE_PRESET_META[target.rolePreset].shortLabel})`,
    );

    if (
      (activeTab === 'designer' && !target.permissions.designTemplates) ||
      (activeTab === 'batch' && !target.permissions.batchImport) ||
      (activeTab === 'settings' &&
        !target.permissions.manageIssuerSettings &&
        !target.permissions.backupRestore &&
        !target.permissions.manageUsers)
    ) {
      setActiveTab('studio');
    }

    notify('success', `ยินดีต้อนรับ ${target.displayName}`);
    return { ok: true };
  }

  useEffect(() => {
    let active = true;
    const init = async () => {
      const loaded = await loadAllCards();
      if (!active) return;

      const logs = await loadAllIssuanceLogs(loaded.cards);
      if (!active) return;

      setCards(loaded.cards);
      setIssuanceLogs(logs);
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
    () => getStorageStats(cards, storageEngine, lastSavedAt, lastBackupAt),
    [cards, storageEngine, lastSavedAt, lastBackupAt],
  );

  const [currentBeYear] = useState(() => new Date().getFullYear() + 543);
  const yearlySummaries = useMemo(
    () => computeYearlyIssuanceSummaries(cards, issuanceLogs),
    [cards, issuanceLogs],
  );
  const currentYearPeopleCount = useMemo(
    () => yearlySummaries.find((s) => s.beYear === currentBeYear)?.uniquePeopleCount ?? 0,
    [yearlySummaries, currentBeYear],
  );

  const printPerPage = settings.calibration.printLayout === 'duplex-separate' ? 10 : 5;

  function triggerPrintCards(targetCards: VolunteerCard[]) {
    if (!can('printAndExport')) {
      notify('warning', 'บัญชีนี้ไม่มีสิทธิ์สั่งพิมพ์บัตร A4');
      return;
    }
    if (targetCards.length === 0) {
      notify('warning', 'กรุณาเลือกรายการบัตรที่ต้องการพิมพ์ก่อน');
      return;
    }
    appendHistoryLogs(
      targetCards.map((c) =>
        createIssuanceLogEntry({
          card: c,
          action: 'card_issued_print',
          documentType: 'card',
          deliveryChannel: 'print_a4',
          operatorUsername: currentUser?.username,
          note: `สั่งพิมพ์บัตร อสส. A4 (${targetCards.length} ใบในชุด)`,
        }),
      ),
    );
    if (currentUser) {
      recordAudit(currentUser.username, 'printed', `สั่งพิมพ์บัตร อสส. A4 จำนวน ${targetCards.length} ใบ`);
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
    if (!can('createEditCards')) {
      notify('warning', 'บัญชีนี้ไม่มีสิทธิ์เพิ่มหรือแก้ไขข้อมูลบัตร');
      return;
    }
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
    appendHistoryLogs([
      createIssuanceLogEntry({
        card: nextRecord,
        action: exists ? 'updated' : 'registered',
        documentType: 'registry',
        deliveryChannel: 'database',
        operatorUsername: currentUser?.username,
        note: exists ? 'อัปเดตข้อมูลทะเบียนบัตร' : 'ลงทะเบียนออกบัตรใหม่',
      }),
    ]);
    if (currentUser) {
      recordAudit(
        currentUser.username,
        'card_saved',
        `${exists ? 'อัปเดต' : 'เพิ่ม'}ข้อมูลบัตร "${nextRecord.fullName}"`,
      );
    }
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
    if (!can('createEditCards')) {
      notify('warning', 'บัญชีนี้ไม่มีสิทธิ์สร้างรายการใหม่');
      return;
    }
    setDraft(buildBlankCardWithDefaults());
    notify('info', 'เปิดแบบฟอร์มสำหรับบันทึกรายการใหม่แล้ว');
  }

  function handleLoadDemoOne() {
    if (!can('createEditCards')) {
      notify('warning', 'บัญชีนี้ไม่มีสิทธิ์แก้ไขข้อมูลในฟอร์ม');
      return;
    }
    const sample = createDemoCards()[0];
    setDraft({
      ...sample,
      id: crypto.randomUUID(),
      cardNumber: getNextCardNumber(cards, sample.issueDate),
    });
    notify('info', 'โหลดข้อมูลตัวอย่างลงในแบบฟอร์มแล้ว');
  }

  function handleLoadDemo5() {
    if (!can('createEditCards')) {
      notify('warning', 'บัญชีนี้ไม่มีสิทธิ์เพิ่มรายการบัตร');
      return;
    }
    const existingCids = new Set(cards.map((c) => extractDigits(c.citizenId)).filter(Boolean));
    const existingNums = new Set(
      cards.map((c) => toArabicDigits(c.cardNumber).trim().replace(/\s+/g, '')).filter(Boolean),
    );
    const freshSamples = createDemoCards().filter((sample) => {
      const cid = extractDigits(sample.citizenId);
      const num = toArabicDigits(sample.cardNumber).trim().replace(/\s+/g, '');
      return !(cid && existingCids.has(cid)) && !(num && existingNums.has(num));
    });

    if (freshSamples.length === 0) {
      notify('info', 'ชุดข้อมูลตัวอย่างทั้ง 5 รายการมีอยู่ในทะเบียนเรียบร้อยแล้ว');
      return;
    }

    setCards((prev) => [...freshSamples, ...prev]);
    setSelectedIds(freshSamples.map((c) => c.id));
    setDraft(freshSamples[0]);
    appendHistoryLogs(
      freshSamples.map((c) =>
        createIssuanceLogEntry({
          card: c,
          action: 'registered',
          documentType: 'registry',
          deliveryChannel: 'database',
          operatorUsername: currentUser?.username,
          note: 'เพิ่มชุดข้อมูลตัวอย่างเข้าทะเบียน',
        }),
      ),
    );
    notify('success', `เพิ่มชุดข้อมูลตัวอย่าง ${freshSamples.length} รายการ และเลือกชุดพิมพ์แล้ว`);
  }

  function handleGenerateNextNumberForDraft() {
    if (!can('createEditCards')) return;
    const nextNum = getNextCardNumber(cards, draft.issueDate);
    setDraft((prev) => ({ ...prev, cardNumber: nextNum }));
    notify('success', `สร้างเลขที่บัตรอัตโนมัติ: ${nextNum}`);
  }

  function handleAutoNumberMissing() {
    if (!can('createEditCards')) {
      notify('warning', 'บัญชีนี้ไม่มีสิทธิ์แก้ไขเลขที่บัตร');
      return;
    }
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
    if (!can('createEditCards')) {
      notify('warning', 'บัญชีนี้ไม่มีสิทธิ์แก้ไขวันหมดอายุ');
      return;
    }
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
    if (!can('createEditCards')) {
      notify('warning', 'บัญชีนี้ไม่มีสิทธิ์ต่ออายุบัตร');
      return;
    }
    if (validSelectedIds.length === 0) return;
    const selectedSet = new Set(validSelectedIds);
    const renewedCards: VolunteerCard[] = [];
    const updated = cards.map((c) => {
      if (!selectedSet.has(c.id)) return c;
      const exp = parseCardDateToIso(c.expiryDate);
      if (exp) {
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(exp);
        if (m) {
          const nextCard = {
            ...c,
            expiryDate: `${Number(m[1]) + 3}-${m[2]}-${m[3]}`,
            updatedAt: new Date().toISOString(),
          };
          renewedCards.push(nextCard);
          return nextCard;
        }
      }
      const iss = parseCardDateToIso(c.issueDate);
      const nextExp = addYearsMinusOneDay(iss, 3);
      if (nextExp) {
        const nextCard = { ...c, expiryDate: nextExp, updatedAt: new Date().toISOString() };
        renewedCards.push(nextCard);
        return nextCard;
      }
      return c;
    });
    setCards(updated);
    setDraft((prev) => updated.find((u) => u.id === prev.id) || prev);
    appendHistoryLogs(
      renewedCards.map((c) =>
        createIssuanceLogEntry({
          card: c,
          action: 'renewed',
          documentType: 'registry',
          deliveryChannel: 'database',
          operatorUsername: currentUser?.username,
          note: 'ต่ออายุบัตร +3 ปี',
        }),
      ),
    );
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
    if (!can('deleteCards')) {
      notify('warning', 'บัญชีนี้ไม่มีสิทธิ์ลบรายการบัตร');
      return;
    }
    setConfirmState({
      open: true,
      title: 'ยืนยันการลบข้อมูลบัตร',
      message: `ต้องการลบข้อมูลของ "${card.fullName}" ออกจากทะเบียนหรือไม่?\n(ประวัติและสถิติรายปียังคงถูกเก็บรักษาไว้สำหรับตรวจสอบย้อนหลัง)`,
      confirmLabel: 'ลบรายการนี้',
      danger: true,
      onConfirm: () => {
        appendHistoryLogs([
          createIssuanceLogEntry({
            card,
            action: 'deleted',
            documentType: 'registry',
            deliveryChannel: 'database',
            operatorUsername: currentUser?.username,
            note: 'ลบออกจากทะเบียนปัจจุบัน (เก็บประวัติย้อนหลัง)',
          }),
        ]);
        setCards((prev) => prev.filter((c) => c.id !== card.id));
        if (draft.id === card.id) setDraft(createBlankCard());
        if (currentUser) {
          recordAudit(currentUser.username, 'card_deleted', `ลบข้อมูลบัตร "${card.fullName}"`);
        }
        setConfirmState((s) => ({ ...s, open: false }));
        notify('info', `ลบข้อมูลของ "${card.fullName}" แล้ว`);
      },
    });
  }

  function handleDeleteSelected() {
    if (!can('deleteCards')) {
      notify('warning', 'บัญชีนี้ไม่มีสิทธิ์ลบรายการบัตร');
      return;
    }
    if (validSelectedIds.length === 0) return;
    const count = validSelectedIds.length;
    setConfirmState({
      open: true,
      title: `ยืนยันการลบ ${count} รายการที่เลือก`,
      message: `คุณกำลังจะลบรายการบัตรที่เลือกทั้งหมด ${count} รายการ\n(ประวัติการออกบัตรรายปียังคงเก็บไว้ตรวจสอบย้อนหลัง)`,
      confirmLabel: `ลบ ${count} รายการ`,
      danger: true,
      onConfirm: () => {
        const dropSet = new Set(validSelectedIds);
        const droppedCards = cards.filter((c) => dropSet.has(c.id));
        appendHistoryLogs(
          droppedCards.map((c) =>
            createIssuanceLogEntry({
              card: c,
              action: 'deleted',
              documentType: 'registry',
              deliveryChannel: 'database',
              operatorUsername: currentUser?.username,
              note: 'ลบแบบกลุ่มจากทะเบียน',
            }),
          ),
        );
        setCards((prev) => prev.filter((c) => !dropSet.has(c.id)));
        setSelectedIds([]);
        if (currentUser) {
          recordAudit(currentUser.username, 'card_deleted', `ลบรายการบัตรแบบกลุ่ม ${count} รายการ`);
        }
        setConfirmState((s) => ({ ...s, open: false }));
        notify('info', `ลบข้อมูล ${count} รายการแล้ว`);
      },
    });
  }

  function handleClearAllCards() {
    if (!can('deleteCards')) {
      notify('warning', 'บัญชีนี้ไม่มีสิทธิ์ล้างข้อมูลทะเบียน');
      return;
    }
    if (cards.length === 0) return;
    const count = cards.length;
    setConfirmState({
      open: true,
      title: 'ล้างข้อมูลทั้งหมดในระบบ',
      message: `ยืนยันการลบข้อมูลบัตรทั้งหมด ${count} รายการ?\nแนะนำให้ดาวน์โหลดไฟล์สำรอง JSON ก่อนดำเนินการ`,
      confirmLabel: 'ล้างข้อมูลทั้งหมด',
      danger: true,
      onConfirm: () => {
        const clearedSnapshot = [...cards];
        appendHistoryLogs(
          clearedSnapshot.map((c) =>
            createIssuanceLogEntry({
              card: c,
              action: 'deleted',
              documentType: 'registry',
              deliveryChannel: 'database',
              operatorUsername: currentUser?.username,
              note: 'ล้างทะเบียนบัตรทั้งหมด',
            }),
          ),
        );
        setCards([]);
        setSelectedIds([]);
        setDraft(createBlankCard());
        if (currentUser) {
          recordAudit(currentUser.username, 'card_deleted', `ล้างข้อมูลทะเบียนทั้งหมด ${count} รายการ`);
        }
        setConfirmState((s) => ({ ...s, open: false }));
        notify('warning', `ล้างรายการบัตรทั้งหมด ${count} รายการแล้ว`);
      },
    });
  }

  async function handleDownloadSingleCertPng(card: VolunteerCard) {
    if (!can('printAndExport')) {
      notify('warning', 'บัญชีนี้ไม่มีสิทธิ์ส่งออกไฟล์ PNG');
      return;
    }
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
      appendHistoryLogs([
        createIssuanceLogEntry({
          card,
          action: 'cert_issued_png',
          documentType: 'certificate',
          deliveryChannel: 'png_export',
          operatorUsername: currentUser?.username,
          note: 'ดาวน์โหลดใบรับรอง PNG',
        }),
      ]);
      notify('success', `ดาวน์โหลดใบรับรอง PNG ของ ${card.fullName} แล้ว`);
    } catch (err) {
      console.error(err);
      notify('error', 'สร้างไฟล์ PNG ใบรับรองไม่สำเร็จ');
    }
  }

  async function handleDownloadSelectedCertsZip() {
    if (!can('printAndExport')) {
      notify('warning', 'บัญชีนี้ไม่มีสิทธิ์ส่งออกไฟล์ PNG/ZIP');
      return;
    }
    if (selectedCards.length === 0) return;
    try {
      notify('info', `กำลังสร้างไฟล์ภาพใบรับรอง ${selectedCards.length} รายการ...`);
      await downloadCertificatesAsPngOrZip(selectedCards, settings);
      appendHistoryLogs(
        selectedCards.map((c) =>
          createIssuanceLogEntry({
            card: c,
            action: 'cert_issued_png',
            documentType: 'certificate',
            deliveryChannel: selectedCards.length === 1 ? 'png_export' : 'zip_export',
            operatorUsername: currentUser?.username,
            note:
              selectedCards.length === 1
                ? 'ดาวน์โหลดใบรับรอง PNG'
                : `ส่งออก ZIP ใบรับรอง (${selectedCards.length} รายการ)`,
          }),
        ),
      );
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
    if (!can('printAndExport')) {
      notify('warning', 'บัญชีนี้ไม่มีสิทธิ์ส่งออกไฟล์ PNG/ZIP');
      return;
    }
    if (selectedCards.length === 0) return;
    try {
      notify('info', `กำลังสร้างไฟล์ภาพบัตร 300 DPI ${selectedCards.length} รายการ...`);
      await downloadCardsAsPngZip(selectedCards, settings);
      appendHistoryLogs(
        selectedCards.map((c) =>
          createIssuanceLogEntry({
            card: c,
            action: 'card_issued_png',
            documentType: 'card',
            deliveryChannel: selectedCards.length === 1 ? 'png_export' : 'zip_export',
            operatorUsername: currentUser?.username,
            note:
              selectedCards.length === 1
                ? 'ดาวน์โหลดภาพบัตร PNG'
                : `ส่งออก ZIP บัตร 300 DPI (${selectedCards.length} รายการ)`,
          }),
        ),
      );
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
    if (!can('printAndExport')) {
      notify('warning', 'บัญชีนี้ไม่มีสิทธิ์ดาวน์โหลดภาพบัตร PNG');
      return;
    }
    try {
      await downloadCardPairPng(card, settings);
      appendHistoryLogs([
        createIssuanceLogEntry({
          card,
          action: 'card_issued_png',
          documentType: 'card',
          deliveryChannel: 'png_export',
          operatorUsername: currentUser?.username,
          note: 'ดาวน์โหลดภาพบัตรหน้า-หลัง 300 DPI',
        }),
      ]);
      notify('success', `ดาวน์โหลดภาพบัตร 300 DPI ของ ${card.fullName || 'ผู้ถือบัตร'} แล้ว`);
    } catch (err) {
      console.error(err);
      notify('error', 'สร้างไฟล์ภาพบัตร PNG ไม่สำเร็จ');
    }
  }

  async function handleDownloadCardSidePng(card: VolunteerCard, side: 'front' | 'back') {
    if (!can('printAndExport')) {
      notify('warning', 'บัญชีนี้ไม่มีสิทธิ์ดาวน์โหลดภาพบัตร PNG');
      return;
    }
    try {
      await downloadCardSidePng(card, settings, side);
      appendHistoryLogs([
        createIssuanceLogEntry({
          card,
          action: 'card_issued_png',
          documentType: 'card',
          deliveryChannel: 'png_export',
          operatorUsername: currentUser?.username,
          note: `ดาวน์โหลด${side === 'front' ? 'หน้าบัตร' : 'หลังบัตร'} PNG`,
        }),
      ]);
      notify('success', `ดาวน์โหลด${side === 'front' ? 'หน้าบัตร' : 'หลังบัตร'} PNG สำเร็จ`);
    } catch (err) {
      console.error(err);
      notify('error', 'สร้างไฟล์ PNG ไม่สำเร็จ');
    }
  }

  function handlePrintCertificate(list: VolunteerCard[]) {
    if (!can('printAndExport')) {
      notify('warning', 'บัญชีนี้ไม่มีสิทธิ์สั่งพิมพ์ใบรับรอง');
      return;
    }
    if (currentUser) {
      recordAudit(currentUser.username, 'printed', `สั่งพิมพ์ใบรับรอง A4 จำนวน ${list.length} ใบ`);
    }
    const res = printCertificatesWindow(list, settings);
    if (!res.ok && res.error) {
      notify('error', res.error);
      return;
    }
    appendHistoryLogs(
      list.map((c) =>
        createIssuanceLogEntry({
          card: c,
          action: 'cert_issued_print',
          documentType: 'certificate',
          deliveryChannel: 'print_a4',
          operatorUsername: currentUser?.username,
          note: `สั่งพิมพ์ใบรับรอง A4 (${list.length} ใบ)`,
        }),
      ),
    );
  }

  function jumpToRegistryFilter(filter: 'all' | 'attention' | CardStatus | 'no_photo') {
    setRegistryFilterHint(filter);
    setRegistryMountKey((k) => k + 1);
    setActiveTab('registry');
  }

  function handleAddManualBackfill(input: {
    fullName: string;
    citizenId: string;
    cardNumber: string;
    affiliation: string;
    district: string;
    beYear: number;
    documentType: IssuanceDocumentType;
    note: string;
  }) {
    if (!can('createEditCards')) {
      notify('warning', 'บัญชีนี้ไม่มีสิทธิ์บันทึกยอดประวัติย้อนหลัง');
      return;
    }
    const ceYear = Math.max(1980, input.beYear - 543);
    const blank = createBlankCard();
    const syntheticCard: VolunteerCard = {
      ...blank,
      fullName: input.fullName.trim() || 'ไม่ระบุชื่อ',
      citizenId: input.citizenId.trim(),
      cardNumber: input.cardNumber.trim(),
      affiliation: input.affiliation.trim() || 'ไม่ระบุสังกัด',
      district: input.district.trim(),
      issueDate: `${ceYear}-01-15`,
    };
    appendHistoryLogs([
      createIssuanceLogEntry({
        card: syntheticCard,
        action: 'manual_backfill',
        documentType: input.documentType,
        deliveryChannel: 'database',
        operatorUsername: currentUser?.username,
        note: input.note.trim() || `บันทึกยอดย้อนหลังปี พ.ศ. ${input.beYear}`,
        timestamp: `${ceYear}-06-15T09:00:00.000Z`,
        beYearOverride: input.beYear,
      }),
    ]);
    notify('success', `บันทึกประวัติย้อนหลังปี พ.ศ. ${input.beYear} ของ "${syntheticCard.fullName}" แล้ว`);
  }

  function handleDeleteLogEntry(logId: string) {
    if (!can('deleteCards')) {
      notify('warning', 'บัญชีนี้ไม่มีสิทธิ์ลบรายการประวัติการออกบัตร');
      return;
    }
    setIssuanceLogs((prev) => {
      const next = prev.filter((item) => item.id !== logId);
      void saveAllIssuanceLogs(next);
      return next;
    });
    notify('info', 'ลบรายการประวัตินี้แล้ว');
  }

  function handleClearHistoryLogs() {
    if (!can('deleteCards')) {
      notify('warning', 'บัญชีนี้ไม่มีสิทธิ์ล้างประวัติการออกบัตร');
      return;
    }
    if (issuanceLogs.length === 0) return;
    setConfirmState({
      open: true,
      title: 'ล้างบันทึกเหตุการณ์ประวัติการออกบัตร',
      message: `ยืนยันการล้างบันทึกเหตุการณ์ประวัติทั้งหมด ${issuanceLogs.length} รายการ?\n(รายชื่อบัตรที่มีอยู่ในทะเบียนปัจจุบันยังคงนับยอดรายปีตามปกติ)`,
      confirmLabel: 'ล้างบันทึกประวัติ',
      danger: true,
      onConfirm: () => {
        setIssuanceLogs([]);
        void saveAllIssuanceLogs([]);
        setConfirmState((s) => ({ ...s, open: false }));
        notify('warning', 'ล้างบันทึกเหตุการณ์ประวัติแล้ว');
      },
    });
  }

  function updateSettingsWithHistory(
    updater: (prev: AppSettings) => AppSettings,
    forceNewCheckpoint = false,
  ) {
    if (!can('designTemplates') && !can('manageIssuerSettings')) {
      notify('warning', 'บัญชีนี้ไม่มีสิทธิ์แก้ไขแม่แบบหรือตั้งค่าหน่วยงาน');
      return;
    }
    const now = Date.now();
    if (forceNewCheckpoint || now - lastHistoryPushTimeRef.current > 800) {
      setDesignHistory((hist) => [...hist.slice(-24), settings]);
      lastHistoryPushTimeRef.current = now;
    }
    setHasUnsavedDesignChanges(true);
    setSettings(updater);
  }

  function handleUndoDesign() {
    if (!can('designTemplates')) return;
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
    if (!can('designTemplates')) {
      notify('warning', 'บัญชีนี้ไม่มีสิทธิ์แก้ไขรูปแบบบัตร');
      return;
    }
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
    if (!can('designTemplates')) return;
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
    if (!can('designTemplates')) {
      notify('warning', 'บัญชีนี้ไม่มีสิทธิ์บันทึกชุดแม่แบบ');
      return;
    }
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
    if (!can('designTemplates') && !can('manageIssuerSettings')) return;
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
    if (!can('designTemplates')) return;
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
    if (!can('designTemplates')) return;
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
    if (!can('designTemplates')) return;
    setSavedProfiles((prev) => prev.filter((p) => p.id !== id));
    if (activeProfileId === id) setActiveProfileId(null);
    notify('info', 'ลบแม่แบบที่บันทึกไว้แล้ว');
  }

  function handleSaveAllDesign(targetProfileName?: string, includesFullSetup = true) {
    if (!can('designTemplates') && !can('manageIssuerSettings')) {
      notify('warning', 'บัญชีนี้ไม่มีสิทธิ์บันทึกการออกแบบ');
      return;
    }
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
    if (!can('designTemplates')) {
      notify('warning', 'บัญชีนี้ไม่มีสิทธิ์นำเข้าแม่แบบ');
      return;
    }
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
    if (!can('createEditCards')) {
      notify('warning', 'บัญชีนี้ไม่มีสิทธิ์เก็บร่างข้อมูลบัตร');
      return;
    }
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
    if (!can('createEditCards')) return;
    setDraft({ ...item.card });
    setActiveTab('studio');
    notify('info', `โหลดข้อมูลร่าง "${item.title}" ขึ้นแบบฟอร์มแล้ว`);
  }

  function handleDeleteFromDraftVault(id: string) {
    if (!can('createEditCards')) return;
    setDraftVault((prev) => prev.filter((d) => d.id !== id));
    notify('info', 'ลบข้อมูลร่างออกจากคลังแล้ว');
  }

  function handleSaveRememberedDefaults() {
    if (!can('createEditCards')) return;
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
    if (!can('createEditCards')) return;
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
    if (!can('backupRestore')) {
      notify('warning', 'บัญชีนี้ไม่มีสิทธิ์สำรองข้อมูลทั้งระบบ');
      return;
    }
    exportFullSystemJson({
      cards,
      settings,
      savedProfiles,
      draftVault,
      rememberedDefaults,
      issuanceLogs,
    });
    setLastBackupAt(saveLastBackupAt());
    notify('success', 'ส่งออกไฟล์สำรองข้อมูล + ประวัติรายปีทั้งระบบ (.json) แล้ว');
  }

  async function handleImportFullSystem(file: File) {
    if (!can('backupRestore')) {
      notify('warning', 'บัญชีนี้ไม่มีสิทธิ์กู้คืนข้อมูลทั้งระบบ');
      return;
    }
    try {
      const bundle = await parseFullSystemJson(file);
      if (!bundle) {
        notify('error', 'ไฟล์ .json ไม่ใช่ไฟล์สำรองทั้งระบบ (bma-oss-full-system)');
        return;
      }
      setCards(bundle.cards);
      if (Array.isArray(bundle.issuanceLogs)) {
        setIssuanceLogs(bundle.issuanceLogs);
        void saveAllIssuanceLogs(bundle.issuanceLogs);
      }
      if (bundle.settings) setSettings(bundle.settings);
      if (Array.isArray(bundle.savedProfiles)) setSavedProfiles(bundle.savedProfiles);
      if (Array.isArray(bundle.draftVault)) setDraftVault(bundle.draftVault);
      if (bundle.rememberedDefaults) setRememberedDefaults(bundle.rememberedDefaults);
      if (bundle.cards[0]) {
        setDraft(bundle.cards[0]);
        setSelectedIds(bundle.cards.slice(0, 5).map((c) => c.id));
      }
      if (currentUser) {
        recordAudit(
          currentUser.username,
          'backup_restored',
          `กู้คืนระบบจากไฟล์สำรอง (${bundle.cards.length} บัตร)`,
        );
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
      if (!currentUser) return;
      if (activeTab === 'designer' && can('designTemplates')) {
        handleSaveAllDesign();
      } else if (activeTab === 'studio' && can('createEditCards')) {
        if (draft.fullName.trim()) {
          handleSaveDraft(false);
        } else {
          handleSaveToDraftVault();
        }
      } else if (can('manageIssuerSettings') || can('designTemplates')) {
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
    if (!can('createEditCards') && !can('designTemplates')) {
      notify('warning', 'บัญชีนี้ไม่มีสิทธิ์แก้ไขข้อความในระบบ');
      return;
    }
    const cardRes = can('createEditCards')
      ? autoFixCardTypography(draft)
      : { card: draft, changedFields: [] };
    const tplRes = can('designTemplates')
      ? autoFixTemplateTypography(settings.template)
      : { template: settings.template, changedFields: [] };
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
    if (!can('designTemplates')) return;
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
    if (!can('createEditCards') && !can('batchImport')) return;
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

  const effectivePrintCards = printQueue ?? selectedCards;

  if (!authReady) {
    return (
      <div className="login-portal-shell">
        <AppBackdrop
          logoSrc={settings.logoSrc || DEFAULT_LOGO_SRC}
          styleMode={settings.backdropStyle}
          intensity={settings.backdropIntensity}
          variant="login"
        />
        <div className="login-loading-card">กำลังเตรียมระบบความปลอดภัย...</div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <LoginScreen
        logoSrc={settings.logoSrc || DEFAULT_LOGO_SRC}
        issuingOffice={settings.issuingOffice}
        backdropStyle={settings.backdropStyle}
        backdropIntensity={settings.backdropIntensity}
        lockedMessage={lockedNotice}
        lockedUntilMs={loginAttempts.lockedUntilMs}
        failedCount={loginAttempts.failedCount}
        maxFailedAttempts={securityPolicy.maxFailedAttempts}
        onLogin={handleLogin}
      />
    );
  }

  return (
    <div className="app-shell">
      <AppBackdrop
        logoSrc={settings.logoSrc || DEFAULT_LOGO_SRC}
        styleMode={settings.backdropStyle}
        intensity={settings.backdropIntensity}
        variant="app"
      />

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
              onClick={() => {
                if (canAccessTab('settings')) setActiveTab('settings');
                else notify('info', 'บัญชีนี้ไม่มีสิทธิ์แก้ไขข้อมูลผู้ออกบัตรกลาง');
              }}
              title="คลิกเพื่อแก้ไขผู้ออกบัตรและลายเซ็นกลาง"
            >
              <span>ผู้ออกบัตร:</span>
              <strong>{settings.issuerName || 'ยังไม่ระบุชื่อผู้ออกบัตร'}</strong>
            </button>

            <button
              type="button"
              className="btn btn-header-ghost btn-hide-label-xs"
              disabled={!can('createEditCards')}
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
              disabled={!can('printAndExport') || selectedCards.length === 0}
              onClick={() => triggerPrintCards(selectedCards)}
            >
              <Printer size={15} />
              <span className="btn-label-full">พิมพ์บัตรที่เลือก</span>
              <span className="btn-label-short">พิมพ์</span>
              {selectedCards.length > 0 && (
                <span className="badge-count">{selectedCards.length}</span>
              )}
            </button>

            <div className="header-user-controls">
              <button
                type="button"
                className="header-user-chip"
                onClick={() => {
                  if (canAccessTab('settings')) setActiveTab('settings');
                  else notify('info', `กำลังใช้งานบัญชี ${currentUser.username} (${ROLE_PRESET_META[currentUser.rolePreset].shortLabel})`);
                }}
                title={`บัญชี: ${currentUser.username} (${ROLE_PRESET_META[currentUser.rolePreset].label})`}
              >
                <User size={13} />
                <span className="header-user-name">{currentUser.username}</span>
                <span className="header-user-role">
                  {ROLE_PRESET_META[currentUser.rolePreset].shortLabel}
                </span>
              </button>
              <button
                type="button"
                className="btn btn-header-ghost header-icon-btn"
                onClick={() => handleLockScreen('manual')}
                title="ล็อกหน้าจอชั่วคราว"
                aria-label="ล็อกหน้าจอ"
              >
                <Lock size={14} />
              </button>
              <button
                type="button"
                className="btn btn-header-ghost header-icon-btn"
                onClick={handleLogout}
                title="ออกจากระบบ"
                aria-label="ออกจากระบบ"
              >
                <LogOut size={14} />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* MOBILE SEQUENCED WORKFLOW BAR (< 1024px) */}
      <div className="mobile-nav-shell no-print">
        <div className="mobile-step-strip" role="navigation" aria-label="ลำดับเมนูหลัก">
          {WORKSPACE_STEPS.map((step) => {
            const allowed = canAccessTab(step.id);
            return (
              <button
                key={step.id}
                type="button"
                className={`mobile-step-btn ${activeTab === step.id ? 'active' : ''} ${!allowed ? 'is-locked' : ''}`}
                onClick={() => {
                  if (!allowed) {
                    notify('warning', `บัญชี "${currentUser.username}" ไม่มีสิทธิ์เข้าใช้งานเมนู "${step.shortTitle}"`);
                    return;
                  }
                  setActiveTab(step.id);
                  setMobileDrawerOpen(false);
                }}
              >
                <span className="mobile-step-num">{allowed ? step.num : <Lock size={10} />}</span>
                <span>{step.shortTitle}</span>
                <span className={`mobile-step-cat ${step.category}`}>{step.categoryLabel}</span>
                {step.id === 'registry' && <span>({cards.length})</span>}
                {step.id === 'history' && <span>({currentYearPeopleCount})</span>}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="mobile-tools-toggle"
          onClick={() => setMobileDrawerOpen((v) => !v)}
          aria-expanded={mobileDrawerOpen}
        >
          <span>เมนูการทำงาน &amp; ยอดปี พ.ศ. {currentBeYear} ({currentYearPeopleCount} คน)</span>
          {mobileDrawerOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </button>
      </div>

      {/* LEFT SIDEBAR (3 CLEAN CATEGORIES) + WORKSPACE MAIN SHELL */}
      <div className="app-layout no-print">
        <aside
          className={`app-sidebar ${mobileDrawerOpen ? 'mobile-open' : ''}`}
          aria-label="แถบเมนูด้านซ้ายแยกหมวดทำงาน แก้ไข และอัปโหลด"
        >
          {(['work', 'edit', 'upload'] as ToolCategory[]).map((catKey) => {
            const meta =
              catKey === 'work'
                ? {
                    title: '1. หมวดทำงาน',
                    badge: 'ทำงาน',
                    cardClass: 'cat-work',
                  }
                : catKey === 'edit'
                  ? {
                      title: '2. หมวดแก้ไข',
                      badge: 'แก้ไข',
                      cardClass: 'cat-edit',
                    }
                  : {
                      title: '3. หมวดอัปโหลด',
                      badge: 'อัปโหลด',
                      cardClass: 'cat-upload',
                    };

            const catSteps = WORKSPACE_STEPS.filter((s) => s.category === catKey);
            const iconMap: Record<WorkspaceTab, React.ReactNode> = {
              studio: <IdCard size={13} />,
              registry: <ClipboardList size={13} />,
              history: <History size={13} />,
              designer: <Palette size={13} />,
              settings: <Settings size={13} />,
              batch: <FileSpreadsheet size={13} />,
            };

            return (
              <div key={catKey} className={`sidebar-card ${meta.cardClass}`}>
                <div className="sidebar-section-title">
                  <span>{meta.title}</span>
                  <span className={`cat-badge ${catKey}`}>{meta.badge}</span>
                </div>

                <nav className="sidebar-steps" aria-label={meta.title}>
                  {catSteps.map((step) => {
                    const allowed = canAccessTab(step.id);
                    const pillValue = !allowed
                      ? 'จำกัดสิทธิ์'
                      : step.id === 'registry'
                        ? cards.length
                        : step.id === 'history'
                          ? `${currentYearPeopleCount} คน`
                          : step.id === 'studio' && draftVault.length > 0
                            ? `${draftVault.length} ร่าง`
                            : step.id === 'designer' && hasUnsavedDesignChanges
                              ? 'รอกดบันทึก'
                              : null;

                    return (
                      <button
                        key={step.id}
                        type="button"
                        className={`sidebar-step-btn ${activeTab === step.id ? 'active' : ''} ${!allowed ? 'is-locked' : ''}`}
                        onClick={() => {
                          if (!allowed) {
                            notify('warning', `บัญชี "${currentUser.username}" ไม่มีสิทธิ์เข้าใช้งานเมนู "${step.title}"`);
                            return;
                          }
                          setActiveTab(step.id);
                          setMobileDrawerOpen(false);
                        }}
                      >
                        <span className="sidebar-step-num">{allowed ? step.num : <Lock size={12} />}</span>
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
              </div>
            );
          })}

          {/* Slim Quick Actions & Active Year/Template Summary */}
          <div className="sidebar-card">
            <div className="sidebar-section-title">
              <span>ทางลัด &amp; สรุปประจำปี</span>
              <ShieldCheck size={14} color="var(--brand-primary)" />
            </div>
            <div className="sidebar-quick-grid">
              <button
                type="button"
                className="sidebar-tool-btn accent"
                disabled={!can('createEditCards')}
                onClick={() => {
                  setDraft(buildBlankCardWithDefaults());
                  setActiveTab('studio');
                  setMobileDrawerOpen(false);
                }}
              >
                <Plus size={13} />
                <span>บัตรใหม่</span>
              </button>
              <button
                type="button"
                className="sidebar-tool-btn"
                disabled={!can('backupRestore')}
                onClick={() => {
                  handleExportFullSystem();
                  setMobileDrawerOpen(false);
                }}
              >
                <Download size={13} color="var(--brand-primary)" />
                <span>สำรองระบบ</span>
              </button>
            </div>
            <div className="sidebar-status-box">
              <button
                type="button"
                className="sidebar-year-link"
                onClick={() => {
                  setActiveTab('history');
                  setMobileDrawerOpen(false);
                }}
                title="คลิกเพื่อเปิดประวัติและสถิติการออกบัตรรายปี"
              >
                <span>ยอดปี พ.ศ. {currentBeYear}:</span>
                <strong>{currentYearPeopleCount} คน</strong>
              </button>
              <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                แม่แบบ:{' '}
                <strong style={{ color: 'var(--ink-strong)' }}>
                  {savedProfiles.find((p) => p.id === activeProfileId)?.name || 'เรียบง่าย ทางการ'}
                </strong>{' '}
                <span style={{ color: hasUnsavedDesignChanges ? '#b45309' : '#15803d', fontWeight: 700 }}>
                  {hasUnsavedDesignChanges ? '● รอsave' : '✓'}
                </span>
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
            disabled={!canAccessTab('settings')}
            onClick={() => setActiveTab('settings')}
          >
            <PenTool size={12} /> ตั้งค่า &amp; สิทธิ์
          </button>
        </div>

        {/* COMPACT FORMAL KPI SUMMARY STRIP (Shown only on active working views) */}
        {(activeTab === 'studio' || activeTab === 'registry' || activeTab === 'history') && (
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
              onClick={() => setActiveTab('history')}
            >
              <div className="kpi-meta">
                <span className="kpi-label">ยอดออกบัตรปี พ.ศ. {currentBeYear}</span>
                <div className="kpi-value-row">
                  <span className="kpi-value">{currentYearPeopleCount}</span>
                </div>
                <span className="kpi-sub">คน (ไม่ซ้ำรายชื่อ) · ดูสถิติรายปี</span>
              </div>
              <div className="kpi-icon-box slate">
                <History size={18} />
              </div>
            </button>

            <button
              type="button"
              className="kpi-card accent-amber"
              onClick={() => jumpToRegistryFilter('attention')}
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
        )}

        {/* ACTIVE WORKSPACE VIEW */}
        {activeTab === 'studio' && (
          <StudioWorkspace
            draft={draft}
            allCards={cards}
            selectedIds={validSelectedIds}
            settings={settings}
            permissions={permissions}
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

        {activeTab === 'designer' &&
          (can('designTemplates') ? (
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
          ) : (
            <section className="panel-card">
              <div className="panel-body empty-state">
                <Lock size={28} color="var(--status-warning-ink)" style={{ marginBottom: 8 }} />
                <h2 style={{ margin: '0 0 6px', fontSize: 16 }}>จำกัดสิทธิ์เมนูออกแบบบัตรและเทมเพลต</h2>
                <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--ink-muted)' }}>
                  บัญชี <strong>{currentUser.username}</strong> ยังไม่ได้รับสิทธิ์ "ออกแบบหน้า–หลัง & แม่แบบใบรับรอง"
                </p>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setActiveTab('studio')}>
                  กลับไปหน้าออกบัตร
                </button>
              </div>
            </section>
          ))}

        {activeTab === 'registry' && (
          <RegistryWorkspace
            key={registryMountKey}
            cards={cards}
            selectedIds={validSelectedIds}
            printLayout={settings.calibration.printLayout}
            initialFilter={registryFilterHint}
            permissions={permissions}
            onEditCard={(card) => {
              setDraft({ ...card });
              setActiveTab('studio');
              notify('info', `โหลดข้อมูลของ "${card.fullName}" เข้าสู่สตูดิโอแล้ว`);
            }}
            onDuplicateCard={(card) => {
              if (!can('createEditCards')) {
                notify('warning', 'บัญชีนี้ไม่มีสิทธิ์ทำสำเนาหรือเพิ่มรายการบัตร');
                return;
              }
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

        {activeTab === 'history' && (
          <HistoryWorkspace
            cards={cards}
            issuanceLogs={issuanceLogs}
            permissions={permissions}
            onOpenCardInStudio={(card) => {
              setDraft({ ...card });
              setActiveTab('studio');
              notify('info', `โหลดข้อมูลของ "${card.fullName}" เข้าสู่สตูดิโอแล้ว`);
            }}
            onPrintSingleCard={(card) => triggerPrintCards([card])}
            onAddManualBackfill={handleAddManualBackfill}
            onDeleteLogEntry={handleDeleteLogEntry}
            onClearHistoryLogs={handleClearHistoryLogs}
            onNotify={notify}
          />
        )}

        {activeTab === 'batch' &&
          (can('batchImport') ? (
            <BatchImportWorkspace
              cards={cards}
              settings={settings}
              onCommitImport={(incoming) => {
                if (!can('batchImport')) return;
                const merged = mergeImportedCards(cards, incoming);
                setCards(merged);
                setSelectedIds(incoming.slice(0, 5).map((c) => c.id));
                if (incoming[0]) setDraft(incoming[0]);
                appendHistoryLogs(
                  incoming.map((c) =>
                    createIssuanceLogEntry({
                      card: c,
                      action: 'imported',
                      documentType: 'registry',
                      deliveryChannel: 'excel_import',
                      operatorUsername: currentUser?.username,
                      note: `นำเข้าชุดข้อมูล (${incoming.length} รายการ)`,
                    }),
                  ),
                );
                if (currentUser) {
                  recordAudit(currentUser.username, 'card_saved', `นำเข้าข้อมูลจำนวน ${incoming.length} รายการ`);
                }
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
          ) : (
            <section className="panel-card">
              <div className="panel-body empty-state">
                <Lock size={28} color="var(--status-warning-ink)" style={{ marginBottom: 8 }} />
                <h2 style={{ margin: '0 0 6px', fontSize: 16 }}>จำกัดสิทธิ์เมนูนำเข้า Excel & รูปชุดใหญ่</h2>
                <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--ink-muted)' }}>
                  บัญชี <strong>{currentUser.username}</strong> ยังไม่ได้รับสิทธิ์ "นำเข้า Excel / LINE & รูปชุดใหญ่"
                </p>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setActiveTab('studio')}>
                  กลับไปหน้าออกบัตร
                </button>
              </div>
            </section>
          ))}

        {activeTab === 'settings' &&
          (canAccessTab('settings') ? (
            <SettingsWorkspace
              settings={settings}
              storageStats={storageStats}
              savedProfilesCount={savedProfiles.length}
              draftVaultCount={draftVault.length}
              permissions={permissions}
              currentUser={currentUser}
              users={authUsers}
              securityPolicy={securityPolicy}
              auditLog={auditLog}
              onUpdateUsers={(nextUsers, auditAction) => {
                setAuthUsers(nextUsers);
                saveAuthUsers(nextUsers);
                if (auditAction && currentUser) {
                  recordAudit(currentUser.username, auditAction.action, auditAction.detail);
                }
              }}
              onUpdatePolicy={(nextPolicy) => {
                setSecurityPolicy(nextPolicy);
                saveSecurityPolicy(nextPolicy);
              }}
              onLockNow={() => handleLockScreen('manual')}
              onUpdateSettings={(next) => updateSettingsWithHistory(() => next)}
              onOpenIssuerSignature={() => setSignatureTarget('issuer')}
              onManualBackup={() => {
                if (!can('backupRestore')) {
                  notify('warning', 'บัญชีนี้ไม่มีสิทธิ์ส่งออกไฟล์สำรองข้อมูล');
                  return;
                }
                exportBackupJson(cards);
                setLastBackupAt(saveLastBackupAt());
                notify('success', `ดาวน์โหลดไฟล์สำรองข้อมูล ${cards.length} รายการแล้ว`);
              }}
              onExportFullSystem={handleExportFullSystem}
              onImportFullSystem={(file) => void handleImportFullSystem(file)}
              onClearAllCards={handleClearAllCards}
              onNotify={notify}
            />
          ) : (
            <section className="panel-card">
              <div className="panel-body empty-state">
                <Lock size={28} color="var(--status-warning-ink)" style={{ marginBottom: 8 }} />
                <h2 style={{ margin: '0 0 6px', fontSize: 16 }}>จำกัดสิทธิ์เมนูตั้งค่าระบบและผู้ใช้</h2>
                <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--ink-muted)' }}>
                  บัญชี <strong>{currentUser.username}</strong> ไม่ได้รับสิทธิ์เข้าถึงเมนูตั้งค่า
                </p>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setActiveTab('studio')}>
                  กลับไปหน้าออกบัตร
                </button>
              </div>
            </section>
          ))}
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
