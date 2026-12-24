import { RotateCw, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface PhotoCropModalProps {
  imageSrc: string;
  onCancel: () => void;
  onConfirm: (croppedDataUrl: string) => void;
}

const VIEW_W = 240;
const VIEW_H = 290; // Exact 24mm : 29mm ratio of the official card back photo box!
const OUT_W = 480;
const OUT_H = 580;

export function PhotoCropModal({ imageSrc, onCancel, onConfirm }: PhotoCropModalProps) {
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [brightness, setBrightness] = useState(100);
  const draggingRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      setImgEl(img);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setRotation(0);
      setBrightness(100);
    };
    img.src = imageSrc;
  }, [imageSrc]);

  const baseScale = imgEl
    ? Math.max(
        VIEW_W / (rotation % 180 === 0 ? imgEl.width : imgEl.height),
        VIEW_H / (rotation % 180 === 0 ? imgEl.height : imgEl.width),
      )
    : 1;

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!draggingRef.current) return;
    setOffset({
      x: draggingRef.current.origX + (e.clientX - draggingRef.current.startX),
      y: draggingRef.current.origY + (e.clientY - draggingRef.current.startY),
    });
  }

  function handlePointerUp() {
    draggingRef.current = null;
  }

  function handleApply() {
    if (!imgEl) return;
    const canvas = document.createElement('canvas');
    canvas.width = OUT_W;
    canvas.height = OUT_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, OUT_W, OUT_H);

    const ratio = OUT_W / VIEW_W;
    ctx.save();
    ctx.filter = `brightness(${brightness}%)`;
    ctx.translate(OUT_W / 2 + offset.x * ratio, OUT_H / 2 + offset.y * ratio);
    ctx.rotate((rotation * Math.PI) / 180);
    const drawScale = baseScale * zoom * ratio;
    ctx.drawImage(
      imgEl,
      (-imgEl.width * drawScale) / 2,
      (-imgEl.height * drawScale) / 2,
      imgEl.width * drawScale,
      imgEl.height * drawScale,
    );
    ctx.restore();

    onConfirm(canvas.toDataURL('image/jpeg', 0.88));
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="จัดตำแหน่งและครอปรูปถ่าย">
      <div className="modal-dialog">
        <div className="modal-header">
          <div>
            <h3 className="modal-title">จัดตำแหน่งรูปถ่ายติดบัตร (สัดส่วน 24 × 29 มม.)</h3>
            <p className="panel-subtitle">ลากเพื่อเลื่อนกรอบ ซูม และปรับความสว่างให้พอดีก่อนบันทึก</p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel} aria-label="ปิด">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div
            className="crop-viewport"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          >
            {imgEl && (
              <img
                src={imageSrc}
                alt="ตัวอย่างครอป"
                draggable={false}
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                  maxWidth: 'none',
                  width: `${imgEl.width}px`,
                  height: `${imgEl.height}px`,
                  filter: `brightness(${brightness}%)`,
                  transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) rotate(${rotation}deg) scale(${baseScale * zoom})`,
                  transformOrigin: 'center center',
                  pointerEvents: 'none',
                }}
              />
            )}
            <div className="crop-guide-grid" />
          </div>

          <div className="form-stack" style={{ marginTop: 18 }}>
            <div className="field-group">
              <div className="field-label-row">
                <span className="field-label">ขยายภาพ ({zoom.toFixed(2)}x)</span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))}
                  >
                    <ZoomOut size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setZoom((z) => Math.min(3.5, +(z + 0.15).toFixed(2)))}
                  >
                    <ZoomIn size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setRotation((r) => (r + 90) % 360)}
                  >
                    <RotateCw size={14} /> หมุน 90°
                  </button>
                </div>
              </div>
              <input
                type="range"
                className="range-slider"
                min={0.6}
                max={3.5}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
              />
            </div>

            <div className="field-group">
              <div className="field-label-row">
                <span className="field-label">ความสว่าง ({brightness}%)</span>
                <button
                  type="button"
                  className="field-action-link"
                  onClick={() => {
                    setZoom(1);
                    setOffset({ x: 0, y: 0 });
                    setRotation(0);
                    setBrightness(100);
                  }}
                >
                  รีเซ็ตค่าเริ่มต้น
                </button>
              </div>
              <input
                type="range"
                className="range-slider"
                min={75}
                max={135}
                step={1}
                value={brightness}
                onChange={(e) => setBrightness(Number(e.target.value))}
              />
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            ยกเลิก
          </button>
          <button type="button" className="btn btn-primary" onClick={handleApply}>
            ใช้รูปถ่ายนี้
          </button>
        </div>
      </div>
    </div>
  );
}
