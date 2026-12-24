import {
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileUp,
  Hash,
  SearchCheck,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { useRef, useState } from 'react';
import type { AppSettings, ImportRowPreview, VolunteerCard } from '../types/card';
import {
  downloadExcelTemplate,
  exportBackupJson,
  exportCardsCsv,
  exportCardsExcel,
  parseImportJson,
  parseImportSpreadsheet,
} from '../utils/excelAndBackup';
import { formatDisplayDateBE } from '../utils/thaiFormat';

interface BatchImportWorkspaceProps {
  cards: VolunteerCard[];
  settings: AppSettings;
  onCommitImport: (selectedCards: VolunteerCard[]) => void;
  onAutoNumberAll: () => void;
  onComputeMissingExpiry: () => void;
  onCheckDuplicates: () => void;
  onLoadDemo5: () => void;
  onNotify: (type: 'success' | 'info' | 'warning' | 'error', message: string) => void;
}

export function BatchImportWorkspace({
  cards,
  settings,
  onCommitImport,
  onAutoNumberAll,
  onComputeMissingExpiry,
  onCheckDuplicates,
  onLoadDemo5,
  onNotify,
}: BatchImportWorkspaceProps) {
  const spreadsheetInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [importPreview, setImportPreview] = useState<ImportRowPreview[]>([]);
  const [importFileName, setImportFileName] = useState<string>('');

  async function processFile(file: File) {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    try {
      if (ext === 'json') {
        const rows = await parseImportJson(file, cards);
        if (rows.length === 0) {
          onNotify('warning', 'ไม่พบข้อมูลบัตรที่ถูกต้องในไฟล์ JSON');
          return;
        }
        setImportPreview(rows);
        setImportFileName(file.name);
        onNotify('info', `อ่านข้อมูลจาก ${file.name} สำเร็จ ${rows.length} รายการ — กรุณาตรวจสอบก่อนยืนยันนำเข้า`);
        return;
      }

      if (['xlsx', 'xls', 'csv'].includes(ext)) {
        const rows = await parseImportSpreadsheet(file, cards, settings);
        if (rows.length === 0) {
          onNotify('warning', 'ไม่พบแถวข้อมูลที่มี “ชื่อ-สกุล” ในไฟล์นี้');
          return;
        }
        setImportPreview(rows);
        setImportFileName(file.name);
        onNotify('info', `อ่านข้อมูลจาก ${file.name} สำเร็จ ${rows.length} รายการ — กรุณาตรวจสอบก่อนยืนยันนำเข้า`);
        return;
      }

      onNotify('error', 'รองรับเฉพาะไฟล์ .xlsx, .xls, .csv หรือ .json เท่านั้น');
    } catch (err) {
      console.error(err);
      onNotify('error', 'ไม่สามารถอ่านไฟล์ได้ กรุณาตรวจสอบรูปแบบไฟล์');
    }
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  }

  function togglePreviewRow(rowIndex: number) {
    setImportPreview((prev) =>
      prev.map((row) => (row.rowIndex === rowIndex ? { ...row, selected: !row.selected } : row)),
    );
  }

  function handleConfirmImport() {
    const chosen = importPreview.filter((r) => r.selected).map((r) => r.card);
    if (chosen.length === 0) {
      onNotify('warning', 'กรุณาเลือกอย่างน้อย 1 รายการก่อนนำเข้า');
      return;
    }
    onCommitImport(chosen);
    setImportPreview([]);
    setImportFileName('');
  }

  const selectedCount = importPreview.filter((r) => r.selected).length;

  return (
    <div className="form-stack">
      <div className="settings-grid">
        {/* IMPORT CARD */}
        <section className="panel-card">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">นำเข้าข้อมูลจำนวนมาก (Excel / CSV / JSON)</h2>
              <p className="panel-subtitle">
                อ่านคอลัมน์ภาษาไทยและอังกฤษอัตโนมัติ แปลงวันที่ พ.ศ./ค.ศ. พร้อมตรวจสอบซ้ำก่อนบันทึก
              </p>
            </div>
          </div>

          <div className="panel-body form-stack">
            <input
              ref={spreadsheetInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.currentTarget.value = '';
                if (file) void processFile(file);
              }}
            />
            <input
              ref={jsonInputRef}
              type="file"
              accept=".json"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.currentTarget.value = '';
                if (file) void processFile(file);
              }}
            />

            <div
              className={`dropzone ${dragOver ? 'is-dragover' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => spreadsheetInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') spreadsheetInputRef.current?.click();
              }}
            >
              <UploadCloud size={34} color="var(--brand-primary)" style={{ margin: '0 auto 8px', display: 'block' }} />
              <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--ink-strong)' }}>
                ลากไฟล์ Excel / CSV / JSON มาวางที่นี่ หรือคลิกเพื่อเลือกไฟล์
              </div>
              <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--ink-muted)' }}>
                รองรับหัวคอลัมน์: เลขที่บัตร, เลขประจำตัวประชาชน, ชื่อ-สกุล, สังกัด, วันที่ออกบัตร, วันหมดอายุ
              </p>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => spreadsheetInputRef.current?.click()}
              >
                <FileUp size={15} /> อัปโหลด Excel / CSV
              </button>
              <button
                type="button"
                className="btn btn-soft"
                onClick={async () => {
                  await downloadExcelTemplate();
                  onNotify('success', 'ดาวน์โหลดแบบฟอร์ม Excel สำเร็จ');
                }}
              >
                <FileSpreadsheet size={15} /> ดาวน์โหลดเทมเพลต Excel
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => jsonInputRef.current?.click()}
              >
                กู้คืนจากไฟล์สำรอง JSON
              </button>
            </div>
          </div>
        </section>

        {/* EXPORT & BATCH TOOLS CARD */}
        <section className="panel-card">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">ส่งออกข้อมูล & เครื่องมือจัดการชุดข้อมูล</h2>
              <p className="panel-subtitle">
                ส่งออกทะเบียนเป็น Excel, CSV, ไฟล์สำรอง JSON หรือสั่งคำนวณค่าอัตโนมัติทั้งระบบ
              </p>
            </div>
          </div>

          <div className="panel-body form-stack">
            <div>
              <div className="field-label" style={{ marginBottom: 8 }}>
                ส่งออกข้อมูลทะเบียนทั้งหมด ({cards.length} รายการ)
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={cards.length === 0}
                  onClick={async () => {
                    await exportCardsExcel(cards, settings);
                    onNotify('success', `ส่งออก Excel ${cards.length} รายการแล้ว`);
                  }}
                >
                  <Download size={14} /> ส่งออก Excel (.xlsx)
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={cards.length === 0}
                  onClick={() => {
                    exportCardsCsv(cards);
                    onNotify('success', `ส่งออก CSV ${cards.length} รายการแล้ว`);
                  }}
                >
                  <Download size={14} /> ส่งออก CSV (UTF-8)
                </button>
                <button
                  type="button"
                  className="btn btn-soft"
                  disabled={cards.length === 0}
                  onClick={() => {
                    exportBackupJson(cards);
                    onNotify('success', `สำรองข้อมูล JSON ${cards.length} รายการแล้ว`);
                  }}
                >
                  <Download size={14} /> สำรองข้อมูล JSON
                </button>
              </div>
            </div>

            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 14 }}>
              <div className="field-label" style={{ marginBottom: 8 }}>
                เครื่องมือประมวลผลอัตโนมัติ
              </div>
              <div className="form-grid-2">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={cards.length === 0}
                  onClick={onAutoNumberAll}
                >
                  <Hash size={14} /> เติมเลขที่บัตรอัตโนมัติ
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={cards.length === 0}
                  onClick={onComputeMissingExpiry}
                >
                  <CalendarPlus size={14} /> คำนวณวันหมดอายุ +3 ปี
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={cards.length === 0}
                  onClick={onCheckDuplicates}
                >
                  <SearchCheck size={14} /> ตรวจเลขประชาชนซ้ำ
                </button>
                <button type="button" className="btn btn-gold" onClick={onLoadDemo5}>
                  <Sparkles size={14} /> เพิ่มข้อมูลทดสอบ 5 คน
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* IMPORT PREVIEW & VALIDATION TABLE */}
      {importPreview.length > 0 && (
        <section className="panel-card" aria-label="ตรวจสอบข้อมูลก่อนนำเข้า">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">
                ตรวจสอบความถูกต้องก่อนนำเข้า: {importFileName}
              </h3>
              <p className="panel-subtitle">
                เลือกนำเข้า {selectedCount} จาก {importPreview.length} แถวที่พบ
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setImportPreview([]);
                  setImportFileName('');
                }}
              >
                ยกเลิกไฟล์นี้
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={selectedCount === 0}
                onClick={handleConfirmImport}
              >
                <CheckCircle2 size={14} /> ยืนยันนำเข้า ({selectedCount} รายการ)
              </button>
            </div>
          </div>

          <div className="table-scroll-wrap">
            <table className="registry-table">
              <thead>
                <tr>
                  <th style={{ width: 42 }}>เลือก</th>
                  <th>แถว</th>
                  <th>เลขที่บัตร</th>
                  <th>ชื่อ - สกุล</th>
                  <th>เลขประจำตัวประชาชน</th>
                  <th>สังกัด</th>
                  <th>วันออก / หมดอายุ</th>
                  <th>ผลการตรวจสอบ</th>
                </tr>
              </thead>
              <tbody>
                {importPreview.map((row) => (
                  <tr key={row.rowIndex} className={row.selected ? 'is-selected' : undefined}>
                    <td>
                      <input
                        type="checkbox"
                        checked={row.selected}
                        onChange={() => togglePreviewRow(row.rowIndex)}
                        style={{ width: 16, height: 16, accentColor: 'var(--brand-primary)' }}
                      />
                    </td>
                    <td>{row.rowIndex}</td>
                    <td>{row.card.cardNumber || '—'}</td>
                    <td style={{ fontWeight: 600 }}>{row.card.fullName}</td>
                    <td className="mono">{row.card.citizenId || '—'}</td>
                    <td>{row.card.affiliation || '—'}</td>
                    <td style={{ fontSize: 12 }}>
                      {formatDisplayDateBE(row.card.issueDate)} → {formatDisplayDateBE(row.card.expiryDate)}
                    </td>
                    <td>
                      {row.warnings.length === 0 ? (
                        <span className="status-badge active">
                          <CheckCircle2 size={12} /> ข้อมูลสมบูรณ์
                        </span>
                      ) : (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                          {row.warnings.map((w) => (
                            <span key={w} className="status-badge expiring_soon">
                              <AlertTriangle size={11} /> {w}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
