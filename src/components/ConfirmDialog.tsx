import { AlertTriangle, X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'ยืนยัน',
  danger = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
      <div className="modal-dialog" style={{ maxWidth: 420 }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <AlertTriangle size={20} color={danger ? '#dc2626' : '#d97706'} />
            <h3 id="confirm-title" className="modal-title">
              {title}
            </h3>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel} aria-label="ปิด">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">
          <p style={{ margin: 0, fontSize: 14, color: 'var(--ink-body)', whiteSpace: 'pre-line' }}>
            {message}
          </p>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            ยกเลิก
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'btn-danger-outline' : 'btn-primary'}`}
            style={danger ? { background: '#dc2626', color: '#fff', borderColor: '#dc2626' } : undefined}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
