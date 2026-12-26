import {
  Award,
  BarChart3,
  Building2,
  Calendar,
  Clock,
  Download,
  Edit3,
  FileSpreadsheet,
  History,
  IdCard,
  Plus,
  Printer,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { UserPermissions } from '../types/auth';
import type {
  IssuanceActionType,
  IssuanceDocumentType,
  IssuanceLogEntry,
  VolunteerCard,
} from '../types/card';
import { ALL_PERMISSIONS_TRUE } from '../utils/auth';
import {
  exportAnnualIssuanceReportExcel,
  exportIssuanceHistoryCsv,
} from '../utils/excelAndBackup';
import {
  type AnnualPersonRecord,
  computeYearlyIssuanceSummaries,
  extractDigits,
  formatCitizenId,
  formatDisplayDateBE,
  getAnnualPersonRecords,
  getPersonDedupKey,
  toArabicDigits,
} from '../utils/thaiFormat';

interface HistoryWorkspaceProps {
  cards: VolunteerCard[];
  issuanceLogs: IssuanceLogEntry[];
  permissions?: UserPermissions;
  onOpenCardInStudio: (card: VolunteerCard) => void;
  onPrintSingleCard: (card: VolunteerCard) => void;
  onAddManualBackfill: (input: {
    fullName: string;
    citizenId: string;
    cardNumber: string;
    affiliation: string;
    district: string;
    beYear: number;
    documentType: IssuanceDocumentType;
    note: string;
  }) => void;
  onDeleteLogEntry: (logId: string) => void;
  onClearHistoryLogs: () => void;
  onNotify: (type: 'success' | 'info' | 'warning' | 'error', message: string) => void;
}

const ACTION_META: Record<
  IssuanceActionType,
  { label: string; tone: 'emerald' | 'blue' | 'amber' | 'slate' | 'rose' }
> = {
  registered: { label: 'ลงทะเบียนใหม่', tone: 'emerald' },
  updated: { label: 'ปรับปรุงข้อมูล', tone: 'slate' },
  imported: { label: 'นำเข้าชุดข้อมูล', tone: 'blue' },
  card_issued_print: { label: 'พิมพ์บัตร A4', tone: 'emerald' },
  card_issued_png: { label: 'โหลดบัตร PNG', tone: 'blue' },
  cert_issued_print: { label: 'พิมพ์ใบรับรอง A4', tone: 'amber' },
  cert_issued_png: { label: 'โหลดใบรับรอง PNG', tone: 'amber' },
  renewed: { label: 'ต่ออายุ +3 ปี', tone: 'emerald' },
  deleted: { label: 'ลบจากทะเบียน', tone: 'rose' },
  manual_backfill: { label: 'บันทึกยอดย้อนหลัง', tone: 'blue' },
};

export function HistoryWorkspace({
  cards,
  issuanceLogs,
  permissions = ALL_PERMISSIONS_TRUE,
  onOpenCardInStudio,
  onPrintSingleCard,
  onAddManualBackfill,
  onDeleteLogEntry,
  onClearHistoryLogs,
  onNotify,
}: HistoryWorkspaceProps) {
  const [currentBeYear] = useState(() => new Date().getFullYear() + 543);
  const canEdit = Boolean(permissions.createEditCards);
  const canPrint = Boolean(permissions.printAndExport);
  const canDelete = Boolean(permissions.deleteCards);
  const canExport = Boolean(permissions.printAndExport || permissions.backupRestore);

  const yearlySummaries = useMemo(
    () => computeYearlyIssuanceSummaries(cards, issuanceLogs),
    [cards, issuanceLogs],
  );

  const [selectedYear, setSelectedYear] = useState<number>(() => currentBeYear);
  const [subTab, setSubTab] = useState<'annual_people' | 'audit_logs'>('annual_people');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionFilter, setActionFilter] = useState<'all' | IssuanceActionType>('all');
  const [personStatusFilter, setPersonStatusFilter] = useState<
    'all' | 'issued' | 'registered_only' | 'removed'
  >('all');
  const [inspectPerson, setInspectPerson] = useState<AnnualPersonRecord | null>(null);
  const [backfillOpen, setBackfillOpen] = useState(false);

  // Backfill modal form state
  const [bfFullName, setBfFullName] = useState('');
  const [bfCitizenId, setBfCitizenId] = useState('');
  const [bfCardNumber, setBfCardNumber] = useState('');
  const [bfAffiliation, setBfAffiliation] = useState('');
  const [bfDistrict, setBfDistrict] = useState('');
  const [bfBeYear, setBfBeYear] = useState(String(currentBeYear - 1));
  const [bfDocType, setBfDocType] = useState<IssuanceDocumentType>('card_and_cert');
  const [bfNote, setBfNote] = useState('');

  const effectiveSelectedYear = useMemo(() => {
    if (yearlySummaries.some((s) => s.beYear === selectedYear)) return selectedYear;
    return yearlySummaries[0]?.beYear ?? currentBeYear;
  }, [yearlySummaries, selectedYear, currentBeYear]);

  const activeSummary = useMemo(
    () =>
      yearlySummaries.find((s) => s.beYear === effectiveSelectedYear) || {
        beYear: effectiveSelectedYear,
        uniquePeopleCount: 0,
        registeredPeopleCount: 0,
        issuedPeopleCount: 0,
        cardsIssuedCount: 0,
        certsIssuedCount: 0,
        renewedCount: 0,
        totalActionsCount: 0,
        monthly: [],
        topAffiliations: [],
      },
    [yearlySummaries, effectiveSelectedYear],
  );

  // All-time unique people count across all years
  const allTimeStats = useMemo(() => {
    const allPeople = new Set<string>();
    const issuedPeople = new Set<string>();
    let totalDocsIssued = 0;
    for (const c of cards) {
      allPeople.add(getPersonDedupKey(c));
    }
    for (const l of issuanceLogs) {
      allPeople.add(l.personKey);
      if (
        l.action === 'card_issued_print' ||
        l.action === 'card_issued_png' ||
        l.action === 'cert_issued_print' ||
        l.action === 'cert_issued_png' ||
        l.action === 'manual_backfill'
      ) {
        issuedPeople.add(l.personKey);
        totalDocsIssued += 1;
      }
    }
    return {
      totalUniquePeople: allPeople.size,
      totalIssuedPeople: issuedPeople.size,
      totalDocsIssued,
      totalYears: yearlySummaries.filter((y) => y.uniquePeopleCount > 0).length,
    };
  }, [cards, issuanceLogs, yearlySummaries]);

  const annualPeople = useMemo(
    () => getAnnualPersonRecords(effectiveSelectedYear, cards, issuanceLogs),
    [effectiveSelectedYear, cards, issuanceLogs],
  );

  const filteredAnnualPeople = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const qDigits = extractDigits(searchQuery);

    return annualPeople.filter((p) => {
      if (personStatusFilter === 'issued' && p.cardsIssuedCount + p.certsIssuedCount === 0) {
        return false;
      }
      if (personStatusFilter === 'registered_only' && p.cardsIssuedCount + p.certsIssuedCount > 0) {
        return false;
      }
      if (personStatusFilter === 'removed' && p.stillInRegistry) {
        return false;
      }

      if (!q) return true;
      const hay = [
        p.fullName,
        p.cardNumber,
        toArabicDigits(p.cardNumber),
        p.citizenId,
        p.affiliation,
        p.district,
        p.lastOperator,
      ]
        .join(' ')
        .toLowerCase();
      if (hay.includes(q)) return true;
      if (qDigits && extractDigits(p.citizenId).includes(qDigits)) return true;
      if (qDigits && extractDigits(p.cardNumber).includes(qDigits)) return true;
      return false;
    });
  }, [annualPeople, searchQuery, personStatusFilter]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const qDigits = extractDigits(searchQuery);

    return issuanceLogs.filter((l) => {
      if (l.beYear !== effectiveSelectedYear) return false;
      if (actionFilter !== 'all' && l.action !== actionFilter) return false;
      if (!q) return true;
      const hay = [
        l.fullName,
        l.cardNumber,
        toArabicDigits(l.cardNumber),
        l.citizenId,
        l.affiliation,
        l.district || '',
        l.operatorUsername,
        l.note || '',
      ]
        .join(' ')
        .toLowerCase();
      if (hay.includes(q)) return true;
      if (qDigits && extractDigits(l.citizenId).includes(qDigits)) return true;
      if (qDigits && extractDigits(l.cardNumber).includes(qDigits)) return true;
      return false;
    });
  }, [issuanceLogs, effectiveSelectedYear, actionFilter, searchQuery]);

  const cardLookupById = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);

  const maxYearPeople = useMemo(
    () => Math.max(1, ...yearlySummaries.map((s) => s.uniquePeopleCount)),
    [yearlySummaries],
  );

  const maxMonthPeople = useMemo(
    () => Math.max(1, ...activeSummary.monthly.map((m) => m.uniquePeopleCount)),
    [activeSummary],
  );

  function handleSubmitBackfill(e: React.FormEvent) {
    e.preventDefault();
    const yr = Number(toArabicDigits(bfBeYear).replace(/\D/g, ''));
    if (!bfFullName.trim()) {
      onNotify('warning', 'กรุณาระบุชื่อ-สกุลของผู้ทำบัตรย้อนหลัง');
      return;
    }
    if (!Number.isFinite(yr) || yr < 2540 || yr > currentBeYear + 5) {
      onNotify('warning', 'กรุณาระบุปี พ.ศ. ให้ถูกต้อง (เช่น 2567, 2568, 2569)');
      return;
    }
    onAddManualBackfill({
      fullName: bfFullName.trim(),
      citizenId: formatCitizenId(bfCitizenId),
      cardNumber: toArabicDigits(bfCardNumber).trim(),
      affiliation: bfAffiliation.trim() || 'ไม่ระบุสังกัด',
      district: bfDistrict.trim(),
      beYear: yr,
      documentType: bfDocType,
      note: bfNote.trim() || `บันทึกยอดย้อนหลังประจำปี พ.ศ. ${yr}`,
    });
    setSelectedYear(yr);
    setBackfillOpen(false);
    setBfFullName('');
    setBfCitizenId('');
    setBfCardNumber('');
    setBfAffiliation('');
    setBfDistrict('');
    setBfNote('');
  }

  return (
    <div className="form-stack">
      {/* TOP BAR & HERO ANALYTICS */}
      <section className="panel-card" aria-label="สรุปสถิติและฐานข้อมูลการออกบัตรรายปี">
        <div className="panel-header">
          <div>
            <div className="panel-title-row">
              <h2 className="panel-title">ฐานข้อมูลการออกบัตร & สถิติยอดรายปี (พ.ศ.)</h2>
              <span className="cat-badge work">ตรวจสอบย้อนหลัง</span>
            </div>
            <p className="panel-subtitle">
              บันทึกทุกครั้งที่ลงทะเบียน แก้ไข ต่ออายุ และสั่งพิมพ์/ส่งออกเอกสาร สรุปยอดจำนวนคนทำบัตรแยกตามปี พ.ศ. อัตโนมัติ
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              disabled={!canEdit}
              onClick={() => setBackfillOpen(true)}
              title="บันทึกข้อมูลการออกบัตรย้อนหลังสำหรับปีที่ผ่านมา"
            >
              <Plus size={14} /> ลงยอดปีที่ผ่านมา
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!canExport}
              onClick={async () => {
                await exportAnnualIssuanceReportExcel(cards, issuanceLogs, 'all');
                onNotify('success', 'ดาวน์โหลดรายงานสรุปการออกบัตรรายปี (.xlsx) แล้ว');
              }}
            >
              <FileSpreadsheet size={14} /> ส่งออก Excel รายปี
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={!canExport || issuanceLogs.length === 0}
              onClick={() => {
                exportIssuanceHistoryCsv(issuanceLogs);
                onNotify('success', 'ส่งออกประวัติออกบัตรย้อนหลัง (.csv) แล้ว');
              }}
            >
              <Download size={14} /> CSV ประวัติ
            </button>
          </div>
        </div>

        <div className="panel-body form-stack">
          {/* Year Selector Pills */}
          <div className="history-year-bar">
            <span className="history-year-bar-label">
              <Calendar size={14} /> เลือกดูข้อมูลปี พ.ศ.:
            </span>
            <div className="filter-pills">
              {yearlySummaries.map((yr) => (
                <button
                  key={yr.beYear}
                  type="button"
                  className={`filter-pill ${effectiveSelectedYear === yr.beYear ? 'active' : ''}`}
                  onClick={() => setSelectedYear(yr.beYear)}
                >
                  <span>พ.ศ. {yr.beYear}</span>
                  <span className="history-year-pill-count">{yr.uniquePeopleCount} คน</span>
                </button>
              ))}
            </div>
          </div>

          {/* Selected Year + All-Time KPI Summary Grid */}
          <div className="history-kpi-grid">
            <div className="history-kpi-box accent-emerald">
              <div className="history-kpi-top">
                <span>ผู้ทำบัตรในปี พ.ศ. {effectiveSelectedYear}</span>
                <Users size={16} color="var(--brand-primary)" />
              </div>
              <div className="history-kpi-num">
                {activeSummary.uniquePeopleCount.toLocaleString()} <small>คน</small>
              </div>
              <div className="history-kpi-sub">
                ออกเอกสารจริงแล้ว {activeSummary.issuedPeopleCount} คน · ลงทะเบียน{' '}
                {activeSummary.registeredPeopleCount} คน
              </div>
            </div>

            <div className="history-kpi-box accent-blue">
              <div className="history-kpi-top">
                <span>ยอดผลิตเอกสารปี พ.ศ. {effectiveSelectedYear}</span>
                <IdCard size={16} color="#1d4ed8" />
              </div>
              <div className="history-kpi-num">
                {(activeSummary.cardsIssuedCount + activeSummary.certsIssuedCount).toLocaleString()}{' '}
                <small>ครั้ง</small>
              </div>
              <div className="history-kpi-sub">
                บัตร {activeSummary.cardsIssuedCount} ครั้ง · ใบรับรอง {activeSummary.certsIssuedCount} ครั้ง
              </div>
            </div>

            <div className="history-kpi-box accent-amber">
              <div className="history-kpi-top">
                <span>ยอดสะสมทั้งหมดทุกปี</span>
                <UserCheck size={16} color="#b45309" />
              </div>
              <div className="history-kpi-num">
                {allTimeStats.totalUniquePeople.toLocaleString()} <small>คน</small>
              </div>
              <div className="history-kpi-sub">
                ครอบคลุม {allTimeStats.totalYears} ปี พ.ศ. · ประวัติสะสม {issuanceLogs.length} รายการ
              </div>
            </div>

            <div className="history-kpi-box accent-slate">
              <div className="history-kpi-top">
                <span>ต่ออายุ & สังกัดในปี {effectiveSelectedYear}</span>
                <Building2 size={16} color="#334155" />
              </div>
              <div className="history-kpi-num">
                {activeSummary.topAffiliations.length} <small>หน่วยงาน</small>
              </div>
              <div className="history-kpi-sub">
                ต่ออายุบัตรในปีนี้ {activeSummary.renewedCount} ครั้ง
              </div>
            </div>
          </div>

          {/* Analytics Row: Yearly Comparison + Monthly Distribution SVG Chart + Top Affiliations */}
          <div className="history-charts-grid">
            {/* Yearly Comparison */}
            <div className="history-chart-card">
              <div className="history-chart-head">
                <div>
                  <h3>สรุปยอดการออกบัตรแยกตามปี (ทำไปกี่คน/ปี)</h3>
                  <p>คลิกปีเพื่อสลับดูรายชื่อและประวัติย้อนหลังของปีนั้น</p>
                </div>
                <BarChart3 size={16} color="var(--brand-primary)" />
              </div>
              <div className="history-bars-list">
                {yearlySummaries.map((yr) => {
                  const pct = Math.max(6, Math.round((yr.uniquePeopleCount / maxYearPeople) * 100));
                  const isSel = yr.beYear === effectiveSelectedYear;
                  return (
                    <button
                      key={yr.beYear}
                      type="button"
                      className={`history-year-bar-row ${isSel ? 'active' : ''}`}
                      onClick={() => setSelectedYear(yr.beYear)}
                    >
                      <span className="history-year-bar-year">พ.ศ. {yr.beYear}</span>
                      <div className="history-year-bar-track">
                        <div className="history-year-bar-fill" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="history-year-bar-val">
                        <strong>{yr.uniquePeopleCount} คน</strong>
                        <small>
                          (บัตร {yr.cardsIssuedCount} · ใบ {yr.certsIssuedCount})
                        </small>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 12-Month Breakdown SVG Chart */}
            <div className="history-chart-card">
              <div className="history-chart-head">
                <div>
                  <h3>จำนวนผู้ทำบัตรรายเดือน (ปี พ.ศ. {effectiveSelectedYear})</h3>
                  <p>แสดงยอดบุคคลที่ลงทะเบียนและออกบัตรในแต่ละเดือน</p>
                </div>
                <Award size={16} color="#b47914" />
              </div>

              <div className="history-svg-chart-wrap" aria-label={`กราฟรายเดือน ปี ${effectiveSelectedYear}`}>
                <svg viewBox="0 0 480 148" className="history-monthly-svg">
                  <line x1="20" y1="114" x2="468" y2="114" stroke="#cbd5e1" strokeWidth="1" />
                  {activeSummary.monthly.map((m, idx) => {
                    const barW = 24;
                    const gap = 13;
                    const x = 24 + idx * (barW + gap);
                    const h = m.uniquePeopleCount > 0
                      ? Math.max(8, Math.round((m.uniquePeopleCount / maxMonthPeople) * 86))
                      : 3;
                    const y = 114 - h;
                    return (
                      <g key={m.monthIndex}>
                        <rect
                          x={x}
                          y={y}
                          width={barW}
                          height={h}
                          rx="4"
                          fill={m.uniquePeopleCount > 0 ? '#095236' : '#e2e8f0'}
                          opacity={m.uniquePeopleCount > 0 ? 0.92 : 0.7}
                        />
                        {m.uniquePeopleCount > 0 && (
                          <text
                            x={x + barW / 2}
                            y={y - 5}
                            textAnchor="middle"
                            fontSize="10"
                            fontWeight="700"
                            fill="#095236"
                          >
                            {m.uniquePeopleCount}
                          </text>
                        )}
                        <text
                          x={x + barW / 2}
                          y="132"
                          textAnchor="middle"
                          fontSize="9.5"
                          fill="#475569"
                        >
                          {m.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>
          </div>

          {/* Top Affiliations Pill Summary */}
          {activeSummary.topAffiliations.length > 0 && (
            <div className="history-aff-strip">
              <span className="history-aff-title">สังกัดยอดสูงสุดในปี พ.ศ. {effectiveSelectedYear}:</span>
              <div className="history-aff-chips">
                {activeSummary.topAffiliations.map((aff) => (
                  <button
                    key={aff.affiliation}
                    type="button"
                    className="history-aff-chip"
                    onClick={() => setSearchQuery(aff.affiliation === 'ไม่ระบุสังกัด' ? '' : aff.affiliation)}
                    title={`คลิกเพื่อค้นหารายชื่อจาก ${aff.affiliation}`}
                  >
                    <span>{aff.affiliation}</span>
                    <strong>{aff.uniquePeopleCount} คน</strong>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* DRILLDOWN TABLE: PEOPLE IN SELECTED YEAR OR AUDIT TIMELINE */}
      <section className="panel-card" aria-label="ตารางตรวจสอบประวัติย้อนหลัง">
        <div className="panel-header">
          <div className="segmented-control" role="tablist" aria-label="โหมดดูประวัติย้อนหลัง">
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'annual_people'}
              className={`segmented-btn ${subTab === 'annual_people' ? 'active' : ''}`}
              onClick={() => setSubTab('annual_people')}
            >
              <Users size={14} /> รายชื่อผู้ทำบัตรปี {effectiveSelectedYear} ({annualPeople.length} คน)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'audit_logs'}
              className={`segmented-btn ${subTab === 'audit_logs' ? 'active' : ''}`}
              onClick={() => setSubTab('audit_logs')}
            >
              <History size={14} /> ประวัติการลงข้อมูล/ออกบัตร ({filteredLogs.length})
            </button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              disabled={!canExport}
              onClick={async () => {
                await exportAnnualIssuanceReportExcel(cards, issuanceLogs, effectiveSelectedYear);
                onNotify('success', `ส่งออกรายงานเฉพาะปี พ.ศ. ${effectiveSelectedYear} แล้ว`);
              }}
            >
              <Download size={13} /> โหลด Excel ปี {effectiveSelectedYear}
            </button>
            {canDelete && issuanceLogs.length > 0 && (
              <button
                type="button"
                className="btn btn-danger-outline btn-sm"
                onClick={onClearHistoryLogs}
              >
                <Trash2 size={13} /> ล้างสมุดบันทึก
              </button>
            )}
          </div>
        </div>

        <div className="panel-body form-stack">
          {/* Search & Sub-filters */}
          <div className="toolbar-row">
            <div className="search-input-wrap">
              <Search size={16} className="search-input-icon" />
              <input
                type="search"
                className="search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาชื่อ-สกุล, เลขที่บัตร, เลขประจำตัวประชาชน, สังกัด หรือชื่อเจ้าหน้าที่..."
              />
              {searchQuery && (
                <button
                  type="button"
                  className="search-clear-btn"
                  onClick={() => setSearchQuery('')}
                  aria-label="ล้างคำค้นหา"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            {subTab === 'annual_people' ? (
              <select
                className="input-control"
                style={{ width: 'auto', minWidth: 190 }}
                value={personStatusFilter}
                onChange={(e) =>
                  setPersonStatusFilter(
                    e.target.value as 'all' | 'issued' | 'registered_only' | 'removed',
                  )
                }
                aria-label="กรองสถานะรายชื่อ"
              >
                <option value="all">ทุกสถานะ ({annualPeople.length} คน)</option>
                <option value="issued">สั่งพิมพ์/โหลดบัตรแล้ว</option>
                <option value="registered_only">ลงทะเบียนแล้ว (ยังไม่เคยพิมพ์)</option>
                <option value="removed">มีประวัติ (ลบจากทะเบียนปัจจุบันแล้ว)</option>
              </select>
            ) : (
              <select
                className="input-control"
                style={{ width: 'auto', minWidth: 190 }}
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value as 'all' | IssuanceActionType)}
                aria-label="กรองประเภทกิจกรรม"
              >
                <option value="all">ทุกประเภทกิจกรรม</option>
                {(Object.keys(ACTION_META) as IssuanceActionType[]).map((k) => (
                  <option key={k} value={k}>
                    {ACTION_META[k].label}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* SUB-TAB 1: DEDUPLICATED PEOPLE IN SELECTED BE YEAR */}
          {subTab === 'annual_people' &&
            (filteredAnnualPeople.length === 0 ? (
              <div className="empty-state">
                <p style={{ margin: 0, fontWeight: 700, color: 'var(--ink-strong)' }}>
                  ไม่พบรายชื่อผู้ทำบัตรในปี พ.ศ. {effectiveSelectedYear}
                </p>
                <p style={{ margin: '6px 0 0', fontSize: 12.5, color: 'var(--ink-muted)' }}>
                  ลองเปลี่ยนปี พ.ศ. หรือกดปุ่ม “ลงยอดปีที่ผ่านมา” เพื่อเพิ่มข้อมูลอ้างอิงย้อนหลัง
                </p>
              </div>
            ) : (
              <>
                <div className="table-scroll-wrap registry-desktop-only">
                  <table className="registry-table">
                    <thead>
                      <tr>
                        <th>เลขที่บัตร</th>
                        <th>ชื่อ - สกุล / เลข ปชช.</th>
                        <th>สังกัด / เขต</th>
                        <th>วันที่ออกบัตร</th>
                        <th>จำนวนออกเอกสาร</th>
                        <th>อัปเดตล่าสุด</th>
                        <th style={{ textAlign: 'right' }}>ตรวจสอบ / ดำเนินการ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredAnnualPeople.map((person) => {
                        const activeCard = cardLookupById.get(person.latestCardId);
                        return (
                          <tr key={person.personKey}>
                            <td style={{ fontWeight: 700 }}>
                              {person.cardNumber || <span style={{ color: 'var(--ink-subtle)' }}>—</span>}
                            </td>
                            <td>
                              <div style={{ fontWeight: 600, color: 'var(--ink-strong)' }}>
                                {person.fullName}
                                {!person.stillInRegistry && (
                                  <span className="history-removed-tag">ลบจากทะเบียนแล้ว</span>
                                )}
                              </div>
                              <div className="mono" style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                                {person.citizenId || 'ไม่ระบุเลข ปชช.'}
                              </div>
                            </td>
                            <td>
                              <div>{person.affiliation || '—'}</div>
                              {person.district && (
                                <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                                  เขต{person.district}
                                </div>
                              )}
                            </td>
                            <td style={{ fontSize: 12 }}>
                              <div>ออก: {formatDisplayDateBE(person.issueDate)}</div>
                              <div style={{ color: 'var(--ink-muted)' }}>
                                หมด: {formatDisplayDateBE(person.expiryDate)}
                              </div>
                            </td>
                            <td>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                <span className="status-badge active">
                                  บัตร {person.cardsIssuedCount} ครั้ง
                                </span>
                                <span className="status-badge expiring_soon">
                                  ใบรับรอง {person.certsIssuedCount} ครั้ง
                                </span>
                              </div>
                            </td>
                            <td style={{ fontSize: 12 }}>
                              <div>
                                {person.lastActionAt
                                  ? new Date(person.lastActionAt).toLocaleString('th-TH', {
                                      dateStyle: 'short',
                                      timeStyle: 'short',
                                    })
                                  : '—'}
                              </div>
                              <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                                โดย {person.lastOperator}
                              </div>
                            </td>
                            <td>
                              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 4 }}>
                                <button
                                  type="button"
                                  className="btn btn-soft btn-sm"
                                  onClick={() => setInspectPerson(person)}
                                >
                                  <Clock size={13} /> ประวัติ ({person.logs.length})
                                </button>
                                {activeCard && (
                                  <>
                                    <button
                                      type="button"
                                      className="btn btn-secondary btn-sm"
                                      onClick={() => onOpenCardInStudio(activeCard)}
                                      title="เปิดข้อมูลนี้ในสตูดิโอ"
                                    >
                                      <Edit3 size={13} />
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-gold btn-sm"
                                      disabled={!canPrint}
                                      onClick={() => onPrintSingleCard(activeCard)}
                                      title="สั่งพิมพ์บัตรนี้ซ้ำ"
                                    >
                                      <Printer size={13} />
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="registry-mobile-list">
                  {filteredAnnualPeople.map((person) => {
                    const activeCard = cardLookupById.get(person.latestCardId);
                    return (
                      <div key={person.personKey} className="registry-mobile-card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--ink-strong)' }}>
                              {person.fullName}
                            </div>
                            <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                              {person.cardNumber || 'ไม่มีเลข'} · {person.affiliation}
                            </div>
                          </div>
                          <span className="status-badge active">
                            บัตร {person.cardsIssuedCount} / ใบ {person.certsIssuedCount}
                          </span>
                        </div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="btn btn-soft btn-sm"
                            style={{ flex: 1 }}
                            onClick={() => setInspectPerson(person)}
                          >
                            <Clock size={13} /> ดูประวัติ ({person.logs.length})
                          </button>
                          {activeCard && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => onOpenCardInStudio(activeCard)}
                            >
                              <Edit3 size={13} /> เปิดดู
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            ))}

          {/* SUB-TAB 2: CHRONOLOGICAL AUDIT TIMELINE */}
          {subTab === 'audit_logs' &&
            (filteredLogs.length === 0 ? (
              <div className="empty-state">
                <p style={{ margin: 0, fontWeight: 700, color: 'var(--ink-strong)' }}>
                  ไม่พบประวัติกิจกรรมในปี พ.ศ. {effectiveSelectedYear}
                </p>
              </div>
            ) : (
              <div className="table-scroll-wrap">
                <table className="registry-table">
                  <thead>
                    <tr>
                      <th>วัน-เวลา</th>
                      <th>กิจกรรม</th>
                      <th>เลขที่บัตร</th>
                      <th>ชื่อ - สกุล / สังกัด</th>
                      <th>ผู้ดำเนินการ</th>
                      <th>หมายเหตุ</th>
                      {canDelete && <th style={{ textAlign: 'right' }}>ลบ</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLogs.slice(0, 200).map((log) => {
                      const meta = ACTION_META[log.action] || {
                        label: log.action,
                        tone: 'slate',
                      };
                      return (
                        <tr key={log.id}>
                          <td style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
                            {new Date(log.timestamp).toLocaleString('th-TH', {
                              dateStyle: 'short',
                              timeStyle: 'short',
                            })}
                          </td>
                          <td>
                            <span className={`history-action-badge tone-${meta.tone}`}>
                              {meta.label}
                            </span>
                          </td>
                          <td style={{ fontWeight: 700 }}>{log.cardNumber || '—'}</td>
                          <td>
                            <div style={{ fontWeight: 600 }}>{log.fullName}</div>
                            <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                              {log.affiliation}
                            </div>
                          </td>
                          <td style={{ fontSize: 12, fontWeight: 600 }}>{log.operatorUsername}</td>
                          <td style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{log.note || '—'}</td>
                          {canDelete && (
                            <td style={{ textAlign: 'right' }}>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => onDeleteLogEntry(log.id)}
                                aria-label="ลบประวัติรายการนี้"
                              >
                                <Trash2 size={13} />
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ))}
        </div>
      </section>

      {/* PERSON HISTORY INSPECTOR MODAL */}
      {inspectPerson && (
        <div
          className="modal-backdrop no-print"
          role="dialog"
          aria-modal="true"
          aria-label={`ประวัติย้อนหลัง ${inspectPerson.fullName}`}
          onClick={() => setInspectPerson(null)}
        >
          <div className="modal-dialog wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">ประวัติย้อนหลังรายบุคคล: {inspectPerson.fullName}</h3>
                <p className="panel-subtitle">
                  ปี พ.ศ. {effectiveSelectedYear} · เลขบัตร {inspectPerson.cardNumber || '—'} ·{' '}
                  {inspectPerson.affiliation}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setInspectPerson(null)}
              >
                ปิด
              </button>
            </div>
            <div className="modal-body form-stack">
              <div className="form-grid-2">
                <div className="history-mini-stat">
                  <span>ออกบัตร (พิมพ์/PNG)</span>
                  <strong>{inspectPerson.cardsIssuedCount} ครั้ง</strong>
                </div>
                <div className="history-mini-stat">
                  <span>ออกใบรับรอง (พิมพ์/PNG)</span>
                  <strong>{inspectPerson.certsIssuedCount} ครั้ง</strong>
                </div>
              </div>

              {inspectPerson.logs.length === 0 ? (
                <div className="empty-state">
                  <p style={{ margin: 0, fontSize: 13 }}>
                    มีรายชื่อในฐานข้อมูลปี พ.ศ. {effectiveSelectedYear} (ยังไม่มีรายการบันทึกกิจกรรมเพิ่มเติม)
                  </p>
                </div>
              ) : (
                <div className="history-timeline-list">
                  {inspectPerson.logs.map((entry) => {
                    const meta = ACTION_META[entry.action];
                    return (
                      <div key={entry.id} className="history-timeline-item">
                        <span className={`history-action-badge tone-${meta.tone}`}>{meta.label}</span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--ink-strong)' }}>
                            {entry.note || meta.label}
                          </div>
                          <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                            ผู้ทำรายการ: {entry.operatorUsername} · เลขที่ {entry.cardNumber || '—'} ·{' '}
                            {new Date(entry.timestamp).toLocaleString('th-TH')}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MANUAL / RETROACTIVE BACKFILL MODAL */}
      {backfillOpen && (
        <div
          className="modal-backdrop no-print"
          role="dialog"
          aria-modal="true"
          aria-label="ลงบันทึกยอดการออกบัตรย้อนหลัง"
          onClick={() => setBackfillOpen(false)}
        >
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">ลงบันทึกข้อมูล/ยอดออกบัตรย้อนหลัง</h3>
                <p className="panel-subtitle">
                  เพิ่มรายการย้อนหลังสำหรับปี พ.ศ. ก่อนหน้า เพื่อใช้สรุปยอดประจำปีได้ครบถ้วน
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setBackfillOpen(false)}
                aria-label="ปิด"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmitBackfill} className="modal-body form-stack">
              <div className="form-grid-2">
                <div className="field-group">
                  <label className="field-label" htmlFor="bf-year">
                    ปี พ.ศ. ที่ออกบัตร <span className="field-required">*</span>
                  </label>
                  <input
                    id="bf-year"
                    type="text"
                    inputMode="numeric"
                    className="input-control"
                    value={bfBeYear}
                    onChange={(e) => setBfBeYear(e.target.value)}
                    placeholder="เช่น 2568"
                    required
                  />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="bf-doc">
                    เอกสารที่ออกให้
                  </label>
                  <select
                    id="bf-doc"
                    className="input-control"
                    value={bfDocType}
                    onChange={(e) => setBfDocType(e.target.value as IssuanceDocumentType)}
                  >
                    <option value="card_and_cert">ทั้งบัตร อสส. และใบรับรอง</option>
                    <option value="card">เฉพาะบัตรประจำตัว อสส.</option>
                    <option value="certificate">เฉพาะใบรับรองการอบรม</option>
                    <option value="registry">ลงทะเบียนอย่างเดียว</option>
                  </select>
                </div>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="bf-name">
                  ชื่อ - สกุล <span className="field-required">*</span>
                </label>
                <input
                  id="bf-name"
                  type="text"
                  className="input-control"
                  value={bfFullName}
                  onChange={(e) => setBfFullName(e.target.value)}
                  placeholder="เช่น นายวิชัย ใจอาสา"
                  required
                />
              </div>

              <div className="form-grid-2">
                <div className="field-group">
                  <label className="field-label" htmlFor="bf-cardno">
                    เลขที่บัตร
                  </label>
                  <input
                    id="bf-cardno"
                    type="text"
                    className="input-control"
                    value={bfCardNumber}
                    onChange={(e) => setBfCardNumber(e.target.value)}
                    placeholder={`0001/${bfBeYear || currentBeYear}`}
                  />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="bf-cid">
                    เลขประจำตัวประชาชน
                  </label>
                  <input
                    id="bf-cid"
                    type="text"
                    inputMode="numeric"
                    className="input-control"
                    value={bfCitizenId}
                    onChange={(e) => setBfCitizenId(formatCitizenId(e.target.value))}
                    placeholder="1-xxxx-xxxxx-xx-x"
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="field-group">
                  <label className="field-label" htmlFor="bf-aff">
                    สังกัด / ศูนย์ฯ
                  </label>
                  <input
                    id="bf-aff"
                    type="text"
                    className="input-control"
                    value={bfAffiliation}
                    onChange={(e) => setBfAffiliation(e.target.value)}
                    placeholder="เช่น ศูนย์บริการสาธารณสุข 12"
                  />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="bf-dist">
                    เขตพื้นที่
                  </label>
                  <input
                    id="bf-dist"
                    type="text"
                    className="input-control"
                    value={bfDistrict}
                    onChange={(e) => setBfDistrict(e.target.value)}
                    placeholder="เช่น บางกะปิ"
                  />
                </div>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="bf-note">
                  หมายเหตุ
                </label>
                <input
                  id="bf-note"
                  type="text"
                  className="input-control"
                  value={bfNote}
                  onChange={(e) => setBfNote(e.target.value)}
                  placeholder="เช่น รุ่นอบรมย้อนหลัง ปี 2568"
                />
              </div>

              <div className="modal-footer" style={{ margin: '6px -18px -18px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setBackfillOpen(false)}
                >
                  ยกเลิก
                </button>
                <button type="submit" className="btn btn-primary">
                  <Plus size={14} /> บันทึกลงฐานข้อมูล
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
