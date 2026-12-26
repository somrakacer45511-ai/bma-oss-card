import {
  DEFAULT_LOGO_SRC,
  DEFAULT_POSITION,
  DEFAULT_SETTINGS,
  DEFAULT_TEMPLATE_CONFIG,
  createDemoCards,
} from '../data/seedCards';
import type {
  AppSettings,
  IssuanceActionType,
  IssuanceDocumentType,
  IssuanceLogEntry,
  RememberedDefaults,
  SavedFormDraft,
  SavedTemplateProfile,
  StorageStats,
  VolunteerCard,
} from '../types/card';
import {
  createIssuanceLogEntry,
  extractBeYearFromDateOrCard,
  formatCitizenId,
  getPersonDedupKey,
  parseCardDateToIso,
} from './thaiFormat';

const IDB_NAME = 'bma-oss-card-studio-db';
const IDB_VERSION = 2;
const STORE_CARDS = 'cards';
const STORE_META = 'meta';
const STORE_ISSUANCE_LOGS = 'issuance_logs';

const SETTINGS_KEY = 'bma-oss-settings-v1';
const SAVED_PROFILES_KEY = 'bma-oss-saved-profiles-v1';
const ACTIVE_PROFILE_ID_KEY = 'bma-oss-active-profile-id-v1';
const WORKING_DRAFT_KEY = 'bma-oss-working-draft-v1';
const DRAFT_VAULT_KEY = 'bma-oss-draft-vault-v1';
const REMEMBERED_DEFAULTS_KEY = 'bma-oss-remembered-defaults-v1';
const INITIALIZED_KEY = 'bma-oss-initialized-v1';
const LOCAL_MIRROR_KEY = 'bma-oss-cards-mirror-v1';
const ISSUANCE_MIRROR_KEY = 'bma-oss-issuance-logs-mirror-v1';
const HISTORY_SEEDED_KEY = 'bma-oss-history-seeded-v1';
const LAST_BACKUP_AT_KEY = 'bma-oss-last-backup-at-v1';
const BG_V2_MIGRATED_KEY = 'bma-oss-bg-papercut-migrated-v1';

const LEGACY_DB_SLOTS = ['ass-db-slot-a', 'ass-db-slot-b', 'ass-db-slot-c'];
const LEGACY_ARRAY_KEYS = ['ass-cards-v2', 'ass-cards-v1'];
const LEGACY_LOGO_KEY = 'ass-logo-v2';
const LEGACY_ISSUER_NAME_KEY = 'ass-issuer-name-v1';
const LEGACY_ISSUER_SIG_KEY = 'ass-issuer-signature-v1';

export function computeChecksum(cards: VolunteerCard[]): string {
  const signature = cards.map((c) => `${c.id}|${c.fullName}|${c.citizenId}|${c.cardNumber}`).join(';');
  let hash = 0;
  for (let i = 0; i < signature.length; i += 1) {
    hash = ((hash << 5) - hash + signature.charCodeAt(i)) | 0;
  }
  return Math.abs(hash).toString(36);
}

const STALE_DEMO_ID_FIXES: Record<string, string> = {
  '1-1055-00888-22-1': '1-1055-00888-22-3',
  '1-1055-00999-33-2': '1-1055-00999-33-5',
  '1-1055-00777-44-3': '1-1055-00777-44-8',
  '1-1055-00666-55-4': '1-1055-00666-55-7',
};

export function normalizeCardRecord(raw: Partial<VolunteerCard> & Record<string, unknown>): VolunteerCard {
  const formattedCid = formatCitizenId(String(raw.citizenId ?? ''));
  return {
    id: String(raw.id || crypto.randomUUID()),
    cardNumber: String(raw.cardNumber ?? '').trim(),
    citizenId: STALE_DEMO_ID_FIXES[formattedCid] ?? formattedCid,
    fullName: String(raw.fullName ?? '').trim(),
    affiliation: String(raw.affiliation ?? '').trim(),
    position: String(raw.position ?? '').trim() || DEFAULT_POSITION,
    issuingOffice: String(raw.issuingOffice ?? '').trim(),
    issuerPosition: String(raw.issuerPosition ?? '').trim(),
    issuerName: String(raw.issuerName ?? '').trim(),
    issuerSignature: String(raw.issuerSignature ?? ''),
    issueDate: parseCardDateToIso(raw.issueDate ?? ''),
    expiryDate: parseCardDateToIso(raw.expiryDate ?? ''),
    photo: String(raw.photo ?? ''),
    holderSignature: String(raw.holderSignature ?? ''),
    phone: String(raw.phone ?? '').trim(),
    district: String(raw.district ?? '').trim(),
    notes: String(raw.notes ?? '').trim(),
    updatedAt: String(raw.updatedAt ?? new Date().toISOString()),
  };
}

