import {
  CalendarPlus,
  CheckSquare,
  Copy,
  Download,
  Edit3,
  FileArchive,
  Hash,
  Printer,
  Search,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { UserPermissions } from '../types/auth';
import type { CardStatus, PrintLayoutMode, VolunteerCard } from '../types/card';
import { ALL_PERMISSIONS_TRUE } from '../utils/auth';
import {
  compareCardNumbers,
  extractDigits,
  formatDisplayDateBE,
  getCardStatus,
  getDaysUntilExpiry,
  toArabicDigits,
} from '../utils/thaiFormat';

interface RegistryWorkspaceProps {
  cards: VolunteerCard[];
  selectedIds: string[];
  printLayout: PrintLayoutMode;
  initialFilter?: 'all' | 'attention' | CardStatus | 'no_photo';
  permissions?: UserPermissions;
  onEditCard: (card: VolunteerCard) => void;
  onDuplicateCard: (card: VolunteerCard) => void;
  onDeleteCard: (card: VolunteerCard) => void;
  onDeleteSelected: () => void;
  onToggleSelect: (id: string) => void;
  onSetSelection: (ids: string[]) => void;
  onPrintSelectedCards: () => void;
  onPrintSelectedCertificates: () => void;
  onDownloadSelectedCardsZip: () => void;
  onDownloadSelectedCertificatesZip: () => void;
  onDownloadSingleCertificatePng: (card: VolunteerCard) => void;
  onPrintSingleCertificate: (card: VolunteerCard) => void;
  onDownloadCardPairPng: (card: VolunteerCard) => void;
  onAutoNumberMissing: () => void;
  onExtendExpirySelected: () => void;
  onLoadDemoBatch: () => void;
}

type StatusFilter = 'all' | 'attention' | CardStatus | 'no_photo';
type SortOption = 'updated' | 'cardNumber' | 'fullName' | 'expiry';

const STATUS_LABELS: Record<CardStatus, string> = {
  active: 'ใช้งานปกติ',
  expiring_soon: 'ใกล้หมดอายุ',
  expired: 'หมดอายุแล้ว',
  needs_photo: 'รอรูปถ่าย',
  incomplete: 'ข้อมูลไม่ครบ',
};

export function RegistryWorkspace({
  cards,
  selectedIds,
  printLayout,
  initialFilter = 'all',
  permissions = ALL_PERMISSIONS_TRUE,
  onEditCard,
  onDuplicateCard,
  onDeleteCard,
  onDeleteSelected,
  onToggleSelect,
  onSetSelection,
  onPrintSelectedCards,
  onPrintSelectedCertificates,
  onDownloadSelectedCardsZip,
  onDownloadSelectedCertificatesZip,
  onDownloadSingleCertificatePng,
  onPrintSingleCertificate,
  onDownloadCardPairPng,
  onAutoNumberMissing,
  onExtendExpirySelected,
  onLoadDemoBatch,
}: RegistryWorkspaceProps) {
  const canEdit = Boolean(permissions.createEditCards);
  const canDelete = Boolean(permissions.deleteCards);
  const canPrint = Boolean(permissions.printAndExport);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(initialFilter);
  const [affiliationFilter, setAffiliationFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('cardNumber');

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const perPage = printLayout === 'duplex-separate' ? 10 : 5;

  const filterCounts = useMemo(() => {
    const counts: Record<StatusFilter, number> = {
      all: cards.length,
      attention: 0,
      active: 0,
      expiring_soon: 0,
      expired: 0,
      needs_photo: 0,
      no_photo: 0,
      incomplete: 0,
    };
    for (const c of cards) {
      const st = getCardStatus(c);
      counts[st] += 1;
      if (!c.photo) counts.no_photo += 1;
      const days = getDaysUntilExpiry(c.expiryDate);
      if (days !== null && days <= 90) counts.attention += 1;
    }
    return counts;
  }, [cards]);

  const affiliations = useMemo(() => {
    const set = new Set<string>();
    cards.forEach((c) => {
      if (c.affiliation.trim()) set.add(c.affiliation.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'th'));
  }, [cards]);

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const qDigits = extractDigits(searchQuery);

    const list = cards.filter((card) => {
      if (statusFilter === 'no_photo' || statusFilter === 'needs_photo') {
        if (card.photo) return false;
      } else if (statusFilter === 'attention') {
        const days = getDaysUntilExpiry(card.expiryDate);
        if (days === null || days > 90) return false;
      } else if (statusFilter !== 'all') {
        if (getCardStatus(card) !== statusFilter) return false;
      }

      if (affiliationFilter !== 'all' && card.affiliation.trim() !== affiliationFilter) {
        return false;
      }

      if (!q) return true;

      const searchable = [
        card.fullName,
        card.cardNumber,
        toArabicDigits(card.cardNumber),
        card.citizenId,
        card.affiliation,
        card.position,
        card.district || '',
      ]
        .join(' ')
        .toLowerCase();

      if (searchable.includes(q)) return true;
      if (qDigits && extractDigits(card.citizenId).includes(qDigits)) return true;
      if (qDigits && extractDigits(card.cardNumber).includes(qDigits)) return true;
      return false;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'cardNumber') {
        return compareCardNumbers(a.cardNumber, b.cardNumber);
      }
      if (sortBy === 'fullName') {
        return a.fullName.localeCompare(b.fullName, 'th');
      }
      if (sortBy === 'expiry') {
        return (a.expiryDate || '9999').localeCompare(b.expiryDate || '9999');
      }
      return (b.updatedAt || '').localeCompare(a.updatedAt || '');
    });
  }, [cards, searchQuery, statusFilter, affiliationFilter, sortBy]);

  const allVisibleSelected =
    filteredCards.length > 0 && filteredCards.every((c) => selectedSet.has(c.id));

  function handleSelectNextBatch() {
    const unselectedVisible = filteredCards.filter((c) => !selectedSet.has(c.id));
    if (unselectedVisible.length === 0) {
      onSetSelection(filteredCards.slice(0, perPage).map((c) => c.id));
      return;
    }
    const nextGroup = unselectedVisible.slice(0, perPage).map((c) => c.id);
    onSetSelection(Array.from(new Set([...selectedIds, ...nextGroup])));
  }

  return (
    <section className="panel-card" aria-label="ทะเบียนบัตร อสส.">
      <div className="panel-header">
        <div>
          <div className="panel-title-row">
            <h2 className="panel-title">ทะเบียนผู้ได้รับมอบหมาย (อสส.)</h2>
            <span className="cat-badge work">หมวดทำงาน · พิมพ์ชุด</span>
          </div>
          <p className="panel-subtitle">
            ค้นหา กรองสถานะ เลือกพิมพ์แบบชุด A4 ({perPage} ใบ/แผ่น) หรือส่งออกเอกสารรายบุคคล
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleSelectNextBatch}
            disabled={filteredCards.length === 0}
            title={`เลือกเพิ่มอีก ${perPage} คนให้เต็มหน้า A4 พอดี`}
          >
            เลือก {perPage} คน (1 แผ่น A4)
          </button>
          <button
            type="button"
            className="btn btn-soft btn-sm"
            onClick={onAutoNumberMissing}
            disabled={!canEdit || cards.length === 0}
          >
            <Hash size={14} /> เติมเลขที่บัตรที่ว่าง
          </button>
        </div>
      </div>

      <div className="panel-body form-stack">
        {/* Search & Filters */}
        <div className="toolbar-row">
          <div className="search-input-wrap">
            <Search size={16} className="search-input-icon" />
            <input
              type="search"
              className="search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อ-สกุล, เลขที่บัตร, เลขประจำตัวประชาชน หรือสังกัด..."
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

          <select
            className="input-control"
            style={{ width: 'auto', minWidth: 180 }}
            value={affiliationFilter}
            onChange={(e) => setAffiliationFilter(e.target.value)}
            aria-label="กรองตามสังกัด"
          >
            <option value="all">ทุกสังกัด ({cards.length})</option>
            {affiliations.map((aff) => (
              <option key={aff} value={aff}>
                {aff}
              </option>
            ))}
          </select>

          <select
            className="input-control"
            style={{ width: 'auto', minWidth: 165 }}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label="เรียงลำดับ"
          >
            <option value="cardNumber">เรียงตามเลขที่บัตร</option>
            <option value="fullName">เรียงตามชื่อ ก-ฮ</option>
            <option value="expiry">เรียงตามวันหมดอายุ</option>
            <option value="updated">แก้ไขล่าสุด</option>
          </select>
        </div>

        {/* Status Filter Pills */}
        <div className="filter-pills">
          {(
            [
              ['all', 'ทั้งหมด', filterCounts.all],
              ['active', 'ใช้งานปกติ', filterCounts.active],
              ['attention', 'ใกล้หมดอายุ / หมดอายุ', filterCounts.attention],
              ['no_photo', 'รอรูปถ่าย', filterCounts.no_photo],
              ['incomplete', 'ข้อมูลไม่ครบ', filterCounts.incomplete],
            ] as [StatusFilter, string, number][]
          ).map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              className={`filter-pill ${statusFilter === key ? 'active' : ''}`}
              onClick={() => setStatusFilter(key)}
            >
              <span>{label}</span>
              <span style={{ opacity: 0.78, fontSize: 11 }}>({count})</span>
            </button>
          ))}
        </div>

        {/* Batch Action Bar */}
        {selectedIds.length > 0 && (
          <div className="batch-action-bar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <strong style={{ fontSize: 13.5, color: 'var(--brand-primary)' }}>
                เลือกอยู่ {selectedIds.length} รายการ (
                {Math.ceil(selectedIds.length / perPage)} หน้า A4)
              </strong>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => onSetSelection([])}
              >
                ยกเลิกการเลือก
              </button>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              <button
                type="button"
                className="btn btn-dark btn-sm"
                disabled={!canPrint}
                onClick={onPrintSelectedCards}
              >
                <Printer size={14} /> พิมพ์บัตร A4 ({selectedIds.length})
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={!canPrint}
                onClick={onDownloadSelectedCardsZip}
              >
                <FileArchive size={14} /> โหลดบัตร PNG/ZIP
              </button>
              <button
                type="button"
                className="btn btn-gold btn-sm"
                disabled={!canPrint}
                onClick={onPrintSelectedCertificates}
              >
                <Printer size={14} /> พิมพ์ใบรับรอง ({selectedIds.length})
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={!canPrint}
                onClick={onDownloadSelectedCertificatesZip}
              >
                <FileArchive size={14} /> โหลดใบรับรอง PNG/ZIP
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={!canEdit}
                onClick={onExtendExpirySelected}
              >
                <CalendarPlus size={14} /> ต่ออายุ +3 ปี
              </button>
              <button
                type="button"
                className="btn btn-danger-outline btn-sm"
                disabled={!canDelete}
                onClick={onDeleteSelected}
              >
                <Trash2 size={14} /> ลบที่เลือก
              </button>
            </div>
          </div>
        )}

        {/* Table or Empty State */}
        {cards.length === 0 ? (
          <div className="empty-state">
            <p style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--ink-strong)' }}>
              ยังไม่มีข้อมูลบัตร อสส. ในระบบ
            </p>
            <p style={{ margin: '6px 0 16px', fontSize: 13, color: 'var(--ink-muted)' }}>
              เพิ่มข้อมูลที่แท็บ “สตูดิโอออกบัตร”, นำเข้าจาก Excel หรือโหลดชุดตัวอย่าง 5 รายการเพื่อเริ่มต้นทันที
            </p>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!canEdit}
              onClick={onLoadDemoBatch}
            >
              <Sparkles size={15} /> โหลดชุดข้อมูลตัวอย่าง 5 คน
            </button>
          </div>
        ) : filteredCards.length === 0 ? (
          <div className="empty-state">
            <p style={{ margin: 0, fontWeight: 600, color: 'var(--ink-body)' }}>
              ไม่พบรายการที่ตรงกับเงื่อนไขการค้นหา
            </p>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ marginTop: 12 }}
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('all');
                setAffiliationFilter('all');
              }}
            >
              ล้างตัวกรองทั้งหมด
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="table-scroll-wrap registry-desktop-only">
              <table className="registry-table">
                <thead>
                  <tr>
                    <th style={{ width: 42 }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ padding: 4 }}
                        onClick={() => {
                          if (allVisibleSelected) {
                            const visibleIds = new Set(filteredCards.map((c) => c.id));
                            onSetSelection(selectedIds.filter((id) => !visibleIds.has(id)));
                          } else {
                            onSetSelection(
                              Array.from(
                                new Set([...selectedIds, ...filteredCards.map((c) => c.id)]),
                              ),
                            );
                          }
                        }}
                        aria-label={
                          allVisibleSelected ? 'ยกเลิกเลือกทั้งหมดในตาราง' : 'เลือกทั้งหมดในตาราง'
                        }
                      >
                        {allVisibleSelected ? (
                          <CheckSquare size={16} color="var(--brand-primary)" />
                        ) : (
                          <Square size={16} />
                        )}
                      </button>
                    </th>
                    <th>รูป / เลขที่บัตร</th>
                    <th>ชื่อ - สกุล / เลขประชาชน</th>
                    <th>สังกัด</th>
                    <th>วันออกบัตร - หมดอายุ</th>
                    <th>สถานะ</th>
                    <th style={{ textAlign: 'right' }}>เครื่องมือ</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCards.map((card) => {
                    const status = getCardStatus(card);
                    const daysLeft = getDaysUntilExpiry(card.expiryDate);
                    const isSelected = selectedSet.has(card.id);

                    return (
                      <tr key={card.id} className={isSelected ? 'is-selected' : undefined}>
                        <td>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => onToggleSelect(card.id)}
                            aria-label={`เลือก ${card.fullName}`}
                            style={{
                              width: 16,
                              height: 16,
                              accentColor: 'var(--brand-primary)',
                              cursor: 'pointer',
                            }}
                          />
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <div className="table-avatar">
                              {card.photo ? <img src={card.photo} alt="" /> : 'อสส'}
                            </div>
                            <div>
                              <div style={{ fontWeight: 700, color: 'var(--ink-strong)' }}>
                                {card.cardNumber || (
                                  <span style={{ color: 'var(--ink-subtle)' }}>ยังไม่กำหนด</span>
                                )}
                              </div>
                              <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                                {card.photo ? 'มีรูปถ่ายแล้ว' : 'ขาดรูปถ่าย'}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, color: 'var(--ink-strong)' }}>
                            {card.fullName}
                          </div>
                          <div className="mono" style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                            {card.citizenId || 'ไม่ระบุเลขประชาชน'}
                          </div>
                        </td>
                        <td>
                          <div style={{ color: 'var(--ink-body)', maxWidth: 220 }}>
                            {card.affiliation || <span style={{ color: 'var(--ink-subtle)' }}>—</span>}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontSize: 12.5, color: 'var(--ink-body)' }}>
                            ออก: {formatDisplayDateBE(card.issueDate)}
                          </div>
                          <div
                            style={{
                              fontSize: 12,
                              color:
                                daysLeft !== null && daysLeft <= 90
                                  ? 'var(--status-warning-ink)'
                                  : 'var(--ink-muted)',
                            }}
                          >
                            หมด: {formatDisplayDateBE(card.expiryDate)}
                            {daysLeft !== null &&
                              daysLeft >= 0 &&
                              daysLeft <= 90 &&
                              ` (อีก ${daysLeft} วัน)`}
                            {daysLeft !== null && daysLeft < 0 && ` (เกิน ${Math.abs(daysLeft)} วัน)`}
                          </div>
                        </td>
                        <td>
                          <span className={`status-badge ${status}`}>{STATUS_LABELS[status]}</span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 4 }}>
                            <button
                              type="button"
                              className="btn btn-soft btn-sm"
                              onClick={() => onEditCard(card)}
                              title={canEdit ? 'แก้ไขและดูตัวอย่างในสตูดิโอ' : 'เปิดดูรายละเอียดและตัวอย่างในสตูดิโอ'}
                            >
                              <Edit3 size={13} /> {canEdit ? 'แก้ไข' : 'เปิดดู'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              disabled={!canPrint}
                              onClick={() => onDownloadCardPairPng(card)}
                              title="ดาวน์โหลดบัตรหน้า-หลัง PNG"
                              aria-label="ดาวน์โหลดบัตร PNG"
                            >
                              <Download size={13} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-gold btn-sm"
                              disabled={!canPrint}
                              onClick={() => onPrintSingleCertificate(card)}
                              title="พิมพ์ใบรับรอง A4"
                              aria-label="พิมพ์ใบรับรอง"
                            >
                              <Printer size={13} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              disabled={!canPrint}
                              onClick={() => onDownloadSingleCertificatePng(card)}
                              title="ดาวน์โหลดใบรับรอง PNG"
                              aria-label="ดาวน์โหลดใบรับรอง PNG"
                            >
                              PNG
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              disabled={!canEdit}
                              onClick={() => onDuplicateCard(card)}
                              title="ทำสำเนาเป็นรายการใหม่"
                              aria-label="ทำสำเนา"
                            >
                              <Copy size={13} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-sm"
                              disabled={!canDelete}
                              onClick={() => onDeleteCard(card)}
                              title="ลบรายการ"
                              aria-label="ลบ"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card Stack (Zero horizontal table scrolling on narrow viewports) */}
            <div className="registry-mobile-list">
              {filteredCards.map((card) => {
                const status = getCardStatus(card);
                const isSelected = selectedSet.has(card.id);
                return (
                  <div
                    key={card.id}
                    className={`registry-mobile-card ${isSelected ? 'is-selected' : ''}`}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleSelect(card.id)}
                        aria-label={`เลือก ${card.fullName}`}
                        style={{
                          width: 17,
                          height: 17,
                          accentColor: 'var(--brand-primary)',
                          flexShrink: 0,
                        }}
                      />
                      <div className="table-avatar">
                        {card.photo ? <img src={card.photo} alt="" /> : 'อสส'}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--ink-strong)' }}>
                          {card.fullName}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                          {card.cardNumber || 'ยังไม่กำหนดเลข'} · {card.affiliation || 'ไม่ระบุสังกัด'}
                        </div>
                      </div>
                      <span className={`status-badge ${status}`}>{STATUS_LABELS[status]}</span>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 11.5,
                        color: 'var(--ink-muted)',
                      }}
                    >
                      <span className="mono">{card.citizenId || 'ไม่มีเลข ปชช.'}</span>
                      <span>หมดอายุ: {formatDisplayDateBE(card.expiryDate)}</span>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-soft btn-sm"
                        style={{ flex: 1 }}
                        onClick={() => onEditCard(card)}
                      >
                        <Edit3 size={13} /> {canEdit ? 'แก้ไข' : 'เปิดดู'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={!canPrint}
                        onClick={() => onDownloadCardPairPng(card)}
                      >
                        <Download size={13} /> บัตร
                      </button>
                      <button
                        type="button"
                        className="btn btn-gold btn-sm"
                        disabled={!canPrint}
                        onClick={() => onPrintSingleCertificate(card)}
                      >
                        <Printer size={13} /> ใบรับรอง
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-outline btn-sm"
                        disabled={!canDelete}
                        onClick={() => onDeleteCard(card)}
                        aria-label="ลบ"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
