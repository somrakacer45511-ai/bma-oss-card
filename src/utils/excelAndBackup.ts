import { DEFAULT_POSITION } from '../data/seedCards';
import type { AppSettings, ImportRowPreview, VolunteerCard } from '../types/card';
import { normalizeCardRecord } from './storage';
import {
  addYearsMinusOneDay,
  extractDigits,
  formatCitizenId,
  getCardStatus,
  getTodayIso,
  parseCardDateToIso,
  toArabicDigits,
  validateThaiCitizenId,
} from './thaiFormat';

function normalizeHeaderKey(key: string): string {
  return key.toLowerCase().replace(/[\s_-]/g, '');
}

function getFieldValue(row: Record<string, unknown>, candidates: string[]): unknown {
  const normalizedCandidates = candidates.map(normalizeHeaderKey);
  const foundKey = Object.keys(row).find((k) => normalizedCandidates.includes(normalizeHeaderKey(k)));
  return foundKey ? row[foundKey] : '';
}

function getFieldText(row: Record<string, unknown>, candidates: string[]): string {
  return String(getFieldValue(row, candidates) ?? '').trim();
}

export function mapSpreadsheetRowToCard(
  row: Record<string, unknown>,
  _settings?: AppSettings,
): VolunteerCard | null {
  const fullNameRaw = getFieldText(row, ['ชื่อ-สกุล', 'ชื่อ - สกุล', 'ชื่อสกุล', 'ชื่อ', 'fullname', 'name']);
  const firstName = getFieldText(row, ['ชื่อจริง', 'firstname', 'first name']);
  const lastName = getFieldText(row, ['นามสกุล', 'lastname', 'last name']);
  const fullName = fullNameRaw || `${firstName} ${lastName}`.trim();

  if (!fullName) return null;

  const issueDate = parseCardDateToIso(
    getFieldValue(row, ['วันที่ออกบัตร', 'วันออกบัตร', 'issuedate', 'issue date']),
  );
  let expiryDate = parseCardDateToIso(
    getFieldValue(row, [
      'วันหมดอายุ',
      'วันที่หมดอายุ',
      'บัตรหมดอายุ',
      'วันที่บัตรหมดอายุ',
      'expirydate',
      'expiry date',
    ]),
  );
  if (issueDate && !expiryDate) {
    expiryDate = addYearsMinusOneDay(issueDate, 3);
  }

  return {
    id: crypto.randomUUID(),
    cardNumber: getFieldText(row, ['เลขที่บัตร', 'เลขที่', 'cardnumber', 'card number']),
    citizenId: formatCitizenId(
      getFieldText(row, [
        'เลขประจำตัวประชาชน',
        'เลขประชาชน',
        'บัตรประชาชน',
        'citizenid',
        'citizen id',
      ]),
    ),
    fullName,
    affiliation: getFieldText(row, ['สังกัด', 'หน่วยงาน', 'affiliation']),
    position: getFieldText(row, ['ตำแหน่ง', 'position']) || DEFAULT_POSITION,
    issuingOffice: getFieldText(row, ['หน่วยงานผู้ออกบัตร', 'ผู้ออกบัตร', 'issuingoffice', 'issuing office']),
    issuerPosition: getFieldText(row, ['ตำแหน่งผู้ออกบัตร', 'issuerposition', 'issuer position']),
    issuerName: getFieldText(row, ['ชื่อผู้ออกบัตร', 'ชื่อผู้ลงนาม', 'issuername', 'issuer name']),
    issuerSignature: '',
    issueDate,
    expiryDate,
    photo: '',
    holderSignature: '',
    phone: getFieldText(row, ['เบอร์โทร', 'โทรศัพท์', 'phone', 'tel']),
    district: getFieldText(row, ['เขต', 'เขตพื้นที่', 'district']),
    notes: getFieldText(row, ['หมายเหตุ', 'notes', 'note']),
    updatedAt: new Date().toISOString(),
  };
}

export function getMergeKey(card: Pick<VolunteerCard, 'citizenId' | 'cardNumber' | 'fullName'>): string {
  const cid = extractDigits(card.citizenId);
  if (cid.length === 13) return `cid:${cid}`;
  if (card.cardNumber.trim()) return `num:${toArabicDigits(card.cardNumber.trim()).toLowerCase()}`;
  return `name:${card.fullName.trim().toLowerCase()}`;
}

