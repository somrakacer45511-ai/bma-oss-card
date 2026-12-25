import type {
  AppSettings,
  CardAccentColor,
  CardTemplateConfig,
  CertFrameColor,
  VolunteerCard,
} from '../types/card';
import { addYearsMinusOneDay, getTodayIso } from '../utils/thaiFormat';

export const DEFAULT_LOGO_SRC = `${import.meta.env.BASE_URL}LOGO.png`;
export const DEFAULT_POSITION = 'อาสาสมัครสาธารณสุข (อสส.)';
export const DEFAULT_ISSUING_OFFICE = 'สำนักอนามัย กรุงเทพมหานคร';
export const DEFAULT_ISSUER_POSITION = 'ผู้อำนวยการสำนักงานสัตวแพทย์สาธารณสุข';

export const ISSUER_POSITION_PRESETS = [
  'ผู้อำนวยการสำนักงานสัตวแพทย์สาธารณสุข',
  'รักษาการในตำแหน่งผู้อำนวยการสำนักงานสัตวแพทย์สาธารณสุข',
  'ผู้อำนวยการสำนักอนามัย',
  'สัตวแพทย์ชำนาญการพิเศษ หัวหน้ากลุ่มงานควบคุมและป้องกันโรค',
];

export const ACCENT_COLOR_TOKENS: Record<
  CardAccentColor,
  { label: string; primary: string; secondary: string; gold: string }
> = {
  emerald: {
    label: 'เขียวมรกต กทม.',
    primary: '#095236',
    secondary: '#0b6b44',
    gold: '#b8962e',
  },
  navy: {
    label: 'น้ำเงินกรมท่า',
    primary: '#163a5f',
    secondary: '#1e4e79',
    gold: '#b8962e',
  },
  charcoal: {
    label: 'เทาดำราชการ',
    primary: '#1e293b',
    secondary: '#334155',
    gold: '#947420',
  },
  gold: {
    label: 'ทองพิธีการ',
    primary: '#7c5c10',
    secondary: '#9c781d',
    gold: '#b8962e',
  },
};

export const CERT_FRAME_COLORS: Record<
  CertFrameColor,
  { label: string; primary: string; inner: string; accent: string; titleColor: string }
> = {
  gold: {
    label: 'ทองคำไทยโบราณ',
    primary: '#b48a18',
    inner: '#8c6709',
    accent: '#d6ab35',
    titleColor: '#7a5907',
  },
  bronze: {
    label: 'สัมฤทธิ์โบราณ',
    primary: '#8e5a24',
    inner: '#693f14',
    accent: '#b47a3c',
    titleColor: '#5c3610',
  },
  emerald: {
    label: 'เขียวมรกต-ทอง กทม.',
    primary: '#095236',
    inner: '#b8962e',
    accent: '#15724c',
    titleColor: '#095236',
  },
  navy: {
    label: 'กรมท่าพิธีการ',
    primary: '#163a5f',
    inner: '#a38225',
    accent: '#235383',
    titleColor: '#163a5f',
  },
  slate: {
    label: 'ดำเทาทางการ',
    primary: '#1e293b',
    inner: '#475569',
    accent: '#64748b',
    titleColor: '#1e293b',
  },
};

