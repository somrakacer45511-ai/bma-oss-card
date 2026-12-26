import { Eraser, PenTool, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface SignatureModalProps {
  title: string;
  initialValue?: string;
  onCancel: () => void;
  onSave: (dataUrl: string) => void;
}

export function SignatureModal({ title, initialValue, onCancel, onSave }: SignatureModalProps) {
  const [mode, setMode] = useState<'draw' | 'upload'>(() => (initialValue ? 'upload' : 'draw'));
  const [penColor, setPenColor] = useState<'#0f172a' | '#1e3a8a'>('#0f172a');
  const [penWidth, setPenWidth] = useState(2.6);
  const [uploadedRaw, setUploadedRaw] = useState<string>(initialValue || '');
  const [bgThreshold, setBgThreshold] = useState(225);
  const [cleanedUpload, setCleanedUpload] = useState<string>(initialValue || '');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const drawingRef = useRef(false);
  const hasDrawnRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    hasDrawnRef.current = false;
  }, []);

  useEffect(() => {
    if (!uploadedRaw) return;
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const c = document.createElement('canvas');
      const maxW = 560;
      const scale = Math.min(1, maxW / img.width);
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const imgData = ctx.getImageData(0, 0, c.width, c.height);
      const data = imgData.data;
      if (bgThreshold < 255) {
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          if (r >= bgThreshold && g >= bgThreshold && b >= bgThreshold) {
            data[i + 3] = 0;
          }
        }
        ctx.putImageData(imgData, 0, 0);
      }
      setCleanedUpload(c.toDataURL('image/png'));
    };
    img.src = uploadedRaw;
    return () => {
      cancelled = true;
    };
  }, [uploadedRaw, bgThreshold]);

  const previewCleaned = uploadedRaw ? cleanedUpload : '';

  function getPos(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * canvas.width) / rect.width,
      y: ((e.clientY - rect.top) * canvas.height) / rect.height,
    };
  }

  function startDraw(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pos = getPos(e);
    ctx.strokeStyle = penColor;
    ctx.lineWidth = penWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    drawingRef.current = true;
    hasDrawnRef.current = true;
  }

  function moveDraw(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const pos = getPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  }

  function endDraw() {
    drawingRef.current = false;
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    hasDrawnRef.current = false;
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedRaw(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  function handleConfirm() {
    if (mode === 'draw') {
      if (!canvasRef.current || !hasDrawnRef.current) {
        onCancel();
        return;
      }
      onSave(canvasRef.current.toDataURL('image/png'));
      return;
    }
    if (previewCleaned) {
      onSave(previewCleaned);
    } else {
      onCancel();
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-dialog">
        <div className="modal-header">
          <div>
            <h3 className="modal-title">{title}</h3>
            <p className="panel-subtitle">เซ็นชื่อบนหน้าจอได้ทันที หรืออัปโหลดรูปพร้อมลบพื้นหลังขาว</p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel} aria-label="ปิด">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body form-stack">
          <div className="segmented-control">
            <button
              type="button"
              className={`segmented-btn ${mode === 'draw' ? 'active' : ''}`}
              onClick={() => setMode('draw')}
            >
              <PenTool size={14} /> เซ็นชื่อด้วยเมาส์/สัมผัส
            </button>
            <button
              type="button"
              className={`segmented-btn ${mode === 'upload' ? 'active' : ''}`}
              onClick={() => setMode('upload')}
            >
              <Upload size={14} /> อัปโหลดไฟล์รูป
            </button>
          </div>

          {mode === 'draw' ? (
            <div className="form-stack">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="field-label">สีหมึก:</span>
                  <button
                    type="button"
                    className={`btn btn-sm ${penColor === '#0f172a' ? 'btn-dark' : 'btn-secondary'}`}
                    onClick={() => setPenColor('#0f172a')}
                  >
                    สีดำ
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${penColor === '#1e3a8a' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setPenColor('#1e3a8a')}
                  >
                    สีน้ำเงิน
                  </button>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="field-label">ขนาดเส้น</span>
                  <input
                    type="range"
                    min={1.5}
                    max={5}
                    step={0.3}
                    value={penWidth}
                    onChange={(e) => setPenWidth(Number(e.target.value))}
                    style={{ width: 90 }}
                  />
                  <button type="button" className="btn btn-secondary btn-sm" onClick={clearCanvas}>
                    <Eraser size={14} /> ล้าง
                  </button>
                </div>
              </div>

              <div className="signature-canvas-wrap">
                <canvas
                  ref={canvasRef}
                  width={560}
                  height={220}
                  style={{ width: '100%', height: '190px', display: 'block', cursor: 'crosshair' }}
                  onPointerDown={startDraw}
                  onPointerMove={moveDraw}
                  onPointerUp={endDraw}
                  onPointerCancel={endDraw}
                />
              </div>
              <p className="field-hint">พื้นหลังจะโปร่งใสโดยอัตโนมัติ เพื่อให้วางทับเส้นประได้อย่างสวยงาม</p>
            </div>
          ) : (
            <div className="form-stack">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileChange}
                style={{ display: 'none' }}
              />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={15} /> เลือกไฟล์รูปลายเซ็น (PNG / JPG)
              </button>

              {previewCleaned && (
                <>
                  <div
                    style={{
                      padding: 16,
                      borderRadius: 12,
                      border: '1px solid var(--border-subtle)',
                      backgroundImage:
                        'linear-gradient(45deg, #f1f5f9 25%, transparent 25%), linear-gradient(-45deg, #f1f5f9 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #f1f5f9 75%), linear-gradient(-45deg, transparent 75%, #f1f5f9 75%)',
                      backgroundSize: '16px 16px',
                      backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                      display: 'flex',
                      justifyContent: 'center',
                      alignItems: 'center',
                      minHeight: 120,
                    }}
                  >
                    <img src={previewCleaned} alt="ตัวอย่างลายเซ็น" style={{ maxHeight: 100, maxWidth: '100%' }} />
                  </div>

                  <div className="field-group">
                    <div className="field-label-row">
                      <span className="field-label">ระดับตัดพื้นหลังสีขาว ({bgThreshold})</span>
                      <span className="field-hint">{bgThreshold >= 255 ? 'ปิดการลบพื้นหลัง' : 'ลบพื้นหลังอัตโนมัติ'}</span>
                    </div>
                    <input
                      type="range"
                      className="range-slider"
                      min={170}
                      max={255}
                      step={5}
                      value={bgThreshold}
                      onChange={(e) => setBgThreshold(Number(e.target.value))}
                    />
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            ยกเลิก
          </button>
          <button type="button" className="btn btn-primary" onClick={handleConfirm}>
            บันทึกลายเซ็น
          </button>
        </div>
      </div>
    </div>
  );
}
