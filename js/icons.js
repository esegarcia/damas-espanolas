// Generación 100 % vectorial SVG inline vía document.createElementNS (cero innerHTML, cero archivos binarios)
// Fichas torneadas 3D con canto lateral, sombra proyectada, doble surco, brillo especular y corona heráldica.

import { WHITE, isWhitePiece, isKing, sqToVisual } from './rules.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

export function createSvgElement(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

// Icono de marca 24x24: tablero con marco y ficha coronada adaptable al tema activo vía CSS
export function createBrandSvg() {
  const svg = createSvgElement('svg', {
    viewBox: '0 0 24 24',
    class: 'brand-svg',
    width: '22',
    height: '22',
    'aria-hidden': 'true',
  });
  svg.appendChild(createSvgElement('rect', { x: 1, y: 1.8, width: 22, height: 22, rx: 1.5, class: 'brand-frame-shadow' }));
  svg.appendChild(createSvgElement('rect', { x: 1, y: 1, width: 22, height: 22, rx: 1.5, class: 'brand-frame' }));
  svg.appendChild(createSvgElement('rect', { x: 2.5, y: 2.5, width: 19, height: 19, fill: 'none', class: 'brand-fillet' }));
  svg.appendChild(createSvgElement('rect', { x: 3.5, y: 3.5, width: 8.5, height: 8.5, class: 'brand-sq-dark' }));
  svg.appendChild(createSvgElement('rect', { x: 12, y: 3.5, width: 8.5, height: 8.5, class: 'brand-sq-light' }));
  svg.appendChild(createSvgElement('rect', { x: 3.5, y: 12, width: 8.5, height: 8.5, class: 'brand-sq-light' }));
  svg.appendChild(createSvgElement('rect', { x: 12, y: 12, width: 8.5, height: 8.5, class: 'brand-sq-dark' }));
  svg.appendChild(createSvgElement('circle', { cx: 12, cy: 12.7, r: 6.3, class: 'brand-piece-rim' }));
  svg.appendChild(createSvgElement('circle', { cx: 12, cy: 11.7, r: 6.3, class: 'brand-piece' }));
  svg.appendChild(createSvgElement('circle', { cx: 12, cy: 11.7, r: 4.3, fill: 'none', class: 'brand-piece-ring' }));
  svg.appendChild(
    createSvgElement('path', {
      d: 'M8.7 14.1 L9.5 9.9 L11.1 11.7 L12 9.1 L12.9 11.7 L14.5 9.9 L15.3 14.1 Z',
      class: 'brand-crown',
    })
  );
  return svg;
}

// Iconos geométricos nítidos 16x16 para botones táctiles
const ICON_PATHS = Object.freeze({
  theme: [
    { tag: 'rect', attrs: { x: 1.8, y: 1.8, width: 12.4, height: 12.4, rx: 1.8, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.4 } },
    { tag: 'rect', attrs: { x: 3.4, y: 3.4, width: 4.6, height: 4.6, class: 'theme-icon-sq-dark' } },
    { tag: 'rect', attrs: { x: 8, y: 3.4, width: 4.6, height: 4.6, class: 'theme-icon-sq-light' } },
    { tag: 'rect', attrs: { x: 3.4, y: 8, width: 4.6, height: 4.6, class: 'theme-icon-sq-light' } },
    { tag: 'rect', attrs: { x: 8, y: 8, width: 4.6, height: 4.6, class: 'theme-icon-sq-dark' } },
    { tag: 'circle', attrs: { cx: 8, cy: 8, r: 2.5, class: 'theme-icon-dot' } },
  ],
  practice: [
    { tag: 'rect', attrs: { x: 2, y: 2, width: 12, height: 12, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5 } },
    { tag: 'rect', attrs: { x: 2, y: 2, width: 6, height: 6, fill: 'currentColor', opacity: 0.35 } },
    { tag: 'rect', attrs: { x: 8, y: 8, width: 6, height: 6, fill: 'currentColor', opacity: 0.35 } },
    { tag: 'circle', attrs: { cx: 5, cy: 5, r: 1.7, fill: 'currentColor' } },
    { tag: 'circle', attrs: { cx: 11, cy: 11, r: 1.7, fill: 'currentColor' } },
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
  list: [
    { tag: 'rect', attrs: { x: 2, y: 3, width: 2.2, height: 2.2, fill: 'currentColor' } },
    { tag: 'line', attrs: { x1: 6, y1: 4.1, x2: 14, y2: 4.1, stroke: 'currentColor', 'stroke-width': 1.6 } },
    { tag: 'rect', attrs: { x: 2, y: 6.9, width: 2.2, height: 2.2, fill: 'currentColor' } },
    { tag: 'line', attrs: { x1: 6, y1: 8, x2: 14, y2: 8, stroke: 'currentColor', 'stroke-width': 1.6 } },
    { tag: 'rect', attrs: { x: 2, y: 10.8, width: 2.2, height: 2.2, fill: 'currentColor' } },
    { tag: 'line', attrs: { x1: 6, y1: 11.9, x2: 14, y2: 11.9, stroke: 'currentColor', 'stroke-width': 1.6 } },
  ],
  'chevron-down': [
    { tag: 'polygon', attrs: { points: '3.5,5.5 12.5,5.5 8,11', fill: 'currentColor' } },
  ],
  'chevron-up': [
    { tag: 'polygon', attrs: { points: '3.5,10.5 12.5,10.5 8,5', fill: 'currentColor' } },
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

// Construye una ficha vectorial 3D torneada reactiva al tema activo (canto lateral, sombra, doble surco, brillo y corona)
export function buildPieceSvg(piece) {
  const white = isWhitePiece(piece);
  const king = isKing(piece);
  const svg = createSvgElement('svg', {
    viewBox: '0 0 100 100',
    class: `piece-svg ${white ? 'piece-white' : 'piece-black'}${king ? ' piece-king' : ''}`,
    'aria-hidden': 'true',
  });

  // 1. Sombra proyectada realista sobre la casilla + oclusión de contacto
  svg.appendChild(
    createSvgElement('ellipse', {
      cx: 52.5,
      cy: 61,
      rx: 41.5,
      ry: 35.5,
      class: 'piece-shadow',
    })
  );
  svg.appendChild(
    createSvgElement('ellipse', {
      cx: 50,
      cy: 56.8,
      rx: 39.8,
      ry: 36.2,
      class: 'piece-ao',
    })
  );

  // 2. Canto lateral 3D cilíndrico para grosor físico
  svg.appendChild(
    createSvgElement('circle', {
      cx: 50,
      cy: 54.5,
      r: 39.2,
      class: 'piece-rim',
    })
  );

  // 3. Cara superior principal torneada con iluminación radial
  svg.appendChild(
    createSvgElement('circle', {
      cx: 50,
      cy: 46,
      r: 39.2,
      class: 'piece-face',
    })
  );

  // 4. Doble surco torneado (anillo exterior e interior con labio de sombra y luz)
  svg.appendChild(
    createSvgElement('circle', {
      cx: 50,
      cy: 46,
      r: 32.2,
      fill: 'none',
      class: 'piece-groove-dark',
    })
  );
  svg.appendChild(
    createSvgElement('circle', {
      cx: 50,
      cy: 46.6,
      r: 30.6,
      fill: 'none',
      class: 'piece-groove-light',
    })
  );
  svg.appendChild(
    createSvgElement('circle', {
      cx: 50,
      cy: 46,
      r: 23.4,
      fill: 'none',
      class: 'piece-groove-dark-inner',
    })
  );
  svg.appendChild(
    createSvgElement('circle', {
      cx: 50,
      cy: 46.5,
      r: 21.9,
      fill: 'none',
      class: 'piece-groove-light-inner',
    })
  );

  // 5. Medallón central torneado
  svg.appendChild(
    createSvgElement('circle', {
      cx: 50,
      cy: 46,
      r: 15.2,
      class: 'piece-well',
    })
  );

  // 6. Brillo especular curvo en arco superior izquierdo
  svg.appendChild(
    createSvgElement('path', {
      d: 'M 20 35 A 33.5 33.5 0 0 1 73 25',
      fill: 'none',
      class: 'piece-spec-outer',
    })
  );
  svg.appendChild(
    createSvgElement('path', {
      d: 'M 28.5 38.5 A 24.5 24.5 0 0 1 65.5 30',
      fill: 'none',
      class: 'piece-spec-inner',
    })
  );

  // 7. Corona heráldica metálica con contorno oscuro para Dama voladora
  if (king) {
    svg.appendChild(
      createSvgElement('path', {
        d: 'M27.5 60.5 L31.5 35 L43 46.5 L50.5 29.5 L58 46.5 L69.5 35 L73.5 60.5 Z',
        class: 'piece-crown-shadow',
      })
    );
    svg.appendChild(
      createSvgElement('path', {
        d: 'M27 58.5 L31 33 L42.5 44.5 L50 27.5 L57.5 44.5 L69 33 L73 58.5 Z',
        class: 'piece-crown-body',
      })
    );
    svg.appendChild(
      createSvgElement('rect', {
        x: 27,
        y: 60,
        width: 46,
        height: 6.2,
        rx: 1.5,
        class: 'piece-crown-band',
      })
    );
    svg.appendChild(createSvgElement('circle', { cx: 31, cy: 31, r: 3.1, class: 'piece-crown-gem' }));
    svg.appendChild(createSvgElement('circle', { cx: 50, cy: 25.5, r: 3.6, class: 'piece-crown-gem' }));
    svg.appendChild(createSvgElement('circle', { cx: 69, cy: 31, r: 3.1, class: 'piece-crown-gem' }));
    svg.appendChild(createSvgElement('circle', { cx: 37.5, cy: 63.1, r: 1.35, class: 'piece-crown-stud' }));
    svg.appendChild(createSvgElement('circle', { cx: 50, cy: 63.1, r: 1.5, class: 'piece-crown-stud' }));
    svg.appendChild(createSvgElement('circle', { cx: 62.5, cy: 63.1, r: 1.35, class: 'piece-crown-stud' }));
  }

  return svg;
}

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

  // Contorno luminoso fino para contraste nítido sobre todos los tableros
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