export function normalizeIssuanceLogRecord(
  raw: Partial<IssuanceLogEntry> & Record<string, unknown>,
): IssuanceLogEntry {
  const issueDate = parseCardDateToIso(raw.issueDate ?? '');
  const expiryDate = parseCardDateToIso(raw.expiryDate ?? '');
  const cardNumber = String(raw.cardNumber ?? '').trim();
  const timestamp = String(raw.timestamp || new Date().toISOString());
  const rawBe = Number(raw.beYear);
  const beYear =
    Number.isFinite(rawBe) && rawBe >= 2400 && rawBe <= 2800
      ? rawBe
      : extractBeYearFromDateOrCard(issueDate, cardNumber, timestamp);

  const normalizedCitizen = formatCitizenId(String(raw.citizenId ?? ''));
  const cardId = String(raw.cardId || '');
  const fullName = String(raw.fullName ?? '').trim() || 'ไม่ระบุชื่อ';

  return {
    id: String(raw.id || crypto.randomUUID()),
    timestamp,
    beYear,
    action: (raw.action as IssuanceActionType) || 'registered',
    documentType: (raw.documentType as IssuanceDocumentType) || 'registry',
    deliveryChannel:
      (raw.deliveryChannel as IssuanceLogEntry['deliveryChannel']) || 'database',
    cardId,
    personKey:
      String(raw.personKey || '') ||
      getPersonDedupKey({
        id: cardId || String(raw.id || 'unknown'),
        citizenId: normalizedCitizen,
        cardNumber,
        fullName,
      }),
    cardNumber,
    citizenId: normalizedCitizen,
    fullName,
    affiliation: String(raw.affiliation ?? '').trim() || 'ไม่ระบุสังกัด',
    district: String(raw.district ?? '').trim(),
    issueDate,
    expiryDate,
    operatorUsername: String(raw.operatorUsername || 'system'),
    note: raw.note ? String(raw.note) : undefined,
  };
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(IDB_NAME, IDB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_CARDS)) {
        db.createObjectStore(STORE_CARDS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_ISSUANCE_LOGS)) {
        db.createObjectStore(STORE_ISSUANCE_LOGS, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB'));
  });
}

