export interface VolunteerCard {
  id: string;
  cardNumber: string;
  citizenId: string;
  fullName: string;
  affiliation: string;
  position: string;
  issuingOffice: string;
  issuerPosition: string;
  issuerName: string;
  issuerSignature: string;
  issueDate: string; // ISO YYYY-MM-DD
  expiryDate: string; // ISO YYYY-MM-DD
  photo: string; // Compressed data URL
  holderSignature?: string; // Optional digital signature of volunteer
  phone?: string;
  district?: string;
  notes?: string;
  updatedAt?: string;
}

export type CutGuideStyle = 'dotted' | 'crop' | 'none';
export type CardVisualTheme = 'classic' | 'emerald-header' | 'emerald-double';
export type CardAccentColor = 'emerald' | 'navy' | 'charcoal' | 'gold';
export type CardFontFamily = 'THSarabunIT9' | 'Sarabun';
export type NumeralStyle = 'thai' | 'arabic';
export type PrintLayoutMode = 'paired' | 'duplex-separate';
export type QrContentMode = 'official' | 'full';
export type CertFrameStyle = 'kanok-ornate' | 'kanok-classic' | 'prajamyam' | 'minimal-gold';
export type CertFrameColor = 'gold' | 'bronze' | 'emerald' | 'navy' | 'slate';

export interface TextAuditIssue {
  id: string;
  scope: 'front' | 'back' | 'cert';
  fieldLabel: string;
  severity: 'error' | 'warning';
  message: string;
  suggestion?: string;
}

export interface FullDesignBundle {
  logoSrc: string;
  issuerName: string;
  issuerPosition: string;
  issuingOffice: string;
  issuerSignature: string;
  calibration: PrintCalibration;
}

export interface SavedTemplateProfile {
  id: string;
  name: string;
  createdAt: string;
  updatedAt?: string;
  includesFullSetup?: boolean;
  template: CardTemplateConfig;
  designBundle?: FullDesignBundle;
}

export interface SavedFormDraft {
  id: string;
  title: string;
  savedAt: string;
  card: VolunteerCard;
}

export interface RememberedDefaults {
  affiliation?: string;
  position?: string;
  district?: string;
  issuingOffice?: string;
  issuerName?: string;
  issuerPosition?: string;
}

export interface DesignExportPackage {
  type: 'bma-oss-design-profile';
  version: 1;
  exportedAt: string;
  profile: SavedTemplateProfile;
}

export type IssuanceActionType =
  | 'registered'
  | 'updated'
  | 'imported'
  | 'card_issued_print'
  | 'card_issued_png'
  | 'cert_issued_print'
  | 'cert_issued_png'
  | 'renewed'
  | 'deleted'
  | 'manual_backfill';

export type IssuanceDocumentType = 'registry' | 'card' | 'certificate' | 'card_and_cert';

export interface IssuanceLogEntry {
  id: string;
  timestamp: string; // ISO
  beYear: number; // Buddhist Era year e.g. 2569 (derived from issueDate or timestamp)
  action: IssuanceActionType;
  documentType: IssuanceDocumentType;
  deliveryChannel: 'database' | 'print_a4' | 'png_export' | 'zip_export' | 'excel_import';
  cardId: string;
  personKey: string; // Canonical identity key for deduplicated yearly headcount
  cardNumber: string;
  citizenId: string;
  fullName: string;
  affiliation: string;
  district?: string;
  issueDate: string; // ISO YYYY-MM-DD
  expiryDate: string; // ISO YYYY-MM-DD
  operatorUsername: string;
  note?: string;
}

export interface MonthlyBreakdown {
  monthIndex: number; // 0..11
  label: string;
  uniquePeopleCount: number;
  issuanceActionsCount: number;
}

export interface AffiliationBreakdown {
  affiliation: string;
  uniquePeopleCount: number;
  issuanceActionsCount: number;
}

export interface YearlyIssuanceSummary {
  beYear: number;
  uniquePeopleCount: number; // Distinct volunteers recorded/issued in this BE year
  registeredPeopleCount: number; // Distinct registered/active-issue cohort people in this BE year
  issuedPeopleCount: number; // Distinct people whose physical/digital card or cert was actually produced
  cardsIssuedCount: number; // Card prints + card PNG/ZIP exports
  certsIssuedCount: number; // Certificate prints + cert PNG/ZIP exports
  renewedCount: number;
  totalActionsCount: number;
  monthly: MonthlyBreakdown[];
  topAffiliations: AffiliationBreakdown[];
}

