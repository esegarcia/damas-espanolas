// Pre-renderizado de texturas procedurales en <canvas> offscreen a PNG dataURL en memoria.
// Elimina por completo los filtros SVG vivos (<feTurbulence>) en tablero y paneles manteniendo
// intacta la estética de los 3 temas (Nogal, Olivo, Mármol) y la CSP estricta (style-src 'self').

const textureCache = new Map();
let cachedCssRule = null;
let fallbackSheet = null;
let lastAppliedThemeId = '';

// PRNG determinista rápido (Mulberry32) para patrones reproducibles y sin artefactos
function createPrng(seed) {
  let state = seed >>> 0;
  return function nextFloat() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Genera ruido fractal 2D periódico (sin costuras en bordes) en escala de grises con alfa suave
function fillPeriodicFractalNoise(ctx, width, height, opts) {
  const { periodX, periodY, octaves = 3, opacity = 0.1, seed = 1 } = opts;
  const totalPixels = width * height;
  const accum = new Float32Array(totalPixels);
  const rand = createPrng(seed);

  let amplitude = 1;
  let ampSum = 0;

  for (let oct = 0; oct < octaves; oct++) {
    const scale = 1 << oct;
    const px = Math.max(2, Math.min(width, Math.round(periodX * scale)));
    const py = Math.max(2, Math.min(height, Math.round(periodY * scale)));

    const grid = new Float32Array(px * py);
    for (let i = 0; i < grid.length; i++) {
      grid[i] = rand();
    }

    // Tablas 1D precalculadas para interpolación bilineal suavizada (Hermite)
    const x0 = new Uint16Array(width);
    const x1 = new Uint16Array(width);
    const tx = new Float32Array(width);
    const xRatio = px / width;
    for (let x = 0; x < width; x++) {
      const fx = x * xRatio;
      const ix = Math.floor(fx);
      const frac = fx - ix;
      x0[x] = ix % px;
      x1[x] = (ix + 1) % px;
      tx[x] = frac * frac * (3 - 2 * frac);
    }

    const y0 = new Uint16Array(height);
    const y1 = new Uint16Array(height);
    const ty = new Float32Array(height);
    const yRatio = py / height;
    for (let y = 0; y < height; y++) {
      const fy = y * yRatio;
      const iy = Math.floor(fy);
      const frac = fy - iy;
      y0[y] = iy % py;
      y1[y] = (iy + 1) % py;
      ty[y] = frac * frac * (3 - 2 * frac);
    }

    for (let y = 0; y < height; y++) {
      const rowOffset0 = y0[y] * px;
      const rowOffset1 = y1[y] * px;
      const wy = ty[y];
      const outRow = y * width;

      for (let x = 0; x < width; x++) {
        const ix0 = x0[x];
        const ix1 = x1[x];
        const wx = tx[x];

        const v00 = grid[rowOffset0 + ix0];
        const v10 = grid[rowOffset0 + ix1];
        const v01 = grid[rowOffset1 + ix0];
        const v11 = grid[rowOffset1 + ix1];

        const top = v00 + (v10 - v00) * wx;
        const bot = v01 + (v11 - v01) * wx;
        accum[outRow + x] += (top + (bot - top) * wy) * amplitude;
      }
    }

    ampSum += amplitude;
    amplitude *= 0.5;
  }

  const imgData = ctx.createImageData(width, height);
  const data = imgData.data;
  const invAmp = 1 / ampSum;
  const alphaByte = Math.max(0, Math.min(255, Math.round(opacity * 255)));

  for (let i = 0; i < totalPixels; i++) {
    // Contraste equilibrado equivalente a feTurbulence fractalNoise desaturado
    const normalized = accum[i] * invAmp;
    const stretched = Math.max(0, Math.min(1, (normalized - 0.5) * 1.45 + 0.5));
    const gray = Math.round(stretched * 255);
    const p = i << 2;
    data[p] = gray;
    data[p + 1] = gray;
    data[p + 2] = gray;
    data[p + 3] = alphaByte;
  }

  ctx.putImageData(imgData, 0, 0);
}

// Dibuja trazos Bézier cuadráticos de vetas de madera (equivalente a Q ... T ... en SVG)
function drawQuadraticVeins(ctx, strokeStyle, lineWidth, alpha, veins) {
  ctx.save();
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const [x0, y0, cx1, cy1, mx, my, x2, y2] of veins) {
    const cx2 = 2 * mx - cx1;
    const cy2 = 2 * my - cy1;
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx1, cy1, mx, my);
    ctx.quadraticCurveTo(cx2, cy2, x2, y2);
  }
  ctx.stroke();
  ctx.restore();
}

