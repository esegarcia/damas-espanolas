// Iconos SVG minimalistas de alto contraste y constructor de fichas PNG vía DOM seguro (cero innerHTML).

import { WHITE, isWhitePiece, isKing, sqToVisual } from './rules.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

export function createSvgElement(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

// Icono de marca 22x22 (tablero 2x2 tematizado dinámicamente + ficha negra detrás + ficha blanca delante)
export function createBrandSvg() {
  const svg = createSvgElement('svg', {
    viewBox: '0 0 64 64',
    class: 'brand-svg',
    width: '22',
    height: '22',
    'aria-hidden': 'true',
  });

  const defs = createSvgElement('defs');
  const clip = createSvgElement('clipPath', { id: 'brand-board-clip' });
  clip.appendChild(createSvgElement('rect', { x: 0, y: 0, width: 64, height: 64, rx: 8, ry: 8 }));
  defs.appendChild(clip);
  svg.appendChild(defs);

  const boardGroup = createSvgElement('g', { 'clip-path': 'url(#brand-board-clip)' });

  // Tablero 2x2 dinámico según [data-theme] vía CSS (--sq-light-fallback / --sq-dark-fallback)
  boardGroup.appendChild(createSvgElement('rect', { x: 0, y: 0, width: 32, height: 32, class: 'brand-sq-light' }));
  boardGroup.appendChild(createSvgElement('rect', { x: 32, y: 0, width: 32, height: 32, class: 'brand-sq-dark' }));
  boardGroup.appendChild(createSvgElement('rect', { x: 0, y: 32, width: 32, height: 32, class: 'brand-sq-dark' }));
  boardGroup.appendChild(createSvgElement('rect', { x: 32, y: 32, width: 32, height: 32, class: 'brand-sq-light' }));

  // Ficha negra detrás (arriba-izquierda, ~35 % visible)
  boardGroup.appendChild(createSvgElement('ellipse', { cx: 28.6, cy: 32.4, rx: 16.4, ry: 12.1, class: 'brand-shadow-black' }));
  boardGroup.appendChild(
    createSvgElement('path', {
      d: 'M 12.0 26.2 L 12.0 31.0 A 15.8 11.9 0 0 0 43.6 31.0 L 43.6 26.2 Z',
      class: 'brand-black-side',
    })
  );
  boardGroup.appendChild(createSvgElement('ellipse', { cx: 27.8, cy: 26.2, rx: 15.8, ry: 11.9, class: 'brand-black-top' }));
  boardGroup.appendChild(createSvgElement('ellipse', { cx: 27.8, cy: 26.2, rx: 12.0, ry: 8.9, fill: 'none', class: 'brand-black-ring-light' }));
  boardGroup.appendChild(createSvgElement('ellipse', { cx: 27.8, cy: 26.2, rx: 11.0, ry: 8.1, fill: 'none', class: 'brand-black-ring-dark' }));
  boardGroup.appendChild(createSvgElement('ellipse', { cx: 27.8, cy: 26.2, rx: 7.6, ry: 5.6, fill: 'none', class: 'brand-black-ring-light' }));
  boardGroup.appendChild(createSvgElement('ellipse', { cx: 27.8, cy: 26.2, rx: 6.7, ry: 4.9, fill: 'none', class: 'brand-black-ring-dark' }));

  // Ficha blanca delante (abajo-derecha, superpuesta con sombra de contacto sutil)
  boardGroup.appendChild(createSvgElement('ellipse', { cx: 36.4, cy: 38.6, rx: 16.6, ry: 12.2, class: 'brand-shadow-white' }));
  boardGroup.appendChild(
    createSvgElement('path', {
      d: 'M 20.0 32.4 L 20.0 37.2 A 15.8 11.9 0 0 0 51.6 37.2 L 51.6 32.4 Z',
      class: 'brand-white-side',
    })
  );
  boardGroup.appendChild(createSvgElement('ellipse', { cx: 35.8, cy: 32.4, rx: 15.8, ry: 11.9, class: 'brand-white-top' }));
  boardGroup.appendChild(createSvgElement('ellipse', { cx: 35.8, cy: 32.4, rx: 11.8, ry: 8.8, fill: 'none', class: 'brand-white-ring-dark' }));
  boardGroup.appendChild(createSvgElement('ellipse', { cx: 35.8, cy: 32.4, rx: 10.8, ry: 8.0, fill: 'none', class: 'brand-white-ring-light' }));
  boardGroup.appendChild(createSvgElement('ellipse', { cx: 35.8, cy: 32.4, rx: 7.6, ry: 5.6, fill: 'none', class: 'brand-white-ring-dark' }));
  boardGroup.appendChild(createSvgElement('ellipse', { cx: 35.8, cy: 32.4, rx: 6.7, ry: 4.9, fill: 'none', class: 'brand-white-ring-light' }));

  svg.appendChild(boardGroup);

  // Borde redondeado sutil para perfil nítido en modo claro y oscuro
  svg.appendChild(
    createSvgElement('rect', {
      x: 0.75,
      y: 0.75,
      width: 62.5,
      height: 62.5,
      rx: 7.5,
      ry: 7.5,
      fill: 'none',
      class: 'brand-border',
    })
  );

  return svg;
}

// Iconos geométricos nítidos 16x16 en blanco limpio (currentColor) para barras negro carbón
const ICON_PATHS = Object.freeze({
  theme: [
    { tag: 'rect', attrs: { x: 1.8, y: 1.8, width: 12.4, height: 12.4, rx: 1.8, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.4 } },
    { tag: 'rect', attrs: { x: 3.4, y: 3.4, width: 4.6, height: 4.6, class: 'theme-icon-sq-dark' } },
    { tag: 'rect', attrs: { x: 8, y: 3.4, width: 4.6, height: 4.6, class: 'theme-icon-sq-light' } },
    { tag: 'rect', attrs: { x: 3.4, y: 8, width: 4.6, height: 4.6, class: 'theme-icon-sq-light' } },
    { tag: 'rect', attrs: { x: 8, y: 8, width: 4.6, height: 4.6, class: 'theme-icon-sq-dark' } },
    { tag: 'circle', attrs: { cx: 8, cy: 8, r: 2.3, class: 'theme-icon-dot' } },
  ],
  rules: [
    { tag: 'path', attrs: { d: 'M2.5 3.5 H7.5 C8 3.5 8 4 8 4.5 V13 C8 12.4 7.3 12 6.5 12 H2.5 Z', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.4, 'stroke-linejoin': 'round' } },
    { tag: 'path', attrs: { d: 'M13.5 3.5 H8.5 C8 3.5 8 4 8 4.5 V13 C8 12.4 8.7 12 9.5 12 H13.5 Z', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.4, 'stroke-linejoin': 'round' } },
  ],
  stats: [
    { tag: 'rect', attrs: { x: 2.5, y: 8.5, width: 2.6, height: 5, fill: 'currentColor' } },
    { tag: 'rect', attrs: { x: 6.7, y: 5.5, width: 2.6, height: 8, fill: 'currentColor' } },
    { tag: 'rect', attrs: { x: 10.9, y: 2.5, width: 2.6, height: 11, fill: 'currentColor' } },
    { tag: 'line', attrs: { x1: 1.5, y1: 14, x2: 14.5, y2: 14, stroke: 'currentColor', 'stroke-width': 1.2 } },
  ],
  'new-game': [
    { tag: 'line', attrs: { x1: 8, y1: 2.5, x2: 8, y2: 13.5, stroke: 'currentColor', 'stroke-width': 2 } },
    { tag: 'line', attrs: { x1: 2.5, y1: 8, x2: 13.5, y2: 8, stroke: 'currentColor', 'stroke-width': 2 } },
  ],
  undo: [
    { tag: 'path', attrs: { d: 'M6 4.5 L2.5 8 L6 11.5', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.7, 'stroke-linecap': 'square', 'stroke-linejoin': 'miter' } },
    { tag: 'path', attrs: { d: 'M3.2 8 H10.5 C12.5 8 13.5 9.1 13.5 10.8 C13.5 12.3 12.4 13 10.5 13 H8', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.7, 'stroke-linecap': 'square' } },
  ],
  flip: [
    { tag: 'path', attrs: { d: 'M4 6 V3 H12 V6', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5 } },
    { tag: 'path', attrs: { d: 'M12 10 V13 H4 V10', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5 } },
    { tag: 'polygon', attrs: { points: '12,7.2 9.6,4.6 14.4,4.6', fill: 'currentColor' } },
    { tag: 'polygon', attrs: { points: '4,8.8 1.6,11.4 6.4,11.4', fill: 'currentColor' } },
  ],
  download: [
    { tag: 'line', attrs: { x1: 8, y1: 2.5, x2: 8, y2: 10, stroke: 'currentColor', 'stroke-width': 1.8 } },
    { tag: 'polyline', attrs: { points: '4.5,7 8,10.5 11.5,7', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linejoin': 'miter' } },
    { tag: 'path', attrs: { d: 'M2.5 11.5 V13.5 H13.5 V11.5', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6 } },
  ],
  analyze: [
    { tag: 'circle', attrs: { cx: 6.8, cy: 6.8, r: 4.2, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.7 } },
    { tag: 'line', attrs: { x1: 10, y1: 10, x2: 13.8, y2: 13.8, stroke: 'currentColor', 'stroke-width': 2 } },
  ],
  close: [
    { tag: 'line', attrs: { x1: 3.5, y1: 3.5, x2: 12.5, y2: 12.5, stroke: 'currentColor', 'stroke-width': 1.8 } },
    { tag: 'line', attrs: { x1: 12.5, y1: 3.5, x2: 3.5, y2: 12.5, stroke: 'currentColor', 'stroke-width': 1.8 } },
  ],
  first: [
    { tag: 'rect', attrs: { x: 2.5, y: 3.5, width: 2, height: 9, fill: 'currentColor' } },
    { tag: 'polygon', attrs: { points: '13,3.5 6,8 13,12.5', fill: 'currentColor' } },
  ],
  prev: [
    { tag: 'polygon', attrs: { points: '11.5,3.5 4.5,8 11.5,12.5', fill: 'currentColor' } },
  ],
  next: [
    { tag: 'polygon', attrs: { points: '4.5,3.5 11.5,8 4.5,12.5', fill: 'currentColor' } },
  ],
  last: [
    { tag: 'polygon', attrs: { points: '3,3.5 10,8 3,12.5', fill: 'currentColor' } },
    { tag: 'rect', attrs: { x: 11.5, y: 3.5, width: 2, height: 9, fill: 'currentColor' } },
  ],
  'chevron-down': [
    { tag: 'polygon', attrs: { points: '3.5,5.5 12.5,5.5 8,11', fill: 'currentColor' } },
  ],
  'chevron-up': [
    { tag: 'polygon', attrs: { points: '3.5,10.5 12.5,10.5 8,5', fill: 'currentColor' } },
  ],
  'sound-on': [
    { tag: 'path', attrs: { d: 'M2.2 6 H4.9 L8.4 3 V13 L4.9 10 H2.2 Z', fill: 'currentColor' } },
    { tag: 'path', attrs: { d: 'M10.4 5.7 C11.4 6.7 11.4 9.3 10.4 10.3', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round' } },
    { tag: 'path', attrs: { d: 'M12.3 3.9 C14.1 5.9 14.1 10.1 12.3 12.1', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round' } },
  ],
  'sound-off': [
    { tag: 'path', attrs: { d: 'M2.2 6 H4.9 L8.4 3 V13 L4.9 10 H2.2 Z', fill: 'currentColor' } },
    { tag: 'line', attrs: { x1: 10.4, y1: 5.5, x2: 14.2, y2: 10.5, stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round' } },
    { tag: 'line', attrs: { x1: 14.2, y1: 5.5, x2: 10.4, y2: 10.5, stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round' } },
  ],
  'mode-dark': [
    { tag: 'path', attrs: { d: 'M11.6 9.8 A4.8 4.8 0 0 1 6.2 4.4 A4.9 4.9 0 1 0 11.6 9.8 Z', fill: 'currentColor' } },
  ],
  'mode-light': [
    { tag: 'circle', attrs: { cx: 8, cy: 8, r: 3.1, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5 } },
    { tag: 'line', attrs: { x1: 8, y1: 1.8, x2: 8, y2: 3.5, stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round' } },
    { tag: 'line', attrs: { x1: 8, y1: 12.5, x2: 8, y2: 14.2, stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round' } },
    { tag: 'line', attrs: { x1: 1.8, y1: 8, x2: 3.5, y2: 8, stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round' } },
    { tag: 'line', attrs: { x1: 12.5, y1: 8, x2: 14.2, y2: 8, stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round' } },
    { tag: 'line', attrs: { x1: 3.6, y1: 3.6, x2: 4.8, y2: 4.8, stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round' } },
    { tag: 'line', attrs: { x1: 11.2, y1: 11.2, x2: 12.4, y2: 12.4, stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round' } },
    { tag: 'line', attrs: { x1: 12.4, y1: 3.6, x2: 11.2, y2: 4.8, stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round' } },
    { tag: 'line', attrs: { x1: 4.8, y1: 11.2, x2: 3.6, y2: 12.4, stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round' } },
  ],
});

export function createIconSvg(name) {
  const svg = createSvgElement('svg', {
    viewBox: '0 0 16 16',
    class: 'btn-icon',
    width: '14',
    height: '14',
    'aria-hidden': 'true',
  });
  const specs = ICON_PATHS[name] || [];
  for (const spec of specs) {
    svg.appendChild(createSvgElement(spec.tag, spec.attrs));
  }
  return svg;
}

// Construye una ficha ligera cuyo PNG se resuelve por CSS según [data-theme] (sin reconstruir nodos al cambiar tema)
export function buildPieceElement(piece) {
  const white = isWhitePiece(piece);
  const king = isKing(piece);
  const el = document.createElement('span');
  const variant = white
    ? (king ? 'piece-w-king' : 'piece-w-pawn')
    : (king ? 'piece-b-king' : 'piece-b-pawn');
  el.className = `piece piece-sprite ${variant}`;
  el.setAttribute('aria-hidden', 'true');
  return el;
}

export const buildPieceSvg = buildPieceElement;

// Dibuja una flecha vectorial tematizada sobre el tablero (viewBox 0 0 800 800) para variantes de análisis
export function renderOverlayArrow(overlaySvg, path, perspective = WHITE, variant = 'recommended') {
  overlaySvg.replaceChildren();
  if (!Array.isArray(path) || path.length < 2) return;

  const isRecommended = variant === 'recommended';
  const variantCls = isRecommended ? 'rec' : 'pv';
  const markerId = isRecommended ? 'arrow-rec' : 'arrow-pv';

  const defs = createSvgElement('defs');
  const marker = createSvgElement('marker', {
    id: markerId,
    viewBox: '0 0 12 12',
    refX: '8.5',
    refY: '6',
    markerWidth: '5.5',
    markerHeight: '5.5',
    orient: 'auto-start-reverse',
  });
  marker.appendChild(
    createSvgElement('path', {
      d: 'M 1 1.5 L 10.5 6 L 1 10.5 z',
      class: `overlay-head overlay-head-${variantCls}`,
    })
  );
  defs.appendChild(marker);
  overlaySvg.appendChild(defs);

  const points = path.map((sq) => {
    const pos = sqToVisual(sq, perspective);
    return { x: pos.col * 100 + 50, y: pos.row * 100 + 50 };
  });

  // Acortar ligeramente el último segmento para que la punta de flecha quede bien centrada
  const last = points[points.length - 1];
  const prev = points[points.length - 2];
  const dx = last.x - prev.x;
  const dy = last.y - prev.y;
  const dist = Math.hypot(dx, dy) || 1;
  const trim = Math.min(20, dist * 0.28);
  const adjustedEnd = {
    x: Math.round(last.x - (dx / dist) * trim),
    y: Math.round(last.y - (dy / dist) * trim),
  };

  const polyCoords = points
    .slice(0, -1)
    .concat([adjustedEnd])
    .map((p) => `${p.x},${p.y}`)
    .join(' ');

  // Contorno luminoso fino para contraste nítido sobre ambos temas
  overlaySvg.appendChild(
    createSvgElement('polyline', {
      points: polyCoords,
      fill: 'none',
      class: 'overlay-casing',
    })
  );

  overlaySvg.appendChild(
    createSvgElement('polyline', {
      points: polyCoords,
      fill: 'none',
      class: `overlay-stroke overlay-stroke-${variantCls}`,
      'marker-end': `url(#${markerId})`,
    })
  );

  // Marcar nodos intermedios en capturas múltiples
  for (let i = 1; i < points.length - 1; i++) {
    overlaySvg.appendChild(
      createSvgElement('circle', {
        cx: points[i].x,
        cy: points[i].y,
        r: '10',
        class: `overlay-node overlay-node-${variantCls}`,
      })
    );
  }
}

// Inyecta iconos SVG inline declarados con [data-icon] sin usar innerHTML
export function hydrateButtonIcons(root = document) {
  const slots = root.querySelectorAll('[data-icon]');
  slots.forEach((slot) => {
    const name = slot.dataset.icon;
    if (!name) return;
    if (name === 'brand') {
      slot.replaceChildren(createBrandSvg());
    } else {
      slot.replaceChildren(createIconSvg(name));
    }
  });
}