function readLegacyCardsFromLocalStorage(): { cards: VolunteerCard[]; slotsFound: number } {
  let slotsFound = 0;
  let recoveredCards: VolunteerCard[] = [];

  for (const slot of LEGACY_DB_SLOTS) {
    try {
      const raw = localStorage.getItem(slot);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.data)) {
        slotsFound += 1;
        if (recoveredCards.length === 0 && parsed.data.length > 0) {
          recoveredCards = parsed.data
            .filter((item: unknown) => item && typeof item === 'object' && 'fullName' in item)
            .map((item: Record<string, unknown>) => normalizeCardRecord(item));
        }
      }
    } catch {
      // ignore corrupted slot
    }
  }

  if (recoveredCards.length === 0) {
    for (const key of LEGACY_ARRAY_KEYS) {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          recoveredCards = parsed
            .filter((item: unknown) => item && typeof item === 'object' && 'fullName' in item)
            .map((item: Record<string, unknown>) => normalizeCardRecord(item));
          break;
        }
      } catch {
        // ignore
      }
    }
  }

  return { cards: recoveredCards, slotsFound };
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      const mergedTemplate = {
        ...DEFAULT_TEMPLATE_CONFIG,
        ...(parsed.template || {}),
      };
      const syncedOffice =
        mergedTemplate.frontSubDepartment ||
        parsed.issuingOffice ||
        DEFAULT_SETTINGS.issuingOffice;
      let resolvedBackdrop = parsed.backdropStyle || DEFAULT_SETTINGS.backdropStyle;
      if (!localStorage.getItem(BG_V2_MIGRATED_KEY)) {
        if (!parsed.backdropStyle || parsed.backdropStyle === 'bangkok-hybrid') {
          resolvedBackdrop = DEFAULT_SETTINGS.backdropStyle;
        }
        localStorage.setItem(BG_V2_MIGRATED_KEY, '1');
      }
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        logoSrc: !parsed.logoSrc || parsed.logoSrc === '/LOGO.png' ? DEFAULT_LOGO_SRC : parsed.logoSrc,
        issuingOffice: syncedOffice,
        backdropStyle: resolvedBackdrop,
        backdropIntensity: parsed.backdropIntensity || DEFAULT_SETTINGS.backdropIntensity,
        calibration: {
          ...DEFAULT_SETTINGS.calibration,
          ...(parsed.calibration || {}),
        },
        template: {
          ...mergedTemplate,
          frontSubDepartment: syncedOffice,
        },
      };
    }

    const legacyLogo = localStorage.getItem(LEGACY_LOGO_KEY);
    const legacyIssuerName = localStorage.getItem(LEGACY_ISSUER_NAME_KEY);
    const legacyIssuerSig = localStorage.getItem(LEGACY_ISSUER_SIG_KEY);

    return {
      ...DEFAULT_SETTINGS,
      logoSrc:
        legacyLogo && !legacyLogo.includes('raw.githubusercontent.com')
          ? legacyLogo
          : DEFAULT_LOGO_SRC,
      issuerName: legacyIssuerName || '',
      issuerSignature: legacyIssuerSig || '',
      backdropStyle: DEFAULT_SETTINGS.backdropStyle,
      backdropIntensity: DEFAULT_SETTINGS.backdropIntensity,
      template: DEFAULT_TEMPLATE_CONFIG,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): boolean {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

export function loadSavedTemplateProfiles(): SavedTemplateProfile[] {
  try {
    const raw = localStorage.getItem(SAVED_PROFILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is SavedTemplateProfile => Boolean(item && typeof item === 'object' && item.id && item.name))
      .map((item) => ({
        ...item,
        template: {
          ...DEFAULT_TEMPLATE_CONFIG,
          ...(item.template || {}),
        },
        designBundle: item.designBundle
          ? {
              ...item.designBundle,
              logoSrc:
                !item.designBundle.logoSrc || item.designBundle.logoSrc === '/LOGO.png'
                  ? DEFAULT_LOGO_SRC
                  : item.designBundle.logoSrc,
              calibration: {
                ...DEFAULT_SETTINGS.calibration,
                ...(item.designBundle.calibration || {}),
              },
            }
          : undefined,
      }));
  } catch {
    return [];
  }
}

export function saveSavedTemplateProfiles(profiles: SavedTemplateProfile[]): boolean {
  try {
    localStorage.setItem(SAVED_PROFILES_KEY, JSON.stringify(profiles));
    return true;
  } catch {
    return false;
  }
}

export function loadActiveProfileId(): string | null {
  try {
    const val = localStorage.getItem(ACTIVE_PROFILE_ID_KEY);
    return val ? val : null;
  } catch {
    return null;
  }
}

export function saveActiveProfileId(id: string | null): void {
  try {
    if (id) {
      localStorage.setItem(ACTIVE_PROFILE_ID_KEY, id);
    } else {
      localStorage.removeItem(ACTIVE_PROFILE_ID_KEY);
    }
  } catch {
    // ignore storage failure
  }
}

export function loadWorkingDraft(): VolunteerCard | null {
  try {
    const raw = localStorage.getItem(WORKING_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return normalizeCardRecord(parsed as Partial<VolunteerCard> & Record<string, unknown>);
  } catch {
    return null;
  }
}

export function saveWorkingDraft(card: VolunteerCard | null): void {
  try {
    if (card) {
      localStorage.setItem(WORKING_DRAFT_KEY, JSON.stringify(card));
    } else {
      localStorage.removeItem(WORKING_DRAFT_KEY);
    }
  } catch {
    // ignore storage failure (e.g., quota)
  }
}

export function loadDraftVault(): SavedFormDraft[] {
  try {
    const raw = localStorage.getItem(DRAFT_VAULT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is SavedFormDraft => Boolean(item && typeof item === 'object' && item.id && item.card))
      .map((item) => ({
        id: String(item.id),
        title: String(item.title || item.card.fullName || 'แบบร่างไม่มีชื่อ'),
        savedAt: String(item.savedAt || new Date().toISOString()),
        card: normalizeCardRecord(item.card as Partial<VolunteerCard> & Record<string, unknown>),
      }));
  } catch {
    return [];
  }
}

export function saveDraftVault(drafts: SavedFormDraft[]): boolean {
  try {
    localStorage.setItem(DRAFT_VAULT_KEY, JSON.stringify(drafts));
    return true;
  } catch {
    return false;
  }
}

export function loadRememberedDefaults(): RememberedDefaults {
  try {
    const raw = localStorage.getItem(REMEMBERED_DEFAULTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return {
      affiliation: typeof parsed.affiliation === 'string' ? parsed.affiliation : undefined,
      position: typeof parsed.position === 'string' ? parsed.position : undefined,
      district: typeof parsed.district === 'string' ? parsed.district : undefined,
      issuingOffice: typeof parsed.issuingOffice === 'string' ? parsed.issuingOffice : undefined,
      issuerName: typeof parsed.issuerName === 'string' ? parsed.issuerName : undefined,
      issuerPosition: typeof parsed.issuerPosition === 'string' ? parsed.issuerPosition : undefined,
    };
  } catch {
    return {};
  }
}

export function saveRememberedDefaults(defaults: RememberedDefaults): boolean {
  try {
    localStorage.setItem(REMEMBERED_DEFAULTS_KEY, JSON.stringify(defaults));
    return true;
  } catch {
    return false;
  }
}

let inflightLoad: Promise<{
  cards: VolunteerCard[];
  engine: 'IndexedDB + LocalMirror' | 'localStorage';
  migratedFromLegacy: boolean;
}> | null = null;

async function performLoadAllCards(): Promise<{
  cards: VolunteerCard[];
  engine: 'IndexedDB + LocalMirror' | 'localStorage';
  migratedFromLegacy: boolean;
}> {
  try {
    const db = await openDatabase();
    const cards = await new Promise<VolunteerCard[]>((resolve, reject) => {
      const tx = db.transaction(STORE_CARDS, 'readonly');
      const store = tx.objectStore(STORE_CARDS);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result || []).map(normalizeCardRecord));
      req.onerror = () => reject(req.error);
    });
    db.close();

    if (cards.length > 0) {
      localStorage.setItem(INITIALIZED_KEY, '1');
      return { cards, engine: 'IndexedDB + LocalMirror', migratedFromLegacy: false };
    }

    const legacy = readLegacyCardsFromLocalStorage();
    if (legacy.cards.length > 0) {
      await saveAllCards(legacy.cards);
      localStorage.setItem(INITIALIZED_KEY, '1');
      return { cards: legacy.cards, engine: 'IndexedDB + LocalMirror', migratedFromLegacy: true };
    }

    const initialized = localStorage.getItem(INITIALIZED_KEY);
    if (!initialized) {
      const demo = createDemoCards();
      await saveAllCards(demo);
      localStorage.setItem(INITIALIZED_KEY, '1');
      return { cards: demo, engine: 'IndexedDB + LocalMirror', migratedFromLegacy: false };
    }

    return { cards: [], engine: 'IndexedDB + LocalMirror', migratedFromLegacy: false };
  } catch {
    try {
      const mirrorRaw = localStorage.getItem(LOCAL_MIRROR_KEY);
      if (mirrorRaw) {
        const parsed = JSON.parse(mirrorRaw);
        if (Array.isArray(parsed.data)) {
          return {
            cards: parsed.data.map(normalizeCardRecord),
            engine: 'localStorage',
            migratedFromLegacy: false,
          };
        }
      }
      const legacy = readLegacyCardsFromLocalStorage();
      if (legacy.cards.length > 0) {
        return { cards: legacy.cards, engine: 'localStorage', migratedFromLegacy: true };
      }
      if (!localStorage.getItem(INITIALIZED_KEY)) {
        const demo = createDemoCards();
        localStorage.setItem(INITIALIZED_KEY, '1');
        return { cards: demo, engine: 'localStorage', migratedFromLegacy: false };
      }
    } catch {
      // ignore
    }
    return { cards: [], engine: 'localStorage', migratedFromLegacy: false };
  }
}

export async function loadAllCards(): Promise<{
  cards: VolunteerCard[];
  engine: 'IndexedDB + LocalMirror' | 'localStorage';
  migratedFromLegacy: boolean;
}> {
  if (!inflightLoad) {
    inflightLoad = performLoadAllCards().finally(() => {
      inflightLoad = null;
    });
  }
  return inflightLoad;
}

export async function saveAllCards(cards: VolunteerCard[]): Promise<{ ok: boolean; lastSavedAt: string }> {
  const now = new Date().toISOString();
  localStorage.setItem(INITIALIZED_KEY, '1');

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_CARDS, STORE_META], 'readwrite');
      const cardStore = tx.objectStore(STORE_CARDS);
      const metaStore = tx.objectStore(STORE_META);

      cardStore.clear();
      for (const card of cards) {
        cardStore.put(card);
      }
      metaStore.put({
        key: 'snapshot',
        updatedAt: now,
        checksum: computeChecksum(cards),
        count: cards.length,
      });

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // IndexedDB unavailable
  }

  try {
    const payload = JSON.stringify({
      version: 5,
      updatedAt: now,
      checksum: computeChecksum(cards),
      count: cards.length,
      data: cards,
    });
    localStorage.setItem(LOCAL_MIRROR_KEY, payload);
    return { ok: true, lastSavedAt: now };
  } catch {
    try {
      const lightCards = cards.map((c) => ({ ...c, photo: '' }));
      localStorage.setItem(
        LOCAL_MIRROR_KEY,
        JSON.stringify({
          version: 5,
          updatedAt: now,
          checksum: computeChecksum(cards),
          count: cards.length,
          photosOmittedFromMirror: true,
          data: lightCards,
        }),
      );
    } catch {
      // ignore
    }
    return { ok: true, lastSavedAt: now };
  }
}