export const DEFAULT_TEMPLATE_CONFIG: CardTemplateConfig = {
  frontTitle1: 'บัตรประจำตัวผู้ได้รับมอบหมายให้ทำการฉีดวัคซีนป้องกันโรคพิษสุนัขบ้า',
  frontTitle2: 'ตามพระราชบัญญัติโรคพิษสุนัขบ้า พ.ศ. ๒๕๓๕',
  frontProjectLine1: 'ภายใต้โครงการอบรมเชิงปฏิบัติการเพื่อสร้างและพัฒนาศักยภาพอาสาสมัครสาธารณสุข',
  frontProjectLine2: 'ด้านโรคพิษสุนัขบ้า กรุงเทพมหานคร',
  frontDepartment: 'สำนักงานสัตวแพทย์สาธารณสุข',
  frontSubDepartment: DEFAULT_ISSUING_OFFICE,
  labelCardNumber: 'เลขที่',
  labelIssueDate: 'วันที่ออกบัตร',
  labelExpiryDate: 'บัตรหมดอายุ',
  logoSizeMm: 12,
  logoAlign: 'center',

  backCitizenLabel: 'เลขประจำตัวประชาชนผู้ถือบัตร',
  backNameLabel: 'ชื่อ - สกุล',
  backAffiliationLabel: 'สังกัด',
  backPositionLabel: 'ตำแหน่ง',
  backDistrictLabel: 'เขตพื้นที่',
  showHolderPositionOnBack: false,
  showDistrictOnBack: false,
  backHolderSignLabel: 'ลายมือชื่อผู้ถือบัตร',
  backIssuerPosPrefix: 'ตำแหน่ง',
  backIssuerRoleLabel: 'ผู้ออกบัตร',
  backFootnote:
    '* บัตรนี้ใช้สำหรับอาสาฯ ที่ปฏิบัติหน้าที่ฉีดวัคซีนโรคพิษสุนัขบ้า และผ่านการฝึกอบรมจากสำนักงานสัตวแพทย์สาธารณสุข สำนักอนามัยแล้วเท่านั้น',
  showDottedGuides: true,
  showQrCode: true,
  qrContentMode: 'official',
  photoShape: 'rounded',

  visualTheme: 'emerald-header',
  themeAccent: 'emerald',
  showWatermark: false,
  watermarkOpacity: 0.05,
  cardFont: 'THSarabunIT9',
  numeralStyle: 'thai',
  shortMonthPeriod: true,
  fontScale: 1,
  issuerSigScale: 1,

  certOrgTitle: 'สำนักงานสัตวแพทย์สาธารณสุข สำนักอนามัย กรุงเทพมหานคร',
  certCourseLine1: 'โครงการฝึกอบรมเพื่อสร้างและพัฒนาศักยภาพอาสาสมัครสาธารณสุข',
  certCourseLine2: 'ด้านโรคพิษสุนัขบ้า กรุงเทพมหานคร',
  certWishLine1: 'ขอให้เจริญด้วยอายุ วรรณะ สุขะ พละ และใช้ความรู้และทักษะจากการฝึกอบรม',
  certWishLine2: 'เพื่อปฏิบัติตนให้เป็นประโยชน์ต่อกรุงเทพมหานครโดยสุจริตสืบไป',
  certFootnote:
    '*ใบรับรองนี้ให้ไว้เพื่อเป็นหลักฐานว่าได้ผ่านการฝึกอบรมเท่านั้น ไม่มีผลผูกพันทางกฎหมาย',
  certFrameStyle: 'kanok-ornate',
  certFrameColor: 'gold',
  certWatermark: false,
  certFontScale: 1,
  certShowCardNumber: false,
};

export interface CardStylePreset {
  id: string;
  name: string;
  description: string;
  patch: Partial<CardTemplateConfig>;
}

export const CARD_STYLE_PRESETS: CardStylePreset[] = [
  {
    id: 'official-clean',
    name: 'เรียบง่าย ทางการ (แนะนำ)',
    description: 'พื้นขาวสะอาด แถบเขียวมรกต-ทองบางด้านบน QR หลังบัตรเหนือวันหมดอายุ ใบรับรองลายกนกทอง',
    patch: {
      visualTheme: 'emerald-header',
      themeAccent: 'emerald',
      logoAlign: 'center',
      logoSizeMm: 11.5,
      showWatermark: false,
      showQrCode: true,
      showDottedGuides: true,
      showHolderPositionOnBack: false,
      showDistrictOnBack: false,
      photoShape: 'rounded',
      cardFont: 'THSarabunIT9',
      numeralStyle: 'thai',
      fontScale: 1,
      certFrameStyle: 'kanok-ornate',
      certFrameColor: 'gold',
      certWatermark: false,
    },
  },
  {
    id: 'official-classic',
    name: 'มาตรฐานขาว-ดำ กทม.',
    description: 'พื้นขาวล้วนแบบราชการดั้งเดิม กรอบภาพเหลี่ยม พร้อม QR หลังบัตรเหนือวันหมดอายุ',
    patch: {
      visualTheme: 'classic',
      themeAccent: 'emerald',
      logoAlign: 'center',
      logoSizeMm: 12,
      showWatermark: false,
      showQrCode: true,
      showDottedGuides: true,
      showHolderPositionOnBack: false,
      showDistrictOnBack: false,
      photoShape: 'square',
      cardFont: 'THSarabunIT9',
      numeralStyle: 'thai',
      fontScale: 1,
      certFrameStyle: 'kanok-classic',
      certFrameColor: 'gold',
      certWatermark: false,
    },
  },
  {
    id: 'ceremonial-double',
    name: 'พิธีการ กรอบคู่ + ลายน้ำ',
    description: 'กรอบคู่สองชั้นเขียวมรกต-ทอง ลายน้ำบางกลางบัตร QR หลังบัตรเหนือวันหมดอายุ และใบรับรองลายประจำยาม',
    patch: {
      visualTheme: 'emerald-double',
      themeAccent: 'emerald',
      logoAlign: 'center',
      logoSizeMm: 11.5,
      showWatermark: true,
      watermarkOpacity: 0.055,
      showQrCode: true,
      showDottedGuides: true,
      photoShape: 'rounded',
      cardFont: 'THSarabunIT9',
      numeralStyle: 'thai',
      fontScale: 1,
      certFrameStyle: 'prajamyam',
      certFrameColor: 'gold',
      certWatermark: true,
    },
  },
];

