import QRCode from 'qrcode';
import { useMemo } from 'react';
import {
  ACCENT_COLOR_TOKENS,
  CERT_FRAME_COLORS,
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
  measureFitFontPx,
} from '../utils/thaiFormat';
import {
  getCertCornerSvgMarkup,
  getCertDividerSvgMarkup,
  getCertSideSwirlSvgMarkup,
  svgMarkupToDataUrl,
} from '../utils/thaiOrnaments';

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

function getCardCssVars(settings: AppSettings): React.CSSProperties {
  const tpl = settings.template;
  const fontFamily =
    tpl.cardFont === 'Sarabun'
      ? '"Sarabun", "IBM Plex Sans Thai", sans-serif'
      : 'var(--font-official)';
  const accent = ACCENT_COLOR_TOKENS[tpl.themeAccent || 'emerald'] || ACCENT_COLOR_TOKENS.emerald;
  const frameColor = CERT_FRAME_COLORS[tpl.certFrameColor || 'gold'] || CERT_FRAME_COLORS.gold;

  return {
    '--card-font-family': fontFamily,
    '--card-font-scale': String(tpl.fontScale || 1),
    '--card-accent-primary': accent.primary,
    '--card-accent-secondary': accent.secondary,
    '--card-accent-gold': accent.gold,
    '--card-watermark-opacity': String(tpl.watermarkOpacity ?? 0.065),
    '--card-issuer-sig-scale': String(tpl.issuerSigScale ?? 1),
    '--cert-frame-primary': frameColor.primary,
    '--cert-frame-inner': frameColor.inner,
    '--cert-font-scale': String(tpl.certFontScale ?? 1),
  } as React.CSSProperties;
}

