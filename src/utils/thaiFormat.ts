import type { CardStatus, NumeralStyle, VolunteerCard } from '../types/card';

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