export const DEFAULT_SETTINGS: AppSettings = {
  logoSrc: DEFAULT_LOGO_SRC,
  issuerName: '',
  issuerPosition: DEFAULT_ISSUER_POSITION,
  issuingOffice: DEFAULT_ISSUING_OFFICE,
  issuerSignature: '',
  backdropStyle: 'bangkok-hybrid',
  backdropIntensity: 'balanced',
  calibration: {
    offsetXmm: 0,
    offsetYmm: 0,
    cutGuide: 'dotted',
    showSignatureOnCert: false,
    printLayout: 'paired',
  },
  template: DEFAULT_TEMPLATE_CONFIG,
};

export function resolveCardWithSettings(
  card: VolunteerCard,
  settings: AppSettings,
): VolunteerCard {
  return {
    ...card,
    position: card.position || DEFAULT_POSITION,
    issuingOffice:
      card.issuingOffice ||
      settings.template.frontSubDepartment ||
      settings.issuingOffice ||
      DEFAULT_ISSUING_OFFICE,
    issuerPosition: card.issuerPosition || settings.issuerPosition || DEFAULT_ISSUER_POSITION,
    issuerName: card.issuerName || settings.issuerName || '',
    issuerSignature: card.issuerSignature || settings.issuerSignature || '',
  };
}

export function createBlankCard(): VolunteerCard {
  const issueDate = getTodayIso();
  return {
    id: crypto.randomUUID(),
    cardNumber: '',
    citizenId: '',
    fullName: '',
    affiliation: '',
    position: DEFAULT_POSITION,
    issuingOffice: '',
    issuerPosition: '',
    issuerName: '',
    issuerSignature: '',
    issueDate,
    expiryDate: addYearsMinusOneDay(issueDate, 3),
    photo: '',
    holderSignature: '',
    phone: '',
    district: '',
    notes: '',
    updatedAt: new Date().toISOString(),
  };
}

export function createDemoCards(): VolunteerCard[] {
  const now = new Date().toISOString();

  return [
    {
      id: crypto.randomUUID(),
      cardNumber: '0001/2569',
      citizenId: '1-1055-00123-45-6',
      fullName: 'นางสาวสมใจ รักสุขภาพ',
      affiliation: 'รพ.สต. บ้านทุ่งมหาเมฆ',
      position: DEFAULT_POSITION,
      issuingOffice: '',
      issuerPosition: '',
      issuerName: '',
      issuerSignature: '',
      issueDate: '2026-01-15',
      expiryDate: '2029-01-14',
      photo: '',
      holderSignature: '',
      district: 'สาทร',
      updatedAt: now,
    },
    {
      id: crypto.randomUUID(),
      cardNumber: '0002/2569',
      citizenId: '1-1055-00888-22-3',
      fullName: 'นายประเสริฐ ใจอาสา',
      affiliation: 'ศูนย์บริการสาธารณสุข 12',
      position: DEFAULT_POSITION,
      issuingOffice: '',
      issuerPosition: '',
      issuerName: '',
      issuerSignature: '',
      issueDate: '2026-01-15',
      expiryDate: '2029-01-14',
      photo: '',
      holderSignature: '',
      district: 'บางกะปิ',
      updatedAt: now,
    },
    {
      id: crypto.randomUUID(),
      cardNumber: '0003/2569',
      citizenId: '1-1055-00999-33-5',
      fullName: 'นางมาลี ดูแลชุมชน',
      affiliation: 'สำนักงานเขตคลองเตย',
      position: DEFAULT_POSITION,
      issuingOffice: '',
      issuerPosition: '',
      issuerName: '',
      issuerSignature: '',
      issueDate: '2026-01-15',
      expiryDate: '2029-01-14',
      photo: '',
      holderSignature: '',
      district: 'คลองเตย',
      updatedAt: now,
    },
    {
      id: crypto.randomUUID(),
      cardNumber: '0004/2569',
      citizenId: '1-1055-00777-44-8',
      fullName: 'นายสมศักดิ์ ป้องกันภัย',
      affiliation: 'ศูนย์บริการสาธารณสุข 41',
      position: DEFAULT_POSITION,
      issuingOffice: '',
      issuerPosition: '',
      issuerName: '',
      issuerSignature: '',
      issueDate: '2026-01-15',
      expiryDate: '2029-01-14',
      photo: '',
      holderSignature: '',
      district: 'จตุจักร',
      updatedAt: now,
    },
    {
      id: crypto.randomUUID(),
      cardNumber: '0005/2569',
      citizenId: '1-1055-00666-55-7',
      fullName: 'นางสาวพิมพ์ใจ เมตตา',
      affiliation: 'ชุมชนบ้านสวนสุขภาพ',
      position: DEFAULT_POSITION,
      issuingOffice: '',
      issuerPosition: '',
      issuerName: '',
      issuerSignature: '',
      issueDate: '2026-01-15',
      expiryDate: '2029-01-14',
      photo: '',
      holderSignature: '',
      district: 'ดุสิต',
      updatedAt: now,
    },
  ];
}
