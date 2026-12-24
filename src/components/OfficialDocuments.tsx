import QRCode from 'qrcode';
import { useMemo } from 'react';
import {
  ACCENT_COLOR_TOKENS,
  DEFAULT_LOGO_SRC,
  resolveCardWithSettings,
} from '../data/seedCards';
import type { AppSettings, CutGuideStyle, VolunteerCard } from '../types/card';
import {
  buildCardVerificationQrText,
  formatCardNumberDisplay,
  formatDigitsByStyle,
  formatFullThaiCertDate,
  formatShortThaiCardDate,
} from '../utils/thaiFormat';

interface CardProps {
  card: VolunteerCard;
  settings: AppSettings;
  cutGuide?: CutGuideStyle;
}

function CropMarks() {
  return (
    <div className="card-crop-marks" aria-hidden="true">
      <span />
      <span />
      <span />
      <span />
    </div>
  );
}

function CardQrSvg({ payload }: { payload: string }) {
  const pathData = useMemo(() => {
    const qr = QRCode.create(payload, { errorCorrectionLevel: 'M' });
    const size = qr.modules.size;
    const data = qr.modules.data;
    const cells: string[] = [];
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        if (data[y * size + x]) {
          cells.push(`M${x},${y}h1v1h-1z`);
        }
      }
    }
    return { size, d: cells.join('') };
  }, [payload]);

  return (
    <svg
      viewBox={`0 0 ${pathData.size} ${pathData.size}`}
      shapeRendering="crispEdges"
      aria-label="QR Code ตรวจสอบบัตร"
    >
      <path d={pathData.d} fill="#000000" />
    </svg>
  );
}

function computeAutoFontPx(
  text: string,
  basePx: number,
  thresholdLen: number,
  minPx: number,
  step = 0.24,
  sarabunAdjust = false,
): number {
  const effectiveBase = sarabunAdjust ? basePx * 0.9 : basePx;
  const len = (text || '').trim().length;
  if (len <= thresholdLen) return Math.round(effectiveBase * 10) / 10;
  const reduced = effectiveBase - (len - thresholdLen) * step;
  return Math.max(minPx, Math.round(reduced * 10) / 10);
}

function getCardCssVars(settings: AppSettings): React.CSSProperties {
  const tpl = settings.template;
  const fontFamily =
    tpl.cardFont === 'Sarabun'
      ? '"Sarabun", "IBM Plex Sans Thai", sans-serif'
      : 'var(--font-official)';
  const accent = ACCENT_COLOR_TOKENS[tpl.themeAccent || 'emerald'] || ACCENT_COLOR_TOKENS.emerald;

  return {
    '--card-font-family': fontFamily,
    '--card-font-scale': String(tpl.fontScale || 1),
    '--card-accent-primary': accent.primary,
    '--card-accent-secondary': accent.secondary,
    '--card-accent-gold': accent.gold,
    '--card-watermark-opacity': String(tpl.watermarkOpacity ?? 0.065),
    '--card-issuer-sig-scale': String(tpl.issuerSigScale ?? 1),
  } as React.CSSProperties;
}