export function OfficialCardFront({ card, settings, cutGuide }: CardProps) {
  const resolved = resolveCardWithSettings(card, settings);
  const tpl = settings.template;
  const guide = cutGuide ?? settings.calibration.cutGuide;
  const logoSrc = settings.logoSrc || DEFAULT_LOGO_SRC;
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

  const innerW = tpl.visualTheme === 'emerald-double' ? 276 : 288;
  const titleMaxW = isTopLeft
    ? Math.max(150, innerW - (tpl.logoSizeMm + 2.4) * 3.7795)
    : innerW;

  const title1Px = measureFitFontPx(
    tpl.frontTitle1,
    titleMaxW,
    (isTopLeft ? 11.2 : 12.0) * fs,
    7.0,
    tpl.cardFont,
    '700',
  );
  const title2Px = measureFitFontPx(
    tpl.frontTitle2,
    titleMaxW,
    (isTopLeft ? 11.0 : 11.8) * fs,
    7.0,
    tpl.cardFont,
    '700',
  );
  const proj1Px = measureFitFontPx(
    tpl.frontProjectLine1,
    innerW,
    11.8 * fs,
    7.0,
    tpl.cardFont,
    '700',
  );
  const proj2Px = measureFitFontPx(
    tpl.frontProjectLine2,
    innerW,
    11.8 * fs,
    7.0,
    tpl.cardFont,
    '700',
  );

  const officeSubText = card.issuingOffice || tpl.frontSubDepartment || resolved.issuingOffice;
  const cardNumText = formatCardNumberDisplay(resolved.cardNumber, tpl.numeralStyle) || '..........';
  const issueDateText =
    formatShortThaiCardDate(resolved.issueDate, {
      numeralStyle: tpl.numeralStyle,
      withPeriod: tpl.shortMonthPeriod,
    }) || '..........';
  const expiryDateText =
    formatShortThaiCardDate(resolved.expiryDate, {
      numeralStyle: tpl.numeralStyle,
      withPeriod: tpl.shortMonthPeriod,
    }) || '............';

  const cardNumPx = measureFitFontPx(cardNumText, 114, 12.0 * fs, 8.0, tpl.cardFont, '700');
  const deptPx = measureFitFontPx(tpl.frontDepartment, 166, 10.2 * fs, 7.0, tpl.cardFont, '400');
  const officeSubPx = measureFitFontPx(officeSubText, 166, 10.2 * fs, 7.0, tpl.cardFont, '400');
  const issuePx = measureFitFontPx(issueDateText, 104, 12.0 * fs, 8.0, tpl.cardFont, '700');
  const expiryPx = measureFitFontPx(expiryDateText, 86, 12.0 * fs, 8.0, tpl.cardFont, '700');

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
              <span className="card-meta-value" style={{ fontSize: `${cardNumPx}px` }}>
                {cardNumText}
              </span>
            </div>
            <div className="card-meta-office" style={{ fontSize: `${deptPx}px` }}>
              {tpl.frontDepartment}
            </div>
            <div className="card-meta-office" style={{ fontSize: `${officeSubPx}px` }}>
              {officeSubText}
            </div>
            <div className="card-meta-line">
              <span className="card-meta-label">{tpl.labelIssueDate}</span>
              <span className="card-meta-value" style={{ fontSize: `${issuePx}px` }}>
                {issueDateText}
              </span>
            </div>
          </div>

          <div className="official-card-meta-right">
            <div className="card-meta-line align-right">
              <span className="card-meta-label">{tpl.labelExpiryDate}</span>
              <span className="card-meta-value" style={{ fontSize: `${expiryPx}px` }}>
                {expiryDateText}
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

  const infoW = tpl.visualTheme === 'emerald-double' ? 190 : 199;
  const cidDisplay =
    formatDigitsByStyle(resolved.citizenId, tpl.numeralStyle) || '_ _ _ _ _ _ _ _ _ _ _ _ _';

  const cidLabelPx = measureFitFontPx(tpl.backCitizenLabel, infoW, 12.6 * fs, 8.2, tpl.cardFont, '700');
  const cidValPx = measureFitFontPx(cidDisplay, infoW - 12, 13.0 * fs, 8.6, tpl.cardFont, '400');

  const namePx = measureFitFontPx(
    resolved.fullName || '',
    infoW - 44,
    (isCompact ? 12.6 : 13.2) * fs,
    7.4,
    tpl.cardFont,
    '400',
  );
  const affPx = measureFitFontPx(
    resolved.affiliation || '',
    infoW - 32,
    (isCompact ? 12.4 : 13.0) * fs,
    7.4,
    tpl.cardFont,
    '400',
  );
  const posPx = measureFitFontPx(resolved.position || '', infoW - 40, 12.2 * fs, 7.2, tpl.cardFont, '400');
  const distPx = measureFitFontPx(resolved.district || '', infoW - 42, 12.2 * fs, 7.2, tpl.cardFont, '400');

  const issuerAreaW = tpl.showQrCode ? infoW - 48 : infoW;
  const issuerNamePx = measureFitFontPx(
    `(${resolved.issuerName || ''})`,
    issuerAreaW,
    11.6 * fs,
    7.4,
    tpl.cardFont,
    '400',
  );
  const issuerPosLine = `${tpl.backIssuerPosPrefix} ${resolved.issuerPosition}`.trim();
  const issuerPosPx = measureFitFontPx(issuerPosLine, issuerAreaW, 11.4 * fs, 7.0, tpl.cardFont, '400');
  const footnotePx = measureFitFontPx(tpl.backFootnote, 306, 8.3, 5.5, tpl.cardFont, '400');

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
            <div className="official-card-citizen-label" style={{ fontSize: `${cidLabelPx}px` }}>
              {tpl.backCitizenLabel}
            </div>
            <div className="official-card-citizen-value" style={{ fontSize: `${cidValPx}px` }}>
              {cidDisplay}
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
            <div className="official-card-issuer-name" style={{ fontSize: `${issuerNamePx}px` }}>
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
            <div className="official-card-qr-wrap">
              <div className="official-card-qr-box">
                <CardQrSvg
                  payload={buildCardVerificationQrText(resolved, tpl.qrContentMode || 'official')}
                />
              </div>
              {resolved.cardNumber && (
                <div className="official-card-qr-caption">
                  {formatCardNumberDisplay(resolved.cardNumber, tpl.numeralStyle)}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="official-card-footnote" style={{ fontSize: `${footnotePx}px` }}>
        {tpl.backFootnote}
      </div>
    </div>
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
  const frameStyle = tpl.certFrameStyle || 'kanok-ornate';
  const frameColor = CERT_FRAME_COLORS[tpl.certFrameColor || 'gold'] || CERT_FRAME_COLORS.gold;
  const cfs = tpl.certFontScale ?? 1;

  const { cornerUrl, dividerUrl, sideSwirlUrl } = useMemo(() => {
    return {
      cornerUrl: svgMarkupToDataUrl(getCertCornerSvgMarkup(frameStyle, frameColor.primary)),
      dividerUrl: svgMarkupToDataUrl(getCertDividerSvgMarkup(frameStyle, frameColor.primary)),
      sideSwirlUrl: svgMarkupToDataUrl(getCertSideSwirlSvgMarkup(frameColor.primary)),
    };
  }, [frameStyle, frameColor.primary]);

  // Fit wide Thai headlines cleanly within 960px nominal A4 reference width -> converted back to cqw (1cqw = 10px at 1000px base)
  const orgCqw =
    measureFitFontPx(tpl.certOrgTitle, 870, 38.5 * cfs, 22, tpl.cardFont, '700') / 10;
  const nameCqw =
    measureFitFontPx(resolved.fullName || 'ชื่อ - นามสกุล', 840, 37 * cfs, 22, tpl.cardFont, '700') /
    10;
  const posCqw =
    measureFitFontPx(resolved.issuerPosition || '', 500, 23.5 * cfs, 15, tpl.cardFont, '700') / 10;

  const titleColor =
    tpl.certFrameColor === 'emerald' || tpl.certFrameColor === 'navy'
      ? frameColor.titleColor
      : '#1a1a1a';

  return (
    <div className="cert-preview-shell" style={getCardCssVars(settings)}>
      {tpl.certWatermark && (
        <img className="cert-watermark-img" src={logoSrc} alt="" aria-hidden="true" />
      )}
      <div className="cert-frame-border" />
      <div className="cert-frame-inner-border" />

      <img className="cert-corner-svg tl" src={cornerUrl} alt="" aria-hidden="true" />
      <img className="cert-corner-svg tr" src={cornerUrl} alt="" aria-hidden="true" />
      <img className="cert-corner-svg bl" src={cornerUrl} alt="" aria-hidden="true" />
      <img className="cert-corner-svg br" src={cornerUrl} alt="" aria-hidden="true" />
      <img className="cert-divider-svg top" src={dividerUrl} alt="" aria-hidden="true" />
      <img className="cert-divider-svg bottom" src={dividerUrl} alt="" aria-hidden="true" />

      <div className="cert-side-ornament left">
        <img className="cert-side-swirl" src={sideSwirlUrl} alt="" aria-hidden="true" />
      </div>
      <div className="cert-side-ornament right">
        <img className="cert-side-swirl" src={sideSwirlUrl} alt="" aria-hidden="true" />
      </div>

      <div className="cert-content-body">
        <img className="cert-logo-img" src={logoSrc} alt="ตราประจำกรุงเทพมหานคร" />
        <div
          className="cert-org-text"
          style={{ fontSize: `${orgCqw}cqw`, color: titleColor }}
        >
          {tpl.certOrgTitle}
        </div>
        <div className="cert-certify-text">ขอรับรองว่า</div>
        <div className="cert-recipient-name" style={{ fontSize: `${nameCqw}cqw` }}>
          {resolved.fullName || 'ชื่อ - นามสกุล'}
        </div>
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
          <div className="cert-sign-position" style={{ fontSize: `${posCqw}cqw` }}>
            {resolved.issuerPosition}
          </div>
        </div>
      </div>

      <div className="cert-footnote-text">{tpl.certFootnote}</div>
      {tpl.certShowCardNumber && resolved.cardNumber && (
        <div className="cert-card-number-badge">
          {tpl.labelCardNumber} {formatCardNumberDisplay(resolved.cardNumber, tpl.numeralStyle)}
        </div>
      )}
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