export function loadLastBackupAt(): string | null {
  try {
    return localStorage.getItem(LAST_BACKUP_AT_KEY) || null;
  } catch {
    return null;
  }
}

export function saveLastBackupAt(isoTimestamp?: string): string {
  const now = isoTimestamp || new Date().toISOString();
  try {
    localStorage.setItem(LAST_BACKUP_AT_KEY, now);
  } catch {
    // ignore storage failure
  }
  return now;
}

export async function loadAllIssuanceLogs(
  seedFromCards: VolunteerCard[] = [],
): Promise<IssuanceLogEntry[]> {
  let loaded: IssuanceLogEntry[] = [];

  try {
    const db = await openDatabase();
    loaded = await new Promise<IssuanceLogEntry[]>((resolve, reject) => {
      const tx = db.transaction(STORE_ISSUANCE_LOGS, 'readonly');
      const store = tx.objectStore(STORE_ISSUANCE_LOGS);
      const req = store.getAll();
      req.onsuccess = () =>
        resolve(
          (req.result || []).map((item: Record<string, unknown>) =>
            normalizeIssuanceLogRecord(item),
          ),
        );
      req.onerror = () => reject(req.error);
    });
    db.close();
  } catch {
    try {
      const mirrorRaw = localStorage.getItem(ISSUANCE_MIRROR_KEY);
      if (mirrorRaw) {
        const parsed = JSON.parse(mirrorRaw);
        const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.data) ? parsed.data : [];
        loaded = arr.map((item: Record<string, unknown>) => normalizeIssuanceLogRecord(item));
      }
    } catch {
      loaded = [];
    }
  }

  if (loaded.length === 0 && seedFromCards.length > 0 && !localStorage.getItem(HISTORY_SEEDED_KEY)) {
    const seeded = seedFromCards.map((card) =>
      createIssuanceLogEntry({
        card,
        action: 'registered',
        documentType: 'registry',
        deliveryChannel: 'database',
        operatorUsername: 'system',
        note: 'บันทึกตั้งต้นจากฐานข้อมูลบัตรเดิม',
        timestamp: card.updatedAt || new Date().toISOString(),
      }),
    );
    localStorage.setItem(HISTORY_SEEDED_KEY, '1');
    await saveAllIssuanceLogs(seeded);
    return seeded.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }

  if (loaded.length > 0) {
    localStorage.setItem(HISTORY_SEEDED_KEY, '1');
  }

  return loaded.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