export interface SystemBundleBackup {
  type: 'bma-oss-full-system';
  version: 6 | 7;
  exportedAt: string;
  cards: VolunteerCard[];
  issuanceLogs?: IssuanceLogEntry[];
  settings?: AppSettings;
  savedProfiles?: SavedTemplateProfile[];
  draftVault?: SavedFormDraft[];
  rememberedDefaults?: RememberedDefaults;
}

export interface CardTemplateConfig {
  // Front card texts & layout
  frontTitle1: string;
  frontTitle2: string;
  frontProjectLine1: string;
  frontProjectLine2: string;
  frontDepartment: string;
  frontSubDepartment: string;
  labelCardNumber: string;
  labelIssueDate: string;
  labelExpiryDate: string;
  logoSizeMm: number;
  logoAlign: 'center' | 'top-left';

  // Back card texts & layout
  backCitizenLabel: string;
  backNameLabel: string;
  backAffiliationLabel: string;
  backPositionLabel: string;
  backDistrictLabel: string;
  showHolderPositionOnBack: boolean;
  showDistrictOnBack: boolean;
  backHolderSignLabel: string;
  backIssuerPosPrefix: string;
  backIssuerRoleLabel: string;
  backFootnote: string;
  showDottedGuides: boolean;
  showQrCode: boolean;
  qrContentMode: QrContentMode;
  photoShape: 'square' | 'rounded';

  // Theme & typography
  visualTheme: CardVisualTheme;
  themeAccent: CardAccentColor;
  showWatermark: boolean;
  watermarkOpacity: number;
  cardFont: CardFontFamily;
  numeralStyle: NumeralStyle;
  shortMonthPeriod: boolean;
  fontScale: number;
  issuerSigScale: number;

  // Certificate texts & ornaments
  certOrgTitle: string;
  certCourseLine1: string;
  certCourseLine2: string;
  certWishLine1: string;
  certWishLine2: string;
  certFootnote: string;
  certFrameStyle: CertFrameStyle;
  certFrameColor: CertFrameColor;
  certWatermark: boolean;
  certFontScale: number;
  certShowCardNumber: boolean;
}

export interface PrintCalibration {
  offsetXmm: number;
  offsetYmm: number;
  cutGuide: CutGuideStyle;
  showSignatureOnCert: boolean;
  printLayout: PrintLayoutMode;
}

export type BackdropArtStyle =
  | 'art-papercut'
  | 'art-lineart'
  | 'art-watercolor'
  | 'art-kanok'
  | 'art-lumphini'
  | 'art-benjarong'
  | 'art-isometric'
  | 'art-sunset'
  | 'art-botanical'
  | 'art-glassaura';

export type BackdropStyle =
  | BackdropArtStyle
  | 'bangkok-hybrid'
  | 'bma-seal'
  | 'bangkok-skyline'
  | 'clean';
export type BackdropIntensity = 'subtle' | 'balanced' | 'rich';

export interface AppSettings {
  logoSrc: string;
  issuerName: string;
  issuerPosition: string;
  issuingOffice: string;
  issuerSignature: string;
  backdropStyle?: BackdropStyle;
  backdropIntensity?: BackdropIntensity;
  calibration: PrintCalibration;
  template: CardTemplateConfig;
}

export type CardStatus = 'active' | 'expiring_soon' | 'expired' | 'needs_photo' | 'incomplete';

export type WorkspaceTab = 'studio' | 'registry' | 'history' | 'designer' | 'batch' | 'settings';

export type PreviewMode = 'card' | 'certificate' | 'a4sheet';

export type CardSideFocus = 'both' | 'front' | 'back';

export interface StorageStats {
  engine: 'IndexedDB + LocalMirror' | 'localStorage';
  cardCount: number;
  estimatedBytes: number;
  legacySlotsFound: number;
  lastSavedAt: string | null;
  lastAutoBackupAt: string | null;
}

export interface ImportRowPreview {
  rowIndex: number;
  card: VolunteerCard;
  isDuplicateInFile: boolean;
  duplicateCardNumberInFile: boolean;
  existingMatchId?: string;
  warnings: string[];
  selected: boolean;
}

export interface ToastItem {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  message: string;
}