// Dibuja vetas orgánicas de mármol con curvas Bézier cúbicas (equivalente a C ... S ... en SVG)
function drawCubicVeins(ctx, strokeStyle, lineWidth, alpha, veins, scale = 1) {
  ctx.save();
  if (scale !== 1) {
    ctx.scale(scale, scale);
  }
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const seg of veins) {
    ctx.moveTo(seg.start[0], seg.start[1]);
    ctx.bezierCurveTo(
      seg.c1[0], seg.c1[1],
      seg.c1[2], seg.c1[3],
      seg.c1[4], seg.c1[5]
    );
    if (seg.s2) {
      const rx = 2 * seg.c1[4] - seg.c1[2];
      const ry = 2 * seg.c1[5] - seg.c1[3];
      ctx.bezierCurveTo(rx, ry, seg.s2[0], seg.s2[1], seg.s2[2], seg.s2[3]);
    }
  }
  ctx.stroke();
  ctx.restore();
}

// Dibuja trama textil fina de lino 6×6 para el tema Olivo
function drawLinenWeave(ctx, width, height) {
  ctx.save();
  ctx.lineWidth = 0.5;

  ctx.strokeStyle = '#27382b';
  ctx.globalAlpha = 0.055;
  ctx.beginPath();
  for (let y = 0; y < height; y += 6) {
    ctx.moveTo(0, y + 1.5);
    ctx.lineTo(width, y + 1.5);
    ctx.moveTo(0, y + 4.5);
    ctx.lineTo(width, y + 4.5);
  }
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.globalAlpha = 0.1;
  ctx.beginPath();
  for (let x = 0; x < width; x += 6) {
    ctx.moveTo(x + 1.5, 0);
    ctx.lineTo(x + 1.5, height);
    ctx.moveTo(x + 4.5, 0);
    ctx.lineTo(x + 4.5, height);
  }
  ctx.stroke();
  ctx.restore();
}

function renderTile(width, height, painter) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  painter(ctx, width, height);
  return canvas.toDataURL('image/png');
}

const THEME_BUILDERS = Object.freeze({
  nogal() {
    return {
      ui: renderTile(160, 160, (ctx, w, h) => {
        fillPeriodicFractalNoise(ctx, w, h, {
          periodX: 64,
          periodY: 64,
          octaves: 2,
          opacity: 0.055,
          seed: 101,
        });
      }),
      frame: renderTile(160, 160, (ctx, w, h) => {
        fillPeriodicFractalNoise(ctx, w, h, {
          periodX: 4,
          periodY: 36,
          octaves: 3,
          opacity: 0.18,
          seed: 102,
        });
      }),
      sqLight: renderTile(160, 160, (ctx, w, h) => {
        fillPeriodicFractalNoise(ctx, w, h, {
          periodX: 4,
          periodY: 38,
          octaves: 3,
          opacity: 0.11,
          seed: 103,
        });
        drawQuadraticVeins(ctx, '#5a3418', 0.9, 0.085, [
          [0, 24, 40, 20, 80, 25, 160, 23],
          [0, 68, 45, 73, 90, 67, 160, 70],
          [0, 116, 50, 111, 100, 118, 160, 114],
        ]);
      }),
      sqDark: renderTile(160, 160, (ctx, w, h) => {
        fillPeriodicFractalNoise(ctx, w, h, {
          periodX: 4,
          periodY: 42,
          octaves: 3,
          opacity: 0.16,
          seed: 104,
        });
        drawQuadraticVeins(ctx, '#1c0a02', 1.1, 0.12, [
          [0, 18, 42, 14, 84, 20, 160, 17],
          [0, 62, 48, 67, 96, 60, 160, 64],
          [0, 108, 44, 103, 88, 110, 160, 107],
          [0, 144, 46, 148, 92, 142, 160, 145],
        ]);
      }),
    };
  },

  olivo() {
    return {
      ui: renderTile(120, 120, (ctx, w, h) => {
        fillPeriodicFractalNoise(ctx, w, h, {
          periodX: 56,
          periodY: 56,
          octaves: 2,
          opacity: 0.036,
          seed: 201,
        });
        drawLinenWeave(ctx, w, h);
      }),
      frame: renderTile(160, 160, (ctx, w, h) => {
        fillPeriodicFractalNoise(ctx, w, h, {
          periodX: 4,
          periodY: 36,
          octaves: 3,
          opacity: 0.16,
          seed: 202,
        });
      }),
      sqLight: renderTile(160, 160, (ctx, w, h) => {
        fillPeriodicFractalNoise(ctx, w, h, {
          periodX: 4,
          periodY: 36,
          octaves: 3,
          opacity: 0.085,
          seed: 203,
        });
        drawQuadraticVeins(ctx, '#435746', 0.8, 0.065, [
          [0, 28, 42, 24, 84, 29, 160, 27],
          [0, 82, 46, 86, 92, 80, 160, 84],
          [0, 132, 44, 128, 88, 134, 160, 130],
        ]);
      }),
      sqDark: renderTile(160, 160, (ctx, w, h) => {
        fillPeriodicFractalNoise(ctx, w, h, {
          periodX: 4,
          periodY: 38,
          octaves: 3,
          opacity: 0.14,
          seed: 204,
        });
        drawQuadraticVeins(ctx, '#16241a', 1.0, 0.11, [
          [0, 22, 40, 18, 82, 24, 160, 20],
          [0, 74, 48, 79, 96, 72, 160, 76],
          [0, 124, 44, 120, 88, 126, 160, 122],
        ]);
      }),
    };
  },

  marmol() {
    return {
      ui: renderTile(240, 240, (ctx, w, h) => {
        fillPeriodicFractalNoise(ctx, w, h, {
          periodX: 6,
          periodY: 18,
          octaves: 3,
          opacity: 0.048,
          seed: 301,
        });
        drawCubicVeins(ctx, '#6e665c', 1.1, 0.06, [
          { start: [-10, 52], c1: [45, 38, 95, 70, 155, 54], s2: [220, 35, 250, 48] },
          { start: [-10, 148], c1: [55, 162, 110, 128, 175, 144], s2: [225, 160, 250, 150] },
          { start: [-10, 212], c1: [60, 198, 130, 226, 250, 205], s2: null },
        ]);
      }),
      frame: renderTile(160, 160, (ctx, w, h) => {
        fillPeriodicFractalNoise(ctx, w, h, {
          periodX: 4,
          periodY: 38,
          octaves: 3,
          opacity: 0.16,
          seed: 302,
        });
      }),
      sqLight: renderTile(160, 160, (ctx, w, h) => {
        fillPeriodicFractalNoise(ctx, w, h, {
          periodX: 7,
          periodY: 10,
          octaves: 3,
          opacity: 0.07,
          seed: 303,
        });
        drawCubicVeins(
          ctx,
          '#8c7e70',
          1.0,
          0.095,
          [
            { start: [0, 36], c1: [42, 28, 78, 52, 128, 40], s2: [164, 26, 180, 34] },
            { start: [0, 124], c1: [48, 136, 98, 108, 148, 122], s2: [170, 132, 180, 126] },
          ],
          160 / 180
        );
      }),
      sqDark: renderTile(160, 160, (ctx, w, h) => {
        fillPeriodicFractalNoise(ctx, w, h, {
          periodX: 5,
          periodY: 30,
          octaves: 3,
          opacity: 0.14,
          seed: 304,
        });
        drawQuadraticVeins(ctx, '#2e0f0c', 1.0, 0.12, [
          [0, 30, 45, 24, 90, 32, 160, 28],
          [0, 92, 48, 98, 96, 90, 160, 94],
          [0, 138, 42, 132, 86, 140, 160, 136],
        ]);
      }),
    };
  },
});