export function OfficialCardFront({ card, settings, cutGuide }: CardProps) {
  const resolved = resolveCardWithSettings(card, settings);
  const tpl = settings.template;
  const guide = cutGuide ?? settings.calibration.cutGuide;
  const logoSrc = settings.logoSrc || DEFAULT_LOGO_SRC;
  const isSarabun = tpl.cardFont === 'Sarabun';
  const fs = tpl.fontScale || 1;
  const isTopLeft = tpl.logoAlign === 'top-left';

  const classes = [
    'official-card',
    `cut-${guide}`,
    `theme-${tpl.visualTheme}`,
    tpl.showDottedGuides ? 'has-dotted-guides' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const title1Px =
    computeAutoFontPx(
      tpl.frontTitle1,
      isTopLeft ? 10.8 : 11.8,
      isTopLeft ? 42 : 52,
      8.2,
      0.16,
      isSarabun,
    ) * fs;

  const title2Px =
    computeAutoFontPx(
      tpl.frontTitle2,
      isTopLeft ? 10.6 : 11.8,
      isTopLeft ? 40 : 52,
      8.2,
      0.16,
      isSarabun,
    ) * fs;

  const proj1Px =
    computeAutoFontPx(tpl.frontProjectLine1, 11.8, 54, 8.2, 0.14, isSarabun) * fs;
  const proj2Px =
    computeAutoFontPx(tpl.frontProjectLine2, 11.8, 54, 8.4, 0.14, isSarabun) * fs;

  const officeSubText = card.issuingOffice || tpl.frontSubDepartment || resolved.issuingOffice;

  return (
    <div className={classes} style={getCardCssVars(settings)}>
      {tpl.visualTheme === 'emerald-header' && <div className="card-theme-bar" />}
      {tpl.showWatermark && (
        <img className="card-watermark" src={logoSrc} alt="" aria-hidden="true" />
      )}
      {guide === 'crop' && <CropMarks />}

      <div className="official-card-front-inner">
        <div className={`official-card-front-header-row ${isTopLeft ? 'align-top-left' : ''}`}>
          <img
            className="official-card-seal"
            src={logoSrc}
            alt="ตราประจำกรุงเทพมหานคร"
            style={{ width: `${tpl.logoSizeMm}mm`, height: `${tpl.logoSizeMm}mm` }}
          />
          <div className="official-card-titles">
            <h2 style={{ fontSize: `${title1Px}px` }}>{tpl.frontTitle1}</h2>
            {tpl.frontTitle2 && <p style={{ fontSize: `${title2Px}px` }}>{tpl.frontTitle2}</p>}
            {!isTopLeft && (tpl.frontProjectLine1 || tpl.frontProjectLine2) && (
              <>
                {tpl.frontProjectLine1 && (
                  <p style={{ fontSize: `${proj1Px}px` }}>{tpl.frontProjectLine1}</p>
                )}
                {tpl.frontProjectLine2 && (
                  <p style={{ fontSize: `${proj2Px}px` }}>{tpl.frontProjectLine2}</p>
                )}
              </>
            )}
          </div>
        </div>

        {isTopLeft && (tpl.frontProjectLine1 || tpl.frontProjectLine2) && (
          <div className="official-card-project-sub">
            {tpl.frontProjectLine1 && (
              <div style={{ fontSize: `${proj1Px}px` }}>{tpl.frontProjectLine1}</div>
            )}
            {tpl.frontProjectLine2 && (
              <div style={{ fontSize: `${proj2Px}px` }}>{tpl.frontProjectLine2}</div>
            )}
          </div>
        )}

        <div className="official-card-meta">
          <div className="official-card-meta-left">
            <div className="card-meta-line">
              <span className="card-meta-label">{tpl.labelCardNumber}</span>
              <span className="card-meta-value">
                {formatCardNumberDisplay(resolved.cardNumber, tpl.numeralStyle) || '..........'}
              </span>
            </div>
            <div className="card-meta-office">{tpl.frontDepartment}</div>
            <div className="card-meta-office">{officeSubText}</div>
            <div className="card-meta-line">
              <span className="card-meta-label">{tpl.labelIssueDate}</span>
              <span className="card-meta-value">
                {formatShortThaiCardDate(resolved.issueDate, {
                  numeralStyle: tpl.numeralStyle,
                  withPeriod: tpl.shortMonthPeriod,
                }) || '..........'}
              </span>
            </div>
          </div>

          <div className="official-card-meta-right">
            <div className="card-meta-line align-right">
              <span className="card-meta-label">{tpl.labelExpiryDate}</span>
              <span className="card-meta-value">
                {formatShortThaiCardDate(resolved.expiryDate, {
                  numeralStyle: tpl.numeralStyle,
                  withPeriod: tpl.shortMonthPeriod,
                }) || '............'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function OfficialCardBack({ card, settings, cutGuide }: CardProps) {
  const resolved = resolveCardWithSettings(card, settings);
  const tpl = settings.template;
  const guide = cutGuide ?? settings.calibration.cutGuide;
  const logoSrc = settings.logoSrc || DEFAULT_LOGO_SRC;
  const isSarabun = tpl.cardFont === 'Sarabun';
  const fs = tpl.fontScale || 1;

  const classes = [
    'official-card',
    `cut-${guide}`,
    `theme-${tpl.visualTheme}`,
    tpl.showDottedGuides ? 'has-dotted-guides' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const extraRowCount =
    (tpl.showHolderPositionOnBack ? 1 : 0) + (tpl.showDistrictOnBack ? 1 : 0);
  const isCompact = extraRowCount >= 1;

  const namePx = computeAutoFontPx(resolved.fullName, 13.2, 22, 9.4, 0.24, isSarabun) * fs;
  const affPx = computeAutoFontPx(resolved.affiliation, 13, 22, 9.2, 0.24, isSarabun) * fs;
  const posPx = computeAutoFontPx(resolved.position, 12.2, 24, 9.0, 0.22, isSarabun) * fs;
  const distPx =
    computeAutoFontPx(resolved.district || '', 12.2, 24, 9.0, 0.22, isSarabun) * fs;

  const issuerPosLine = `${tpl.backIssuerPosPrefix} ${resolved.issuerPosition}`.trim();
  const issuerPosPx =
    computeAutoFontPx(
      issuerPosLine,
      11.6,
      tpl.showQrCode ? 20 : 32,
      8.0,
      0.2,
      isSarabun,
    ) * fs;

  return (
    <div className={classes} style={getCardCssVars(settings)}>
      {tpl.visualTheme === 'emerald-header' && <div className="card-theme-bar" />}
      {tpl.showWatermark && (
        <img className="card-watermark" src={logoSrc} alt="" aria-hidden="true" />
      )}
      {guide === 'crop' && <CropMarks />}

      <div className="official-card-back-inner">
        <div className="official-card-photo-col">
          <div
            className={`official-card-photo-box ${
              tpl.photoShape === 'rounded' ? 'is-rounded' : ''
            }`}
          >
            {resolved.photo ? (
              <img src={resolved.photo} alt={`รูปถ่าย ${resolved.fullName || 'ผู้ถือบัตร'}`} />
            ) : (
              <svg
                width="34"
                height="34"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#cbd5e1"
                strokeWidth="1.25"
                aria-hidden="true"
              >
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            )}
          </div>
          <div className="official-card-holder-sign">
            <div className="official-card-holder-sign-line">
              {resolved.holderSignature && (
                <img src={resolved.holderSignature} alt="ลายมือชื่อผู้ถือบัตร" />
              )}
            </div>
            <div className="official-card-holder-sign-label">{tpl.backHolderSignLabel}</div>
          </div>
        </div>

        <div className="official-card-info-col">
          <div>
            <div className="official-card-citizen-label">{tpl.backCitizenLabel}</div>
            <div className="official-card-citizen-value">
              {formatDigitsByStyle(resolved.citizenId, tpl.numeralStyle) ||
                '_ _ _ _ _ _ _ _ _ _ _ _ _'}
            </div>
          </div>

          <div className={`official-card-fields ${isCompact ? 'compact' : ''}`}>
            <div className="official-card-field-row">
              <span className="official-card-field-label">{tpl.backNameLabel}</span>
              <span className="official-card-field-value" style={{ fontSize: `${namePx}px` }}>
                {resolved.fullName || '\u00A0'}
              </span>
            </div>
            <div className="official-card-field-row">
              <span className="official-card-field-label">{tpl.backAffiliationLabel}</span>
              <span className="official-card-field-value" style={{ fontSize: `${affPx}px` }}>
                {resolved.affiliation || '\u00A0'}
              </span>
            </div>
            {tpl.showHolderPositionOnBack && (
              <div className="official-card-field-row">
                <span className="official-card-field-label">{tpl.backPositionLabel}</span>
                <span className="official-card-field-value" style={{ fontSize: `${posPx}px` }}>
                  {resolved.position || '\u00A0'}
                </span>
              </div>
            )}
            {tpl.showDistrictOnBack && (
              <div className="official-card-field-row">
                <span className="official-card-field-label">{tpl.backDistrictLabel}</span>
                <span className="official-card-field-value" style={{ fontSize: `${distPx}px` }}>
                  {resolved.district || '\u00A0'}
                </span>
              </div>
            )}
          </div>

          <div className={`official-card-issuer-block ${tpl.showQrCode ? 'has-qr' : ''}`}>
            <div className={`official-card-issuer-sig-wrap ${isCompact ? 'compact' : ''}`}>
              {resolved.issuerSignature && (
                <img src={resolved.issuerSignature} alt="ลายเซ็นผู้ออกบัตร" />
              )}
            </div>
            <div className="official-card-issuer-name">
              (
              <span className="official-card-issuer-name-line">
                {resolved.issuerName || '\u00A0'}
              </span>
              )
            </div>
            <div
              className="official-card-issuer-position"
              style={{ fontSize: `${issuerPosPx}px` }}
            >
              {issuerPosLine}
            </div>
            <div className="official-card-issuer-role">{tpl.backIssuerRoleLabel}</div>
          </div>

          {tpl.showQrCode && (
            <div className="official-card-qr-box">
              <CardQrSvg
                payload={buildCardVerificationQrText(resolved, tpl.qrContentMode || 'official')}
              />
            </div>
          )}
        </div>
      </div>

      <div className="official-card-footnote">{tpl.backFootnote}</div>
    </div>
  );
}

function CertCornerSvg({ className, goldColor }: { className: string; goldColor: string }) {
  return (
    <svg className={className} viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M0 0 L114 0 L114 34 Q34 34 34 114 L0 114 Z" fill="#ffffff" />
      <path d="M8 112 Q10 20 112 8" fill="none" stroke={goldColor} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M20 112 Q24 34 112 20" fill="none" stroke={goldColor} strokeWidth="1.4" strokeLinecap="round" />
      <path d="M12 12 Q46 16 62 34 Q36 40 12 12 Z" fill={goldColor} />
      <path d="M12 12 Q16 46 34 62 Q40 36 12 12 Z" fill={goldColor} />
      <path d="M40 40 A8 8 0 1 1 32 48" fill="none" stroke={goldColor} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function CertDividerSvg({ className, goldColor }: { className: string; goldColor: string }) {
  return (
    <svg className={className} viewBox="0 0 600 26" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="242" y="2" width="116" height="22" fill="#ffffff" rx="6" />
      <path d="M248 13 Q265 4 282 13 Q265 22 248 13 Z" fill="none" stroke={goldColor} strokeWidth="1.5" />
      <path d="M352 13 Q335 4 318 13 Q335 22 352 13 Z" fill="none" stroke={goldColor} strokeWidth="1.5" />
      <polygon points="300,3 317,13 300,23 283,13" fill={goldColor} />
      <circle cx="266" cy="13" r="2.6" fill={goldColor} />
      <circle cx="334" cy="13" r="2.6" fill={goldColor} />
    </svg>
  );
}

function CertSideSwirlSvg({ goldColor }: { goldColor: string }) {
  return (
    <svg className="cert-side-swirl" viewBox="0 0 40 80" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path
        d="M20 0 Q20 14 26 18 Q34 22 34 30 Q34 38 26 38 Q18 38 18 30 Q18 24 24 22"
        fill="none"
        stroke={goldColor}
        strokeWidth="2.2"
      />
      <circle cx="20" cy="40" r="2.4" fill={goldColor} />
      <path
        d="M20 80 Q20 66 14 62 Q6 58 6 50 Q6 42 14 42 Q22 42 22 50 Q22 56 16 58"
        fill="none"
        stroke={goldColor}
        strokeWidth="2.2"
      />
    </svg>
  );
}

export function OfficialCertificatePreview({
  card,
  settings,
}: {
  card: VolunteerCard;
  settings: AppSettings;
}) {
  const resolved = resolveCardWithSettings(card, settings);
  const tpl = settings.template;
  const logoSrc = settings.logoSrc || DEFAULT_LOGO_SRC;
  const accent = ACCENT_COLOR_TOKENS[tpl.themeAccent || 'emerald'] || ACCENT_COLOR_TOKENS.emerald;

  return (
    <div className="cert-preview-shell" style={getCardCssVars(settings)}>
      <div className="cert-frame-border" />
      <div className="cert-frame-inner-border" />
      <CertCornerSvg className="cert-corner-svg tl" goldColor={accent.gold} />
      <CertCornerSvg className="cert-corner-svg tr" goldColor={accent.gold} />
      <CertCornerSvg className="cert-corner-svg bl" goldColor={accent.gold} />
      <CertCornerSvg className="cert-corner-svg br" goldColor={accent.gold} />
      <CertDividerSvg className="cert-divider-svg top" goldColor={accent.gold} />
      <CertDividerSvg className="cert-divider-svg bottom" goldColor={accent.gold} />

      <div className="cert-side-ornament left">
        <div className="cert-side-bar" />
        <CertSideSwirlSvg goldColor={accent.gold} />
        <div className="cert-side-bar" />
      </div>
      <div className="cert-side-ornament right">
        <div className="cert-side-bar" />
        <CertSideSwirlSvg goldColor={accent.gold} />
        <div className="cert-side-bar" />
      </div>

      <div className="cert-content-body">
        <img className="cert-logo-img" src={logoSrc} alt="ตราประจำกรุงเทพมหานคร" />
        <div className="cert-org-text">{tpl.certOrgTitle}</div>
        <div className="cert-certify-text">ขอรับรองว่า</div>
        <div className="cert-recipient-name">{resolved.fullName || 'ชื่อ - นามสกุล'}</div>
        <div className="cert-trained-text">ได้ผ่านการฝึกอบรม</div>
        <div className="cert-course-text">
          {tpl.certCourseLine1}
          {tpl.certCourseLine2 && (
            <>
              <br />
              {tpl.certCourseLine2}
            </>
          )}
        </div>
        <div className="cert-wish-text">
          {tpl.certWishLine1}
          {tpl.certWishLine2 && (
            <>
              <br />
              {tpl.certWishLine2}
            </>
          )}
        </div>
        <div className="cert-date-text">
          มอบไว้ ณ วันที่ {formatFullThaiCertDate(resolved.issueDate, tpl.numeralStyle)}
        </div>

        <div className="cert-sign-area">
          {settings.calibration.showSignatureOnCert && resolved.issuerSignature && (
            <img className="cert-sign-image" src={resolved.issuerSignature} alt="ลายเซ็นผู้ออกบัตร" />
          )}
          <div className="cert-sign-dots">................................................</div>
          <div className="cert-sign-issuer">
            <span>(</span>
            <span className="cert-sign-issuer-line">{resolved.issuerName || '\u00A0'}</span>
            <span>)</span>
          </div>
          <div className="cert-sign-position">{resolved.issuerPosition}</div>
        </div>

        <div className="cert-footnote-text">{tpl.certFootnote}</div>
      </div>
    </div>
  );
}

export function BatchPrintSheets({
  cards,
  settings,
}: {
  cards: VolunteerCard[];
  settings: AppSettings;
}) {
  if (cards.length === 0) return null;

  const isDuplex = settings.calibration.printLayout === 'duplex-separate';
  const offsetStyle = {
    '--print-offset-x': `${settings.calibration.offsetXmm}mm`,
    '--print-offset-y': `${settings.calibration.offsetYmm}mm`,
  } as React.CSSProperties;

  if (isDuplex) {
    const sheets: VolunteerCard[][] = [];
    for (let i = 0; i < cards.length; i += 10) {
      sheets.push(cards.slice(i, i + 10));
    }

    return (
      <div className="print-only-container" style={offsetStyle}>
        {sheets.map((group, sheetIdx) => {
          const rowPairs: [VolunteerCard | null, VolunteerCard | null][] = [];
          for (let r = 0; r < group.length; r += 2) {
            rowPairs.push([group[r] ?? null, group[r + 1] ?? null]);
          }

          return (
            <div key={`duplex-sheet-${sheetIdx}`}>
              <section className="print-a4-sheet">
                <div className="print-duplex-grid">
                  {group.map((card) => (
                    <OfficialCardFront key={`f-${card.id}`} card={card} settings={settings} />
                  ))}
                </div>
              </section>
              <section className="print-a4-sheet">
                <div className="print-duplex-grid">
                  {rowPairs.map(([leftCard, rightCard], rowIdx) => (
                    <div style={{ display: 'contents' }} key={`b-row-${rowIdx}`}>
                      {rightCard ? (
                        <OfficialCardBack card={rightCard} settings={settings} />
                      ) : (
                        <div style={{ width: '8.5cm', height: '5.5cm' }} />
                      )}
                      {leftCard ? (
                        <OfficialCardBack card={leftCard} settings={settings} />
                      ) : (
                        <div style={{ width: '8.5cm', height: '5.5cm' }} />
                      )}
                    </div>
                  ))}
                </div>
              </section>
            </div>
          );
        })}
      </div>
    );
  }

  const chunks: VolunteerCard[][] = [];
  for (let i = 0; i < cards.length; i += 5) {
    chunks.push(cards.slice(i, i + 5));
  }

  return (
    <div className="print-only-container" style={offsetStyle}>
      {chunks.map((group, sheetIdx) => (
        <section className="print-a4-sheet" key={`sheet-${sheetIdx}`}>
          {group.map((card) => (
            <div className="print-person-row" key={card.id}>
              <OfficialCardFront card={card} settings={settings} />
              <OfficialCardBack card={card} settings={settings} />
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
