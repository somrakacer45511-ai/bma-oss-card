import {
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  FileUp,
  Hash,
  ImagePlus,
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
import {
  addYearsMinusOneDay,
  extractDigits,
  formatDisplayDateBE,
  getTodayIso,
  parseBulkThaiRosterText,
  toArabicDigits,
} from '../utils/thaiFormat';

interface BatchImportWorkspaceProps {
  cards: VolunteerCard[];
  settings: AppSettings;
  onCommitImport: (selectedCards: VolunteerCard[]) => void;
  onBatchAttachPhotos: (updates: Array<{ id: string; photo: string }>) => void;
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
  onBatchAttachPhotos,
  onAutoNumberAll,
  onComputeMissingExpiry,
  onCheckDuplicates,
  onLoadDemo5,
  onNotify,
}: BatchImportWorkspaceProps) {
  const spreadsheetInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const batchPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [importPreview, setImportPreview] = useState<ImportRowPreview[]>([]);
  const [importFileName, setImportFileName] = useState<string>('');
  const [pasteText, setPasteText] = useState<string>('');
  const [matchingPhotos, setMatchingPhotos] = useState(false);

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

  function handleParsePasteText() {
    const today = getTodayIso();
    const expiry = addYearsMinusOneDay(today, 3);
    const rows = parseBulkThaiRosterText(pasteText, today, expiry, cards);
    if (rows.length === 0) {
      onNotify('warning', 'กรุณาวางรายชื่ออย่างน้อย 1 บรรทัดก่อน');
      return;
    }
    setImportPreview(rows);
    setImportFileName('ข้อความที่วาง (LINE / ข้อความด่วน)');
    onNotify(
      'info',
      `แปลงข้อความสำเร็จ ${rows.length} รายชื่อ — กรุณาตรวจสอบตารางด้านล่างแล้วกดยืนยันนำเข้า`,
    );
  }

  async function cropPortraitToDataUrl(file: File): Promise<string> {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = url;
      });
      const tw = 283;
      const th = 342;
      const canvas = document.createElement('canvas');
      canvas.width = tw;
      canvas.height = th;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, tw, th);
      const scale = Math.max(tw / img.width, th / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      const dx = (tw - dw) / 2;
      // Bias crop slightly toward upper third so volunteer heads stay framed cleanly
      const dy = Math.min(0, (th - dh) * 0.28);
      ctx.drawImage(img, dx, dy, dw, dh);
      return canvas.toDataURL('image/jpeg', 0.9);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function handleBatchPhotoFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    if (cards.length === 0) {
      onNotify('warning', 'ยังไม่มีรายชื่อในทะเบียน กรุณานำเข้ารายชื่อก่อนจับคู่รูปถ่าย');
      return;
    }
    setMatchingPhotos(true);
    try {
      const updates: Array<{ id: string; photo: string }> = [];
      const unmatched: string[] = [];

      for (const file of Array.from(fileList)) {
        const baseName = file.name.replace(/\.[^.]+$/, '').trim();
        const arabicBase = toArabicDigits(baseName);
        const baseDigits = extractDigits(arabicBase);

        let matched =
          cards.find((c) => {
            const cidDigits = extractDigits(c.citizenId);
            return cidDigits.length === 13 && baseDigits.includes(cidDigits);
          }) ||
          cards.find((c) => {
            const cleanNo = toArabicDigits(c.cardNumber || '').replace(/\s+/g, '').trim();
            if (!cleanNo) return false;
            const noDigits = extractDigits(cleanNo);
            const noSlug = cleanNo.replace(/\//g, '_');
            const noDash = cleanNo.replace(/\//g, '-');
            const seqPart = cleanNo.split('/')[0] || '';
            const seqRegex = seqPart
              ? new RegExp(`(?:^|\\D)${seqPart.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\D|$)`)
              : null;
            return (
              arabicBase.includes(noSlug) ||
              arabicBase.includes(noDash) ||
              (noDigits.length >= 4 && baseDigits === noDigits) ||
              Boolean(seqRegex && seqPart.length >= 3 && seqRegex.test(arabicBase))
            );
          }) ||
          cards.find((c) => {
            const cleanName = c.fullName.replace(/^(นาย|นางสาว|นาง|ว่าที่ ร\.ต\.|ด\.ช\.|ด\.ญ\.)\s*/u, '').trim();
            return cleanName.length >= 2 && (baseName.includes(c.fullName) || baseName.includes(cleanName));
          });

        if (matched) {
          const cropped = await cropPortraitToDataUrl(file);
          updates.push({ id: matched.id, photo: cropped });
        } else {
          unmatched.push(file.name);
        }
      }

      if (updates.length > 0) {
        onBatchAttachPhotos(updates);
        onNotify(
          'success',
          `จับคู่และปรับสัดส่วนรูปถ่ายอัตโนมัติสำเร็จ ${updates.length} คน${
            unmatched.length > 0 ? ` (ไม่พบคู่ ${unmatched.length} ไฟล์)` : ''
          }`,
        );
      } else {
        onNotify(
          'warning',
          'ไม่พบไฟล์รูปที่ตรงกับชื่อ-สกุล เลขบัตร หรือเลขที่บัตรในทะเบียน (แนะนำตั้งชื่อไฟล์เป็น ชื่อ-สกุล หรือเลขบัตร 13 หลัก)',
        );
      }
    } finally {
      setMatchingPhotos(false);
    }
  }

  const selectedCount = importPreview.filter((r) => r.selected).length;

  return (
    <div className="form-stack">
      <div className="settings-grid">
        {/* IMPORT CARD */}
        <section className="panel-card">
          <div className="panel-header">
            <div>
              <div className="panel-title-row">
                <h2 className="panel-title">นำเข้าข้อมูลจำนวนมาก (Excel / CSV / JSON)</h2>
                <span className="cat-badge upload">หมวดอัปโหลด</span>
              </div>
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
            <input
              ref={batchPhotoInputRef}
              type="file"
              accept="image/*"
              multiple
              style={{ display: 'none' }}
              onChange={(e) => {
                const files = e.target.files;
                void handleBatchPhotoFiles(files);
                e.currentTarget.value = '';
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

            {/* Quick LINE / Text Roster Paster */}
            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 14 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  marginBottom: 6,
                  flexWrap: 'wrap',
                }}
              >
                <label className="field-label" htmlFor="batch-paste-roster" style={{ margin: 0 }}>
                  <ClipboardPaste size={13} style={{ verticalAlign: 'text-bottom', marginRight: 4 }} />
                  วางรายชื่อด่วนจาก LINE / Word (ไม่ต้องทำ Excel)
                </label>
                <button
                  type="button"
                  className="field-action-link"
                  onClick={() =>
                    setPasteText(
                      '1. นางสาวกัญญา ใจงาม 1-1055-00888-22-3 ศูนย์บริการสาธารณสุข 34\n2. นายมานะ รักชุมชน 1105500999335 อสส. เขตปทุมวัน 0007/2569',
                    )
                  }
                >
                  วางตัวอย่างข้อความ
                </button>
              </div>
              <textarea
                id="batch-paste-roster"
                className="paste-roster-textarea"
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder={'1 บรรทัดต่อ 1 คน เช่น\n1. นายสมชาย รักชาติ 1105500888223 ศูนย์บริการสาธารณสุข 12\nหรือก๊อปตารางจาก Excel/LINE มาวางตรงนี้ได้เลย'}
              />
              <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  disabled={!pasteText.trim()}
                  onClick={handleParsePasteText}
                >
                  <ClipboardPaste size={13} /> วิเคราะห์ข้อความเป็นรายชื่อ
                </button>
                {pasteText && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setPasteText('')}
                  >
                    ล้างข้อความ
                  </button>
                )}
              </div>
            </div>

            {/* Batch Photo Auto-Matcher */}
            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 14 }}>
              <div className="field-label" style={{ marginBottom: 4 }}>
                อัปโหลดรูปถ่ายจำนวนมาก (ปรับขนาด 24×29 มม. & จับคู่ชื่ออัตโนมัติ)
              </div>
              <p style={{ margin: '0 0 8px', fontSize: 12, color: 'var(--ink-muted)' }}>
                ตั้งชื่อไฟล์รูปเป็นชื่อ-สกุล (เช่น <code>สมชาย ใจดี.jpg</code>), เลขบัตร ปชช. 13 หลัก หรือเลขที่บัตร (เช่น{' '}
                <code>0001.jpg</code>) แล้วเลือกทั้งหมดพร้อมกันทีเดียว
              </p>
              <button
                type="button"
                className="btn btn-gold btn-sm"
                disabled={matchingPhotos || cards.length === 0}
                onClick={() => batchPhotoInputRef.current?.click()}
              >
                <ImagePlus size={14} />{' '}
                {matchingPhotos ? 'กำลังจับคู่และครอปรูป...' : 'เลือกรูปถ่ายหลายไฟล์เพื่อจับคู่อัตโนมัติ'}
              </button>
            </div>
          </div>
        </section>

        {/* EXPORT & BATCH TOOLS CARD */}
        <section className="panel-card">
          <div className="panel-header">
            <div>
              <div className="panel-title-row">
                <h2 className="panel-title">ส่งออกข้อมูล & เครื่องมือจัดการชุดข้อมูล</h2>
                <span className="cat-badge work">ส่งออก & ประมวลผล</span>
              </div>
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
