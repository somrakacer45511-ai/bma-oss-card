import type { CertFrameStyle } from '../types/card';

/**
 * Authentic vector Thai traditional ornament generators (ลายไทยกนกเปลว, ลายประจำยาม,
 * และลายกนกหัวเม็ดทรงมัณฑ์) shared across Preview DOM, A4 Print Window, and Canvas PNG export.
 */

export function getCertCornerSvgMarkup(style: CertFrameStyle, color: string): string {
  if (style === 'minimal-gold') {
    return `<svg viewBox="0 0 140 140" xmlns="http://www.w3.org/2000/svg">
      <rect x="6" y="6" width="14" height="14" fill="none" stroke="${color}" stroke-width="2"/>
      <rect x="10" y="10" width="6" height="6" fill="${color}"/>
      <path d="M20 13 H132 M13 20 V132" stroke="${color}" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M28 24 H116 M24 28 V116" stroke="${color}" stroke-width="1" fill="none" opacity="0.7"/>
      <polygon points="32,13 38,9 44,13 38,17" fill="${color}"/>
      <polygon points="13,32 9,38 13,44 17,38" fill="${color}"/>
    </svg>`;
  }

  if (style === 'prajamyam') {
    return `<svg viewBox="0 0 160 160" xmlns="http://www.w3.org/2000/svg">
      <!-- Masking plate to cleanly interrupt double inner frame behind Kanok diamond -->
      <path d="M0 0 H150 V26 H26 V150 H0 Z" fill="#ffffff" fill-opacity="0.92"/>
      <!-- Prajamyam (ลายประจำยาม 4 กลีบ) Corner Medallion -->
      <g transform="translate(24,24)">
        <polygon points="0,-20 6,-6 20,0 6,6 0,20 -6,6 -20,0 -6,-6" fill="${color}"/>
        <polygon points="0,-13 4,-4 13,0 4,4 0,13 -4,4 -13,0 -4,-4" fill="#ffffff"/>
        <polygon points="0,-8 3,-3 8,0 3,3 0,8 -3,3 -8,0 -3,-3" fill="${color}"/>
        <circle cx="0" cy="0" r="2.2" fill="#ffffff"/>
        <circle cx="-11" cy="-11" r="2.4" fill="${color}"/>
        <circle cx="11" cy="-11" r="2.4" fill="${color}"/>
        <circle cx="-11" cy="11" r="2.4" fill="${color}"/>
        <circle cx="11" cy="11" r="2.4" fill="${color}"/>
      </g>
      <!-- Top & Left Kanok Triangle Rails (ลายกระจังเรียง) -->
      <g fill="${color}">
        <path d="M48,14 C56,4 66,6 70,14 C64,17 56,18 48,14 Z"/>
        <path d="M74,14 C82,5 91,7 94,14 C88,16 81,17 74,14 Z"/>
        <path d="M98,14 C105,6 113,8 116,14 C110,16 104,17 98,14 Z"/>
        <path d="M120,14 C126,8 133,9 136,14 C131,15 125,16 120,14 Z"/>
        <path d="M14,48 C4,56 6,66 14,70 C17,64 18,56 14,48 Z"/>
        <path d="M14,74 C5,82 7,91 14,94 C16,88 17,81 14,74 Z"/>
        <path d="M14,98 C6,105 8,113 14,116 C16,110 17,104 14,98 Z"/>
        <path d="M14,120 C8,126 9,133 14,136 C15,131 16,125 14,120 Z"/>
      </g>
      <!-- Inner Kanok Lotus Bud (พุ่มข้าวบิณฑ์มุมด้านใน) -->
      <path d="M36,36 C46,34 55,41 58,52 C48,50 40,45 36,36 Z" fill="${color}" opacity="0.9"/>
      <path d="M36,36 C34,46 41,55 52,58 C50,48 45,40 36,36 Z" fill="${color}" opacity="0.9"/>
      <path d="M34,34 C44,40 50,46 60,60" stroke="${color}" stroke-width="1.6" fill="none"/>
      <circle cx="63" cy="63" r="2.2" fill="${color}"/>
      <!-- Framing strokes -->
      <path d="M46,24 H146 M24,46 V146" stroke="${color}" stroke-width="1.5" fill="none"/>
    </svg>`;
  }

  if (style === 'kanok-classic') {
    // Razor-sharp vector interpretation of the classic BMA Certificate golden scrolling vine corner
    return `<svg viewBox="0 0 180 180" xmlns="http://www.w3.org/2000/svg">
      <!-- Diagonal Kanok crown spray at exact corner -->
      <path d="M14,14 C32,12 46,20 56,34 C42,35 28,28 14,14 Z" fill="${color}"/>
      <path d="M14,14 C12,32 20,46 34,56 C35,42 28,28 14,14 Z" fill="${color}"/>
      <path d="M16,16 C28,22 36,32 42,46" stroke="#ffffff" stroke-width="1.2" fill="none" opacity="0.7"/>
      <!-- Top horizontal flowing Kanok vine & lotus buds -->
      <path d="M22,18 C54,6 84,8 112,24 C128,33 144,32 162,20 C145,24 131,23 116,15 C88,0 52,2 22,18 Z" fill="${color}"/>
      <path d="M62,14 C72,3 88,4 98,12 C88,16 74,17 62,14 Z" fill="${color}"/>
      <path d="M114,22 C122,11 136,10 144,18 C134,22 124,23 114,22 Z" fill="${color}"/>
      <!-- Inner dangling Thai Kanok flame bud (top) -->
      <path d="M78,18 C78,34 86,44 96,42 C104,40 107,31 100,26 C95,22 88,25 89,31 C90,34 94,35 96,33" stroke="${color}" stroke-width="2.1" fill="none" stroke-linecap="round"/>
      <path d="M84,38 C90,46 98,48 106,42 C99,41 92,40 84,38 Z" fill="${color}"/>
      <circle cx="166" cy="18" r="2.6" fill="${color}"/>
      <!-- Left vertical flowing Kanok vine & lotus buds -->
      <path d="M18,22 C6,54 8,84 24,112 C33,128 32,144 20,162 C24,145 23,131 15,116 C0,88 2,52 18,22 Z" fill="${color}"/>
      <path d="M14,62 C3,72 4,88 12,98 C16,88 17,74 14,62 Z" fill="${color}"/>
      <path d="M22,114 C11,122 10,136 18,144 C22,134 23,124 22,114 Z" fill="${color}"/>
      <!-- Inner dangling Thai Kanok flame bud (left) -->
      <path d="M18,78 C34,78 44,86 42,96 C40,104 31,107 26,100 C22,95 25,88 31,89 C34,90 35,94 33,96" stroke="${color}" stroke-width="2.1" fill="none" stroke-linecap="round"/>
      <path d="M38,84 C46,90 48,98 42,106 C41,99 40,92 38,84 Z" fill="${color}"/>
      <circle cx="18" cy="166" r="2.6" fill="${color}"/>
    </svg>`;
  }

  // Default: 'kanok-ornate' — Full Authentic Thai Kanok Plew (กนกเปลว-กนกสามตัว-ประจำยามมุมกระดาษ)
  return `<svg viewBox="0 0 180 180" xmlns="http://www.w3.org/2000/svg">
    <!-- Clean corner cutout backing so ornate Kanok sits proudly over border intersections -->
    <path d="M2,2 H152 C142,20 120,26 86,26 C46,26 26,46 26,86 C26,120 20,142 2,152 Z" fill="#ffffff" fill-opacity="0.94"/>
    <!-- Central Thai Lotus Crown Motif (ลายพุ่มกนกมุม 45 องศา) -->
    <g transform="translate(8,8)">
      <path d="M8,8 C24,4 38,8 48,18 C36,22 22,18 8,8 Z" fill="${color}"/>
      <path d="M8,8 C4,24 8,38 18,48 C22,36 18,22 8,8 Z" fill="${color}"/>
      <!-- Diagonal lotus tip & flame curl (กนกยอดเปลว) -->
      <path d="M12,12 C28,16 38,26 48,44 C35,40 24,30 12,12 Z" fill="${color}"/>
      <path d="M48,44 C54,48 59,54 57,60 C55,65 48,65 46,60 C44,56 48,52 52,54" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round"/>
      <circle cx="62" cy="62" r="2.2" fill="${color}"/>
    </g>
    <!-- Top Horizontal Authentic Kanok Tiga / Kanok Plew Scroll (ลายกนกสามตัวพาดแนวนอน) -->
    <g fill="${color}">
      <!-- Primary Flame Swoop 1 -->
      <path d="M36,14 C56,2 82,4 102,16 C86,18 68,14 52,18 C64,22 76,24 90,22 C74,29 52,26 36,14 Z"/>
      <!-- Upper Flame Leaflets -->
      <path d="M62,7 C72,1 85,2 94,9 C83,9 73,9 62,7 Z"/>
      <path d="M98,13 C114,4 134,7 148,18 C134,19 120,16 106,18 C118,22 128,23 139,20 C126,26 111,24 98,13 Z"/>
      <path d="M148,18 C157,12 167,13 174,19 C165,20 156,21 148,18 Z"/>
      <!-- Inner Kanok Lotus Curl Hanging Into Margin -->
      <path d="M80,22 C84,36 94,45 106,42 C114,40 116,30 109,26 C103,23 97,27 99,32 C100,35 105,36 107,33" fill="none" stroke="${color}" stroke-width="2.1" stroke-linecap="round"/>
      <path d="M114,34 C122,28 131,29 138,35 C129,36 121,36 114,34 Z"/>
    </g>
    <!-- Left Vertical Authentic Kanok Scroll (mirrored symmetry) -->
    <g fill="${color}">
      <path d="M14,36 C2,56 4,82 16,102 C18,86 14,68 18,52 C22,64 24,76 22,90 C29,74 26,52 14,36 Z"/>
      <path d="M7,62 C1,72 2,85 9,94 C9,83 9,73 7,62 Z"/>
      <path d="M13,98 C4,114 7,134 18,148 C19,134 16,120 18,106 C22,118 23,128 20,139 C26,126 24,111 13,98 Z"/>
      <path d="M18,148 C12,157 13,167 19,174 C20,165 21,156 18,148 Z"/>
      <path d="M22,80 C36,84 45,94 42,106 C40,114 30,116 26,109 C23,103 27,97 32,99 C35,100 36,105 33,107" fill="none" stroke="${color}" stroke-width="2.1" stroke-linecap="round"/>
      <path d="M34,114 C28,122 29,131 35,138 C36,129 36,121 34,114 Z"/>
    </g>
    <!-- Delicate Corner Finial Dots -->
    <circle cx="176" cy="18" r="2" fill="${color}"/>
    <circle cx="18" cy="176" r="2" fill="${color}"/>
    <circle cx="52" cy="30" r="1.8" fill="${color}"/>
    <circle cx="30" cy="52" r="1.8" fill="${color}"/>
  </svg>`;
}