function buildImportPreviews(
  parsedCards: VolunteerCard[],
  existingCards: VolunteerCard[],
): ImportRowPreview[] {
  const existingMap = new Map<string, VolunteerCard>();
  const existingCardNumbers = new Map<string, VolunteerCard>();

  for (const c of existingCards) {
    existingMap.set(getMergeKey(c), c);
    const normNum = toArabicDigits(c.cardNumber.trim()).toLowerCase();
    if (normNum) existingCardNumbers.set(normNum, c);
  }

  const seenInFile = new Set<string>();
  const seenCardNumbersInFile = new Set<string>();

  return parsedCards.map((card, index) => {
    const key = getMergeKey(card);
    const isDuplicateInFile = seenInFile.has(key);
    seenInFile.add(key);

    const normNum = toArabicDigits(card.cardNumber.trim()).toLowerCase();
    const duplicateCardNumberInFile = Boolean(normNum && seenCardNumbersInFile.has(normNum));
    if (normNum) seenCardNumbersInFile.add(normNum);

    const existingMatch = existingMap.get(key);
    const cardNumConflict =
      normNum && !existingMatch ? existingCardNumbers.get(normNum) : undefined;
    const warnings: string[] = [];

    if (!card.cardNumber) warnings.push('ไม่มีเลขที่บัตร');
    if (!card.citizenId) {
      warnings.push('ไม่มีเลขประชาชน');
    } else {
      const check = validateThaiCitizenId(card.citizenId);
      if (!check.isComplete) {
        warnings.push('เลขประชาชนไม่ครบ 13 หลัก');
      } else if (!check.isValid) {
        warnings.push('เลขประชาชนไม่ผ่าน Checksum');
      }
    }
    if (!card.issueDate) warnings.push('ไม่มีวันที่ออกบัตร');
    if (!card.expiryDate) warnings.push('ไม่มีวันหมดอายุ');
    if (isDuplicateInFile) warnings.push('ข้อมูลบุคคลซ้ำภายในไฟล์');
    if (duplicateCardNumberInFile && !isDuplicateInFile) warnings.push('เลขที่บัตรซ้ำกันภายในไฟล์');
    if (cardNumConflict) warnings.push(`เลขที่บัตรซ้ำกับ ${cardNumConflict.fullName}`);
    if (existingMatch) warnings.push(`ตรงกับข้อมูลเดิม (${existingMatch.fullName}) — จะอัปเดตทับ`);

    return {
      rowIndex: index + 1,
      card,
      isDuplicateInFile,
      duplicateCardNumberInFile,
      existingMatchId: existingMatch?.id,
      warnings,
      selected: !isDuplicateInFile,
    };
  });
}

export async function parseImportSpreadsheet(
  file: File,
  existingCards: VolunteerCard[],
  settings?: AppSettings,
): Promise<ImportRowPreview[]> {
  const XLSX = await import('xlsx');
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
    raw: true,
  });

  const parsedCards = rows
    .map((row) => mapSpreadsheetRowToCard(row, settings))
    .filter((c): c is VolunteerCard => Boolean(c && c.fullName.trim()));

  return buildImportPreviews(parsedCards, existingCards);
}

export async function parseImportJson(
  file: File,
  existingCards: VolunteerCard[],
): Promise<ImportRowPreview[]> {
  const text = await file.text();
  const parsed = JSON.parse(text);
  const rawList: unknown[] = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { data?: unknown[] }).data)
      ? (parsed as { data: unknown[] }).data
      : [];

  const parsedCards = rawList
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => normalizeCardRecord(item))
    .filter((c) => Boolean(c.fullName.trim()));

  return buildImportPreviews(parsedCards, existingCards);
}

export function mergeImportedCards(
  existingCards: VolunteerCard[],
  importedCards: VolunteerCard[],
): VolunteerCard[] {
  const incomingMap = new Map<string, VolunteerCard>();
  for (const card of importedCards) {
    incomingMap.set(getMergeKey(card), card);
  }

  const updatedExisting = existingCards.map((existing) => {
    const key = getMergeKey(existing);
    const match = incomingMap.get(key);
    if (!match) return existing;
    incomingMap.delete(key);
    return {
      ...match,
      id: existing.id,
      photo: existing.photo || match.photo,
      holderSignature: existing.holderSignature || match.holderSignature,
      issuerSignature: existing.issuerSignature || match.issuerSignature,
    };
  });

  return [...Array.from(incomingMap.values()), ...updatedExisting];
}