export async function saveAllIssuanceLogs(logs: IssuanceLogEntry[]): Promise<boolean> {
  const now = new Date().toISOString();
  localStorage.setItem(HISTORY_SEEDED_KEY, '1');

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_ISSUANCE_LOGS, STORE_META], 'readwrite');
      const store = tx.objectStore(STORE_ISSUANCE_LOGS);
      const metaStore = tx.objectStore(STORE_META);
      store.clear();
      for (const entry of logs) {
        store.put(entry);
      }
      metaStore.put({
        key: 'issuance_snapshot',
        updatedAt: now,
        count: logs.length,
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // IndexedDB unavailable
  }

  try {
    localStorage.setItem(
      ISSUANCE_MIRROR_KEY,
      JSON.stringify({
        version: 1,
        updatedAt: now,
        count: logs.length,
        data: logs.slice(0, 1500),
      }),
    );
    return true;
  } catch {
    return false;
  }
}

export function getStorageStats(
  cards: VolunteerCard[],
  engine: 'IndexedDB + LocalMirror' | 'localStorage',
  lastSavedAt: string | null,
  lastAutoBackupAt: string | null,
): StorageStats {
  const estimatedBytes = new Blob([JSON.stringify(cards)]).size;
  let legacySlotsFound = 0;
  for (const slot of LEGACY_DB_SLOTS) {
    if (localStorage.getItem(slot)) legacySlotsFound += 1;
  }
  return {
    engine,
    cardCount: cards.length,
    estimatedBytes,
    legacySlotsFound,
    lastSavedAt,
    lastAutoBackupAt,
  };
}
