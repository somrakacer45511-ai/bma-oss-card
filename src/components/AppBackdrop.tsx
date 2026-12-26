import { ART_BACKDROP_OPTIONS } from '../data/seedCards';
import type { BackdropIntensity, BackdropStyle } from '../types/card';

interface AppBackdropProps {
  logoSrc: string;
  styleMode?: BackdropStyle;
  intensity?: BackdropIntensity;
  variant?: 'app' | 'login';
}

const INTENSITY_FACTOR: Record<BackdropIntensity, number> = {
  subtle: 0.65,
  balanced: 1,
  rich: 1.45,
};

const ART_VEIL_ALPHA: Record<'app' | 'login', Record<BackdropIntensity, number>> = {
  app: {
    subtle: 0.56,
    balanced: 0.22,
    rich: 0.03,
  },
  login: {
    subtle: 0.34,
    balanced: 0.08,
    rich: 0,
  },
};

export function AppBackdrop({
  logoSrc,
  styleMode = 'art-papercut',
  intensity = 'balanced',
  variant = 'app',
}: AppBackdropProps) {
  const artBg = ART_BACKDROP_OPTIONS.find((item) => item.id === styleMode);
  const showSeal = !artBg && (styleMode === 'bangkok-hybrid' || styleMode === 'bma-seal');
  const showSkyline = !artBg && (styleMode === 'bangkok-hybrid' || styleMode === 'bangkok-skyline');
  const factor = INTENSITY_FACTOR[intensity] * (variant === 'login' ? 1.35 : 1);

  const sealOpacity = Math.min(0.16, Number((0.055 * factor).toFixed(3)));
  const skylineOpacity = Math.min(0.24, Number((0.095 * factor).toFixed(3)));
  const lineOpacity = Math.min(0.32, Number((0.14 * factor).toFixed(3)));
  const veilAlpha = ART_VEIL_ALPHA[variant][intensity];

  return (
    <div
      className={`app-backdrop ${variant === 'login' ? 'is-login' : ''} no-print`}
      aria-hidden="true"
    >
      {/* Selected Bangkok Animal Artistic Wallpaper */}
      {artBg && (
        <>
          <img className="app-backdrop-artwork" src={artBg.src} alt="" />
          <div
            className="app-backdrop-veil"
            style={{ backgroundColor: `rgba(255, 255, 255, ${veilAlpha})` }}
          />
        </>
      )}

      {/* Ambient soft BMA emerald & gold atmospheric orbs (vector/clean modes) */}
      {!artBg && (
        <>
          <div className="app-backdrop-orb orb-emerald" />
          <div className="app-backdrop-orb orb-gold" />
          <div className="app-backdrop-grid" />
        </>
      )}

      {/* Clean Minimalist Bangkok Emblem Watermark */}
      {showSeal && (
        <div
          className="app-backdrop-seal"
          style={{ opacity: sealOpacity }}
        >
          <div className="app-backdrop-seal-ring" />
          <img src={logoSrc} alt="" />
        </div>
      )}

      {/* Architectural Minimalist Bangkok Landmarks Skyline (Wat Arun · Grand Palace · Giant Swing · Democracy Monument · Rama VIII Bridge) */}
      {showSkyline && (
        <svg
          className="app-backdrop-skyline"
          viewBox="0 0 1600 300"
          preserveAspectRatio="xMidYMax slice"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="bkkFillEmerald" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#095236" stopOpacity={skylineOpacity * 1.15} />
              <stop offset="100%" stopColor="#095236" stopOpacity={skylineOpacity * 0.25} />
            </linearGradient>
            <linearGradient id="bkkGoldMist" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#c59b27" stopOpacity="0" />
              <stop offset="50%" stopColor="#c59b27" stopOpacity={lineOpacity * 0.85} />
              <stop offset="100%" stopColor="#c59b27" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Distant soft Bangkok skyline silhouette */}
          <path
            d="M0 248 H70 V215 H98 V248 H120 V192 H152 V248 H280 V206 H312 V248 H470 V184 H504 V248 H535 V210 H560 V248 H980 V218 H1018 V248 H1045 V178 H1082 V248 H1110 V156 H1148 V248 H1415 V195 H1450 V248 H1482 V214 H1515 V248 H1600 V300 H0 Z"
            fill="url(#bkkFillEmerald)"
          />

          {/* 1. พระปรางค์วัดอรุณราชวราราม (Left) */}
          <g transform="translate(155, 62)" stroke="#095236" strokeOpacity={lineOpacity} strokeWidth="1.4">
            <path
              d="M90 12 L94 34 L102 48 L108 78 L116 112 L126 142 L138 168 L148 186 H32 L42 168 L54 142 L64 112 L72 78 L78 48 L86 34 Z"
              fill="url(#bkkFillEmerald)"
            />
            <path d="M90 2 V14 M85 8 H95" stroke="#c59b27" strokeOpacity={lineOpacity * 1.15} />
            <path d="M74 62 H106 M66 94 H114 M56 128 H124 M44 160 H136" strokeOpacity={lineOpacity * 0.85} />
            <path d="M36 122 L44 148 L48 186 H24 L28 148 Z" fill="url(#bkkFillEmerald)" />
            <path d="M144 122 L152 148 L156 186 H132 L136 148 Z" fill="url(#bkkFillEmerald)" />
          </g>

          {/* 2. พระบรมมหาราชวัง / ยอดมณฑป (Mid-Left) */}
          <g transform="translate(365, 86)" stroke="#095236" strokeOpacity={lineOpacity} strokeWidth="1.3">
            <path
              d="M120 12 L126 42 L136 58 L142 82 H166 V162 H74 V82 H98 L104 58 L114 42 Z"
              fill="url(#bkkFillEmerald)"
            />
            <path d="M56 112 L74 88 L92 112 V162 H56 Z" fill="url(#bkkFillEmerald)" />
            <path d="M148 112 L166 88 L184 112 V162 H148 Z" fill="url(#bkkFillEmerald)" />
            <path d="M120 2 V12" stroke="#c59b27" strokeOpacity={lineOpacity * 1.15} />
            <path d="M40 162 H200 M74 116 H166 M84 134 H156" strokeOpacity={lineOpacity * 0.8} />
          </g>

          {/* 3. เสาชิงช้า และศาลาว่าการ กทม. (Center) */}
          <g transform="translate(650, 96)" stroke="#095236" strokeOpacity={lineOpacity} strokeWidth="1.5">
            <path d="M58 152 L70 18 L86 152 M122 152 L110 18 L94 152" strokeLinecap="round" />
            <path d="M62 24 H118 M67 34 H113" stroke="#c59b27" strokeOpacity={lineOpacity * 1.1} strokeWidth="2.2" />
            <rect x="136" y="74" width="128" height="78" rx="3" fill="url(#bkkFillEmerald)" />
            <path d="M132 74 L200 46 L268 74 Z" fill="url(#bkkFillEmerald)" />
            <path d="M152 94 V142 M172 94 V142 M192 94 V142 M212 94 V142 M232 94 V142 M250 94 V142" strokeOpacity={lineOpacity * 0.75} />
          </g>

          {/* 4. อนุสาวรีย์ประชาธิปไตย (Mid-Right) */}
          <g transform="translate(950, 108)" stroke="#095236" strokeOpacity={lineOpacity} strokeWidth="1.35">
            <rect x="76" y="42" width="28" height="98" fill="url(#bkkFillEmerald)" />
            <path d="M72 42 H108 L102 32 H78 Z" fill="url(#bkkFillEmerald)" />
            <path d="M84 22 H96 L98 32 H82 Z" stroke="#c59b27" strokeOpacity={lineOpacity * 1.2} />
            <path d="M26 140 L38 56 H54 L60 140 Z" fill="url(#bkkFillEmerald)" />
            <path d="M154 140 L142 56 H126 L120 140 Z" fill="url(#bkkFillEmerald)" />
            <path d="M14 140 H166" />
          </g>

          {/* 5. สะพานพระราม 8 (Right) */}
          <g transform="translate(1175, 42)" stroke="#095236" strokeOpacity={lineOpacity} strokeWidth="1.35">
            <path d="M190 12 L198 112 L176 206 M212 12 L204 112 L226 206 M190 12 H212" strokeWidth="2.4" />
            <path d="M201 4 V14" stroke="#c59b27" strokeOpacity={lineOpacity * 1.2} strokeWidth="2" />
            <path
              d="M198 34 L26 206 M199 48 L56 206 M200 62 L88 206 M200 76 L120 206 M201 90 L150 206 M204 38 L376 206 M204 54 L344 206 M203 70 L310 206 M202 86 L278 206"
              strokeOpacity={lineOpacity * 0.72}
              strokeWidth="1"
            />
            <path d="M10 206 H392" strokeWidth="2.6" />
          </g>

          {/* Chao Phraya Horizon & Golden Hairline */}
          <path d="M0 248 H1600" stroke="url(#bkkGoldMist)" strokeWidth="1.5" />
          <path
            d="M0 264 Q 200 256 400 264 T 800 264 T 1200 264 T 1600 264"
            stroke="#095236"
            strokeOpacity={lineOpacity * 0.55}
            strokeWidth="1.1"
          />
          <path
            d="M0 278 Q 250 272 500 278 T 1000 278 T 1500 278 T 1600 278"
            stroke="#095236"
            strokeOpacity={lineOpacity * 0.35}
            strokeWidth="1"
          />
        </svg>
      )}
    </div>
  );
}