export function getCertDividerSvgMarkup(style: CertFrameStyle, color: string): string {
  if (style === 'minimal-gold') {
    return `<svg viewBox="0 0 600 28" xmlns="http://www.w3.org/2000/svg">
      <line x1="20" y1="14" x2="580" y2="14" stroke="${color}" stroke-width="1.4"/>
      <polygon points="300,6 310,14 300,22 290,14" fill="${color}"/>
    </svg>`;
  }

  if (style === 'kanok-classic') {
    return `<svg viewBox="0 0 640 44" xmlns="http://www.w3.org/2000/svg">
      <rect x="218" y="4" width="204" height="24" fill="#ffffff" rx="8"/>
      <path d="M12,15 H628" stroke="${color}" stroke-width="2"/>
      <path d="M40,21 H600" stroke="${color}" stroke-width="1"/>
      <polygon points="10,15 24,10 34,15 24,20" fill="${color}"/>
      <polygon points="630,15 616,10 606,15 616,20" fill="${color}"/>
      <circle cx="42" cy="15" r="2.8" fill="${color}"/>
      <circle cx="598" cy="15" r="2.8" fill="${color}"/>
      <!-- Classic Center Kanok Swirl Drop -->
      <path d="M250,18 C275,18 292,10 320,24 C308,34 294,34 291,25 C289,19 294,14 299,17" stroke="${color}" stroke-width="2.1" fill="none" stroke-linecap="round"/>
      <path d="M390,18 C365,18 348,10 320,24 C332,34 346,34 349,25 C351,19 346,14 341,17" stroke="${color}" stroke-width="2.1" fill="none" stroke-linecap="round"/>
      <circle cx="320" cy="27" r="2.4" fill="${color}"/>
      <path d="M320,31 L324,37 L320,43 L316,37 Z" fill="${color}"/>
    </svg>`;
  }

  // Ornate Thai Kanok Medallion Divider (ใช้ได้ทั้ง kanok-ornate และ prajamyam)
  return `<svg viewBox="0 0 640 42" xmlns="http://www.w3.org/2000/svg">
    <path d="M220,2 H420 V26 H220 Z" fill="#ffffff"/>
    <line x1="16" y1="14" x2="235" y2="14" stroke="${color}" stroke-width="1.6"/>
    <line x1="405" y1="14" x2="624" y2="14" stroke="${color}" stroke-width="1.6"/>
    <!-- Flanking Kanok wings (ปีกกนกซ้าย-ขวา) -->
    <path d="M235,14 C252,3 272,4 288,14 C272,22 252,22 235,14 Z" fill="${color}"/>
    <path d="M405,14 C388,3 368,4 352,14 C368,22 388,22 405,14 Z" fill="${color}"/>
    <path d="M250,14 C262,8 273,9 282,14 C273,18 262,18 250,14 Z" fill="#ffffff"/>
    <path d="M390,14 C378,8 367,9 358,14 C367,18 378,18 390,14 Z" fill="#ffffff"/>
    <!-- Central Thai Lotus Crown Diamond (ลายประจำยามกลางกรอบ) -->
    <polygon points="320,2 340,14 320,26 300,14" fill="${color}"/>
    <polygon points="320,6 332,14 320,22 308,14" fill="#ffffff"/>
    <polygon points="320,9 326,14 320,19 314,14" fill="${color}"/>
    <!-- Graceful Pendant Kanok Scroll -->
    <path d="M294,18 C302,32 314,34 320,26 C326,34 338,32 346,18" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M320,27 L324,33 L320,40 L316,33 Z" fill="${color}"/>
    <circle cx="228" cy="14" r="2.4" fill="${color}"/>
    <circle cx="412" cy="14" r="2.4" fill="${color}"/>
  </svg>`;
}

export function getCertSideSwirlSvgMarkup(color: string): string {
  return `<svg viewBox="0 0 40 96" xmlns="http://www.w3.org/2000/svg">
    <rect x="9" y="8" width="22" height="80" rx="8" fill="#ffffff" fill-opacity="0.94"/>
    <path d="M20,0 C20,16 30,22 32,32 C34,40 26,44 20,40 C15,37 16,29 22,29 C26,29 27,33 24,35" fill="none" stroke="${color}" stroke-width="2.1" stroke-linecap="round"/>
    <polygon points="20,42 26,48 20,54 14,48" fill="${color}"/>
    <circle cx="20" cy="48" r="1.8" fill="#ffffff"/>
    <path d="M20,96 C20,80 10,74 8,64 C6,56 14,52 20,56 C25,59 24,67 18,67 C14,67 13,63 16,61" fill="none" stroke="${color}" stroke-width="2.1" stroke-linecap="round"/>
  </svg>`;
}

export function svgMarkupToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
