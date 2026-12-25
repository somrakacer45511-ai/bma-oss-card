import {
  AlertTriangle,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  User,
  UserCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { DEFAULT_LOGO_SRC } from '../data/seedCards';
import type { BackdropIntensity, BackdropStyle } from '../types/card';
import { AppBackdrop } from './AppBackdrop';

interface LoginScreenProps {
  logoSrc: string;
  issuingOffice: string;
  backdropStyle?: BackdropStyle;
  backdropIntensity?: BackdropIntensity;
  lockedMessage?: string | null;
  lockedUntilMs: number;
  failedCount: number;
  maxFailedAttempts: number;
  onLogin: (
    username: string,
    password: string,
    rememberMe: boolean,
  ) => Promise<{ ok: boolean; error?: string }>;
}

export function LoginScreen({
  logoSrc,
  issuingOffice,
  backdropStyle = 'bangkok-hybrid',
  backdropIntensity = 'balanced',
  lockedMessage,
  lockedUntilMs,
  failedCount,
  maxFailedAttempts,
  onLogin,
}: LoginScreenProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const remainingLockSec = Math.max(0, Math.ceil((lockedUntilMs - nowMs) / 1000));
  const isLockedOut = remainingLockSec > 0;

  useEffect(() => {
    if (lockedUntilMs <= Date.now()) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => window.clearInterval(timer);
  }, [lockedUntilMs]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isLockedOut || submitting) return;

    const cleanUser = username.trim();
    if (!cleanUser || !password) {
      setErrorMsg('กรุณากรอกชื่อผู้ใช้งานและรหัสผ่านให้ครบถ้วน');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await onLogin(cleanUser, password, rememberMe);
      if (!res.ok) {
        setErrorMsg(res.error || 'ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง');
        setNowMs(Date.now());
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleKeyEvent(e: React.KeyboardEvent<HTMLInputElement>) {
    setCapsLockOn(e.getModifierState('CapsLock'));
  }

  const remainingAttempts = Math.max(0, maxFailedAttempts - failedCount);

  return (
    <div className="login-portal-shell">
      <AppBackdrop
        logoSrc={logoSrc || DEFAULT_LOGO_SRC}
        styleMode={backdropStyle}
        intensity={backdropIntensity}
        variant="login"
      />

      <div className="login-portal-container">
        {/* LEFT BRANDING / INSTITUTIONAL OVERVIEW */}
        <section className="login-brand-panel" aria-label="ข้อมูลระบบและหน่วยงาน">
          <div className="login-crest-row">
            <div className="login-crest-badge">
              <img src={logoSrc || DEFAULT_LOGO_SRC} alt="ตราประจำกรุงเทพมหานคร" />
            </div>
            <div>
              <div className="login-org-kicker">กรุงเทพมหานคร · BANGKOK METROPOLITAN</div>
              <div className="login-org-name">สำนักงานสัตวแพทย์สาธารณสุข</div>
              <div className="login-org-sub">{issuingOffice}</div>
            </div>
          </div>

          <h1 className="login-hero-title">
            ระบบออกบัตรประจำตัวและใบรับรอง อสส.
          </h1>
          <p className="login-hero-desc">
            ระบบบริหารจัดการ ออกบัตรประจำตัวผู้ได้รับมอบหมายให้ทำการฉีดวัคซีนป้องกันโรคพิษสุนัขบ้า
            และใบรับรองการฝึกอบรมมาตรฐาน A4 พร้อมระบบควบคุมสิทธิ์รายผู้ใช้งาน
          </p>

          <div className="login-security-highlights">
            <div className="login-highlight-item">
              <span className="login-highlight-icon">
                <ShieldCheck size={16} />
              </span>
              <div>
                <strong>กำหนดสิทธิ์รายผู้ใช้งาน (RBAC)</strong>
                <span>เลือกเปิด-ปิดสิทธิ์ออกบัตร แก้ไข ลบ ออกแบบ และสั่งพิมพ์ได้อิสระ</span>
              </div>
            </div>
            <div className="login-highlight-item">
              <span className="login-highlight-icon">
                <KeyRound size={16} />
              </span>
              <div>
                <strong>เข้ารหัสลับรหัสผ่านในเครื่อง (PBKDF2)</strong>
                <span>บันทึกแฮชรหัสผ่านแบบสุ่ม Salt ไม่เก็บรหัสผ่านจริง พร้อมระบบล็อกอัตโนมัติ</span>
              </div>
            </div>
            <div className="login-highlight-item">
              <span className="login-highlight-icon">
                <UserCheck size={16} />
              </span>
              <div>
                <strong>บันทึกประวัติความปลอดภัย (Audit Log)</strong>
                <span>ตรวจสอบประวัติการเข้าใช้งาน แก้ไขสิทธิ์ และสั่งพิมพ์ย้อนหลังได้</span>
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT GLASS LOGIN FORM */}
        <section className="login-card" aria-label="แบบฟอร์มเข้าสู่ระบบ">
          <div className="login-card-header">
            <span className="login-status-pill">
              <Lock size={12} /> ระบบยืนยันตัวตนเจ้าหน้าที่
            </span>
            <h2>เข้าสู่ระบบใช้งาน</h2>
            <p>กรุณายืนยันตัวตนด้วยบัญชีผู้ใช้งานและรหัสผ่านของคุณเพื่อเข้าถึงระบบออกบัตร</p>
          </div>

          {lockedMessage && !errorMsg && (
            <div className="login-alert info" role="status">
              <Lock size={15} />
              <span>{lockedMessage}</span>
            </div>
          )}

          {isLockedOut && (
            <div className="login-alert danger" role="alert">
              <AlertTriangle size={16} />
              <span>
                ป้อนรหัสผ่านผิดเกินกำหนด กรุณารอสักครู่แล้วลองใหม่อีกครั้งใน{' '}
                <strong>{remainingLockSec} วินาที</strong>
              </span>
            </div>
          )}

          {errorMsg && !isLockedOut && (
            <div className="login-alert danger" role="alert">
              <AlertTriangle size={16} />
              <div>
                <div>{errorMsg}</div>
                {failedCount > 0 && remainingAttempts > 0 && (
                  <div style={{ fontSize: 11.5, opacity: 0.9, marginTop: 2 }}>
                    ลองได้อีก {remainingAttempts} ครั้งก่อนระบบพักการเข้าสู่ระบบชั่วคราว
                  </div>
                )}
              </div>
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="login-form-stack" noValidate>
            <div className="field-group">
              <label className="field-label" htmlFor="login-username">
                ชื่อผู้ใช้งาน (Username)
              </label>
              <div className="login-input-wrap">
                <User size={16} className="login-input-icon" />
                <input
                  id="login-username"
                  type="text"
                  className="input-control login-input"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="กรอกชื่อผู้ใช้งาน"
                  autoComplete="username"
                  autoFocus
                  disabled={isLockedOut || submitting}
                />
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="login-password">
                รหัสผ่าน (Password)
              </label>
              <div className="login-input-wrap">
                <KeyRound size={16} className="login-input-icon" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  className="input-control login-input has-trailing-btn"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyUp={handleKeyEvent}
                  onKeyDown={handleKeyEvent}
                  placeholder="กรอกรหัสผ่าน"
                  autoComplete="current-password"
                  disabled={isLockedOut || submitting}
                />
                <button
                  type="button"
                  className="login-eye-btn"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                  title={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {capsLockOn && (
                <div className="login-capslock-hint">
                  <AlertTriangle size={12} /> ตรวจพบการเปิดปุ่ม Caps Lock อยู่
                </div>
              )}
            </div>

            <label className="login-remember-row">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                disabled={isLockedOut || submitting}
              />
              <span>จดจำการเข้าสู่ระบบในเบราว์เซอร์นี้ (Session Persistent)</span>
            </label>

            <button
              type="submit"
              className="btn btn-primary btn-lg login-submit-btn"
              disabled={isLockedOut || submitting}
            >
              <ShieldCheck size={17} />
              {submitting ? 'กำลังตรวจสอบสิทธิ์...' : isLockedOut ? `รอดำเนินการ (${remainingLockSec} วิ)` : 'เข้าสู่ระบบ'}
            </button>
          </form>

          <div className="login-card-footer">
            <div>
              สิทธิ์การใช้งานและรหัสผ่านสามารถปรับแก้เพิ่มเติมได้ในเมนู <strong>ตั้งค่า &gt; บัญชีผู้ใช้และสิทธิ์</strong>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
