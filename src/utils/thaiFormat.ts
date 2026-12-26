import type {
  AppSettings,
  CardStatus,
  CardTemplateConfig,
  ImportRowPreview,
  IssuanceActionType,
  IssuanceDocumentType,
  IssuanceLogEntry,
  NumeralStyle,
  TextAuditIssue,
  VolunteerCard,
  YearlyIssuanceSummary,
} from '../types/card';

function parseExcelSerialDate(serial: number): { y: number; m: number; d: number } | null {
  if (!Number.isFinite(serial) || serial <= 0) return null;
  const wholeDays = Math.floor(serial);
  const adjusted = wholeDays >= 60 ? wholeDays - 1 : wholeDays;
  const ms = Date.UTC(1899, 11, 31) + adjusted * 86400000;
  const dt = new Date(ms);
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
}

const THAI_DIGITS = '๐๑๒๓๔๕๖๗๘๙';

const THAI_MONTHS_SHORT_DOT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

const THAI_MONTHS_SHORT_PLAIN = [
  'ม.ค',
  'ก.พ',
  'มี.ค',
  'เม.ย',
  'พ.ค',
  'มิ.ย',
  'ก.ค',
  'ส.ค',
  'ก.ย',
  'ต.ค',
  'พ.ย',
  'ธ.ค',
];

const THAI_MONTHS_FULL = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

const THAI_MONTH_MAP: Record<string, number> = {
  มค: 1,
  มกราคม: 1,
  กพ: 2,
  กุมภาพันธ์: 2,
  มีค: 3,
  มีนาคม: 3,
  เมย: 4,
  เมษายน: 4,
  พค: 5,
  พฤษภาคม: 5,
  มิย: 6,
  มิถุนายน: 6,
  กค: 7,
  กรกฎาคม: 7,
  สค: 8,
  สิงหาคม: 8,
  กย: 9,
  กันยายน: 9,
  ตค: 10,
  ตุลาคม: 10,
  พย: 11,
  พฤศจิกายน: 11,
  ธค: 12,
  ธันวาคม: 12,
};

export function toThaiDigits(input: string | number): string {
  return String(input ?? '').replace(/[0-9]/g, (d) => THAI_DIGITS[Number(d)] ?? d);
}

export function toArabicDigits(input: string | number): string {
  return String(input ?? '').replace(/[๐-๙]/g, (d) => {
    const idx = THAI_DIGITS.indexOf(d);
    return idx >= 0 ? String(idx) : d;
  });
}

export function formatDigitsByStyle(input: string | number, style: NumeralStyle = 'thai'): string {
  return style === 'arabic' ? toArabicDigits(input) : toThaiDigits(input);
}

export function extractDigits(input: string): string {
  return toArabicDigits(input).replace(/\D/g, '');
}

export function formatCitizenId(raw: string): string {
  const digits = extractDigits(raw).slice(0, 13);
  if (digits.length === 0) return '';
  if (digits.length !== 13) {
    const parts: string[] = [];
    if (digits.length > 0) parts.push(digits.slice(0, 1));
    if (digits.length > 1) parts.push(digits.slice(1, 5));
    if (digits.length > 5) parts.push(digits.slice(5, 10));
    if (digits.length > 10) parts.push(digits.slice(10, 12));
    if (digits.length > 12) parts.push(digits.slice(12, 13));
    return parts.join('-');
  }
  return `${digits.slice(0, 1)}-${digits.slice(1, 5)}-${digits.slice(5, 10)}-${digits.slice(10, 12)}-${digits.slice(12)}`;
}

export function validateThaiCitizenId(raw: string): {
  digits: string;
  isComplete: boolean;
  isValid: boolean;
} {
  const digits = extractDigits(raw);
  if (digits.length !== 13) {
    return { digits, isComplete: false, isValid: false };
  }
  let sum = 0;
  for (let i = 0; i < 12; i += 1) {
    sum += Number(digits[i]) * (13 - i);
  }
  const checkDigit = (11 - (sum % 11)) % 10;
  return {
    digits,
    isComplete: true,
    isValid: checkDigit === Number(digits[12]),
  };
}

