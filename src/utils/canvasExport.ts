import QRCode from 'qrcode';
import {
  ACCENT_COLOR_TOKENS,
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

function drawGoldKanokCorner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  sx: number,
  sy: number,
  goldColor: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(116, 0);
  ctx.lineTo(116, 36);
  ctx.quadraticCurveTo(36, 36, 36, 116);
  ctx.lineTo(0, 116);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = goldColor;
  ctx.fillStyle = goldColor;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(8, 112);
  ctx.quadraticCurveTo(10, 20, 112, 8);
  ctx.stroke();

  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(22, 112);
  ctx.quadraticCurveTo(26, 36, 112, 22);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(14, 14);
  ctx.quadraticCurveTo(46, 18, 62, 34);
  ctx.quadraticCurveTo(38, 42, 14, 14);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(14, 14);
  ctx.quadraticCurveTo(18, 46, 34, 62);
  ctx.quadraticCurveTo(42, 38, 14, 14);
  ctx.fill();

  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(46, 46, 8, 0, Math.PI * 1.5);
  ctx.stroke();

  ctx.restore();
}

function drawHorizontalDivider(
  ctx: CanvasRenderingContext2D,
  width: number,
  y: number,
  goldColor: string,
): void {
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(width / 2 - 58, y - 12, 116, 24);

  ctx.strokeStyle = goldColor;
  ctx.fillStyle = goldColor;
  ctx.lineWidth = 1.5;

  ctx.beginPath();
  ctx.moveTo(width / 2 - 52, y);
  ctx.quadraticCurveTo(width / 2 - 34, y - 9, width / 2 - 18, y);
  ctx.quadraticCurveTo(width / 2 - 34, y + 9, width / 2 - 52, y);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(width / 2 + 52, y);
  ctx.quadraticCurveTo(width / 2 + 34, y - 9, width / 2 + 18, y);
  ctx.quadraticCurveTo(width / 2 + 34, y + 9, width / 2 + 52, y);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(width / 2, y - 10);
  ctx.lineTo(width / 2 + 17, y);
  ctx.lineTo(width / 2, y + 10);
  ctx.lineTo(width / 2 - 17, y);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.arc(width / 2 - 34, y, 2.6, 0, Math.PI * 2);
  ctx.arc(width / 2 + 34, y, 2.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export async function renderCertificatePngBlob(
  card: VolunteerCard,
  settings: AppSettings,
): Promise<Blob> {
  await ensureOfficialFonts();
  const resolved = resolveCardWithSettings(card, settings);
  const tpl = settings.template;
  const f = tpl.cardFont;
  const accent = ACCENT_COLOR_TOKENS[tpl.themeAccent || 'emerald'] || ACCENT_COLOR_TOKENS.emerald;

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

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('ไม่สามารถสร้าง Canvas ได้');

  ctx.scale(scale, scale);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = accent.gold;
  ctx.lineWidth = 2.4;
  ctx.strokeRect(22, 22, width - 44, height - 44);
  ctx.lineWidth = 1;
  ctx.strokeRect(32, 32, width - 64, height - 64);

  drawHorizontalDivider(ctx, width, 27, accent.gold);
  drawHorizontalDivider(ctx, width, height - 27, accent.gold);

  drawGoldKanokCorner(ctx, 16, 16, 1, 1, accent.gold);
  drawGoldKanokCorner(ctx, width - 16, 16, -1, 1, accent.gold);
  drawGoldKanokCorner(ctx, 16, height - 16, 1, -1, accent.gold);
  drawGoldKanokCorner(ctx, width - 16, height - 16, -1, -1, accent.gold);

  ctx.strokeStyle = accent.gold;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(46, 150);
  ctx.lineTo(46, height - 150);
  ctx.moveTo(width - 46, 150);
  ctx.lineTo(width - 46, height - 150);
  ctx.stroke();

  if (logoImg) {
    ctx.drawImage(logoImg, (width - 108) / 2, 54, 108, 108);
  }

  const drawCentered = (
    text: string,
    y: number,
    size: number,
    weight: 400 | 700,
    maxWidth: number,
    minSize = 16,
  ) => {
    ctx.fillStyle = '#1a1a1a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    fitText(ctx, text, weight, size, maxWidth, minSize, f);
    ctx.fillText(text, width / 2, y);
  };

  drawCentered(tpl.certOrgTitle, 192, 40, 700, 980, 26);
  drawCentered('ขอรับรองว่า', 240, 31, 400, 600);
  drawCentered(resolved.fullName || 'ชื่อ - นามสกุล', 294, 38, 700, 780, 24);
  drawCentered('ได้ผ่านการฝึกอบรม', 346, 31, 400, 600);
  drawCentered(tpl.certCourseLine1, 396, 32, 700, 920, 22);
  drawCentered(tpl.certCourseLine2, 430, 32, 700, 860, 22);
  drawCentered(tpl.certWishLine1, 482, 28, 400, 900, 20);
  drawCentered(tpl.certWishLine2, 512, 28, 400, 900, 20);

  const dateText = `มอบไว้ ณ วันที่ ${formatFullThaiCertDate(resolved.issueDate, tpl.numeralStyle)}`;
  ctx.fillStyle = '#1a1a1a';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  fitText(ctx, dateText, 400, 25, 620, 18, f);
  ctx.fillText(dateText, width - 190, 574);

  const signX = width - 315;
  if (sigImg) {
    const ratio = Math.min(150 / sigImg.width, 52 / sigImg.height);
    const sw = sigImg.width * ratio;
    const sh = sigImg.height * ratio;
    ctx.drawImage(sigImg, signX - sw / 2, 594 - sh / 2, sw, sh);
  }

  ctx.textAlign = 'center';
  setFont(ctx, 400, 23, f);
  ctx.fillText('................................................', signX, 624);

  const lineWidth = 320;
  ctx.save();
  if (resolved.issuerName) {
    fitText(ctx, resolved.issuerName, 400, 24, lineWidth - 36, 17, f);
    ctx.fillText(resolved.issuerName, signX, 655);
  }
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([2, 3]);
  ctx.beginPath();
  ctx.moveTo(signX - lineWidth / 2 + 12, 666);
  ctx.lineTo(signX + lineWidth / 2 - 12, 666);
  ctx.stroke();
  ctx.setLineDash([]);
  setFont(ctx, 400, 24, f);
  ctx.fillText('(', signX - lineWidth / 2, 656);
  ctx.fillText(')', signX + lineWidth / 2, 656);
  ctx.restore();

  ctx.textAlign = 'center';
  fitText(ctx, resolved.issuerPosition, 700, 24, 520, 17, f);
  ctx.fillText(resolved.issuerPosition, signX, 692);

  ctx.textAlign = 'left';
  setFont(ctx, 400, 17, f);
  ctx.fillText(tpl.certFootnote, 78, height - 58);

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
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  setFont(ctx, 400, Math.round(27 * fs), f);
  ctx.fillText(tpl.labelCardNumber, fx + 44, fy + 480);
  const numLabelW = ctx.measureText(tpl.labelCardNumber).width;
  const numText = formatCardNumberDisplay(resolved.cardNumber, tpl.numeralStyle) || '..........';
  setFont(ctx, 700, Math.round(31 * fs), f);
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

  setFont(ctx, 400, Math.round(27 * fs), f);
  ctx.fillText(tpl.frontDepartment, fx + 44, fy + 520);
  ctx.fillText(
    card.issuingOffice || tpl.frontSubDepartment || resolved.issuingOffice,
    fx + 44,
    fy + 558,
  );

  ctx.fillText(tpl.labelIssueDate, fx + 44, fy + 600);
  const issueLblW = ctx.measureText(tpl.labelIssueDate).width;
  const issueVal =
    formatShortThaiCardDate(resolved.issueDate, {
      numeralStyle: tpl.numeralStyle,
      withPeriod: tpl.shortMonthPeriod,
    }) || '..........';
  setFont(ctx, 700, Math.round(31 * fs), f);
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
  setFont(ctx, 700, Math.round(31 * fs), f);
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

  setFont(ctx, 700, Math.round(31 * fs), f);
  ctx.fillText(tpl.backCitizenLabel, rCenter, by + 54 + topOffset);
  setFont(ctx, 400, Math.round(32 * fs), f);
  ctx.fillText(
    formatDigitsByStyle(resolved.citizenId, tpl.numeralStyle) || '_ _ _ _ _ _ _ _ _ _ _ _ _',
    rCenter,
    by + 94 + topOffset,
  );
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
    fitText(ctx, value, 400, Math.round((extraCount >= 2 ? 29 : 31) * fs), valMaxW, 19, f);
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
  const qrReserve = tpl.showQrCode ? 142 : 0;
  const issuerCenter = rx + (rw - qrReserve) / 2;
  const issuerMaxW = rw - qrReserve - 8;
  const sigScale = tpl.issuerSigScale ?? 1;

  if (issuerSigImg) {
    const r = Math.min(260 / issuerSigImg.width, (74 * sigScale) / issuerSigImg.height);
    const iw = issuerSigImg.width * r;
    const ih = issuerSigImg.height * r;
    ctx.drawImage(issuerSigImg, issuerCenter - iw / 2, by + 448 - ih, iw, ih);
  }

  ctx.textAlign = 'center';
  const nameLineHalfW = tpl.showQrCode ? 105 : 125;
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

  // Scannable QR Verification Code safely above footnote (by + 622)
  if (tpl.showQrCode) {
    const qrPayload = buildCardVerificationQrText(resolved, tpl.qrContentMode || 'official');
    const qr = QRCode.create(qrPayload, { errorCorrectionLevel: 'M' });
    const qrSize = 114;
    const qx = bx + cardW - 36 - qrSize;
    const qy = by + cardH - 54 - qrSize;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(qx, qy, qrSize, qrSize);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(qx, qy, qrSize, qrSize);

    const modCount = qr.modules.size;
    const padPx = 8;
    const cell = (qrSize - padPx * 2) / modCount;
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

function makeVectorCornerSvg(gold: string): string {
  return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
  <path d="M0 0 L114 0 L114 34 Q34 34 34 114 L0 114 Z" fill="#ffffff"/>
  <path d="M8 112 Q10 20 112 8" fill="none" stroke="${gold}" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M20 112 Q24 34 112 20" fill="none" stroke="${gold}" stroke-width="1.4" stroke-linecap="round"/>
  <path d="M12 12 Q46 16 62 34 Q36 40 12 12 Z" fill="${gold}"/>
  <path d="M12 12 Q16 46 34 62 Q40 36 12 12 Z" fill="${gold}"/>
  <path d="M40 40 A8 8 0 1 1 32 48" fill="none" stroke="${gold}" stroke-width="2" stroke-linecap="round"/>
</svg>`;
}

function makeVectorDividerSvg(gold: string): string {
  return `<svg viewBox="0 0 600 26" xmlns="http://www.w3.org/2000/svg">
  <rect x="242" y="2" width="116" height="22" fill="#ffffff" rx="6"/>
  <path d="M248 13 Q265 4 282 13 Q265 22 248 13 Z" fill="none" stroke="${gold}" stroke-width="1.5"/>
  <path d="M352 13 Q335 4 318 13 Q335 22 352 13 Z" fill="none" stroke="${gold}" stroke-width="1.5"/>
  <polygon points="300,3 317,13 300,23 283,13" fill="${gold}"/>
  <circle cx="266" cy="13" r="2.6" fill="${gold}"/>
  <circle cx="334" cy="13" r="2.6" fill="${gold}"/>
</svg>`;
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
  const accent = ACCENT_COLOR_TOKENS[tpl.themeAccent || 'emerald'] || ACCENT_COLOR_TOKENS.emerald;
  const origin = window.location.origin;
  const fontUrl = new URL('/fonts/THSarabunIT9.ttf', origin).href;
  const sarabun400ThUrl = new URL('/fonts/sarabun-thai-400-normal.woff2', origin).href;
  const sarabun700ThUrl = new URL('/fonts/sarabun-thai-700-normal.woff2', origin).href;
  const certFontStack =
    tpl.cardFont === 'Sarabun'
      ? "'Sarabun', 'IBM Plex Sans Thai', sans-serif"
      : "'THSarabunIT9', 'Sarabun', sans-serif";
  const logoSrc = settings.logoSrc || DEFAULT_LOGO_SRC;
  const logoUrl = logoSrc.startsWith('/') ? new URL(logoSrc, origin).href : logoSrc;
  const cornerSvg = makeVectorCornerSvg(accent.gold);
  const dividerSvg = makeVectorDividerSvg(accent.gold);

  const pagesHtml = cards
    .map((rawCard) => {
      const card = resolveCardWithSettings(rawCard, settings);
      const sigHtml =
        settings.calibration.showSignatureOnCert && card.issuerSignature
          ? `<img class="cert-sig-img" src="${card.issuerSignature}" alt="" />`
          : '';

      return `
      <div class="cert-page">
        <div class="cert-frame-outer"></div>
        <div class="cert-frame-inner"></div>
        <div class="cert-corner tl">${cornerSvg}</div>
        <div class="cert-corner tr">${cornerSvg}</div>
        <div class="cert-corner bl">${cornerSvg}</div>
        <div class="cert-corner br">${cornerSvg}</div>
        <div class="cert-divider top">${dividerSvg}</div>
        <div class="cert-divider bottom">${dividerSvg}</div>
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
    padding: 13mm 16mm 12.5mm;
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
  .cert-frame-outer {
    position: absolute;
    inset: 6mm;
    border: 2pt solid ${accent.gold};
    pointer-events: none;
  }
  .cert-frame-inner {
    position: absolute;
    inset: 8.5mm;
    border: 0.75pt solid ${accent.gold};
    pointer-events: none;
  }
  .cert-corner {
    position: absolute;
    width: 38mm;
    height: 38mm;
    pointer-events: none;
  }
  .cert-corner svg { width: 100%; height: 100%; display: block; }
  .cert-corner.tl { top: 4.5mm; left: 4.5mm; }
  .cert-corner.tr { top: 4.5mm; right: 4.5mm; transform: scaleX(-1); }
  .cert-corner.bl { bottom: 4.5mm; left: 4.5mm; transform: scaleY(-1); }
  .cert-corner.br { bottom: 4.5mm; right: 4.5mm; transform: scale(-1, -1); }
  .cert-divider {
    position: absolute;
    left: 42mm;
    right: 42mm;
    height: 8mm;
    pointer-events: none;
  }
  .cert-divider svg { width: 100%; height: 100%; display: block; }
  .cert-divider.top { top: 3.2mm; }
  .cert-divider.bottom { bottom: 3.2mm; transform: scaleY(-1); }
  .cert-logo { width: 28mm; height: 28mm; object-fit: contain; margin-bottom: 1mm; position: relative; z-index: 2; }
  .cert-org { font-size: 35pt; font-weight: 700; text-align: center; line-height: 1.1; white-space: nowrap; }
  .cert-certify { font-size: 25pt; margin-top: 1mm; }
  .cert-name { font-size: 30pt; font-weight: 700; margin-top: 1.5mm; }
  .cert-trained { font-size: 25pt; margin-top: 1.5mm; }
  .cert-course { font-size: 25pt; font-weight: 700; text-align: center; line-height: 1.15; margin-top: 1mm; }
  .cert-wish { font-size: 23pt; text-align: center; line-height: 1.15; margin-top: 0.5mm; }
  .cert-date { width: 100%; text-align: right; font-size: 25pt; padding-right: 36mm; margin-top: 1.5mm; }
  .cert-sig-wrap { width: 100%; display: flex; justify-content: flex-end; padding-right: 15mm; margin-top: 0.5mm; }
  .cert-sig-block { text-align: center; min-width: 76mm; position: relative; }
  .cert-sig-img { max-height: 14mm; max-width: 45mm; object-fit: contain; display: block; margin: 0 auto -3mm; }
  .cert-sig-dots { font-size: 24pt; letter-spacing: 2px; line-height: 1; }
  .cert-sig-name { display: flex; align-items: flex-end; justify-content: center; font-size: 24pt; margin-top: 0.5mm; }
  .cert-sig-name-line { display: inline-block; min-width: 64mm; border-bottom: 1px dotted #1a1a1a; padding: 0 2mm; line-height: 1; }
  .cert-sig-pos { font-size: 24pt; font-weight: 700; margin-top: 0.5mm; }
  .cert-note { width: 100%; text-align: left; font-size: 11.5pt; margin-top: auto; padding-left: 16mm; }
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
