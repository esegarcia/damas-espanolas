// Interfaz segura construida exclusivamente con createElement, createElementNS y textContent
// Damas Españolas PWA — Govert Westerveld (Tomo I / FEDA)

import {
  EMPTY,
  W_PAWN,
  W_KING,
  B_PAWN,
  B_KING,
  WHITE,
  BLACK,
  isWhitePiece,
  isKing,
  isOwnPiece,
  visualToSq,
  countPieces,
  createInitialState,
  createCustomState,
  cloneState,
  generateLegalMoves,
  applyMove,
  getGameStatus,
} from './rules.js';
import { AI_LEVELS } from './engine.js';
import {
  loadSettings,
  saveSettings,
  loadStats,
  recordGameOutcome,
  resetStats,
  saveActiveGame,
  loadActiveGame,
  clearActiveGame,
} from './storage.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

// Diagramas clásicos de Govert Westerveld (Tomo I) y final reglamentario 3D vs 1D
export const PRACTICE_PUZZLES = Object.freeze([
  {
    id: 'westerveld-45',
    title: 'Diagrama 45 — Golpe del peón 12',
    description: 'Juegan blancas. Prepara con 10-14 la apertura de la casilla 19 para un remate múltiple desde 12.',
    hint: '10-14 (tras 19x10, las blancas rematan con 12x28)',
    hintSquares: [10, 14],
    playerSide: WHITE,
    aiLevel: 'hard',
    setup: {
      whitePawns: [1, 2, 3, 5, 8, 10, 12],
      whiteKings: [],
      blackPawns: [15, 19, 20, 23, 27, 30],
      blackKings: [],
      turn: WHITE,
    },
  },
  {
    id: 'westerveld-47',
    title: 'Diagrama 47 — Desviación y golpe doble',
    description: 'Juegan blancas. Amenaza el peón negro de 21 para forzar 21-18 y ejecutar la combinación ganadora.',
    hint: '13-17 (si 21-18, sigue 11-14, 18x11 y 6x24)',
    hintSquares: [13, 17],
    playerSide: WHITE,
    aiLevel: 'hard',
    setup: {
      whitePawns: [2, 6, 11, 13],
      whiteKings: [],
      blackPawns: [20, 21, 31, 32],
      blackKings: [],
      turn: WHITE,
    },
  },
  {
    id: 'westerveld-50',
    title: 'Diagrama 50 — Contragolpe en cadena',
    description: 'Juegan blancas. Sacrifica en 14 y elige el orden preciso de capturas para ganar dos piezas netas.',
    hint: '11-14 (tras 18x11, juega 9x27 antes de 6x24)',
    hintSquares: [11, 14],
    playerSide: WHITE,
    aiLevel: 'hard',
    setup: {
      whitePawns: [2, 6, 9, 11],
      whiteKings: [],
      blackPawns: [13, 18, 20, 22, 31],
      blackKings: [],
      turn: WHITE,
    },
  },
  {
    id: 'westerveld-51',
    title: 'Diagrama 51 — La horca y coronación en 32',
    description: 'Juegan blancas. Combinación forzada de 3 sacrificios consecutivos para coronar con triple captura.',
    hint: '16-20 (sigue 23x16, 17-21, 26x17, 9-13, 17x10 y 5x32)',
    hintSquares: [16, 20],
    playerSide: WHITE,
    aiLevel: 'hard',
    setup: {
      whitePawns: [1, 5, 9, 16, 17],
      whiteKings: [],
      blackPawns: [19, 23, 26, 28, 30],
      blackKings: [],
      turn: WHITE,
    },
  },
  {
    id: 'endgame-3v1',
    title: 'Final oficial: 3 Damas contra 1 Dama',
    description: 'Regla de las 12 jugadas: encierra y captura la dama negra antes de que se cumplan 12 jugadas de tablas.',
    hint: 'Controla la calle larga (1–32) y empuja la dama rival fuera de la gran diagonal.',
    hintSquares: [14, 19],
    playerSide: WHITE,
    aiLevel: 'hard',
    setup: {
      whitePawns: [],
      whiteKings: [10, 14, 15],
      blackPawns: [],
      blackKings: [28],
      turn: WHITE,
    },
  },
]);