export function formatCardNumberDisplay(
  cardNumber: string,
  style: NumeralStyle = 'thai',
): string {
  const formatted = formatDigitsByStyle(cardNumber || '', style);
  const parts = formatted.split(/\s*\/\s*/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]} / ${parts.slice(1).join(' / ')}`;
  }
  return parts[0] || '';
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function normalizeYear(rawYear: number | string): number {
  const y = Number(rawYear);
  if (!Number.isFinite(y)) return NaN;
  if (y >= 2400) return y - 543;
  if (y < 100) return y >= 60 ? y + 1957 : y + 2000;
  return y;
}

function toIsoDate(yearRaw: number | string, monthRaw: number | string, dayRaw: number | string): string {
  const y = normalizeYear(yearRaw);
  const m = Number(monthRaw);
  const d = Number(dayRaw);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return '';
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return '';
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

export function parseCardDateToIso(value: unknown): string {
  if (!value) return '';

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return toIsoDate(value.getFullYear(), value.getMonth() + 1, value.getDate());
  }

  if (typeof value === 'number') {
    const parsed = parseExcelSerialDate(value);
    if (parsed) return toIsoDate(parsed.y, parsed.m, parsed.d);
  }

  const text = toArabicDigits(String(value).trim());
  if (!text) return '';

  let m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(text);
  if (m) return toIsoDate(m[1], m[2], m[3]);

  m = /^(\d{1,2})[/\-. ](\d{1,2})[/\-. ](\d{2,4})$/.exec(text);
  if (m) return toIsoDate(m[3], m[2], m[1]);

  m = /^(\d{1,2})\s*([ก-ฮ.]+)\s*(\d{2,4})$/.exec(text);
  if (m) {
    const monthKey = m[2].replace(/\./g, '').trim();
    const monthNum = THAI_MONTH_MAP[monthKey];
    if (monthNum) return toIsoDate(m[3], monthNum, m[1]);
  }

  if (/^\d+(\.\d+)?$/.test(text)) {
    const parsed = parseExcelSerialDate(Number(text));
    if (parsed) return toIsoDate(parsed.y, parsed.m, parsed.d);
  }

  return text;
}

export function formatShortThaiCardDate(
  value: string,
  options?: { numeralStyle?: NumeralStyle; withPeriod?: boolean },
): string {
  const style = options?.numeralStyle ?? 'thai';
  const months = options?.withPeriod === false ? THAI_MONTHS_SHORT_PLAIN : THAI_MONTHS_SHORT_DOT;
  const iso = parseCardDateToIso(value);
  if (!iso) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return formatDigitsByStyle(String(value ?? '').trim(), style);
  const beYear = Number(m[1]) + 543;
  const monthLabel = months[Number(m[2]) - 1] || formatDigitsByStyle(m[2], style);
  return `${formatDigitsByStyle(Number(m[3]), style)} ${monthLabel} ${formatDigitsByStyle(String(beYear).slice(-2), style)}`;
}

export function formatFullThaiCertDate(
  value: string,
  style: NumeralStyle = 'thai',
): string {
  const iso = parseCardDateToIso(value);
  if (!iso) return '«วัน» เดือน «เดือน» พ.ศ. «ปี»';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return formatDigitsByStyle(String(value ?? '').trim(), style);
  const beYear = Number(m[1]) + 543;
  const monthLabel = THAI_MONTHS_FULL[Number(m[2]) - 1] || '';
  return `${formatDigitsByStyle(Number(m[3]), style)} ${monthLabel} ${formatDigitsByStyle(beYear, style)}`;
}

export function formatDisplayDateBE(value: string): string {
  const iso = parseCardDateToIso(value);
  if (!iso) return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return value;
  const beYear = Number(m[1]) + 543;
  const monthLabel = THAI_MONTHS_SHORT_DOT[Number(m[2]) - 1] || m[2];
  return `${Number(m[3])} ${monthLabel} ${beYear}`;
}

export function getTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

export function addYearsMinusOneDay(isoDate: string, years = 3): string {
  const iso = parseCardDateToIso(isoDate);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return '';
  const dt = new Date(Number(m[1]) + years, Number(m[2]) - 1, Number(m[3]) - 1);
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
}

export function getDaysUntilExpiry(expiryIso: string): number | null {
  const iso = parseCardDateToIso(expiryIso);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const exp = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function getCardStatus(card: VolunteerCard): CardStatus {
  const days = getDaysUntilExpiry(card.expiryDate);
  if (days !== null && days < 0) return 'expired';
  if (days !== null && days <= 90) return 'expiring_soon';
  if (!card.fullName.trim() || !card.cardNumber.trim()) {
    return 'incomplete';
  }
  if (!card.photo) {
    return 'needs_photo';
  }
  return 'active';
}

export function normalizeCardNumberParts(cardNumber: string): { seq: number | null; yearSuffix: string } {
  const normalized = toArabicDigits(cardNumber || '').replace(/\s+/g, '');
  const parts = normalized.split('/');
  if (parts.length !== 2) return { seq: null, yearSuffix: '' };
  const seq = parseInt(parts[0], 10);
  return {
    seq: Number.isNaN(seq) ? null : seq,
    yearSuffix: `/${parts[1]}`,
  };
}

export function getNextCardNumber(cards: VolunteerCard[], referenceIso?: string): string {
  const ref = parseCardDateToIso(referenceIso || '');
  const refYear = /^(\d{4})-/.exec(ref)?.[1];
  const beYear = (refYear ? Number(refYear) : new Date().getFullYear()) + 543;
  const suffix = `/${beYear}`;
  let maxSeq = 0;

  for (const c of cards) {
    const parsed = normalizeCardNumberParts(c.cardNumber);
    if (parsed.yearSuffix === suffix && parsed.seq !== null && parsed.seq > maxSeq) {
      maxSeq = parsed.seq;
    }
  }

  return `${String(maxSeq + 1).padStart(4, '0')}${suffix}`;
}

export function buildCardVerificationQrText(
  card: VolunteerCard,
  mode: 'official' | 'full' = 'official',
): string {
  const base = [
    'BMA-VPH-OSS',
    `NO:${toArabicDigits(card.cardNumber || '-')}`,
    `NAME:${card.fullName || '-'}`,
    `AFF:${card.affiliation || '-'}`,
    `EXP:${parseCardDateToIso(card.expiryDate) || '-'}`,
  ];
  if (mode === 'full') {
    if (card.district) base.push(`DIST:${card.district}`);
    if (card.issueDate) base.push(`ISS:${parseCardDateToIso(card.issueDate)}`);
    if (card.issuerName) base.push(`AUTH:${card.issuerName}`);
  }
  return base.join('|');
}

let measureCanvasCtx: CanvasRenderingContext2D | null = null;

function getMeasureCtx(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!measureCanvasCtx) {
    const canvas = document.createElement('canvas');
    measureCanvasCtx = canvas.getContext('2d');
  }
  return measureCanvasCtx;
}

export function measureFitFontPx(
  text: string,
  maxWidthPx: number,
  startPx: number,
  minPx: number,
  fontFamily: 'THSarabunIT9' | 'Sarabun' | string = 'THSarabunIT9',
  weight: '400' | '700' | string = '400',
): number {
  const clean = String(text ?? '');
  if (!clean.trim() || maxWidthPx <= 0) return startPx;
  const ctx = getMeasureCtx();
  if (!ctx) {
    const approxCharWidth = startPx * (fontFamily === 'Sarabun' ? 0.46 : 0.36);
    const estWidth = clean.length * approxCharWidth;
    if (estWidth <= maxWidthPx) return startPx;
    return Math.max(minPx, Number(((startPx * maxWidthPx) / estWidth).toFixed(2)));
  }

  let size = startPx;
  const familyStr = `'${fontFamily}', 'Sarabun', 'IBM Plex Sans Thai', sans-serif`;
  // 2.5% safety margin absorbs subpixel rasterization differences between Canvas and DOM
  const safeWidth = maxWidthPx * 0.975;

  while (size > minPx) {
    ctx.font = `${weight} ${size}px ${familyStr}`;
    if (ctx.measureText(clean).width <= safeWidth) {
      return Number(size.toFixed(2));
    }
    size -= 0.25;
  }
  return minPx;
}

interface TypoRule {
  pattern: RegExp;
  replacement: string;
  label: string;
}

const THAI_TYPO_RULES: TypoRule[] = [
  { pattern: /[\u200B-\u200D\uFEFF]/g, replacement: '', label: 'อักขระซ่อนเร้นที่มองไม่เห็น' },
  { pattern: /\u0E4D\s*\u0E32/g, replacement: 'ำ', label: 'สระอำแยกตัว (\u0E4D+\u0E32)' },
  { pattern: /\u0E32\u0E4D/g, replacement: 'ำ', label: 'สระอำสลับลำดับ' },
  { pattern: /[ \t]+([\u0E31\u0E33-\u0E3A\u0E47-\u0E4E])/g, replacement: '$1', label: 'ช่องว่างคั่นหน้าสระ/วรรณยุกต์ลอย' },
  { pattern: /อนุญาติ/g, replacement: 'อนุญาต', label: 'อนุญาติ → อนุญาต' },
  { pattern: /กฏหมาย/g, replacement: 'กฎหมาย', label: 'กฏหมาย → กฎหมาย (ฎ ชฎา)' },
  { pattern: /ปฎิบัติ/g, replacement: 'ปฏิบัติ', label: 'ปฎิบัติ → ปฏิบัติ (ฏ ปฏัก)' },
  { pattern: /สังกัต/g, replacement: 'สังกัด', label: 'สังกัต → สังกัด' },
  { pattern: /สาธารณะสุข/g, replacement: 'สาธารณสุข', label: 'สาธารณะสุข → สาธารณสุข' },
  { pattern: /พิษสุนัขบา(?![้])/g, replacement: 'พิษสุนัขบ้า', label: 'พิษสุนัขบา → พิษสุนัขบ้า (วรรณยุกต์ ้)' },
  { pattern: /พิษสุนักข์|พิษสุนัค|พิดสุนัขบ้า/g, replacement: 'พิษสุนัขบ้า', label: 'สะกดโรคพิษสุนัขบ้าผิด' },
  { pattern: /ประกาศณียบัตร|ประกาศนีบัตร/g, replacement: 'ประกาศนียบัตร', label: 'สะกดประกาศนียบัตรผิด' },
  { pattern: /อาสาสม้คร/g, replacement: 'อาสาสมัคร', label: 'อาสาสม้คร → อาสาสมัคร' },
  { pattern: /ผูกพันธ์/g, replacement: 'ผูกพัน', label: 'ผูกพันธ์ → ผูกพัน' },
  { pattern: /วัคซิน/g, replacement: 'วัคซีน', label: 'วัคซิน → วัคซีน' },
  { pattern: /สุจิรต/g, replacement: 'สุจริต', label: 'สุจิรต → สุจริต' },
  { pattern: / {2,}/g, replacement: ' ', label: 'เว้นวรรคซ้อนหลายช่อง' },
];

export function autoFixTextString(input: string): string {
  let result = String(input ?? '').normalize('NFC');
  for (const rule of THAI_TYPO_RULES) {
    result = result.replace(rule.pattern, rule.replacement);
  }
  return result.trim();
}

function inspectTextField(
  issues: TextAuditIssue[],
  id: string,
  scope: 'front' | 'back' | 'cert',
  fieldLabel: string,
  value: string,
  options?: { required?: boolean; maxRecommendedLen?: number },
): void {
  const raw = String(value ?? '');
  const trimmed = raw.trim();

  if (options?.required && !trimmed) {
    issues.push({
      id: `${id}-empty`,
      scope,
      fieldLabel,
      severity: 'error',
      message: `ยังไม่ได้กรอก "${fieldLabel}" ทำให้ข้อความส่วนนี้หายไปบนเอกสาร`,
      suggestion: `กรอกข้อมูล ${fieldLabel} ให้ครบถ้วน`,
    });
    return;
  }

  if (!trimmed) return;

  if (raw.includes('\uFFFD')) {
    issues.push({
      id: `${id}-replacement`,
      scope,
      fieldLabel,
      severity: 'error',
      message: `พบอักขระเสียหาย (รหัสผิดพลาด U+FFFD) ใน "${fieldLabel}" อาจเกิดจากการคัดลอกรหัสภาษาไม่สมบูรณ์`,
      suggestion: 'พิมพ์ข้อความคำนั้นใหม่อีกครั้ง',
    });
  }

  if (/(?:^|\s)[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/.test(trimmed)) {
    issues.push({
      id: `${id}-orphan-mark`,
      scope,
      fieldLabel,
      severity: 'error',
      message: `พบสระหรือวรรณยุกต์ลอยไม่มีพยัญชนะต้นใน "${fieldLabel}"`,
      suggestion: 'ตรวจสอบการพิมพ์สระ/วรรณยุกต์ที่ตกหล่น',
    });
  }

  if (/[\u0E48-\u0E4B]{2,}/.test(trimmed)) {
    issues.push({
      id: `${id}-double-tone`,
      scope,
      fieldLabel,
      severity: 'warning',
      message: `พบวรรณยุกต์ซ้อนติดกันผิดปกติใน "${fieldLabel}" (อาจทำให้สระซ้อนทับบนบัตร)`,
    });
  }

  for (const rule of THAI_TYPO_RULES) {
    if (rule.pattern.test(raw)) {
      rule.pattern.lastIndex = 0;
      issues.push({
        id: `${id}-${rule.label}`,
        scope,
        fieldLabel,
        severity: 'warning',
        message: `พบคำผิด/วรรคผิดใน "${fieldLabel}": ${rule.label}`,
        suggestion: 'กดปุ่มแก้ไขข้อความอัตโนมัติ',
      });
    }
    rule.pattern.lastIndex = 0;
  }

  if (options?.maxRecommendedLen && trimmed.length > options.maxRecommendedLen) {
    issues.push({
      id: `${id}-length`,
      scope,
      fieldLabel,
      severity: 'warning',
      message: `"${fieldLabel}" มีความยาว ${trimmed.length} ตัวอักษร (แนะนำไม่เกิน ${options.maxRecommendedLen}) ระบบจะย่อขนาดอัตโนมัติแต่ควรตรวจดูขอบ`,
    });
  }
}

export function auditCardText(card: VolunteerCard, settings: AppSettings): TextAuditIssue[] {
  const issues: TextAuditIssue[] = [];
  const tpl = settings.template;
  const effectiveOffice = card.issuingOffice || settings.issuingOffice || '';
  const effectiveIssuerName = card.issuerName || settings.issuerName || '';
  const effectiveIssuerPos = card.issuerPosition || settings.issuerPosition || '';

  // Back Card checks (Seal, Title, Card Number, Agency & Dates)
  inspectTextField(issues, 'cardNumber', 'back', 'เลขที่บัตร (หลังบัตร)', card.cardNumber, { required: true, maxRecommendedLen: 16 });
  if (card.cardNumber && !/^\d{1,5}\/\d{4}$/.test(toArabicDigits(card.cardNumber).replace(/\s+/g, ''))) {
    issues.push({
      id: 'cardNumber-format',
      scope: 'back',
      fieldLabel: 'เลขที่บัตร',
      severity: 'warning',
      message: `รูปแบบเลขที่บัตร "${card.cardNumber}" ไม่ตรงรูปแบบมาตรฐาน 0001/2569`,
      suggestion: 'ใช้รูปแบบ เลขลำดับ/ปี พ.ศ. เช่น 0001/2569',
    });
  }
  inspectTextField(issues, 'issueDate', 'back', 'วันที่ออกบัตร (หลังบัตร)', card.issueDate, { required: true });
  inspectTextField(issues, 'expiryDate', 'back', 'วันหมดอายุบัตร (หลังบัตร)', card.expiryDate, { required: true });
  if (card.issueDate && card.expiryDate && parseCardDateToIso(card.expiryDate) <= parseCardDateToIso(card.issueDate)) {
    issues.push({
      id: 'expiry-before-issue',
      scope: 'back',
      fieldLabel: 'วันหมดอายุบัตร',
      severity: 'error',
      message: 'วันหมดอายุอยู่ก่อนหรือตรงกับวันที่ออกบัตร',
    });
  }
  inspectTextField(issues, 'issuingOffice', 'back', 'หน่วยงานออกบัตร (หลังบัตร)', effectiveOffice, { required: true, maxRecommendedLen: 46 });
  inspectTextField(issues, 'frontTitle1', 'back', 'หัวเรื่องบรรทัด ๑ (หลังบัตร)', tpl.frontTitle1, { required: true });
  inspectTextField(issues, 'frontTitle2', 'back', 'หัวเรื่องบรรทัด ๒ (หลังบัตร)', tpl.frontTitle2, { required: true });
  inspectTextField(issues, 'frontProject1', 'back', 'ชื่อโครงการบรรทัด ๑ (หลังบัตร)', tpl.frontProjectLine1);
  inspectTextField(issues, 'frontDepartment', 'back', 'ชื่อหน่วยงานหลัก (หลังบัตร)', tpl.frontDepartment, { required: true });

  // Front Card checks (Photo, Citizen ID, Name, Affiliation & Issuer)
  const cidValidation = validateThaiCitizenId(card.citizenId);
  if (!cidValidation.digits) {
    issues.push({
      id: 'cid-empty',
      scope: 'front',
      fieldLabel: 'เลขประจำตัวประชาชน (หน้าบัตร)',
      severity: 'error',
      message: 'ยังไม่ได้กรอกเลขประจำตัวประชาชน ทำให้ช่องข้อมูลหน้าบัตรว่าง',
    });
  } else if (!cidValidation.isComplete) {
    issues.push({
      id: 'cid-incomplete',
      scope: 'front',
      fieldLabel: 'เลขประจำตัวประชาชน (หน้าบัตร)',
      severity: 'error',
      message: `เลขบัตรประชาชนมีเพียง ${cidValidation.digits.length} หลัก (ต้องครบ 13 หลัก ตัวเลขหาย ${13 - cidValidation.digits.length} หลัก)`,
    });
  } else if (!cidValidation.isValid) {
    issues.push({
      id: 'cid-checksum',
      scope: 'front',
      fieldLabel: 'เลขประจำตัวประชาชน (หน้าบัตร)',
      severity: 'warning',
      message: 'เลขตรวจหลัก (Check Digit) ของบัตรประชาชนไม่ตรงตามสูตรกรมการปกครอง (กรุณาทวนตัวเลข)',
    });
  }

  inspectTextField(issues, 'fullName', 'front', 'ชื่อ - สกุล (หน้าบัตร & ใบรับรอง)', card.fullName, { required: true, maxRecommendedLen: 40 });
  if (card.fullName.trim() && !/\s/.test(card.fullName.trim())) {
    issues.push({
      id: 'fullName-no-space',
      scope: 'front',
      fieldLabel: 'ชื่อ - สกุล',
      severity: 'warning',
      message: 'ไม่พบช่องว่างคั่นระหว่างชื่อและนามสกุล อาจทำให้นามสกุลหายไป',
    });
  }
  inspectTextField(issues, 'affiliation', 'front', 'สังกัด / ศูนย์ฯ (หน้าบัตร)', card.affiliation, { required: true, maxRecommendedLen: 44 });
  inspectTextField(issues, 'position', 'front', 'ตำแหน่งผู้ถือบัตร', card.position, { maxRecommendedLen: 40 });
  inspectTextField(issues, 'issuerName', 'front', 'ชื่อผู้ออกบัตร (หน้าบัตร & ใบรับรอง)', effectiveIssuerName, { required: true, maxRecommendedLen: 36 });
  inspectTextField(issues, 'issuerPos', 'front', 'ตำแหน่งผู้ออกบัตร (หน้าบัตร & ใบรับรอง)', effectiveIssuerPos, { required: true, maxRecommendedLen: 48 });
  inspectTextField(issues, 'backFootnote', 'front', 'หมายเหตุท้ายบัตร (หน้าบัตร)', tpl.backFootnote, { required: true });

  // Certificate checks
  inspectTextField(issues, 'certOrgTitle', 'cert', 'ชื่อหน่วยงานบนใบรับรอง', tpl.certOrgTitle, { required: true });
  inspectTextField(issues, 'certCourse1', 'cert', 'ชื่อโครงการบนใบรับรอง ๑', tpl.certCourseLine1, { required: true });
  inspectTextField(issues, 'certCourse2', 'cert', 'ชื่อโครงการบนใบรับรอง ๒', tpl.certCourseLine2);
  inspectTextField(issues, 'certWish1', 'cert', 'คำอวยพรบนใบรับรอง ๑', tpl.certWishLine1, { required: true });
  inspectTextField(issues, 'certWish2', 'cert', 'คำอวยพรบนใบรับรอง ๒', tpl.certWishLine2);
  inspectTextField(issues, 'certFootnote', 'cert', 'หมายเหตุท้ายใบรับรอง', tpl.certFootnote, { required: true });

  return issues;
}

export function autoFixCardTypography(card: VolunteerCard): {
  card: VolunteerCard;
  changedFields: string[];
} {
  const changedFields: string[] = [];
  const next = { ...card };

  const stringFields: Array<[keyof VolunteerCard, string]> = [
    ['fullName', 'ชื่อ-สกุล'],
    ['affiliation', 'สังกัด'],
    ['position', 'ตำแหน่ง'],
    ['issuingOffice', 'หน่วยงานออกบัตร'],
    ['issuerPosition', 'ตำแหน่งผู้ออกบัตร'],
    ['issuerName', 'ชื่อผู้ออกบัตร'],
    ['district', 'เขตพื้นที่'],
    ['notes', 'หมายเหตุ'],
  ];

  for (const [key, label] of stringFields) {
    const prev = String(next[key] ?? '');
    const fixed = autoFixTextString(prev);
    if (fixed !== prev) {
      (next[key] as string) = fixed;
      changedFields.push(label);
    }
  }

  const normalizedCardNo = toArabicDigits(next.cardNumber).replace(/\s*\/\s*/g, '/').trim();
  if (normalizedCardNo !== next.cardNumber) {
    next.cardNumber = normalizedCardNo;
    changedFields.push('เลขที่บัตร');
  }

  const formattedCid = formatCitizenId(next.citizenId);
  if (formattedCid !== next.citizenId) {
    next.citizenId = formattedCid;
    changedFields.push('เลขประจำตัวประชาชน');
  }

  return { card: next, changedFields };
}

export function autoFixTemplateTypography(template: CardTemplateConfig): {
  template: CardTemplateConfig;
  changedFields: string[];
} {
  const changedFields: string[] = [];
  const next = { ...template };

  const tplFields: Array<[keyof CardTemplateConfig, string]> = [
    ['frontTitle1', 'หัวเรื่องหลังบัตร ๑'],
    ['frontTitle2', 'หัวเรื่องหลังบัตร ๒'],
    ['frontProjectLine1', 'โครงการหลังบัตร ๑'],
    ['frontProjectLine2', 'โครงการหลังบัตร ๒'],
    ['frontDepartment', 'หน่วยงานหลังบัตร'],
    ['frontSubDepartment', 'สังกัดหลังบัตร'],
    ['backCitizenLabel', 'ป้ายเลขประชาชน'],
    ['backNameLabel', 'ป้ายชื่อ-สกุล'],
    ['backAffiliationLabel', 'ป้ายสังกัด'],
    ['backFootnote', 'หมายเหตุท้ายบัตร'],
    ['certOrgTitle', 'หน่วยงานใบรับรอง'],
    ['certCourseLine1', 'หลักสูตรใบรับรอง ๑'],
    ['certCourseLine2', 'หลักสูตรใบรับรอง ๒'],
    ['certWishLine1', 'คำอวยพรใบรับรอง ๑'],
    ['certWishLine2', 'คำอวยพรใบรับรอง ๒'],
    ['certFootnote', 'หมายเหตุใบรับรอง'],
  ];

  for (const [key, label] of tplFields) {
    const prev = String(next[key] ?? '');
    const fixed = autoFixTextString(prev);
    if (fixed !== prev) {
      (next[key] as string) = fixed;
      changedFields.push(label);
    }
  }

  return { template: next, changedFields };
}

export function parseBulkThaiRosterText(
  rawText: string,
  defaultIssueDate: string,
  defaultExpiryDate: string,
  existingCards: VolunteerCard[],
  defaultPosition = 'อาสาสมัครสาธารณสุข (อสส.)',
): ImportRowPreview[] {
  const lines = String(rawText ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length >= 2);

  if (lines.length === 0) return [];

  const existingCidSet = new Set(
    existingCards.map((c) => extractDigits(c.citizenId)).filter((d) => d.length === 13),
  );
  const existingByCid = new Map(
    existingCards
      .filter((c) => extractDigits(c.citizenId).length === 13)
      .map((c) => [extractDigits(c.citizenId), c.id]),
  );
  const seenCidInBatch = new Set<string>();
  const seenNoInBatch = new Set<string>();

  const seedNext = normalizeCardNumberParts(getNextCardNumber(existingCards, defaultIssueDate));
  let seqCursor = seedNext.seq ? seedNext.seq : 1;
  const yearSuffix = seedNext.yearSuffix || `/${new Date().getFullYear() + 543}`;

  return lines.map((rawLine, idx) => {
    const cleanedLine = autoFixTextString(rawLine).replace(/^\d+[.)]\s*/, '');
    let fullName = '';
    let citizenIdRaw = '';
    let affiliation = '';
    let cardNumber = '';
    let district = '';
    let phone = '';

    // Tab or pipe structured line
    if (cleanedLine.includes('\t') || cleanedLine.includes('|')) {
      const cols = cleanedLine
        .split(/\t|\|/)
        .map((s) => s.trim())
        .filter(Boolean);
      for (const col of cols) {
        const arabic = toArabicDigits(col);
        const digits = arabic.replace(/\D/g, '');
        if (!citizenIdRaw && digits.length === 13) {
          citizenIdRaw = digits;
        } else if (!cardNumber && /^\d{1,5}\/\d{4}$/.test(arabic.replace(/\s+/g, ''))) {
          cardNumber = arabic.replace(/\s+/g, '');
        } else if (!phone && /^0[689]\d{8}$/.test(digits)) {
          phone = digits;
        } else if (!fullName) {
          fullName = col;
        } else if (!affiliation) {
          affiliation = col;
        } else if (!district) {
          district = col;
        }
      }
    } else {
      // Smart free-text parsing (LINE / Word / email lists)
      let working = toArabicDigits(cleanedLine);

      // Extract cardNumber e.g. 0006/2569
      const noMatch = /(?:^|\s)(\d{1,5}\s*\/\s*\d{4})(?=\s|$)/.exec(working);
      if (noMatch) {
        cardNumber = noMatch[1].replace(/\s+/g, '');
        working = working.replace(noMatch[0], ' ');
      }

      // Extract 13-digit Thai ID (plain or dashed)
      const cidMatch = /(?:\d[\s-]?){13}/.exec(working);
      if (cidMatch) {
        const extracted = cidMatch[0].replace(/\D/g, '');
        if (extracted.length === 13) {
          citizenIdRaw = extracted;
          const idxPos = working.indexOf(cidMatch[0]);
          const before = working.slice(0, idxPos).trim();
          const after = working.slice(idxPos + cidMatch[0].length).trim();
          fullName = autoFixTextString(before);
          affiliation = autoFixTextString(after);
        }
      }

      if (!citizenIdRaw) {
        const commaCols = cleanedLine.split(',').map((s) => s.trim()).filter(Boolean);
        if (commaCols.length >= 2) {
          fullName = autoFixTextString(commaCols[0]);
          affiliation = autoFixTextString(commaCols[1]);
        } else {
          fullName = autoFixTextString(working);
        }
      }
    }

    if (!cardNumber) {
      cardNumber = `${String(seqCursor).padStart(4, '0')}${yearSuffix}`;
      seqCursor += 1;
    }

    const formattedCid = formatCitizenId(citizenIdRaw);
    const cidDigits = extractDigits(formattedCid);
    const cidCheck = validateThaiCitizenId(formattedCid);

    const warnings: string[] = [];
    if (!fullName) warnings.push('ไม่พบชื่อ-สกุล');
    if (!cidDigits) {
      warnings.push('ไม่พบเลขบัตรประชาชน 13 หลัก');
    } else if (!cidCheck.isValid) {
      warnings.push('เลขตรวจหลักบัตรประชาชนไม่ถูกต้อง');
    }
    if (!affiliation) warnings.push('ไม่พบสังกัด/ศูนย์ฯ');

    const isDupInBatch = cidDigits.length === 13 && seenCidInBatch.has(cidDigits);
    const isDupExisting = cidDigits.length === 13 && existingCidSet.has(cidDigits);
    if (isDupInBatch) warnings.push('เลขบัตรซ้ำในข้อความที่วาง');
    if (isDupExisting) warnings.push('มีเลขบัตรนี้อยู่ในระบบแล้ว');
    if (cidDigits.length === 13) seenCidInBatch.add(cidDigits);

    const dupNo = seenNoInBatch.has(cardNumber);
    if (cardNumber) seenNoInBatch.add(cardNumber);

    const card: VolunteerCard = {
      id: crypto.randomUUID(),
      cardNumber,
      citizenId: formattedCid,
      fullName,
      affiliation,
      position: defaultPosition,
      issuingOffice: '',
      issuerPosition: '',
      issuerName: '',
      issuerSignature: '',
      issueDate: defaultIssueDate,
      expiryDate: defaultExpiryDate,
      photo: '',
      holderSignature: '',
      phone,
      district,
      notes: '',
      updatedAt: new Date().toISOString(),
    };

    return {
      rowIndex: idx + 1,
      card,
      isDuplicateInFile: isDupInBatch,
      duplicateCardNumberInFile: dupNo,
      existingMatchId: cidDigits.length === 13 ? existingByCid.get(cidDigits) : undefined,
      warnings,
      selected: Boolean(fullName) && !isDupInBatch,
    };
  });
}

export function compareCardNumbers(aRaw: string, bRaw: string): number {
  const aParts = normalizeCardNumberParts(aRaw);
  const bParts = normalizeCardNumberParts(bRaw);
  const aEmpty = !String(aRaw || '').trim();
  const bEmpty = !String(bRaw || '').trim();
  if (aEmpty && bEmpty) return 0;
  if (aEmpty) return 1;
  if (bEmpty) return -1;

  if (aParts.seq !== null && bParts.seq !== null) {
    const aYear = parseInt(aParts.yearSuffix.replace('/', ''), 10) || 0;
    const bYear = parseInt(bParts.yearSuffix.replace('/', ''), 10) || 0;
    if (aYear !== bYear) return aYear - bYear;
    if (aParts.seq !== bParts.seq) return aParts.seq - bParts.seq;
  }

  return toArabicDigits(aRaw).localeCompare(toArabicDigits(bRaw), 'th', { numeric: true });
}

export function extractBeYearFromDateOrCard(
  issueDate?: string,
  cardNumber?: string,
  fallbackTimestampIso?: string,
): number {
  const parsedIso = parseCardDateToIso(issueDate || '');
  const mIso = /^(\d{4})-/.exec(parsedIso);
  if (mIso) {
    const y = Number(mIso[1]);
    if (Number.isFinite(y) && y > 1900) {
      return y >= 2400 ? y : y + 543;
    }
  }

  const cardParts = normalizeCardNumberParts(cardNumber || '');
  const cardYearNum = parseInt(cardParts.yearSuffix.replace('/', ''), 10);
  if (Number.isFinite(cardYearNum) && cardYearNum >= 2500 && cardYearNum <= 2700) {
    return cardYearNum;
  }

  if (fallbackTimestampIso) {
    const dt = new Date(fallbackTimestampIso);
    if (!Number.isNaN(dt.getTime())) {
      return dt.getFullYear() + 543;
    }
  }
  return new Date().getFullYear() + 543;
}

export function getPersonDedupKey(
  card: Pick<VolunteerCard, 'id' | 'citizenId' | 'cardNumber' | 'fullName'>,
): string {
  const cid = extractDigits(card.citizenId || '');
  if (cid.length === 13) return `cid:${cid}`;
  const cardNo = toArabicDigits(card.cardNumber || '').replace(/\s+/g, '').toLowerCase();
  if (cardNo) return `num:${cardNo}`;
  const cleanName = autoFixTextString(card.fullName || '').toLowerCase();
  if (cleanName) return `name:${cleanName}`;
  return `id:${card.id}`;
}

export function createIssuanceLogEntry(params: {
  card: VolunteerCard;
  action: IssuanceActionType;
  documentType: IssuanceDocumentType;
  deliveryChannel: IssuanceLogEntry['deliveryChannel'];
  operatorUsername?: string;
  note?: string;
  timestamp?: string;
  beYearOverride?: number;
}): IssuanceLogEntry {
  const nowIso = params.timestamp || new Date().toISOString();
  const parsedIssue = parseCardDateToIso(params.card.issueDate);
  const parsedExpiry = parseCardDateToIso(params.card.expiryDate);
  const beYear =
    params.beYearOverride ??
    extractBeYearFromDateOrCard(parsedIssue, params.card.cardNumber, nowIso);

  return {
    id: crypto.randomUUID(),
    timestamp: nowIso,
    beYear,
    action: params.action,
    documentType: params.documentType,
    deliveryChannel: params.deliveryChannel,
    cardId: params.card.id,
    personKey: getPersonDedupKey(params.card),
    cardNumber: toArabicDigits(params.card.cardNumber || '').trim(),
    citizenId: formatCitizenId(params.card.citizenId || ''),
    fullName: params.card.fullName.trim() || 'ไม่ระบุชื่อ',
    affiliation: params.card.affiliation.trim() || 'ไม่ระบุสังกัด',
    district: params.card.district?.trim() || '',
    issueDate: parsedIssue,
    expiryDate: parsedExpiry,
    operatorUsername: params.operatorUsername || 'system',
    note: params.note,
  };
}

const THAI_SHORT_MONTHS_CAL = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

export interface AnnualPersonRecord {
  personKey: string;
  latestCardId: string;
  fullName: string;
  citizenId: string;
  cardNumber: string;
  affiliation: string;
  district: string;
  issueDate: string;
  expiryDate: string;
  stillInRegistry: boolean;
  cardsIssuedCount: number;
  certsIssuedCount: number;
  totalActionsCount: number;
  lastActionAt: string;
  lastOperator: string;
  logs: IssuanceLogEntry[];
}

function isProductionAction(action: IssuanceActionType): boolean {
  return (
    action === 'card_issued_print' ||
    action === 'card_issued_png' ||
    action === 'cert_issued_print' ||
    action === 'cert_issued_png'
  );
}

function isCardIssueAction(entry: IssuanceLogEntry): boolean {
  return (
    entry.action === 'card_issued_print' ||
    entry.action === 'card_issued_png' ||
    (entry.action === 'manual_backfill' &&
      (entry.documentType === 'card' || entry.documentType === 'card_and_cert'))
  );
}

function isCertIssueAction(entry: IssuanceLogEntry): boolean {
  return (
    entry.action === 'cert_issued_print' ||
    entry.action === 'cert_issued_png' ||
    (entry.action === 'manual_backfill' &&
      (entry.documentType === 'certificate' || entry.documentType === 'card_and_cert'))
  );
}

export function computeYearlyIssuanceSummaries(
  cards: VolunteerCard[],
  logs: IssuanceLogEntry[],
): YearlyIssuanceSummary[] {
  const yearSet = new Set<number>();
  yearSet.add(new Date().getFullYear() + 543);

  for (const c of cards) {
    yearSet.add(extractBeYearFromDateOrCard(c.issueDate, c.cardNumber, c.updatedAt));
  }
  for (const log of logs) {
    if (log.beYear >= 2400 && log.beYear <= 2800) {
      yearSet.add(log.beYear);
    }
  }

  const results: YearlyIssuanceSummary[] = [];

  for (const beYear of Array.from(yearSet).sort((a, b) => b - a)) {
    const yearCards = cards.filter(
      (c) => extractBeYearFromDateOrCard(c.issueDate, c.cardNumber, c.updatedAt) === beYear,
    );
    const yearLogs = logs.filter((l) => l.beYear === beYear);

    const uniquePeople = new Set<string>();
    const registeredPeople = new Set<string>();
    const issuedPeople = new Set<string>();
    const monthPeople: Array<Set<string>> = Array.from({ length: 12 }, () => new Set<string>());
    const monthActions = new Array<number>(12).fill(0);
    const affiliationMap = new Map<string, { people: Set<string>; actions: number }>();

    let cardsIssuedCount = 0;
    let certsIssuedCount = 0;
    let renewedCount = 0;

    for (const c of yearCards) {
      const pk = getPersonDedupKey(c);
      uniquePeople.add(pk);
      registeredPeople.add(pk);

      const aff = c.affiliation.trim() || 'ไม่ระบุสังกัด';
      const affEntry = affiliationMap.get(aff) || { people: new Set<string>(), actions: 0 };
      affEntry.people.add(pk);
      affiliationMap.set(aff, affEntry);

      const mMatch = /^\d{4}-(\d{2})-/.exec(parseCardDateToIso(c.issueDate));
      if (mMatch) {
        const mIdx = Math.min(11, Math.max(0, Number(mMatch[1]) - 1));
        monthPeople[mIdx].add(pk);
      }
    }

    for (const log of yearLogs) {
      const pk = log.personKey;
      uniquePeople.add(pk);
      if (
        log.action === 'registered' ||
        log.action === 'imported' ||
        log.action === 'updated' ||
        log.action === 'manual_backfill'
      ) {
        registeredPeople.add(pk);
      }
      if (isProductionAction(log.action) || log.action === 'manual_backfill') {
        issuedPeople.add(pk);
      }
      if (isCardIssueAction(log)) cardsIssuedCount += 1;
      if (isCertIssueAction(log)) certsIssuedCount += 1;
      if (log.action === 'renewed') renewedCount += 1;

      const aff = log.affiliation.trim() || 'ไม่ระบุสังกัด';
      const affEntry = affiliationMap.get(aff) || { people: new Set<string>(), actions: 0 };
      affEntry.people.add(pk);
      affEntry.actions += 1;
      affiliationMap.set(aff, affEntry);

      const dateRef =
        (log.action === 'registered' || log.action === 'imported' || log.action === 'manual_backfill') &&
        log.issueDate
          ? log.issueDate
          : log.timestamp;
      let mIdx = -1;
      const mIso = /^\d{4}-(\d{2})-/.exec(dateRef);
      if (mIso) {
        mIdx = Number(mIso[1]) - 1;
      } else {
        const dt = new Date(log.timestamp);
        if (!Number.isNaN(dt.getTime())) mIdx = dt.getMonth();
      }
      if (mIdx >= 0 && mIdx <= 11) {
        monthPeople[mIdx].add(pk);
        monthActions[mIdx] += 1;
      }
    }

    if (uniquePeople.size === 0 && yearLogs.length === 0 && yearCards.length === 0) {
      // Keep current BE year visible even when zero, drop empty ancient years
      const currentBe = new Date().getFullYear() + 543;
      if (beYear !== currentBe) continue;
    }

    const monthly = THAI_SHORT_MONTHS_CAL.map((label, idx) => ({
      monthIndex: idx,
      label,
      uniquePeopleCount: monthPeople[idx].size,
      issuanceActionsCount: monthActions[idx],
    }));

    const topAffiliations = Array.from(affiliationMap.entries())
      .map(([affiliation, info]) => ({
        affiliation,
        uniquePeopleCount: info.people.size,
        issuanceActionsCount: info.actions,
      }))
      .sort((a, b) => b.uniquePeopleCount - a.uniquePeopleCount || b.issuanceActionsCount - a.issuanceActionsCount)
      .slice(0, 8);

    results.push({
      beYear,
      uniquePeopleCount: uniquePeople.size,
      registeredPeopleCount: registeredPeople.size,
      issuedPeopleCount: issuedPeople.size,
      cardsIssuedCount,
      certsIssuedCount,
      renewedCount,
      totalActionsCount: yearLogs.length,
      monthly,
      topAffiliations,
    });
  }

  return results;
}

export function getAnnualPersonRecords(
  beYear: number,
  cards: VolunteerCard[],
  logs: IssuanceLogEntry[],
): AnnualPersonRecord[] {
  const cardByPerson = new Map<string, VolunteerCard>();
  for (const c of cards) {
    const pk = getPersonDedupKey(c);
    if (extractBeYearFromDateOrCard(c.issueDate, c.cardNumber, c.updatedAt) === beYear) {
      cardByPerson.set(pk, c);
    }
  }

  const allCardsByKey = new Map<string, VolunteerCard>();
  for (const c of cards) {
    allCardsByKey.set(getPersonDedupKey(c), c);
  }

  const grouped = new Map<string, AnnualPersonRecord>();

  for (const [pk, c] of cardByPerson.entries()) {
    grouped.set(pk, {
      personKey: pk,
      latestCardId: c.id,
      fullName: c.fullName || 'ไม่ระบุชื่อ',
      citizenId: c.citizenId || '',
      cardNumber: c.cardNumber || '',
      affiliation: c.affiliation || '',
      district: c.district || '',
      issueDate: c.issueDate || '',
      expiryDate: c.expiryDate || '',
      stillInRegistry: true,
      cardsIssuedCount: 0,
      certsIssuedCount: 0,
      totalActionsCount: 0,
      lastActionAt: c.updatedAt || '',
      lastOperator: '-',
      logs: [],
    });
  }

  for (const log of logs) {
    if (log.beYear !== beYear) continue;
    const pk = log.personKey;
    const activeMatch = allCardsByKey.get(pk);
    const existing = grouped.get(pk) || {
      personKey: pk,
      latestCardId: activeMatch?.id || log.cardId,
      fullName: activeMatch?.fullName || log.fullName,
      citizenId: activeMatch?.citizenId || log.citizenId,
      cardNumber: activeMatch?.cardNumber || log.cardNumber,
      affiliation: activeMatch?.affiliation || log.affiliation,
      district: activeMatch?.district || log.district || '',
      issueDate: activeMatch?.issueDate || log.issueDate,
      expiryDate: activeMatch?.expiryDate || log.expiryDate,
      stillInRegistry: Boolean(activeMatch),
      cardsIssuedCount: 0,
      certsIssuedCount: 0,
      totalActionsCount: 0,
      lastActionAt: log.timestamp,
      lastOperator: log.operatorUsername || '-',
      logs: [],
    };

    existing.logs.push(log);
    existing.totalActionsCount += 1;
    if (isCardIssueAction(log)) existing.cardsIssuedCount += 1;
    if (isCertIssueAction(log)) existing.certsIssuedCount += 1;
    if (!existing.lastActionAt || log.timestamp > existing.lastActionAt) {
      existing.lastActionAt = log.timestamp;
      existing.lastOperator = log.operatorUsername || existing.lastOperator;
      existing.fullName = activeMatch?.fullName || log.fullName || existing.fullName;
      existing.cardNumber = activeMatch?.cardNumber || log.cardNumber || existing.cardNumber;
    }
    grouped.set(pk, existing);
  }

  return Array.from(grouped.values())
    .map((row) => ({
      ...row,
      logs: [...row.logs].sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    }))
    .sort((a, b) => compareCardNumbers(a.cardNumber, b.cardNumber) || a.fullName.localeCompare(b.fullName, 'th'));
}