export async function downloadExcelTemplate(): Promise<void> {
  const XLSX = await import('xlsx');
  const headers = [
    'เลขที่บัตร',
    'เลขประจำตัวประชาชน',
    'ชื่อ-สกุล',
    'สังกัด',
    'เขตพื้นที่',
    'เบอร์โทร',
    'วันที่ออกบัตร',
    'วันหมดอายุ',
  ];
  const todayIso = getTodayIso();
  const expIso = addYearsMinusOneDay(todayIso, 3);

  const sampleRows = [
    ['0001/2569', '1-1055-00123-45-6', 'นางสาวสมใจ รักสุขภาพ', 'รพ.สต. บ้านทุ่งมหาเมฆ', 'สาทร', '081-000-0001', todayIso, expIso],
    ['0002/2569', '1-1055-00888-22-1', 'นายประเสริฐ ใจอาสา', 'ศูนย์บริการสาธารณสุข 12', 'บางกะปิ', '081-000-0002', todayIso, expIso],
    ['0003/2569', '1-1055-00999-33-2', 'นางมาลี ดูแลชุมชน', 'สำนักงานเขตคลองเตย', 'คลองเตย', '081-000-0003', todayIso, expIso],
    ['', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', ''],
  ];

  const dataSheet = XLSX.utils.aoa_to_sheet([headers, ...sampleRows]);
  dataSheet['!cols'] = [
    { wch: 15 },
    { wch: 22 },
    { wch: 28 },
    { wch: 30 },
    { wch: 16 },
    { wch: 15 },
    { wch: 15 },
    { wch: 15 },
  ];

  const guideRows = [
    ['=== คำแนะนำการกรอกข้อมูลบัตร อสส. ==='],
    [''],
    ['คอลัมน์', 'คำอธิบาย', 'ตัวอย่าง'],
    ['เลขที่บัตร', 'เลขที่บัตร 4 หลัก/ปี พ.ศ.', '0001/2569'],
    ['เลขประจำตัวประชาชน', 'เลข 13 หลัก (มีหรือไม่มีขีดก็ได้)', '1-1055-00123-45-6'],
    ['ชื่อ-สกุล', 'คำนำหน้า + ชื่อ + นามสกุล (จำเป็น)', 'นางสาวสมใจ รักสุขภาพ'],
    ['สังกัด', 'หน่วยงาน/ศูนย์บริการสาธารณสุข/ชุมชน', 'รพ.สต. บ้านทุ่งมหาเมฆ'],
    ['เขตพื้นที่', 'เขตในกรุงเทพมหานคร (ไม่บังคับ)', 'คลองเตย'],
    ['เบอร์โทร', 'เบอร์ติดต่ออาสาสมัคร (ไม่บังคับ)', '081-000-0001'],
    ['วันที่ออกบัตร', 'YYYY-MM-DD หรือ 15/01/2569 หรือ 15 ม.ค. 69', '2026-01-15'],
    ['วันหมดอายุ', 'YYYY-MM-DD (หากเว้นว่าง ระบบคำนวณ +3 ปีให้อัตโนมัติ)', '2029-01-14'],
    [''],
    ['หมายเหตุ:'],
    ['- รองรับไฟล์ .xlsx, .xls และ .csv'],
    ['- ระบบตรวจจับข้อมูลซ้ำและตรวจ Checksum เลขประชาชนก่อนยืนยันนำเข้า'],
  ];

  const guideSheet = XLSX.utils.aoa_to_sheet(guideRows);
  guideSheet['!cols'] = [{ wch: 26 }, { wch: 50 }, { wch: 26 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, dataSheet, 'ข้อมูลบัตร อสส');
  XLSX.utils.book_append_sheet(wb, guideSheet, 'คำแนะนำ');
  XLSX.writeFile(wb, 'แบบฟอร์ม-บัตร-อสส.xlsx');
}

const STATUS_TH: Record<string, string> = {
  active: 'ใช้งานปกติ',
  expiring_soon: 'ใกล้หมดอายุ',
  expired: 'หมดอายุแล้ว',
  needs_photo: 'รอรูปถ่าย',
  incomplete: 'ข้อมูลไม่ครบ',
};

export async function exportCardsExcel(cards: VolunteerCard[], settings?: AppSettings): Promise<void> {
  const XLSX = await import('xlsx');
  const rows = cards.map((c) => ({
    เลขที่บัตร: c.cardNumber,
    เลขประจำตัวประชาชน: c.citizenId,
    'ชื่อ-สกุล': c.fullName,
    สังกัด: c.affiliation,
    ตำแหน่ง: c.position,
    เขตพื้นที่: c.district || '',
    เบอร์โทร: c.phone || '',
    วันที่ออกบัตร: parseCardDateToIso(c.issueDate),
    วันหมดอายุ: parseCardDateToIso(c.expiryDate),
    สถานะบัตร: STATUS_TH[getCardStatus(c)] || '',
    หน่วยงานผู้ออกบัตร: c.issuingOffice || settings?.issuingOffice || '',
    ชื่อผู้ออกบัตร: c.issuerName || settings?.issuerName || '',
    หมายเหตุ: c.notes || '',
  }));
  const sheet = XLSX.utils.json_to_sheet(rows);
  sheet['!cols'] = [
    { wch: 15 },
    { wch: 22 },
    { wch: 28 },
    { wch: 30 },
    { wch: 26 },
    { wch: 16 },
    { wch: 15 },
    { wch: 15 },
    { wch: 15 },
    { wch: 15 },
    { wch: 28 },
    { wch: 24 },
    { wch: 24 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, 'รายการบัตร');
  XLSX.writeFile(wb, `รายการบัตร-อสส-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportCardsCsv(cards: VolunteerCard[]): void {
  const headers = [
    'เลขที่บัตร',
    'เลขประจำตัวประชาชน',
    'ชื่อ-สกุล',
    'สังกัด',
    'เขตพื้นที่',
    'เบอร์โทร',
    'วันที่ออกบัตร',
    'วันหมดอายุ',
    'หมายเหตุ',
  ];
  const escapeCsv = (val: string) => {
    const str = String(val ?? '').replace(/"/g, '""');
    return /[",\n]/.test(str) ? `"${str}"` : str;
  };
  const body = cards.map((c) =>
    [
      c.cardNumber,
      c.citizenId,
      c.fullName,
      c.affiliation,
      c.district || '',
      c.phone || '',
      parseCardDateToIso(c.issueDate),
      parseCardDateToIso(c.expiryDate),
      c.notes || '',
    ]
      .map(escapeCsv)
      .join(','),
  );
  const csv = '\uFEFF' + [headers.join(','), ...body].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `รายการบัตร-อสส-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function exportBackupJson(cards: VolunteerCard[]): void {
  const payload = {
    type: 'ass-card-backup',
    version: 5,
    exportedAt: new Date().toISOString(),
    count: cards.length,
    data: cards,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `ass-card-backup-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

export function exportDesignProfileJson(profile: import('../types/card').SavedTemplateProfile): void {
  const payload: import('../types/card').DesignExportPackage = {
    type: 'bma-oss-design-profile',
    version: 1,
    exportedAt: new Date().toISOString(),
    profile,
  };
  const safeName = profile.name.replace(/[\\/:*?"<>|]+/g, '-').trim() || 'template';
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `แม่แบบบัตร-${safeName}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

export async function parseDesignProfileJson(
  file: File,
): Promise<import('../types/card').SavedTemplateProfile | null> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Record<string, unknown>;
  const candidate =
    parsed?.type === 'bma-oss-design-profile' && parsed.profile && typeof parsed.profile === 'object'
      ? (parsed.profile as Record<string, unknown>)
      : parsed;

  if (!candidate || typeof candidate.name !== 'string' || !candidate.template || typeof candidate.template !== 'object') {
    return null;
  }

  return {
    id: crypto.randomUUID(),
    name: candidate.name,
    createdAt: String(candidate.createdAt || new Date().toISOString()),
    updatedAt: new Date().toISOString(),
    includesFullSetup: Boolean(candidate.designBundle),
    template: candidate.template as import('../types/card').CardTemplateConfig,
    designBundle: candidate.designBundle as import('../types/card').FullDesignBundle | undefined,
  };
}

export function exportFullSystemJson(
  bundle: Omit<import('../types/card').SystemBundleBackup, 'type' | 'version' | 'exportedAt'>,
): void {
  const payload: import('../types/card').SystemBundleBackup = {
    type: 'bma-oss-full-system',
    version: 6,
    exportedAt: new Date().toISOString(),
    ...bundle,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `bma-oss-full-backup-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

export async function parseFullSystemJson(
  file: File,
): Promise<import('../types/card').SystemBundleBackup | null> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Record<string, unknown>;
  if (parsed?.type === 'bma-oss-full-system' && Array.isArray(parsed.cards)) {
    return {
      ...(parsed as unknown as import('../types/card').SystemBundleBackup),
      cards: (parsed.cards as Record<string, unknown>[]).map((c) => normalizeCardRecord(c)),
    };
  }
  return null;
}