function getThemeTexturePack(themeId) {
  const safeId = THEME_BUILDERS[themeId] ? themeId : 'nogal';
  let pack = textureCache.get(safeId);
  if (!pack) {
    pack = THEME_BUILDERS[safeId]();
    textureCache.set(safeId, pack);
  }
  return pack;
}

// Localiza la regla :root[data-theme] en la hoja externa ./css/styles.css ('self')
function findThemeTextureRule() {
  if (cachedCssRule) return cachedCssRule;
  const sheets = document.styleSheets;
  for (let i = 0; i < sheets.length; i++) {
    let rules;
    try {
      rules = sheets[i].cssRules;
    } catch {
      continue;
    }
    if (!rules) continue;
    for (let j = 0; j < rules.length; j++) {
      const rule = rules[j];
      if (rule.type === 1 && rule.selectorText === ':root[data-theme]') {
        cachedCssRule = rule;
        return cachedCssRule;
      }
    }
  }
  return null;
}

function toCssUrl(dataUrl) {
  return dataUrl ? `url("${dataUrl}")` : 'none';
}

// Aplica las texturas PNG pre-renderizadas vía CSSOM (sin estilos inline ni <style>)
export function applyThemeTextures(themeId) {
  const safeId = THEME_BUILDERS[themeId] ? themeId : 'nogal';
  if (safeId === lastAppliedThemeId && textureCache.has(safeId)) {
    return textureCache.get(safeId);
  }

  const pack = getThemeTexturePack(safeId);
  const uiVal = toCssUrl(pack.ui);
  const frameVal = toCssUrl(pack.frame);
  const sqLightVal = toCssUrl(pack.sqLight);
  const sqDarkVal = toCssUrl(pack.sqDark);

  const rule = findThemeTextureRule();
  if (rule) {
    rule.style.setProperty('--tex-ui', uiVal);
    rule.style.setProperty('--tex-frame', frameVal);
    rule.style.setProperty('--tex-sq-light', sqLightVal);
    rule.style.setProperty('--tex-sq-dark', sqDarkVal);
    lastAppliedThemeId = safeId;
    return pack;
  }

  // Fallback Constructable Stylesheet (p. ej. apertura directa file:// sin acceso a cssRules)
  try {
    if (!fallbackSheet && typeof CSSStyleSheet === 'function' && 'adoptedStyleSheets' in document) {
      fallbackSheet = new CSSStyleSheet();
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, fallbackSheet];
    }
    if (fallbackSheet) {
      fallbackSheet.replaceSync(
        `:root[data-theme]{--tex-ui:${uiVal};--tex-frame:${frameVal};--tex-sq-light:${sqLightVal};--tex-sq-dark:${sqDarkVal};}`
      );
      lastAppliedThemeId = safeId;
    }
  } catch {
    // Mantiene el fallback limpio sin texturas si el entorno bloquea CSSOM
  }

  return pack;
}