// Referencias DOM
const dom = {
  board: document.getElementById('board'),
  turnBadge: document.getElementById('turn-badge'),
  statusText: document.getElementById('status-text'),
  aiTelemetry: document.getElementById('ai-telemetry'),
  drawClock: document.getElementById('draw-clock'),
  captureAlert: document.getElementById('capture-alert'),
  countWhite: document.getElementById('count-white'),
  countBlack: document.getElementById('count-black'),
  evalBarWrap: document.getElementById('eval-bar-wrap'),
  evalLabelTop: document.getElementById('eval-label-top'),
  evalWhiteRectV: document.getElementById('eval-white-rect-v'),
  evalWhiteRectH: document.getElementById('eval-white-rect-h'),
  selectLevel: document.getElementById('select-level'),
  tournamentRow: document.getElementById('tournament-row'),
  chkTournament: document.getElementById('chk-tournament'),
  btnSideWhite: document.getElementById('btn-side-white'),
  btnSideBlack: document.getElementById('btn-side-black'),
  chkNumbers: document.getElementById('chk-numbers'),
  chkEval: document.getElementById('chk-eval'),
  btnUndo: document.getElementById('btn-undo'),
  btnFlip: document.getElementById('btn-flip'),
  btnNewGame: document.getElementById('btn-new-game'),
  historyList: document.getElementById('history-list'),
  moveCountBadge: document.getElementById('move-count-badge'),
  statsLevelLabel: document.getElementById('stats-level-label'),
  statWins: document.getElementById('stat-wins'),
  statDraws: document.getElementById('stat-draws'),
  statLosses: document.getElementById('stat-losses'),
  statStreak: document.getElementById('stat-streak'),
  practiceBanner: document.getElementById('practice-banner'),
  practiceTitle: document.getElementById('practice-title'),
  practiceDesc: document.getElementById('practice-desc'),
  btnPractice: document.getElementById('btn-practice'),
  btnPracticeHint: document.getElementById('btn-practice-hint'),
  btnPracticeReset: document.getElementById('btn-practice-reset'),
  btnPracticeExit: document.getElementById('btn-practice-exit'),
  btnGuide: document.getElementById('btn-guide'),
  btnStats: document.getElementById('btn-stats'),
  guideDialog: document.getElementById('guide-dialog'),
  practiceDialog: document.getElementById('practice-dialog'),
  practiceList: document.getElementById('practice-list'),
  statsDialog: document.getElementById('stats-dialog'),
  statsTableContainer: document.getElementById('stats-table-container'),
  btnResetStats: document.getElementById('btn-reset-stats'),
};

// Estado de la aplicación
const app = {
  settings: loadSettings(),
  stats: loadStats(),
  state: createInitialState(),
  undoStack: [],
  perspective: WHITE,
  mode: 'match', // 'match' | 'practice'
  practiceId: null,
  hintSquares: [],
  selectedSq: 0,
  stepPrefix: [], // Casillas ya clicadas en una captura múltiple paso a paso
  legalMoves: [],
  gameStatus: { over: false, winner: 0, reason: null },
  outcomeRecorded: false,
  aiThinking: false,
  evalScoreWhite: 0,
  worker: null,
  activeRequestId: 0,
};

