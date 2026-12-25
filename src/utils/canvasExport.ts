import QRCode from 'qrcode';
import {
  ACCENT_COLOR_TOKENS,
  CERT_FRAME_COLORS,
  DEFAULT_LOGO_SRC,
  resolveCardWithSettings,
} from '../data/seedCards';
import type { AppSettings, CardFontFamily, VolunteerCard } from '../types/card';
import {
  buildCardVerificationQrText,
  formatCardNumberDisplay,
  formatDigitsByStyle,
  formatFullThaiCertDate,
  formatShortThaiCardDate,
} from './thaiFormat';
import {
  getCertCornerSvgMarkup,
  getCertDividerSvgMarkup,
  getCertSideSwirlSvgMarkup,
  svgMarkupToDataUrl,
} from './thaiOrnaments';

function sanitizeFileName(name: string, fallback = 'document'): string {
  return name.replace(/[\\/:*?"<>|]+/g, '-').trim() || fallback;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function ensureOfficialFonts(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  try {
    await Promise.all([
      document.fonts.load('400 24px "THSarabunIT9"'),
      document.fonts.load('700 24px "THSarabunIT9"'),
      document.fonts.load('400 24px "Sarabun"'),
      document.fonts.load('700 24px "Sarabun"'),
    ]);
    await document.fonts.ready;
  } catch {
    // ignore
  }
}

function setFont(
  ctx: CanvasRenderingContext2D,
  weight: 400 | 700,
  sizePx: number,
  family: CardFontFamily = 'THSarabunIT9',
): void {
  const fontStack =
    family === 'Sarabun'
      ? '"Sarabun", "IBM Plex Sans Thai", "Leelawadee UI", sans-serif'
      : '"THSarabunIT9", "Sarabun", "Leelawadee UI", "Tahoma", sans-serif';
  ctx.font = `${weight} ${sizePx}px ${fontStack}`;
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  weight: 400 | 700,
  startSize: number,
  maxWidth: number,
  minSize = 12,
  family: CardFontFamily = 'THSarabunIT9',
): void {
  let size = startSize;
  setFont(ctx, weight, size, family);
  while (size > minSize && ctx.measureText(text).width > maxWidth) {
    size -= 1;
    setFont(ctx, weight, size, family);
  }
}

export async function renderCertificatePngBlob(
  card: VolunteerCard,
  settings: AppSettings,
): Promise<Blob> {
  await ensureOfficialFonts();
  const resolved = resolveCardWithSettings(card, settings);
  const tpl = settings.template;
  const f = tpl.cardFont;
  const frameStyle = tpl.certFrameStyle || 'kanok-ornate';
  const frameColor = CERT_FRAME_COLORS[tpl.certFrameColor || 'gold'] || CERT_FRAME_COLORS.gold;
  const cfs = tpl.certFontScale ?? 1;

  const width = 1123;
  const height = 794;
  const scale = 2;

  let logoImg: HTMLImageElement | null = null;
  let sigImg: HTMLImageElement | null = null;

  try {
    logoImg = await loadImage(settings.logoSrc || DEFAULT_LOGO_SRC);
  } catch {
    try {
      logoImg = await loadImage(DEFAULT_LOGO_SRC);
    } catch {
      logoImg = null;
    }
  }

  if (settings.calibration.showSignatureOnCert && resolved.issuerSignature) {
    try {
      sigImg = await loadImage(resolved.issuerSignature);
    } catch {
      sigImg = null;
    }
  }

  const [cornerImg, dividerImg, sideSwirlImg] = await Promise.all([
    loadImage(svgMarkupToDataUrl(getCertCornerSvgMarkup(frameStyle, frameColor.primary))).catch(
      () => null,
    ),
    loadImage(svgMarkupToDataUrl(getCertDividerSvgMarkup(frameStyle, frameColor.primary))).catch(
      () => null,
    ),
    loadImage(svgMarkupToDataUrl(getCertSideSwirlSvgMarkup(frameColor.primary))).catch(() => null),
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('ไม่สามารถสร้าง Canvas ได้');

  ctx.scale(scale, scale);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  if (tpl.certWatermark && logoImg) {
    ctx.save();
    ctx.globalAlpha = 0.055;
    const wmSize = 370;
    ctx.drawImage(logoImg, (width - wmSize) / 2, height * 0.52 - wmSize / 2, wmSize, wmSize);
    ctx.restore();
  }

  // Double frame matching OfficialCertificatePreview & Print Window
  ctx.strokeStyle = frameColor.primary;
  ctx.lineWidth = 2.6;
  ctx.strokeRect(21, 21, width - 42, height - 42);
  ctx.strokeStyle = frameColor.inner;
  ctx.lineWidth = 1.1;
  ctx.strokeRect(31, 31, width - 62, height - 62);

  // Thai Kanok 4 corners
  if (cornerImg) {
    const cSize = 175;
    const cOff = 6;
    const drawCorner = (tx: number, ty: number, sx: number, sy: number) => {
      ctx.save();
      ctx.translate(tx, ty);
      ctx.scale(sx, sy);
      ctx.drawImage(cornerImg, 0, 0, cSize, cSize);
      ctx.restore();
    };
    drawCorner(cOff, cOff, 1, 1);
    drawCorner(width - cOff, cOff, -1, 1);
    drawCorner(cOff, height - cOff, 1, -1);
    drawCorner(width - cOff, height - cOff, -1, -1);
  }

  // Top & Bottom Kanok center dividers
  if (dividerImg) {
    const divW = 718;
    const divH = 47;
    const divX = (width - divW) / 2;
    ctx.drawImage(dividerImg, divX, 7.3, divW, divH);
    ctx.save();
    ctx.translate(0, height - 7.3);
    ctx.scale(1, -1);
    ctx.drawImage(dividerImg, divX, 0, divW, divH);
    ctx.restore();
  }

  // Left & Right side swirls
  if (sideSwirlImg) {
    const sw = 26;
    const sh = 63;
    ctx.drawImage(sideSwirlImg, 13, (height - sh) / 2, sw, sh);
    ctx.save();
    ctx.translate(width - 13, (height - sh) / 2);
    ctx.scale(-1, 1);
    ctx.drawImage(sideSwirlImg, 0, 0, sw, sh);
    ctx.restore();
  }

  if (logoImg) {
    ctx.drawImage(logoImg, (width - 96) / 2, 54, 96, 96);
  }

  const titleColor =
    tpl.certFrameColor === 'emerald' || tpl.certFrameColor === 'navy'
      ? frameColor.titleColor
      : '#1a1a1a';

  const drawCentered = (
    text: string,
    y: number,
    size: number,
    weight: 400 | 700,
    maxWidth: number,
    minSize = 16,
    color = '#1a1a1a',
  ) => {
    if (!text) return;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    fitText(ctx, text, weight, Math.round(size * cfs), maxWidth, minSize, f);
    ctx.fillText(text, width / 2, y);
  };

  drawCentered(tpl.certOrgTitle, 184, 38.5, 700, 960, 24, titleColor);
  drawCentered('ขอรับรองว่า', 232, 31, 400, 620);
  drawCentered(resolved.fullName || 'ชื่อ - นามสกุล', 284, 37, 700, 820, 22);
  drawCentered('ได้ผ่านการฝึกอบรม', 334, 30, 400, 620);
  drawCentered(tpl.certCourseLine1, 382, 30.5, 700, 900, 21);
  drawCentered(tpl.certCourseLine2, 416, 30.5, 700, 860, 21);
  drawCentered(tpl.certWishLine1, 466, 27, 400, 900, 19);
  drawCentered(tpl.certWishLine2, 496, 27, 400, 900, 19);

  const dateText = `มอบไว้ ณ วันที่ ${formatFullThaiCertDate(resolved.issueDate, tpl.numeralStyle)}`;
  ctx.fillStyle = '#1a1a1a';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  fitText(ctx, dateText, 400, Math.round(25 * cfs), 620, 17, f);
  ctx.fillText(dateText, width - 190, 558);

  const signX = width - 315;
  if (sigImg) {
    const ratio = Math.min(150 / sigImg.width, 50 / sigImg.height);
    const sw = sigImg.width * ratio;
    const sh = sigImg.height * ratio;
    ctx.drawImage(sigImg, signX - sw / 2, 578 - sh / 2, sw, sh);
  }

  ctx.textAlign = 'center';
  setFont(ctx, 400, 22, f);
  ctx.fillText('................................................', signX, 608);

  const lineWidth = 320;
  ctx.save();
  if (resolved.issuerName) {
    fitText(ctx, resolved.issuerName, 400, Math.round(23.5 * cfs), lineWidth - 36, 16, f);
    ctx.fillText(resolved.issuerName, signX, 639);
  }
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([2, 3]);
  ctx.beginPath();
  ctx.moveTo(signX - lineWidth / 2 + 12, 650);
  ctx.lineTo(signX + lineWidth / 2 - 12, 650);
  ctx.stroke();
  ctx.setLineDash([]);
  setFont(ctx, 400, Math.round(23.5 * cfs), f);
  ctx.fillText('(', signX - lineWidth / 2, 640);
  ctx.fillText(')', signX + lineWidth / 2, 640);
  ctx.restore();

  ctx.textAlign = 'center';
  fitText(ctx, resolved.issuerPosition, 700, Math.round(23.5 * cfs), 520, 16, f);
  ctx.fillText(resolved.issuerPosition, signX, 676);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#334155';
  fitText(ctx, tpl.certFootnote, 400, 15.5, 445, 11.5, f);
  ctx.fillText(tpl.certFootnote, 94, height - 42);

  if (tpl.certShowCardNumber && resolved.cardNumber) {
    const badge = `${tpl.labelCardNumber} ${formatCardNumberDisplay(resolved.cardNumber, tpl.numeralStyle)}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = frameColor.inner;
    setFont(ctx, 700, 17, f);
    ctx.fillText(badge, width - 94, 46);
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('ไม่สามารถสร้างไฟล์ PNG ใบรับรองได้'));
    }, 'image/png');
  });
}

export async function downloadCertificatesAsPngOrZip(
  cards: VolunteerCard[],
  settings: AppSettings,
): Promise<void> {
  if (cards.length === 0) return;

  if (cards.length === 1) {
    const blob = await renderCertificatePngBlob(cards[0], settings);
    const filename = `ใบรับรอง-${sanitizeFileName(cards[0].fullName, 'อสส')}.png`;
    triggerDownload(blob, filename);
    return;
  }

  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  for (let i = 0; i < cards.length; i += 1) {
    const c = cards[i];
    const blob = await renderCertificatePngBlob(c, settings);
    const safeName = sanitizeFileName(c.fullName, `อสส-${i + 1}`);
    zip.file(`${String(i + 1).padStart(3, '0')}-ใบรับรอง-${safeName}.png`, blob);
  }
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(zipBlob, `ใบรับรอง-อสส-${new Date().toISOString().slice(0, 10)}.zip`);
}

function drawCardFrameAndTheme(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  settings: AppSettings,
  logoImg: HTMLImageElement | null,
) {
  const tpl = settings.template;
  const cutGuide = settings.calibration.cutGuide;
  const accent = ACCENT_COLOR_TOKENS[tpl.themeAccent || 'emerald'] || ACCENT_COLOR_TOKENS.emerald;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x, y, w, h);

  if (tpl.visualTheme === 'emerald-header') {
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, accent.primary);
    grad.addColorStop(1, accent.secondary);
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, 24);
    ctx.fillStyle = accent.gold;
    ctx.fillRect(x, y + 24, w, 5);
  } else if (tpl.visualTheme === 'emerald-double') {
    ctx.strokeStyle = accent.primary;
    ctx.lineWidth = 8;
    ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
    ctx.strokeStyle = accent.gold;
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 14, y + 14, w - 28, h - 28);
  }

  if (tpl.showWatermark && logoImg) {
    ctx.save();
    ctx.globalAlpha = tpl.watermarkOpacity ?? 0.065;
    const wmSize = 310;
    ctx.drawImage(logoImg, x + (w - wmSize) / 2, y + (h - wmSize) / 2, wmSize, wmSize);
    ctx.restore();
  }

  if (cutGuide === 'dotted') {
    ctx.save();
    ctx.strokeStyle = '#334155';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    ctx.restore();
  } else if (cutGuide === 'crop') {
    ctx.save();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2.5;
    const m = 34;
    ctx.beginPath();
    ctx.moveTo(x, y + m); ctx.lineTo(x, y); ctx.lineTo(x + m, y);
    ctx.moveTo(x + w - m, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + m);
    ctx.moveTo(x, y + h - m); ctx.lineTo(x, y + h); ctx.lineTo(x + m, y + h);
    ctx.moveTo(x + w - m, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - m);
    ctx.stroke();
    ctx.restore();
  } else {
    ctx.save();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);
    ctx.restore();
  }
}

function drawFrontCardOnCanvas(
  ctx: CanvasRenderingContext2D,
  fx: number,
  fy: number,
  cardW: number,
  cardH: number,
  card: VolunteerCard,
  settings: AppSettings,
  logoImg: HTMLImageElement | null,
) {
  const resolved = resolveCardWithSettings(card, settings);
  const tpl = settings.template;
  const f = tpl.cardFont;
  const fs = tpl.fontScale || 1;
  const topOffset = tpl.visualTheme === 'emerald-header' ? 14 : 0;

  drawCardFrameAndTheme(ctx, fx, fy, cardW, cardH, settings, logoImg);

  const logoPx = Math.round((tpl.logoSizeMm / 85) * cardW);

  if (tpl.logoAlign === 'top-left') {
    if (logoImg) {
      ctx.drawImage(logoImg, fx + 44, fy + 26 + topOffset, logoPx, logoPx);
    }
    const tx = fx + 44 + logoPx + 20;
    const tw = cardW - (44 + logoPx + 20 + 38);
    ctx.fillStyle = '#000000';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    fitText(ctx, tpl.frontTitle1, 700, Math.round(30 * fs), tw, 17, f);
    ctx.fillText(tpl.frontTitle1, tx, fy + 58 + topOffset);
    fitText(ctx, tpl.frontTitle2, 700, Math.round(28 * fs), tw, 17, f);
    ctx.fillText(tpl.frontTitle2, tx, fy + 98 + topOffset);

    ctx.textAlign = 'center';
    const subStart = fy + Math.max(logoPx + 58, 176) + topOffset;
    fitText(ctx, tpl.frontProjectLine1, 700, Math.round(29 * fs), cardW - 68, 17, f);
    ctx.fillText(tpl.frontProjectLine1, fx + cardW / 2, subStart);
    fitText(ctx, tpl.frontProjectLine2, 700, Math.round(29 * fs), cardW - 68, 17, f);
    ctx.fillText(tpl.frontProjectLine2, fx + cardW / 2, subStart + 38);
  } else {
    if (logoImg) {
      ctx.drawImage(logoImg, fx + (cardW - logoPx) / 2, fy + 22 + topOffset, logoPx, logoPx);
    }
    ctx.fillStyle = '#000000';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const baseY = fy + 22 + topOffset + logoPx + 28;
    const drawFrontLine = (text: string, dy: number, size: number) => {
      fitText(ctx, text, 700, Math.round(size * fs), cardW - 68, 17, f);
      ctx.fillText(text, fx + cardW / 2, baseY + dy);
    };

    drawFrontLine(tpl.frontTitle1, 0, 31);
    drawFrontLine(tpl.frontTitle2, 39, 31);
    drawFrontLine(tpl.frontProjectLine1, 78, 30);
    drawFrontLine(tpl.frontProjectLine2, 117, 31);
  }

  // Bottom Meta Block (Fixed clean coordinates safely above card bottom y=650)
  const leftMetaMaxW = 540;
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  setFont(ctx, 400, Math.round(27 * fs), f);
  ctx.fillText(tpl.labelCardNumber, fx + 44, fy + 480);
  const numLabelW = ctx.measureText(tpl.labelCardNumber).width;
  const numText = formatCardNumberDisplay(resolved.cardNumber, tpl.numeralStyle) || '..........';
  fitText(ctx, numText, 700, Math.round(31 * fs), leftMetaMaxW - numLabelW - 20, 19, f);
  const numX = fx + 44 + numLabelW + 14;
  ctx.fillText(numText, numX, fy + 480);
  if (tpl.showDottedGuides) {
    const nw = Math.max(140, ctx.measureText(numText).width + 16);
    ctx.strokeStyle = '#334155';
    ctx.setLineDash([2, 3]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(numX - 4, fy + 496);
    ctx.lineTo(numX + nw, fy + 496);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  fitText(ctx, tpl.frontDepartment, 400, Math.round(27 * fs), leftMetaMaxW, 18, f);
  ctx.fillText(tpl.frontDepartment, fx + 44, fy + 520);
  const officeSub = card.issuingOffice || tpl.frontSubDepartment || resolved.issuingOffice;
  fitText(ctx, officeSub, 400, Math.round(27 * fs), leftMetaMaxW, 18, f);
  ctx.fillText(officeSub, fx + 44, fy + 558);

  setFont(ctx, 400, Math.round(27 * fs), f);
  ctx.fillText(tpl.labelIssueDate, fx + 44, fy + 600);
  const issueLblW = ctx.measureText(tpl.labelIssueDate).width;
  const issueVal =
    formatShortThaiCardDate(resolved.issueDate, {
      numeralStyle: tpl.numeralStyle,
      withPeriod: tpl.shortMonthPeriod,
    }) || '..........';
  fitText(ctx, issueVal, 700, Math.round(31 * fs), 240, 19, f);
  const issueX = fx + 44 + issueLblW + 14;
  ctx.fillText(issueVal, issueX, fy + 600);
  if (tpl.showDottedGuides) {
    const iw = Math.max(130, ctx.measureText(issueVal).width + 14);
    ctx.strokeStyle = '#334155';
    ctx.setLineDash([2, 3]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(issueX - 4, fy + 616);
    ctx.lineTo(issueX + iw, fy + 616);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.textAlign = 'right';
  const expText =
    formatShortThaiCardDate(resolved.expiryDate, {
      numeralStyle: tpl.numeralStyle,
      withPeriod: tpl.shortMonthPeriod,
    }) || '............';
  fitText(ctx, expText, 700, Math.round(31 * fs), 220, 19, f);
  ctx.fillText(expText, fx + cardW - 44, fy + 600);
  const expValW = Math.max(130, ctx.measureText(expText).width + 12);
  if (tpl.showDottedGuides) {
    ctx.strokeStyle = '#334155';
    ctx.setLineDash([2, 3]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(fx + cardW - 44 - expValW, fy + 616);
    ctx.lineTo(fx + cardW - 40, fy + 616);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  setFont(ctx, 400, Math.round(27 * fs), f);
  ctx.fillText(tpl.labelExpiryDate, fx + cardW - 56 - expValW, fy + 600);
}

function drawBackCardOnCanvas(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  cardW: number,
  cardH: number,
  card: VolunteerCard,
  settings: AppSettings,
  logoImg: HTMLImageElement | null,
  photoImg: HTMLImageElement | null,
  issuerSigImg: HTMLImageElement | null,
  holderSigImg: HTMLImageElement | null,
) {
  const resolved = resolveCardWithSettings(card, settings);
  const tpl = settings.template;
  const f = tpl.cardFont;
  const fs = tpl.fontScale || 1;
  const topOffset = tpl.visualTheme === 'emerald-header' ? 12 : 0;

  drawCardFrameAndTheme(ctx, bx, by, cardW, cardH, settings, logoImg);

  // Photo box 24mm x 29mm => 283 x 342 px
  const px = bx + 30;
  const py = by + 34 + topOffset;
  const pw = 283;
  const ph = 342;

  ctx.save();
  if (tpl.photoShape === 'rounded') {
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 22);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.clip();
  } else {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(px, py, pw, ph);
  }

  if (photoImg) {
    const coverScale = Math.max(pw / photoImg.width, ph / photoImg.height);
    const dw = photoImg.width * coverScale;
    const dh = photoImg.height * coverScale;
    ctx.drawImage(photoImg, px + (pw - dw) / 2, py + (ph - dh) / 2, dw, dh);
  }
  ctx.restore();

  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 2;
  if (tpl.photoShape === 'rounded') {
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 22);
    ctx.stroke();
  } else {
    ctx.strokeRect(px, py, pw, ph);
  }

  // Holder signature
  if (holderSigImg) {
    const r = Math.min(220 / holderSigImg.width, 54 / holderSigImg.height);
    const hw = holderSigImg.width * r;
    const hh = holderSigImg.height * r;
    ctx.drawImage(holderSigImg, px + (pw - hw) / 2, py + ph + 72 - hh, hw, hh);
  }
  ctx.strokeStyle = '#111111';
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  ctx.moveTo(px + 18, py + ph + 80);
  ctx.lineTo(px + pw - 18, py + ph + 80);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  setFont(ctx, 400, Math.round(28 * fs), f);
  ctx.fillText(tpl.backHolderSignLabel, px + pw / 2, py + ph + 112);

  // Right info column
  const rx = bx + 340;
  const rw = cardW - 378;
  const rCenter = rx + rw / 2;

  fitText(ctx, tpl.backCitizenLabel, 700, Math.round(31 * fs), rw, 18, f);
  ctx.fillText(tpl.backCitizenLabel, rCenter, by + 54 + topOffset);
  const cidDisplay =
    formatDigitsByStyle(resolved.citizenId, tpl.numeralStyle) || '_ _ _ _ _ _ _ _ _ _ _ _ _';
  fitText(ctx, cidDisplay, 400, Math.round(32 * fs), rw - 20, 19, f);
  ctx.fillText(cidDisplay, rCenter, by + 94 + topOffset);
  if (tpl.showDottedGuides) {
    ctx.strokeStyle = '#334155';
    ctx.setLineDash([2, 3]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(rx + 20, by + 110 + topOffset);
    ctx.lineTo(rx + rw - 20, by + 110 + topOffset);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const extraCount =
    (tpl.showHolderPositionOnBack ? 1 : 0) + (tpl.showDistrictOnBack ? 1 : 0);
  const rowStep = extraCount >= 2 ? 38 : extraCount === 1 ? 43 : 48;
  const rowBaseY = by + (extraCount >= 2 ? 150 : 160) + topOffset;

  ctx.textAlign = 'left';
  const drawRow = (label: string, value: string, rowY: number) => {
    setFont(ctx, 400, Math.round((extraCount >= 2 ? 29 : 31) * fs), f);
    ctx.fillText(label, rx, rowY);
    const lblW = ctx.measureText(label).width;
    const valX = rx + lblW + 12;
    const valMaxW = rw - (lblW + 16);
    fitText(ctx, value, 400, Math.round((extraCount >= 2 ? 29 : 31) * fs), valMaxW, 16, f);
    ctx.fillText(value, valX, rowY);
    if (tpl.showDottedGuides) {
      ctx.strokeStyle = '#334155';
      ctx.setLineDash([2, 3]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(valX - 2, rowY + 15);
      ctx.lineTo(rx + rw, rowY + 15);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  };

  let rowIdx = 0;
  drawRow(tpl.backNameLabel, resolved.fullName || '', rowBaseY + rowIdx * rowStep);
  rowIdx += 1;
  drawRow(tpl.backAffiliationLabel, resolved.affiliation || '', rowBaseY + rowIdx * rowStep);
  rowIdx += 1;
  if (tpl.showHolderPositionOnBack) {
    drawRow(tpl.backPositionLabel, resolved.position || '', rowBaseY + rowIdx * rowStep);
    rowIdx += 1;
  }
  if (tpl.showDistrictOnBack) {
    drawRow(tpl.backDistrictLabel, resolved.district || '', rowBaseY + rowIdx * rowStep);
  }

  // Issuer block (cleanly shifted left & scaled when QR is present)
  const qrSize = 126;
  const qrReserve = tpl.showQrCode ? qrSize + 24 : 0;
  const issuerCenter = rx + (rw - qrReserve) / 2;
  const issuerMaxW = rw - qrReserve - 8;
  const sigScale = tpl.issuerSigScale ?? 1;

  if (issuerSigImg) {
    const r = Math.min((tpl.showQrCode ? 215 : 260) / issuerSigImg.width, (74 * sigScale) / issuerSigImg.height);
    const iw = issuerSigImg.width * r;
    const ih = issuerSigImg.height * r;
    ctx.drawImage(issuerSigImg, issuerCenter - iw / 2, by + 448 - ih, iw, ih);
  }

  ctx.textAlign = 'center';
  const nameLineHalfW = tpl.showQrCode ? 102 : 125;
  if (resolved.issuerName) {
    const issuerNameParen = `(${resolved.issuerName})`;
    fitText(ctx, issuerNameParen, 400, Math.round(28 * fs), issuerMaxW, 18, f);
    ctx.fillText(issuerNameParen, issuerCenter, by + 478);
  } else {
    setFont(ctx, 400, Math.round(28 * fs), f);
    ctx.fillText('(', issuerCenter - nameLineHalfW - 8, by + 478);
    ctx.fillText(')', issuerCenter + nameLineHalfW + 8, by + 478);
  }

  if (tpl.showDottedGuides) {
    ctx.strokeStyle = '#334155';
    ctx.setLineDash([2, 3]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(issuerCenter - nameLineHalfW, by + 493);
    ctx.lineTo(issuerCenter + nameLineHalfW, by + 493);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const issuerPosLine = `${tpl.backIssuerPosPrefix} ${resolved.issuerPosition}`.trim();
  fitText(ctx, issuerPosLine, 400, Math.round(27 * fs), issuerMaxW, 17, f);
  ctx.fillText(issuerPosLine, issuerCenter, by + 520);

  setFont(ctx, 400, Math.round(27 * fs), f);
  ctx.fillText(tpl.backIssuerRoleLabel, issuerCenter, by + 558);

  // Scannable QR Verification Code cleanly at bottom-right above card number & footnote
  if (tpl.showQrCode) {
    const qrPayload = buildCardVerificationQrText(resolved, tpl.qrContentMode || 'official');
    const qr = QRCode.create(qrPayload, { errorCorrectionLevel: 'M' });
    const drawQrSize = 114;
    const qx = bx + cardW - 40 - drawQrSize;
    const qy = by + cardH - 80 - drawQrSize;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(qx, qy, drawQrSize, drawQrSize);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(qx, qy, drawQrSize, drawQrSize);

    const modCount = qr.modules.size;
    const padPx = 8;
    const cell = (drawQrSize - padPx * 2) / modCount;
    ctx.fillStyle = '#000000';
    for (let r = 0; r < modCount; r += 1) {
      for (let c = 0; c < modCount; c += 1) {
        if (qr.modules.data[r * modCount + c]) {
          ctx.fillRect(
            qx + padPx + c * cell,
            qy + padPx + r * cell,
            Math.ceil(cell),
            Math.ceil(cell),
          );
        }
      }
    }

    if (resolved.cardNumber) {
      const cap = formatCardNumberDisplay(resolved.cardNumber, tpl.numeralStyle);
      ctx.fillStyle = '#1e293b';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      fitText(ctx, cap, 700, 19, drawQrSize + 18, 12, f);
      ctx.fillText(cap, qx + drawQrSize / 2, qy + drawQrSize + 5);
    }
  }

  // Footnote safely at y = 626
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  fitText(ctx, tpl.backFootnote, 400, 20, cardW - 32, 14, f);
  ctx.fillText(tpl.backFootnote, bx + cardW / 2, by + cardH - 22);
}

async function loadCardAssets(card: VolunteerCard, settings: AppSettings) {
  const resolved = resolveCardWithSettings(card, settings);
  let logoImg: HTMLImageElement | null = null;
  let photoImg: HTMLImageElement | null = null;
  let issuerSigImg: HTMLImageElement | null = null;
  let holderSigImg: HTMLImageElement | null = null;

  try {
    logoImg = await loadImage(settings.logoSrc || DEFAULT_LOGO_SRC);
  } catch {
    logoImg = null;
  }
  if (resolved.photo) {
    try {
      photoImg = await loadImage(resolved.photo);
    } catch {
      photoImg = null;
    }
  }
  if (resolved.issuerSignature) {
    try {
      issuerSigImg = await loadImage(resolved.issuerSignature);
    } catch {
      issuerSigImg = null;
    }
  }
  if (resolved.holderSignature) {
    try {
      holderSigImg = await loadImage(resolved.holderSignature);
    } catch {
      holderSigImg = null;
    }
  }
  return { logoImg, photoImg, issuerSigImg, holderSigImg };
}

export async function renderCardPairPngBlob(
  card: VolunteerCard,
  settings: AppSettings,
): Promise<Blob> {
  await ensureOfficialFonts();
  const { logoImg, photoImg, issuerSigImg, holderSigImg } = await loadCardAssets(card, settings);

  const cardW = 1004;
  const cardH = 650;
  const gap = 36;
  const pad = 32;
  const totalW = pad * 2 + cardW * 2 + gap;
  const totalH = pad * 2 + cardH;

  const canvas = document.createElement('canvas');
  canvas.width = totalW;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  ctx.fillStyle = '#e5ebe7';
  ctx.fillRect(0, 0, totalW, totalH);

  drawFrontCardOnCanvas(ctx, pad, pad, cardW, cardH, card, settings, logoImg);
  drawBackCardOnCanvas(
    ctx,
    pad + cardW + gap,
    pad,
    cardW,
    cardH,
    card,
    settings,
    logoImg,
    photoImg,
    issuerSigImg,
    holderSigImg,
  );

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('ไม่สามารถสร้างไฟล์ PNG บัตรได้'));
    }, 'image/png');
  });
}

export async function renderCardSingleSidePngBlob(
  card: VolunteerCard,
  settings: AppSettings,
  side: 'front' | 'back',
): Promise<Blob> {
  await ensureOfficialFonts();
  const { logoImg, photoImg, issuerSigImg, holderSigImg } = await loadCardAssets(card, settings);

  const cardW = 1004;
  const cardH = 650;
  const canvas = document.createElement('canvas');
  canvas.width = cardW;
  canvas.height = cardH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  if (side === 'front') {
    drawFrontCardOnCanvas(ctx, 0, 0, cardW, cardH, card, settings, logoImg);
  } else {
    drawBackCardOnCanvas(
      ctx,
      0,
      0,
      cardW,
      cardH,
      card,
      settings,
      logoImg,
      photoImg,
      issuerSigImg,
      holderSigImg,
    );
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('ไม่สามารถสร้างไฟล์ PNG บัตรได้'));
    }, 'image/png');
  });
}

export async function downloadCardPairPng(
  card: VolunteerCard,
  settings: AppSettings,
): Promise<void> {
  const blob = await renderCardPairPngBlob(card, settings);
  triggerDownload(blob, `บัตร-อสส-${sanitizeFileName(card.fullName, 'card')}.png`);
}

export async function downloadCardSidePng(
  card: VolunteerCard,
  settings: AppSettings,
  side: 'front' | 'back',
): Promise<void> {
  const blob = await renderCardSingleSidePngBlob(card, settings, side);
  const label = side === 'front' ? 'หน้าบัตร' : 'หลังบัตร';
  triggerDownload(blob, `${label}-อสส-${sanitizeFileName(card.fullName, 'card')}.png`);
}

export async function downloadCardsAsPngZip(
  cards: VolunteerCard[],
  settings: AppSettings,
): Promise<void> {
  if (cards.length === 0) return;
  if (cards.length === 1) {
    await downloadCardPairPng(cards[0], settings);
    return;
  }

  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  for (let i = 0; i < cards.length; i += 1) {
    const c = cards[i];
    const blob = await renderCardPairPngBlob(c, settings);
    const safeName = sanitizeFileName(c.fullName, `อสส-${i + 1}`);
    zip.file(`${String(i + 1).padStart(3, '0')}-บัตร-${safeName}.png`, blob);
  }
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(zipBlob, `บัตร-อสส-${new Date().toISOString().slice(0, 10)}.zip`);
}

function escapeHtml(input: string): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function printCertificatesWindow(
  cards: VolunteerCard[],
  settings: AppSettings,
): { ok: boolean; error?: string } {
  if (cards.length === 0) return { ok: false, error: 'กรุณาเลือกรายชื่อก่อน' };

  const pw = window.open('', '_blank', 'width=1280,height=840');
  if (!pw) {
    return { ok: false, error: 'เบราว์เซอร์บล็อกหน้าต่างพิมพ์ กรุณาอนุญาต Popup แล้วลองอีกครั้ง' };
  }

  const tpl = settings.template;
  const frameStyle = tpl.certFrameStyle || 'kanok-ornate';
  const frameColor = CERT_FRAME_COLORS[tpl.certFrameColor || 'gold'] || CERT_FRAME_COLORS.gold;
  const cfs = tpl.certFontScale ?? 1;
  const baseUri = document.baseURI || window.location.href;
  const assetPrefix = import.meta.env.BASE_URL || './';
  const fontUrl = new URL(`${assetPrefix}fonts/THSarabunIT9.ttf`, baseUri).href;
  const sarabun400ThUrl = new URL(`${assetPrefix}fonts/sarabun-thai-400-normal.woff2`, baseUri).href;
  const sarabun700ThUrl = new URL(`${assetPrefix}fonts/sarabun-thai-700-normal.woff2`, baseUri).href;
  const certFontStack =
    tpl.cardFont === 'Sarabun'
      ? "'Sarabun', 'IBM Plex Sans Thai', sans-serif"
      : "'THSarabunIT9', 'Sarabun', sans-serif";
  const rawLogoSrc = settings.logoSrc || DEFAULT_LOGO_SRC;
  const normalizedLogoSrc = rawLogoSrc === '/LOGO.png' ? DEFAULT_LOGO_SRC : rawLogoSrc;
  const logoUrl = normalizedLogoSrc.startsWith('data:')
    ? normalizedLogoSrc
    : new URL(normalizedLogoSrc, baseUri).href;
  const cornerSvg = getCertCornerSvgMarkup(frameStyle, frameColor.primary);
  const dividerSvg = getCertDividerSvgMarkup(frameStyle, frameColor.primary);
  const sideSwirlSvg = getCertSideSwirlSvgMarkup(frameColor.primary);
  const titleColor =
    tpl.certFrameColor === 'emerald' || tpl.certFrameColor === 'navy'
      ? frameColor.titleColor
      : '#1a1a1a';

  const pagesHtml = cards
    .map((rawCard) => {
      const card = resolveCardWithSettings(rawCard, settings);
      const sigHtml =
        settings.calibration.showSignatureOnCert && card.issuerSignature
          ? `<img class="cert-sig-img" src="${card.issuerSignature}" alt="" />`
          : '';
      const watermarkHtml = tpl.certWatermark
        ? `<img class="cert-watermark" src="${logoUrl}" alt="" />`
        : '';
      const badgeHtml =
        tpl.certShowCardNumber && card.cardNumber
          ? `<div class="cert-card-no">${escapeHtml(tpl.labelCardNumber)} ${escapeHtml(
              formatCardNumberDisplay(card.cardNumber, tpl.numeralStyle),
            )}</div>`
          : '';

      return `
      <div class="cert-page">
        ${watermarkHtml}
        <div class="cert-frame-outer"></div>
        <div class="cert-frame-inner"></div>
        <div class="cert-corner tl">${cornerSvg}</div>
        <div class="cert-corner tr">${cornerSvg}</div>
        <div class="cert-corner bl">${cornerSvg}</div>
        <div class="cert-corner br">${cornerSvg}</div>
        <div class="cert-divider top">${dividerSvg}</div>
        <div class="cert-divider bottom">${dividerSvg}</div>
        <div class="cert-side left">${sideSwirlSvg}</div>
        <div class="cert-side right">${sideSwirlSvg}</div>
        <img class="cert-logo" src="${logoUrl}" alt="ตรา กทม." />
        <div class="cert-org">${escapeHtml(tpl.certOrgTitle)}</div>
        <div class="cert-certify">ขอรับรองว่า</div>
        <div class="cert-name">${escapeHtml(card.fullName)}</div>
        <div class="cert-trained">ได้ผ่านการฝึกอบรม</div>
        <div class="cert-course">${escapeHtml(tpl.certCourseLine1)}${
          tpl.certCourseLine2 ? `<br/>${escapeHtml(tpl.certCourseLine2)}` : ''
        }</div>
        <div class="cert-wish">${escapeHtml(tpl.certWishLine1)}${
          tpl.certWishLine2 ? `<br/>${escapeHtml(tpl.certWishLine2)}` : ''
        }</div>
        <div class="cert-date">มอบไว้ ณ วันที่ ${escapeHtml(formatFullThaiCertDate(card.issueDate, tpl.numeralStyle))}</div>
        <div class="cert-sig-wrap">
          <div class="cert-sig-block">
            ${sigHtml}
            <div class="cert-sig-dots">............................................................</div>
            <div class="cert-sig-name">
              <span>(</span><span class="cert-sig-name-line">${escapeHtml(card.issuerName)}</span><span>)</span>
            </div>
            <div class="cert-sig-pos">${escapeHtml(card.issuerPosition)}</div>
          </div>
        </div>
        <div class="cert-note">${escapeHtml(tpl.certFootnote)}</div>
        ${badgeHtml}
      </div>`;
    })
    .join('');

  pw.document.write(`<!doctype html>
<html lang="th">
<head>
<meta charset="UTF-8" />
<title>ใบรับรองการฝึกอบรม อสส.</title>
<style>
  @font-face {
    font-family: 'THSarabunIT9';
    src: url('${fontUrl}') format('truetype');
    font-weight: 400;
    font-style: normal;
    font-display: block;
  }
  @font-face {
    font-family: 'THSarabunIT9';
    src: url('${fontUrl}') format('truetype');
    font-weight: 700;
    font-style: normal;
    font-display: block;
  }
  @font-face {
    font-family: 'Sarabun';
    src: url('${sarabun400ThUrl}') format('woff2');
    font-weight: 400;
    font-style: normal;
    font-display: block;
  }
  @font-face {
    font-family: 'Sarabun';
    src: url('${sarabun700ThUrl}') format('woff2');
    font-weight: 700;
    font-style: normal;
    font-display: block;
  }
  @page { size: A4 landscape; margin: 0; }
  html, body {
    margin: 0;
    padding: 0;
    background: #fff;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .cert-page {
    position: relative;
    width: 297mm;
    height: 210mm;
    box-sizing: border-box;
    padding: 13.8mm 19mm 15mm;
    display: flex;
    flex-direction: column;
    align-items: center;
    background: #fff;
    font-family: ${certFontStack};
    font-feature-settings: 'liga', 'kern';
    color: #1a1a1a;
    overflow: hidden;
    page-break-after: always;
    break-after: page;
  }
  .cert-page:last-child { page-break-after: auto; break-after: auto; }
  .cert-watermark {
    position: absolute;
    top: 52%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: 100mm;
    height: 100mm;
    object-fit: contain;
    opacity: 0.055;
    z-index: 1;
    pointer-events: none;
  }
  .cert-frame-outer {
    position: absolute;
    inset: 5.6mm;
    border: 2pt solid ${frameColor.primary};
    z-index: 2;
    pointer-events: none;
  }
  .cert-frame-inner {
    position: absolute;
    inset: 8.3mm;
    border: 0.8pt solid ${frameColor.inner};
    z-index: 2;
    pointer-events: none;
  }
  .cert-corner {
    position: absolute;
    width: 46mm;
    height: 46mm;
    z-index: 3;
    pointer-events: none;
  }
  .cert-corner svg { width: 100%; height: 100%; display: block; }
  .cert-corner.tl { top: 1.6mm; left: 1.6mm; }
  .cert-corner.tr { top: 1.6mm; right: 1.6mm; transform: scaleX(-1); }
  .cert-corner.bl { bottom: 1.6mm; left: 1.6mm; transform: scaleY(-1); }
  .cert-corner.br { bottom: 1.6mm; right: 1.6mm; transform: scale(-1, -1); }
  .cert-divider {
    position: absolute;
    left: 53.5mm;
    right: 53.5mm;
    width: 190mm;
    height: 12.5mm;
    z-index: 3;
    pointer-events: none;
  }
  .cert-divider svg { width: 100%; height: 100%; display: block; }
  .cert-divider.top { top: 1.9mm; }
  .cert-divider.bottom { bottom: 1.9mm; transform: scaleY(-1); }
  .cert-side {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    width: 7mm;
    height: 16.6mm;
    z-index: 3;
    pointer-events: none;
  }
  .cert-side svg { width: 100%; height: 100%; display: block; }
  .cert-side.left { left: 3.5mm; }
  .cert-side.right { right: 3.5mm; transform: translateY(-50%) scaleX(-1); }
  .cert-logo { width: 25.5mm; height: 25.5mm; object-fit: contain; margin-bottom: 0.6mm; position: relative; z-index: 4; }
  .cert-org { font-size: ${Math.round(33 * cfs * 10) / 10}pt; font-weight: 700; text-align: center; line-height: 1.28; white-space: nowrap; color: ${titleColor}; position: relative; z-index: 4; }
  .cert-certify { font-size: ${Math.round(24 * cfs * 10) / 10}pt; line-height: 1.28; margin-top: 0.5mm; position: relative; z-index: 4; }
  .cert-name { font-size: ${Math.round(29 * cfs * 10) / 10}pt; font-weight: 700; line-height: 1.3; margin-top: 0.8mm; position: relative; z-index: 4; }
  .cert-trained { font-size: ${Math.round(24 * cfs * 10) / 10}pt; line-height: 1.28; margin-top: 1mm; position: relative; z-index: 4; }
  .cert-course { font-size: ${Math.round(24 * cfs * 10) / 10}pt; font-weight: 700; text-align: center; line-height: 1.28; margin-top: 0.6mm; position: relative; z-index: 4; }
  .cert-wish { font-size: ${Math.round(21.5 * cfs * 10) / 10}pt; text-align: center; line-height: 1.28; margin-top: 0.5mm; position: relative; z-index: 4; }
  .cert-date { width: 100%; text-align: right; font-size: ${Math.round(23.5 * cfs * 10) / 10}pt; line-height: 1.26; padding-right: 36mm; margin-top: 1.2mm; position: relative; z-index: 4; }
  .cert-sig-wrap { width: 100%; display: flex; justify-content: flex-end; padding-right: 15mm; margin-top: 0.4mm; position: relative; z-index: 4; }
  .cert-sig-block { text-align: center; min-width: 76mm; position: relative; }
  .cert-sig-img { max-height: 13mm; max-width: 45mm; object-fit: contain; display: block; margin: 0 auto -3mm; }
  .cert-sig-dots { font-size: 21pt; letter-spacing: 2px; line-height: 1.05; }
  .cert-sig-name { display: flex; align-items: flex-end; justify-content: center; font-size: ${Math.round(21.5 * cfs * 10) / 10}pt; line-height: 1.24; margin-top: 0.4mm; }
  .cert-sig-name-line { display: inline-block; min-width: 64mm; border-bottom: 1px dotted #1a1a1a; padding: 0 2mm; line-height: 1.24; }
  .cert-sig-pos { font-size: ${Math.round(22 * cfs * 10) / 10}pt; font-weight: 700; line-height: 1.26; margin-top: 0.4mm; }
  .cert-note { position: absolute; bottom: 9.6mm; left: 25mm; max-width: 117mm; text-align: left; font-size: 11pt; line-height: 1.25; color: #334155; z-index: 4; }
  .cert-card-no { position: absolute; top: 9.8mm; right: 25mm; text-align: right; font-size: 12pt; font-weight: 700; line-height: 1.25; color: ${frameColor.inner}; z-index: 4; }
</style>
</head>
<body>${pagesHtml}</body>
</html>`);
  pw.document.close();
  pw.focus();

  const startPrint = async () => {
    try {
      if (pw.document.fonts) {
        await pw.document.fonts.load('400 24px "THSarabunIT9"');
        await pw.document.fonts.ready;
      }
    } catch {
      // ignore
    }
    setTimeout(() => {
      pw.print();
    }, 350);
  };
  void startPrint();

  return { ok: true };
}