function createSvgElement(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

// Construye la ficha SVG de forma segura (sin innerHTML)
function buildPieceSvg(piece) {
  const white = isWhitePiece(piece);
  const king = isKing(piece);
  const svg = createSvgElement('svg', {
    viewBox: '0 0 100 100',
    class: 'piece-svg',
    'aria-hidden': 'true',
  });

  // Base de sombra inferior (efecto 3D)
  svg.appendChild(
    createSvgElement('circle', {
      cx: 50,
      cy: 54,
      r: 41,
      fill: white ? '#b99b6b' : '#0c0908',
    })
  );

  // Cuerpo principal de la ficha
  svg.appendChild(
    createSvgElement('circle', {
      cx: 50,
      cy: 48,
      r: 41,
      fill: white ? '#f7efe0' : '#26201c',
      stroke: white ? '#c7a46b' : '#6e5e51',
      'stroke-width': 4,
    })
  );

  // Anillos concéntricos torneados
  svg.appendChild(
    createSvgElement('circle', {
      cx: 50,
      cy: 48,
      r: 31,
      fill: 'none',
      stroke: white ? '#d8be92' : '#4a3f37',
      'stroke-width': 2.5,
    })
  );

  svg.appendChild(
    createSvgElement('circle', {
      cx: 50,
      cy: 48,
      r: 20,
      fill: 'none',
      stroke: white ? '#e3cfa9' : '#3a312b',
      'stroke-width': 2,
    })
  );

  // Corona dorada para Dama voladora
  if (king) {
    svg.appendChild(
      createSvgElement('path', {
        d: 'M29 61 L33 36 L43 47 L50 31 L57 47 L67 36 L71 61 Z',
        fill: '#d9a41a',
        stroke: white ? '#8a6007' : '#f5d26b',
        'stroke-width': 2.4,
        'stroke-linejoin': 'round',
      })
    );
    svg.appendChild(
      createSvgElement('rect', {
        x: 29,
        y: 62,
        width: 42,
        height: 6,
        rx: 2,
        fill: '#b9830b',
      })
    );
  }

  return svg;
}

// Gestión del Web Worker del motor de IA
function initWorker() {
  if (app.worker) {
    app.worker.terminate();
  }
  app.worker = new Worker('./js/ai-worker.js', { type: 'module' });
  app.worker.addEventListener('message', handleWorkerMessage);
  app.worker.addEventListener('error', () => {
    app.aiThinking = false;
    dom.aiTelemetry.textContent = 'Error del motor de IA';
    renderAll();
  });
}

function cancelPendingSearch(resetWorker = false) {
  app.activeRequestId += 1;
  if (app.aiThinking) {
    app.aiThinking = false;
    if (resetWorker) {
      initWorker();
    }
  }
}

function handleWorkerMessage(event) {
  const msg = event.data;
  if (!msg || msg.requestId !== app.activeRequestId) return;

  if (msg.type === 'PROGRESS') {
    app.evalScoreWhite = msg.score;
    updateEvalBar(msg.score);
    const npsK = msg.nps >= 1000 ? `${Math.round(msg.nps / 1000)}k n/s` : `${msg.nps} n/s`;
    dom.aiTelemetry.textContent = `Calculando… Prof. ${msg.depth} · ${npsK}`;
    return;
  }

  if (msg.type === 'RESULT') {
    app.aiThinking = false;
    app.evalScoreWhite = msg.score;
    updateEvalBar(msg.score);

    if (msg.fromBook) {
      dom.aiTelemetry.textContent = `Libro clásico · ${msg.move ? msg.move.notation : ''}`;
    } else {
      dom.aiTelemetry.textContent = `Prof. ${msg.depth} · ${msg.timeMs} ms`;
    }

    if (msg.move && !app.gameStatus.over) {
      const legal = app.legalMoves.find(
        (m) =>
          m.from === msg.move.from &&
          m.to === msg.move.to &&
          m.path.length === msg.move.path.length &&
          m.path.every((sq, idx) => sq === msg.move.path[idx])
      );
      if (legal) {
        commitMove(legal, false);
        return;
      }
    }
    renderAll();
    return;
  }

  if (msg.type === 'ERROR') {
    app.aiThinking = false;
    dom.aiTelemetry.textContent = msg.message || 'Error en la búsqueda';
    renderAll();
  }
}

function triggerAiMoveIfNeeded() {
  if (app.gameStatus.over) return;
  if (app.state.turn === app.settings.playerSide) return;

  cancelPendingSearch(false);
  app.aiThinking = true;
  const reqId = app.activeRequestId;

  const activeLevel =
    app.mode === 'practice'
      ? (PRACTICE_PUZZLES.find((p) => p.id === app.practiceId)?.aiLevel || 'hard')
      : app.settings.level;

  dom.aiTelemetry.textContent = 'Pensando…';
  renderStatus();

  app.worker.postMessage({
    type: 'SEARCH',
    requestId: reqId,
    level: activeLevel,
    tournamentMode: app.settings.tournamentMode,
    state: {
      board: Array.from(app.state.board),
      turn: app.state.turn,
      positionCounts: app.state.positionCounts,
      moveHistory: app.state.moveHistory,
    },
  });
}

function updateEvalBar(scoreWhite) {
  const clamped = Math.max(-700, Math.min(700, scoreWhite));
  const whiteRatio = 0.5 + (clamped / 1400) * 0.92;
  const clampedRatio = Math.max(0.04, Math.min(0.96, whiteRatio));

  // Barra vertical (escritorio): blancas abajo si perspectiva es WHITE, arriba si BLACK
  const vHeight = Math.round(clampedRatio * 200);
  const vY = app.perspective === WHITE ? 200 - vHeight : 0;
  dom.evalWhiteRectV.setAttribute('y', String(vY));
  dom.evalWhiteRectV.setAttribute('height', String(vHeight));

  // Barra horizontal (móvil): blancas a la izquierda
  const hWidth = Math.round(clampedRatio * 200);
  dom.evalWhiteRectH.setAttribute('width', String(hWidth));

  if (Math.abs(scoreWhite) >= 18000) {
    dom.evalLabelTop.textContent = scoreWhite > 0 ? '+Gana' : '-Gana';
  } else {
    const pawns = (scoreWhite / 100).toFixed(1);
    dom.evalLabelTop.textContent = scoreWhite > 0 ? `+${pawns}` : pawns;
  }
}

function commitMove(move, isHuman) {
  if (isHuman) {
    app.undoStack.push(cloneState(app.state));
    app.hintSquares = [];
  }

  app.state = applyMove(app.state, move);
  app.selectedSq = 0;
  app.stepPrefix = [];
  refreshGameDerivedState();

  if (app.gameStatus.over && !app.outcomeRecorded && app.mode === 'match') {
    app.outcomeRecorded = true;
    const outcome =
      app.gameStatus.winner === 0
        ? 'draw'
        : app.gameStatus.winner === app.settings.playerSide
          ? 'win'
          : 'loss';
    app.stats = recordGameOutcome(app.settings.level, outcome);
    clearActiveGame();
  } else if (!app.gameStatus.over) {
    persistCurrentGame();
  }

  renderAll();
  triggerAiMoveIfNeeded();
}

function refreshGameDerivedState() {
  app.legalMoves = generateLegalMoves(app.state);
  app.gameStatus = getGameStatus(app.state, app.legalMoves);
}

function persistCurrentGame() {
  saveActiveGame({
    state: app.state,
    undoStack: app.undoStack,
    playerSide: app.settings.playerSide,
    level: app.settings.level,
    mode: app.mode,
    practiceId: app.practiceId,
  });
}

// Lógica de selección de casillas (incluye soporte paso a paso en capturas múltiples)
function getCandidateMovesForSelection() {
  if (app.selectedSq === 0) return [];
  return app.legalMoves.filter((m) => {
    if (m.from !== app.selectedSq) return false;
    for (let i = 0; i < app.stepPrefix.length; i++) {
      if (m.path[i] !== app.stepPrefix[i]) return false;
    }
    return true;
  });
}

function handleSquareClick(sq) {
  if (sq === 0 || app.aiThinking || app.gameStatus.over) return;
  if (app.state.turn !== app.settings.playerSide) return;

  const piece = app.state.board[sq];

  // Si ya hay pieza seleccionada, comprobar si el clic corresponde a un destino o paso intermedio
  if (app.selectedSq !== 0) {
    const candidates = getCandidateMovesForSelection();
    const nextStepIndex = app.stepPrefix.length;

    // 1) Coincidencia directa con el siguiente paso intermedio en captura múltiple
    const matchingStep = candidates.filter((m) => m.path[nextStepIndex] === sq);
    if (matchingStep.length > 0) {
      if (matchingStep.length === 1 && matchingStep[0].path.length - 1 === nextStepIndex) {
        commitMove(matchingStep[0], true);
        return;
      }
      // Si hay un único movimiento cuyo destino final es sq y no comparte paso intermedio ambiguo
      const finishedHere = matchingStep.filter((m) => m.path.length - 1 === nextStepIndex);
      if (finishedHere.length === 1 && matchingStep.length === 1) {
        commitMove(finishedHere[0], true);
        return;
      }
      app.stepPrefix.push(sq);
      renderBoard();
      return;
    }

    // 2) Coincidencia inequívoca con el destino final completo de una secuencia
    const matchingFinal = candidates.filter((m) => m.to === sq);
    if (matchingFinal.length === 1) {
      commitMove(matchingFinal[0], true);
      return;
    }
  }

  // Seleccionar una pieza propia con movimientos legales
  if (isOwnPiece(piece, app.state.turn)) {
    const pieceMoves = app.legalMoves.filter((m) => m.from === sq);
    if (pieceMoves.length > 0) {
      if (app.selectedSq === sq && app.stepPrefix.length <= 1) {
        app.selectedSq = 0;
        app.stepPrefix = [];
      } else {
        app.selectedSq = sq;
        app.stepPrefix = [sq];
      }
      renderBoard();
      return;
    }
  }

  // Clic fuera: limpiar selección
  if (app.selectedSq !== 0) {
    app.selectedSq = 0;
    app.stepPrefix = [];
    renderBoard();
  }
}

// Renderizado del tablero 8x8 con DOM seguro
function renderBoard() {
  const fragment = document.createDocumentFragment();
  const hasMandatoryCapture = app.legalMoves.length > 0 && app.legalMoves[0].isCapture;
  const mandatorySources = new Set();
  if (hasMandatoryCapture && !app.aiThinking && app.state.turn === app.settings.playerSide) {
    for (const m of app.legalMoves) mandatorySources.add(m.from);
  }

  const candidates = getCandidateMovesForSelection();
  const nextStepIdx = app.stepPrefix.length;
  const stepTargets = new Set();
  const finalTargets = new Set();
  const pendingCaptured = new Set();

  for (const m of candidates) {
    if (m.path[nextStepIdx] !== undefined) {
      stepTargets.add(m.path[nextStepIdx]);
    }
    finalTargets.add(m.to);
  }
  // Marcar piezas ya saltadas en la secuencia parcial actual (retirada diferida visual)
  if (candidates.length > 0 && app.stepPrefix.length > 1) {
    const sample = candidates[0];
    for (let i = 0; i < app.stepPrefix.length - 1 && i < sample.captures.length; i++) {
      pendingCaptured.add(sample.captures[i]);
    }
  }

  const lastMove = app.state.lastMove;
  const hintSet = new Set(app.hintSquares);

  dom.board.classList.toggle('board-hide-numbers', !app.settings.showNumbers);

  for (let visRow = 0; visRow < 8; visRow++) {
    for (let visCol = 0; visCol < 8; visCol++) {
      const sq = visualToSq(visRow, visCol, app.perspective);
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.setAttribute('role', 'gridcell');

      if (sq === 0) {
        cell.className = 'cell cell-light';
        cell.tabIndex = -1;
        cell.setAttribute('aria-hidden', 'true');
        fragment.appendChild(cell);
        continue;
      }

      const classes = ['cell', 'cell-dark', 'cell-playable'];
      if (lastMove && lastMove.from === sq) classes.push('cell-last-from');
      if (lastMove && lastMove.to === sq) classes.push('cell-last-to');
      if (app.selectedSq === sq) classes.push('cell-selected');
      if (mandatorySources.has(sq) && app.selectedSq === 0) classes.push('cell-mandatory');
      if (hintSet.has(sq)) classes.push('cell-hint');
      cell.className = classes.join(' ');
      cell.dataset.sq = String(sq);

      const piece = app.state.board[sq];
      const pieceDesc =
        piece === EMPTY
          ? 'vacía'
          : piece === W_PAWN
            ? 'peón blanco'
            : piece === W_KING
              ? 'dama blanca'
              : piece === B_PAWN
                ? 'peón negro'
                : 'dama negra';
      cell.setAttribute('aria-label', `Casilla ${sq}, ${pieceDesc}`);

      // Número oficial 1–32
      const numSpan = document.createElement('span');
      numSpan.className = 'sq-number';
      numSpan.textContent = String(sq);
      cell.appendChild(numSpan);

      // Ficha SVG
      if (piece !== EMPTY) {
        const pieceSvg = buildPieceSvg(piece);
        if (pendingCaptured.has(sq)) {
          pieceSvg.classList.add('piece-captured-pending');
        }
        cell.appendChild(pieceSvg);
      }

      // Indicador de destino legal o paso intermedio
      if (stepTargets.has(sq) || finalTargets.has(sq)) {
        const dot = document.createElement('span');
        const isCaptureMove = candidates.length > 0 && candidates[0].isCapture;
        const isIntermediateOnly = stepTargets.has(sq) && !finalTargets.has(sq);
        if (isIntermediateOnly) {
          dot.className = 'target-dot target-dot-step';
        } else if (isCaptureMove) {
          dot.className = 'target-dot target-dot-capture';
        } else {
          dot.className = 'target-dot';
        }
        cell.appendChild(dot);
      }

      fragment.appendChild(cell);
    }
  }

  dom.board.replaceChildren(fragment);
}

function getGameOverMessage(status) {
  if (status.winner === WHITE) {
    return status.reason === 'no_moves'
      ? '¡Victoria de las blancas! (negras sin movimientos)'
      : '¡Victoria de las blancas!';
  }
  if (status.winner === BLACK) {
    return status.reason === 'no_moves'
      ? '¡Victoria de las negras! (blancas sin movimientos)'
      : '¡Victoria de las negras!';
  }
  if (status.reason === 'draw_3v1_12') {
    return 'Tablas oficiales: límite de 12 jugadas en 3 damas contra 1';
  }
  if (status.reason === 'draw_repetition') {
    return 'Tablas oficiales por triple repetición';
  }
  if (status.reason === 'draw_40_moves') {
    return 'Tablas oficiales por 40 jugadas sin avance ni captura';
  }
  return 'Tablas';
}

function renderStatus() {
  const counts = countPieces(app.state.board);
  dom.countWhite.textContent = String(counts.whiteTotal);
  dom.countBlack.textContent = String(counts.blackTotal);

  if (app.gameStatus.over) {
    dom.turnBadge.textContent = 'Fin';
    dom.turnBadge.className = 'turn-badge turn-over';
    dom.statusText.textContent = getGameOverMessage(app.gameStatus);
    dom.captureAlert.classList.add('hidden');
  } else {
    const isWhiteTurn = app.state.turn === WHITE;
    dom.turnBadge.textContent = isWhiteTurn ? 'Blancas' : 'Negras';
    dom.turnBadge.className = isWhiteTurn ? 'turn-badge turn-white' : 'turn-badge turn-black';

    if (app.aiThinking) {
      dom.statusText.textContent = `IA (${AI_LEVELS[app.settings.level].label}) calculando…`;
    } else if (app.state.turn === app.settings.playerSide) {
      dom.statusText.textContent = isWhiteTurn ? 'Tu turno (Blancas)' : 'Tu turno (Negras)';
    } else {
      dom.statusText.textContent = isWhiteTurn ? 'Turno de las blancas' : 'Turno de las negras';
    }

    const mustCapture =
      app.legalMoves.length > 0 &&
      app.legalMoves[0].isCapture &&
      app.state.turn === app.settings.playerSide &&
      !app.aiThinking;
    dom.captureAlert.classList.toggle('hidden', !mustCapture);
  }

  // Contadores reglamentarios de tablas
  if (app.state.threeVsOneStrongSide !== 0) {
    dom.drawClock.textContent = `Final 3D vs 1D: ${app.state.threeVsOneMoves}/12`;
    dom.drawClock.classList.remove('hidden');
  } else if (app.state.halfMoveClock >= 20) {
    const fullMoves = Math.floor(app.state.halfMoveClock / 2);
    dom.drawClock.textContent = `Sin captura/peón: ${fullMoves}/40`;
    dom.drawClock.classList.remove('hidden');
  } else {
    dom.drawClock.classList.add('hidden');
  }

  // Banner de práctica
  if (app.mode === 'practice') {
    const puzzle = PRACTICE_PUZZLES.find((p) => p.id === app.practiceId);
    if (puzzle) {
      dom.practiceTitle.textContent = puzzle.title;
      dom.practiceDesc.textContent = puzzle.description;
      dom.practiceBanner.classList.remove('hidden');
    }
  } else {
    dom.practiceBanner.classList.add('hidden');
  }
}

function renderHistory() {
  const history = app.state.moveHistory;
  dom.moveCountBadge.textContent = `${history.length} ${history.length === 1 ? 'jugada' : 'jugadas'}`;

  const frag = document.createDocumentFragment();
  if (history.length === 0) {
    const p = document.createElement('p');
    p.className = 'history-empty';
    p.textContent = 'Aún no hay jugadas. Salen las blancas (1–12).';
    frag.appendChild(p);
  } else {
    for (let i = 0; i < history.length; i += 2) {
      const row = document.createElement('div');
      row.className = 'history-row';

      const num = document.createElement('span');
      num.className = 'history-num';
      num.textContent = `${Math.floor(i / 2) + 1}.`;

      const wMove = document.createElement('span');
      wMove.className = 'history-move';
      wMove.textContent = history[i].notation;

      const bMove = document.createElement('span');
      bMove.className = 'history-move';
      bMove.textContent = history[i + 1] ? history[i + 1].notation : '';

      row.append(num, wMove, bMove);
      frag.appendChild(row);
    }
  }
  dom.historyList.replaceChildren(frag);
  dom.historyList.scrollTop = dom.historyList.scrollHeight;
}

function renderControlsAndStats() {
  dom.selectLevel.value = app.settings.level;
  dom.tournamentRow.classList.toggle('hidden', app.settings.level !== 'expert');
  dom.chkTournament.checked = app.settings.tournamentMode;

  dom.btnSideWhite.classList.toggle('active', app.settings.playerSide === WHITE);
  dom.btnSideBlack.classList.toggle('active', app.settings.playerSide === BLACK);

  dom.chkNumbers.checked = app.settings.showNumbers;
  dom.chkEval.checked = app.settings.showEvalBar;
  dom.evalBarWrap.classList.toggle('hidden', !app.settings.showEvalBar);

  dom.btnUndo.disabled = app.undoStack.length === 0;

  const lvlStats = app.stats[app.settings.level];
  dom.statsLevelLabel.textContent = AI_LEVELS[app.settings.level].label;
  dom.statWins.textContent = String(lvlStats.wins);
  dom.statDraws.textContent = String(lvlStats.draws);
  dom.statLosses.textContent = String(lvlStats.losses);
  dom.statStreak.textContent = String(lvlStats.streak);
}

function renderStatsDialogTable() {
  const table = document.createElement('table');
  table.className = 'stats-table';

  const thead = document.createElement('thead');
  const headRow = document.createElement('tr');
  for (const label of ['Nivel', 'Victorias', 'Tablas', 'Derrotas', 'Racha', 'Mejor']) {
    const th = document.createElement('th');
    th.textContent = label;
    headRow.appendChild(th);
  }
  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  for (const key of ['beginner', 'intermediate', 'hard', 'expert']) {
    const tr = document.createElement('tr');
    const s = app.stats[key];
    const cells = [AI_LEVELS[key].label, s.wins, s.draws, s.losses, s.streak, s.bestStreak];
    for (const val of cells) {
      const td = document.createElement('td');
      td.textContent = String(val);
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  dom.statsTableContainer.replaceChildren(table);
}

function renderPracticeDialogList() {
  const frag = document.createDocumentFragment();
  for (const puzzle of PRACTICE_PUZZLES) {
    const item = document.createElement('div');
    item.className = 'practice-item';

    const textWrap = document.createElement('div');
    textWrap.className = 'practice-item-text';
    const title = document.createElement('strong');
    title.textContent = puzzle.title;
    const desc = document.createElement('span');
    desc.textContent = puzzle.description;
    textWrap.append(title, desc);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-primary btn-small';
    btn.textContent = 'Cargar';
    btn.dataset.puzzleId = puzzle.id;

    item.append(textWrap, btn);
    frag.appendChild(item);
  }
  dom.practiceList.replaceChildren(frag);
}

function renderAll() {
  renderControlsAndStats();
  renderStatus();
  renderBoard();
  renderHistory();
  updateEvalBar(app.evalScoreWhite);
}

// Acciones de partida
function startNewMatch(playerSide = app.settings.playerSide) {
  cancelPendingSearch(true);
  app.settings.playerSide = playerSide;
  saveSettings(app.settings);

  app.mode = 'match';
  app.practiceId = null;
  app.hintSquares = [];
  app.perspective = playerSide;
  app.state = createInitialState();
  app.undoStack = [];
  app.selectedSq = 0;
  app.stepPrefix = [];
  app.outcomeRecorded = false;
  app.evalScoreWhite = 0;
  dom.aiTelemetry.textContent = '';

  app.worker.postMessage({ type: 'RESET' });
  refreshGameDerivedState();
  persistCurrentGame();
  renderAll();
  triggerAiMoveIfNeeded();
}

function startPracticePuzzle(puzzleId) {
  const puzzle = PRACTICE_PUZZLES.find((p) => p.id === puzzleId);
  if (!puzzle) return;

  cancelPendingSearch(true);
  app.mode = 'practice';
  app.practiceId = puzzle.id;
  app.hintSquares = [];
  app.settings.playerSide = puzzle.playerSide;
  app.perspective = puzzle.playerSide;
  app.state = createCustomState(puzzle.setup);
  app.undoStack = [];
  app.selectedSq = 0;
  app.stepPrefix = [];
  app.outcomeRecorded = false;
  app.evalScoreWhite = 0;
  dom.aiTelemetry.textContent = '';

  app.worker.postMessage({ type: 'RESET' });
  refreshGameDerivedState();
  persistCurrentGame();
  renderAll();
  dom.practiceDialog.close();
}

function undoLastHumanMove() {
  if (app.undoStack.length === 0) return;
  cancelPendingSearch(true);
  app.state = app.undoStack.pop();
  app.selectedSq = 0;
  app.stepPrefix = [];
  app.hintSquares = [];
  app.outcomeRecorded = false;
  dom.aiTelemetry.textContent = 'Jugada deshecha';
  refreshGameDerivedState();
  persistCurrentGame();
  renderAll();
}

// Registro de eventos
function bindEvents() {
  dom.board.addEventListener('click', (e) => {
    const cell = e.target.closest('.cell-playable');
    if (!cell || !cell.dataset.sq) return;
    handleSquareClick(Number(cell.dataset.sq));
  });

  dom.selectLevel.addEventListener('change', () => {
    app.settings.level = dom.selectLevel.value;
    saveSettings(app.settings);
    renderControlsAndStats();
  });

  dom.chkTournament.addEventListener('change', () => {
    app.settings.tournamentMode = dom.chkTournament.checked;
    saveSettings(app.settings);
  });

  dom.btnSideWhite.addEventListener('click', () => {
    if (app.settings.playerSide !== WHITE || app.mode === 'practice') {
      startNewMatch(WHITE);
    }
  });

  dom.btnSideBlack.addEventListener('click', () => {
    if (app.settings.playerSide !== BLACK || app.mode === 'practice') {
      startNewMatch(BLACK);
    }
  });

  dom.chkNumbers.addEventListener('change', () => {
    app.settings.showNumbers = dom.chkNumbers.checked;
    saveSettings(app.settings);
    renderBoard();
  });

  dom.chkEval.addEventListener('change', () => {
    app.settings.showEvalBar = dom.chkEval.checked;
    saveSettings(app.settings);
    renderControlsAndStats();
  });

  dom.btnUndo.addEventListener('click', undoLastHumanMove);

  dom.btnFlip.addEventListener('click', () => {
    app.perspective = app.perspective === WHITE ? BLACK : WHITE;
    renderBoard();
    updateEvalBar(app.evalScoreWhite);
  });

  dom.btnNewGame.addEventListener('click', () => startNewMatch(app.settings.playerSide));

  // Modales
  dom.btnGuide.addEventListener('click', () => dom.guideDialog.showModal());
  dom.btnPractice.addEventListener('click', () => {
    renderPracticeDialogList();
    dom.practiceDialog.showModal();
  });
  dom.btnStats.addEventListener('click', () => {
    renderStatsDialogTable();
    dom.statsDialog.showModal();
  });

  document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.closeDialog);
      if (target && typeof target.close === 'function') target.close();
    });
  });

  // Pestañas de la guía
  document.querySelectorAll('.tab-btn').forEach((tab) => {
    tab.addEventListener('click', () => {
      const selected = tab.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach((t) => {
        const isActive = t.dataset.tab === selected;
        t.classList.toggle('active', isActive);
        t.setAttribute('aria-selected', String(isActive));
      });
      document.querySelectorAll('.tab-panel').forEach((panel) => {
        panel.classList.toggle('hidden', panel.id !== `tab-${selected}`);
      });
    });
  });

  // Práctica
  dom.practiceList.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-puzzle-id]');
    if (!btn) return;
    startPracticePuzzle(btn.dataset.puzzleId);
  });

  dom.btnPracticeHint.addEventListener('click', () => {
    const puzzle = PRACTICE_PUZZLES.find((p) => p.id === app.practiceId);
    if (!puzzle) return;
    app.hintSquares = puzzle.hintSquares.slice();
    dom.aiTelemetry.textContent = `Pista: ${puzzle.hint}`;
    renderBoard();
  });

  dom.btnPracticeReset.addEventListener('click', () => {
    if (app.practiceId) startPracticePuzzle(app.practiceId);
  });

  dom.btnPracticeExit.addEventListener('click', () => startNewMatch(WHITE));

  dom.btnResetStats.addEventListener('click', () => {
    app.stats = resetStats();
    renderStatsDialogTable();
    renderControlsAndStats();
  });
}

// Registro del Service Worker offline
function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        // Silencioso si se sirve en contexto no seguro o sin SW
      });
    });
  }
}

function bootstrap() {
  initWorker();
  bindEvents();

  // Restaurar partida guardada en localStorage si existe y es válida
  const saved = loadActiveGame();
  if (saved) {
    app.state = saved.state;
    app.undoStack = saved.undoStack;
    app.settings.playerSide = saved.playerSide;
    app.settings.level = saved.level;
    app.perspective = saved.playerSide;
    app.mode = saved.mode;
    app.practiceId = saved.practiceId;
  } else {
    app.perspective = app.settings.playerSide;
  }

  refreshGameDerivedState();
  renderAll();
  triggerAiMoveIfNeeded();
  registerServiceWorker();
}

bootstrap();
