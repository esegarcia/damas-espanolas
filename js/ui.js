// Interfaz clásica PC 2000s construida 100 % con createElement, createElementNS y textContent
// Damas Españolas PWA — Reglamento clásico de las Damas Españolas

import {
  EMPTY,
  W_PAWN,
  W_KING,
  B_PAWN,
  B_KING,
  WHITE,
  BLACK,
  isOwnPiece,
  visualToSq,
  countPieces,
  getPositionKey,
  getThreeVsOneStrongSide,
  createInitialBoard,
  createInitialState,
  createCustomState,
  cloneState,
  generateLegalMoves,
  applyMove,
  getGameStatus,
  isSameMove,
} from './rules.js';
import { AI_LEVELS, WIN_THRESHOLD } from './engine.js';
import {
  getAiLevelElo,
  computeSideAccuracies,
  computePerformanceElo,
  parsePdnGame,
} from './analysis.js';
import {
  MAX_HISTORY_GAMES,
  loadSettings,
  saveSettings,
  loadStats,
  recordGameOutcome,
  resetStats,
  saveActiveGame,
  loadActiveGame,
  clearActiveGame,
  loadGameHistory,
  addGameHistoryEntry,
  updateGameHistoryMetrics,
  deleteGameHistoryEntry,
  clearGameHistory,
} from './storage.js';
import {
  buildPieceElement,
  renderOverlayArrow,
  hydrateButtonIcons,
  createIconSvg,
} from './icons.js';
import {
  buildPdnString,
  buildPdnFilename,
  downloadPdnFile,
} from './pdn.js';
import {
  unlockAudio,
  setSoundEnabled,
  playMove,
  playCapture,
  playKing,
  playWin,
  playLoss,
  playDraw,
} from './sound.js';

// Diagramas tácticos clásicos y final reglamentario 3D vs 1D
export const PRACTICE_PUZZLES = Object.freeze([
  {
    id: 'diagram-45',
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
    id: 'diagram-47',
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
    id: 'diagram-50',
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
    id: 'diagram-51',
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
    title: 'Final clásico: 3 Damas contra 1 Dama',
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

function resolvePracticeId(rawId) {
  if (typeof rawId !== 'string' || !rawId) return null;
  if (PRACTICE_PUZZLES.some((p) => p.id === rawId)) return rawId;
  const numMatch = rawId.match(/-(\d+)$/);
  if (numMatch) {
    const migrated = `diagram-${numMatch[1]}`;
    if (PRACTICE_PUZZLES.some((p) => p.id === migrated)) return migrated;
  }
  return rawId;
}

const FACTOR_SHORT_LABELS = Object.freeze({
  material: 'Material',
  promotion: 'Coronación',
  mainDiagonal: 'Calle 1-32',
  center: 'Centro',
  mobility: 'Movilidad',
});

const MOBILE_MEDIA_QUERY = '(max-width: 860px), (orientation: portrait) and (max-width: 1024px)';
const COMPACT_SELECT_MEDIA_QUERY = '(max-width: 680px)';

const LEVEL_OPTION_LABELS = Object.freeze({
  beginner: { desktop: 'IA: Principiante (~800)', mobile: 'Princ. ~800' },
  intermediate: { desktop: 'IA: Intermedio (~1250)', mobile: 'Interm. ~1250' },
  hard: { desktop: 'IA: Difícil (~1650)', mobile: 'Difícil ~1650' },
  expert: { desktop: 'IA: Experto (~2000)', mobile: 'Experto ~2000' },
});

const THEMES = Object.freeze([
  { id: 'classic', shortLabel: 'Madera', fullLabel: 'Madera Clásica' },
  { id: 'slate', shortLabel: 'Pizarra', fullLabel: 'Pizarra y Blanco' },
  { id: 'blue', shortLabel: 'Azul', fullLabel: 'Azul Alto Contraste' },
  { id: 'red', shortLabel: 'Rojo', fullLabel: 'Rojo Alto Contraste' },
  { id: 'green', shortLabel: 'Verde', fullLabel: 'Verde Alto Contraste' },
  { id: 'night', shortLabel: 'Noche', fullLabel: 'Noche Alto Contraste' },
  { id: 'torneo', shortLabel: 'Torneo', fullLabel: 'Torneo' },
]);

const UI_MODE_THEME_COLORS = Object.freeze({
  light: '#dfdcd7',
  dark: '#1a1a1a',
});

const AI_MIN_THINK_MS = 450;
const MOVE_ANIM_DURATION_MS = 280;
const MOVE_ANIM_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';

// Referencias DOM
const dom = {
  workspaceMain: document.getElementById('workspace-main'),
  board: document.getElementById('board'),
  boardOverlay: document.getElementById('board-overlay'),
  // Bloque marcador e historial de jugadas en curso
  matchHud: document.getElementById('match-hud'),
  scoreRowOpponent: document.getElementById('score-row-opponent'),
  scoreRowPlayer: document.getElementById('score-row-player'),
  oppSideDot: document.getElementById('opp-side-dot'),
  oppName: document.getElementById('opp-name'),
  oppPieces: document.getElementById('opp-pieces'),
  oppCaptured: document.getElementById('opp-captured'),
  oppAdv: document.getElementById('opp-adv'),
  playerSideDot: document.getElementById('player-side-dot'),
  playerName: document.getElementById('player-name'),
  playerPieces: document.getElementById('player-pieces'),
  playerCaptured: document.getElementById('player-captured'),
  playerAdv: document.getElementById('player-adv'),
  liveMovesMeta: document.getElementById('live-moves-meta'),
  liveMovesList: document.getElementById('live-moves-list'),
  turnBadge: document.getElementById('turn-badge'),
  statusText: document.getElementById('status-text'),
  aiTelemetry: document.getElementById('ai-telemetry'),
  drawClock: document.getElementById('draw-clock'),
  captureAlert: document.getElementById('capture-alert'),
  countWhite: document.getElementById('count-white'),
  countBlack: document.getElementById('count-black'),
  evalLabel: document.getElementById('eval-label'),
  evalWhiteRect: document.getElementById('eval-white-rect'),
  evalSplitLine: document.getElementById('eval-split-line'),
  metaThemeColor: document.getElementById('meta-theme-color'),
  themePicker: document.getElementById('theme-picker'),
  btnTheme: document.getElementById('btn-theme'),
  themeLabel: document.getElementById('theme-label'),
  themeMenu: document.getElementById('theme-menu'),
  selectLevel: document.getElementById('select-level'),
  tournamentWrap: document.getElementById('tournament-wrap'),
  chkTournament: document.getElementById('chk-tournament'),
  btnSideWhite: document.getElementById('btn-side-white'),
  btnSideBlack: document.getElementById('btn-side-black'),
  btnUndo: document.getElementById('btn-undo'),
  btnFlip: document.getElementById('btn-flip'),
  btnNewGame: document.getElementById('btn-new-game'),
  btnDownloadPdn: document.getElementById('btn-download-pdn'),
  btnSound: document.getElementById('btn-sound'),
  soundIcon: document.getElementById('sound-icon'),
  btnUiMode: document.getElementById('btn-ui-mode'),
  uiModeIcon: document.getElementById('ui-mode-icon'),
  uiModeLabel: document.getElementById('ui-mode-label'),
  btnAnalyze: document.getElementById('btn-analyze'),
  practiceBanner: document.getElementById('practice-banner'),
  practiceTitle: document.getElementById('practice-title'),
  practiceDesc: document.getElementById('practice-desc'),
  btnPractice: document.getElementById('btn-practice'),
  btnPracticeHint: document.getElementById('btn-practice-hint'),
  btnPracticeReset: document.getElementById('btn-practice-reset'),
  btnPracticeExit: document.getElementById('btn-practice-exit'),
  btnRules: document.getElementById('btn-rules'),
  btnStats: document.getElementById('btn-stats'),
  rulesDialog: document.getElementById('rules-dialog'),
  practiceDialog: document.getElementById('practice-dialog'),
  practiceList: document.getElementById('practice-list'),
  statsDialog: document.getElementById('stats-dialog'),
  statsTableContainer: document.getElementById('stats-table-container'),
  btnResetStats: document.getElementById('btn-reset-stats'),
  historyTabCount: document.getElementById('history-tab-count'),
  historyList: document.getElementById('history-list'),
  historyCountMeta: document.getElementById('history-count-meta'),
  btnClearHistory: document.getElementById('btn-clear-history'),
  // Panel de análisis post-partida (3 niveles)
  analysisPanel: document.getElementById('analysis-panel'),
  analysisTitle: document.getElementById('analysis-title'),
  analysisHeaderControls: document.getElementById('analysis-header-controls'),
  btnAnalysisClose: document.getElementById('btn-analysis-close'),
  analysisProgressBox: document.getElementById('analysis-progress-box'),
  analysisProgressText: document.getElementById('analysis-progress-text'),
  analysisProgressBar: document.getElementById('analysis-progress-bar'),
  btnAnalysisCancel: document.getElementById('btn-analysis-cancel'),
  analysisBody: document.getElementById('analysis-body'),
  analysisMetrics: document.getElementById('analysis-metrics'),
  analysisSummary: document.getElementById('analysis-summary'),
  btnNavFirst: document.getElementById('btn-nav-first'),
  btnNavPrev: document.getElementById('btn-nav-prev'),
  btnNavNext: document.getElementById('btn-nav-next'),
  btnNavLast: document.getElementById('btn-nav-last'),
  analysisCurrentMove: document.getElementById('analysis-current-move'),
  btnAnalysisListToggle: document.getElementById('btn-analysis-list-toggle'),
  analysisListToggleLabel: document.getElementById('analysis-list-toggle-label'),
  analysisListToggleIcon: document.getElementById('analysis-list-toggle-icon'),
  analysisMoveList: document.getElementById('analysis-move-list'),
  detailBadge: document.getElementById('detail-badge'),
  detailBestHint: document.getElementById('detail-best-hint'),
  detailPvWrap: document.getElementById('detail-pv-wrap'),
  detailPvSteps: document.getElementById('detail-pv-steps'),
  btnPvReset: document.getElementById('btn-pv-reset'),
  detailExplanation: document.getElementById('detail-explanation'),
  detailFactors: document.getElementById('detail-factors'),
};

// Estado de la aplicación
const app = {
  settings: loadSettings(),
  stats: loadStats(),
  history: loadGameHistory(),
  clearHistoryArmed: false,
  clearHistoryTimer: 0,
  matchMeta: {
    level: null,
    aiElo: null,
    playerSide: null,
    historyId: null,
    isReview: false,
    reviewPdn: null,
    playedAt: null,
  },
  initialBoard: createInitialBoard(),
  initialTurn: WHITE,
  state: createInitialState(),
  undoStack: [],
  perspective: WHITE,
  mode: 'match', // 'match' | 'practice'
  practiceId: null,
  hintSquares: [],
  selectedSq: 0,
  stepPrefix: [],
  legalMoves: [],
  gameStatus: { over: false, winner: 0, reason: null },
  outcomeRecorded: false,
  aiThinking: false,
  aiTurnStartedAt: 0,
  aiDelayTimer: 0,
  isAnimating: false,
  animationToken: 0,
  activeAnimation: null,
  animatingCell: null,
  animatingPiece: null,
  evalScoreWhite: 0,
  worker: null,
  activeRequestId: 0,
  lastRenderedMoveCount: -1,
  analysis: {
    open: false,
    running: false,
    listOpen: false,
    report: null,
    states: [],
    cursor: 0,
    pvPreviewStep: 0,
    pvPreviewStates: [],
  },
};

function resetMatchMeta() {
  app.matchMeta = {
    level: null,
    aiElo: null,
    playerSide: null,
    historyId: null,
    isReview: false,
    reviewPdn: null,
    playedAt: null,
  };
}

function getActiveMatchContext() {
  if (app.matchMeta.isReview || app.matchMeta.level) {
    const level = app.matchMeta.level || app.settings.level;
    return {
      level,
      aiElo: app.matchMeta.aiElo ?? getAiLevelElo(level),
      playerSide: app.matchMeta.playerSide ?? app.settings.playerSide,
    };
  }
  if (app.mode === 'practice') {
    const puz = PRACTICE_PUZZLES.find((p) => p.id === app.practiceId);
    const level = puz?.aiLevel || 'hard';
    return {
      level,
      aiElo: getAiLevelElo(level),
      playerSide: puz?.playerSide ?? app.settings.playerSide,
    };
  }
  return {
    level: app.settings.level,
    aiElo: getAiLevelElo(app.settings.level),
    playerSide: app.settings.playerSide,
  };
}

function collectAmbiguousPaths(initialBoard, initialTurn, moves) {
  let current = buildInitialStateFromParts(initialBoard, initialTurn);
  const disambig = {};
  let found = false;

  for (let i = 0; i < moves.length; i++) {
    const legal = generateLegalMoves(current);
    const played = moves[i];
    const matched = legal.find((m) => isSameMove(m, played));
    if (!matched) break;
    const sameNotation = legal.filter((m) => m.notation === matched.notation);
    if (sameNotation.length > 1) {
      disambig[i] = matched.path.slice();
      found = true;
    }
    current = applyMove(current, matched);
  }
  return found ? disambig : null;
}

function syncLevelSelectLabels() {
  if (!dom.selectLevel) return;
  const useCompact = window.matchMedia(COMPACT_SELECT_MEDIA_QUERY).matches;
  for (const opt of dom.selectLevel.options) {
    const spec = LEVEL_OPTION_LABELS[opt.value];
    if (spec) {
      opt.textContent = useCompact ? spec.mobile : spec.desktop;
    }
  }
  const activeLvl = app.settings.level;
  const fullLabel = LEVEL_OPTION_LABELS[activeLvl]?.desktop || 'IA: Intermedio (~1250)';
  dom.selectLevel.title = `${fullLabel} — Elo interno orientativo`;
}

// --- Utilidades de reconstrucción histórica ---
function buildInitialStateFromParts(board, turn) {
  const b = new Uint8Array(board);
  const key = getPositionKey(b, turn);
  const strongSide = getThreeVsOneStrongSide(b);
  return {
    board: b,
    turn,
    halfMoveClock: 0,
    threeVsOneStrongSide: strongSide,
    threeVsOneMoves: 0,
    positionCounts: { [key]: 1 },
    moveHistory: [],
    lastMove: null,
  };
}

function rebuildGameStates(initialBoard, initialTurn, moves) {
  const states = [buildInitialStateFromParts(initialBoard, initialTurn)];
  for (let i = 0; i < moves.length; i++) {
    const prev = states[states.length - 1];
    const legal = generateLegalMoves(prev);
    const matched = legal.find((m) => isSameMove(m, moves[i]));
    if (!matched) break;
    states.push(applyMove(prev, matched));
  }
  return states;
}

function buildPvStates(baseState, pvMoves) {
  const result = [baseState];
  if (!baseState || !Array.isArray(pvMoves)) return result;
  let current = baseState;
  for (let i = 0; i < pvMoves.length; i++) {
    const legal = generateLegalMoves(current);
    const matched = legal.find((m) => isSameMove(m, pvMoves[i]));
    if (!matched) break;
    current = applyMove(current, matched);
    result.push(current);
  }
  return result;
}

// --- Gestión del Web Worker ---
function initWorker() {
  if (app.worker) {
    app.worker.terminate();
  }
  app.worker = new Worker('./js/ai-worker.js', { type: 'module' });
  app.worker.addEventListener('message', handleWorkerMessage);
  app.worker.addEventListener('error', () => {
    app.aiThinking = false;
    app.analysis.running = false;
    dom.aiTelemetry.textContent = 'Error del motor';
    renderAll();
  });
}

function cancelPendingWorker(resetWorker = false) {
  app.activeRequestId += 1;
  if (app.aiDelayTimer) {
    window.clearTimeout(app.aiDelayTimer);
    app.aiDelayTimer = 0;
  }
  const wasBusy = app.aiThinking || app.analysis.running;
  app.aiThinking = false;
  app.analysis.running = false;
  if (wasBusy && resetWorker) {
    initWorker();
  }
}

function cleanupAnimationDom() {
  if (app.activeAnimation) {
    try {
      app.activeAnimation.cancel();
    } catch {
      // Ignorar si ya estaba cancelada
    }
    app.activeAnimation = null;
  }
  if (app.animatingPiece) {
    if (typeof app.animatingPiece.getAnimations === 'function') {
      for (const anim of app.animatingPiece.getAnimations()) {
        try {
          anim.cancel();
        } catch {
          // Ignorar
        }
      }
    }
    app.animatingPiece.classList.remove('piece-animating');
    app.animatingPiece = null;
  }
  if (app.animatingCell) {
    app.animatingCell.classList.remove('cell-animating');
    app.animatingCell = null;
  }
}

function cancelActiveAnimation() {
  app.animationToken += 1;
  cleanupAnimationDom();
  app.isAnimating = false;
}

function prefersReducedMotion() {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

async function animateMoveSequence(move) {
  if (!move || !Array.isArray(move.path) || move.path.length < 2) return true;
  if (!boardDom.initialized || prefersReducedMotion()) return true;

  const fromSlot = boardDom.bySq[move.from];
  const pieceEl = fromSlot?.pieceEl;
  if (!fromSlot || !pieceEl || typeof pieceEl.animate !== 'function') return true;

  const originRect = fromSlot.cell.getBoundingClientRect();
  if (originRect.width <= 0 || originRect.height <= 0) return true;

  const offsets = [];
  for (let i = 0; i < move.path.length; i++) {
    const slot = boardDom.bySq[move.path[i]];
    if (!slot) return true;
    const rect = slot.cell.getBoundingClientRect();
    offsets.push({
      x: rect.left - originRect.left,
      y: rect.top - originRect.top,
    });
  }

  const token = ++app.animationToken;
  app.isAnimating = true;
  app.animatingCell = fromSlot.cell;
  app.animatingPiece = pieceEl;

  updateBoardSelection();
  fromSlot.cell.classList.add('cell-animating');
  pieceEl.classList.add('piece-animating');

  for (let i = 0; i < offsets.length - 1; i++) {
    if (token !== app.animationToken) return false;
    const start = offsets[i];
    const end = offsets[i + 1];

    const anim = pieceEl.animate(
      [
        { transform: `translate3d(${start.x}px, ${start.y}px, 0)` },
        { transform: `translate3d(${end.x}px, ${end.y}px, 0)` },
      ],
      {
        duration: MOVE_ANIM_DURATION_MS,
        easing: MOVE_ANIM_EASING,
        fill: 'forwards',
      }
    );
    app.activeAnimation = anim;

    try {
      await anim.finished;
    } catch {
      return false;
    }

    if (token !== app.animationToken) return false;

    if (move.isCapture && Array.isArray(move.captures) && move.captures[i]) {
      const capSq = move.captures[i];
      const capSlot = boardDom.bySq[capSq];
      if (capSlot?.pieceEl) {
        capSlot.pieceEl.classList.add('piece-captured-pending');
        boardDom.pendingCapturedSqs.add(capSq);
      }
    }
  }

  if (token !== app.animationToken) return false;
  cleanupAnimationDom();
  app.isAnimating = false;
  return true;
}

function resetAnalysisState() {
  app.analysis.open = false;
  app.analysis.running = false;
  app.analysis.listOpen = false;
  app.analysis.report = null;
  app.analysis.states = [];
  app.analysis.cursor = 0;
  app.analysis.pvPreviewStep = 0;
  app.analysis.pvPreviewStates = [];
}

function handleWorkerMessage(event) {
  const msg = event.data;
  if (!msg || msg.requestId !== app.activeRequestId) return;

  if (msg.type === 'PROGRESS') {
    app.evalScoreWhite = msg.score;
    updateEvalBar(msg.score);
    const npsK = msg.nps >= 1000 ? `${Math.round(msg.nps / 1000)}k n/s` : `${msg.nps} n/s`;
    dom.aiTelemetry.textContent = `Prof. ${msg.depth} · ${npsK}`;
    return;
  }

  if (msg.type === 'RESULT') {
    const reqId = msg.requestId;
    const elapsed = performance.now() - app.aiTurnStartedAt;
    const remaining = Math.max(0, AI_MIN_THINK_MS - elapsed);

    const applyAiResult = () => {
      if (reqId !== app.activeRequestId) return;
      app.aiDelayTimer = 0;
      app.aiThinking = false;
      app.evalScoreWhite = msg.score;
      updateEvalBar(msg.score);

      if (msg.fromBook) {
        dom.aiTelemetry.textContent = `Libro · ${msg.move ? msg.move.notation : ''}`;
      } else {
        dom.aiTelemetry.textContent = `Prof. ${msg.depth} · ${msg.timeMs} ms`;
      }

      if (msg.move && !app.gameStatus.over) {
        const legal = app.legalMoves.find((m) => isSameMove(m, msg.move));
        if (legal) {
          commitMove(legal, false);
          return;
        }
      }
      renderAll();
    };

    if (remaining > 0) {
      if (app.aiDelayTimer) {
        window.clearTimeout(app.aiDelayTimer);
      }
      app.aiDelayTimer = window.setTimeout(applyAiResult, Math.ceil(remaining));
      return;
    }

    applyAiResult();
    return;
  }

  if (msg.type === 'ANALYSIS_PROGRESS') {
    dom.analysisProgressBar.max = Math.max(1, msg.total);
    dom.analysisProgressBar.value = msg.current;
    dom.analysisProgressText.textContent = `Analizando posición ${msg.current} de ${msg.total}…`;
    return;
  }

  if (msg.type === 'ANALYSIS_RESULT') {
    app.analysis.running = false;
    app.analysis.listOpen = false;
    const report = msg.report;
    if (!report.accuracy) {
      report.accuracy = computeSideAccuracies(report.plies);
    }
    const ctx = getActiveMatchContext();
    const finalStatus = app.gameStatus.over
      ? app.gameStatus
      : (report.finalStatus || app.gameStatus);
    report.performance = computePerformanceElo({
      aiLevel: ctx.level,
      aiBaseElo: ctx.aiElo,
      playerSide: ctx.playerSide,
      winner: finalStatus.winner,
      over: finalStatus.over,
      accuracyWhite: report.accuracy.white,
      accuracyBlack: report.accuracy.black,
    });

    if (app.matchMeta.historyId) {
      app.history = updateGameHistoryMetrics(app.matchMeta.historyId, {
        accuracyWhite: report.accuracy.white,
        accuracyBlack: report.accuracy.black,
        playerElo: report.performance.playerElo,
        aiPerfElo: report.performance.aiElo,
      });
      if (dom.statsDialog && dom.statsDialog.open) {
        renderHistoryList();
      }
    }

    app.analysis.report = report;
    app.analysis.states = rebuildGameStates(
      app.initialBoard,
      app.initialTurn,
      app.state.moveHistory
    );
    app.analysis.cursor = Math.max(0, app.analysis.states.length - 1);
    app.analysis.pvPreviewStep = 0;
    app.analysis.pvPreviewStates = [];
    renderAll();
    return;
  }

  if (msg.type === 'ERROR') {
    app.aiThinking = false;
    if (app.analysis.running) {
      app.analysis.running = false;
      app.analysis.open = false;
    }
    dom.aiTelemetry.textContent = msg.message || 'Error en el motor';
    renderAll();
  }
}

function triggerAiMoveIfNeeded() {
  if (app.gameStatus.over || app.isAnimating) return;
  if (app.state.turn === app.settings.playerSide) return;

  cancelPendingWorker(false);
  app.aiThinking = true;
  app.aiTurnStartedAt = performance.now();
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

// --- Gestión de temas visuales (7 temas de tablero) y modo Claro / Oscuro independiente ---
function applyUiMode(mode, persist = false) {
  const resolved = mode === 'dark' ? 'dark' : 'light';
  const isDark = resolved === 'dark';
  app.settings.uiMode = resolved;
  document.documentElement.dataset.uiMode = resolved;

  if (dom.metaThemeColor) {
    dom.metaThemeColor.setAttribute('content', UI_MODE_THEME_COLORS[resolved]);
  }
  if (dom.btnUiMode) {
    dom.btnUiMode.setAttribute('aria-pressed', String(isDark));
    dom.btnUiMode.setAttribute(
      'aria-label',
      isDark
        ? 'Modo oscuro activo. Cambiar a modo claro'
        : 'Modo claro activo. Cambiar a modo oscuro'
    );
    dom.btnUiMode.setAttribute(
      'title',
      isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'
    );
  }
  if (dom.uiModeLabel) {
    dom.uiModeLabel.textContent = isDark ? 'Claro' : 'Oscuro';
  }
  if (dom.uiModeIcon) {
    const iconName = isDark ? 'mode-light' : 'mode-dark';
    dom.uiModeIcon.dataset.icon = iconName;
    dom.uiModeIcon.replaceChildren(createIconSvg(iconName));
  }
  if (persist) {
    saveSettings(app.settings);
  }
}

function applyTheme(themeId, persist = false) {
  const meta = THEMES.find((t) => t.id === themeId) || THEMES[0];
  app.settings.theme = meta.id;
  document.documentElement.dataset.theme = meta.id;

  if (dom.themeLabel) {
    dom.themeLabel.textContent = meta.shortLabel;
  }
  if (dom.btnTheme) {
    dom.btnTheme.setAttribute('aria-label', `Cambiar tema visual. Actual: ${meta.fullLabel}`);
    dom.btnTheme.setAttribute('title', `Tema actual: ${meta.fullLabel} (pulsar para elegir)`);
  }
  if (dom.themeMenu) {
    dom.themeMenu.querySelectorAll('[data-theme-id]').forEach((item) => {
      const isActive = item.dataset.themeId === meta.id;
      item.classList.toggle('active', isActive);
      item.setAttribute('aria-checked', String(isActive));
    });
  }
  if (persist) {
    saveSettings(app.settings);
  }
}

function isThemeMenuOpen() {
  return Boolean(dom.themeMenu && !dom.themeMenu.classList.contains('hidden'));
}

function openThemeMenu(focusActive = false) {
  if (!dom.themeMenu || !dom.btnTheme) return;
  dom.themeMenu.classList.remove('hidden');
  dom.btnTheme.setAttribute('aria-expanded', 'true');
  if (focusActive) {
    const activeItem =
      dom.themeMenu.querySelector('[data-theme-id][aria-checked="true"]') ||
      dom.themeMenu.querySelector('[data-theme-id]');
    if (activeItem) activeItem.focus();
  }
}

function closeThemeMenu(restoreFocus = false) {
  if (!dom.themeMenu || !dom.btnTheme) return;
  if (dom.themeMenu.classList.contains('hidden')) return;
  dom.themeMenu.classList.add('hidden');
  dom.btnTheme.setAttribute('aria-expanded', 'false');
  if (restoreFocus) {
    dom.btnTheme.focus();
  }
}

function toggleThemeMenu() {
  if (isThemeMenuOpen()) {
    closeThemeMenu(false);
  } else {
    openThemeMenu(false);
  }
}

// --- Barra de evaluación 3D de alta visibilidad ---
function formatShortScore(scoreWhite) {
  if (Math.abs(scoreWhite) >= WIN_THRESHOLD) {
    return scoreWhite > 0 ? '+Gana' : '-Gana';
  }
  const pawns = (scoreWhite / 100).toFixed(1);
  return scoreWhite > 0 ? `+${pawns}` : pawns;
}

function updateEvalBar(scoreWhite) {
  const clamped = Math.max(-700, Math.min(700, scoreWhite));
  const whiteRatio = 0.5 + (clamped / 1400) * 0.92;
  const clampedRatio = Math.max(0.04, Math.min(0.96, whiteRatio));

  const wWidth = Math.round(clampedRatio * 120);
  dom.evalWhiteRect.setAttribute('width', String(wWidth));
  if (dom.evalSplitLine) {
    dom.evalSplitLine.setAttribute('x1', String(wWidth));
    dom.evalSplitLine.setAttribute('x2', String(wWidth));
  }
  dom.evalLabel.textContent = formatShortScore(scoreWhite);
  dom.evalLabel.classList.toggle('eval-pos', scoreWhite > 15);
  dom.evalLabel.classList.toggle('eval-neg', scoreWhite < -15);
  dom.evalLabel.classList.toggle('eval-even', Math.abs(scoreWhite) <= 15);
}

// --- Audio sintetizado (Web Audio API) ---
function syncSoundButton() {
  const enabled = Boolean(app.settings.soundEnabled);
  setSoundEnabled(enabled);
  if (dom.btnSound) {
    dom.btnSound.classList.toggle('is-muted', !enabled);
    dom.btnSound.setAttribute('aria-pressed', String(enabled));
    dom.btnSound.setAttribute('aria-label', enabled ? 'Sonido activado' : 'Sonido silenciado');
    dom.btnSound.setAttribute(
      'title',
      enabled
        ? 'Sonido activado (pulsar para silenciar)'
        : 'Sonido silenciado (pulsar para activar)'
    );
  }
  if (dom.soundIcon) {
    const iconName = enabled ? 'sound-on' : 'sound-off';
    dom.soundIcon.dataset.icon = iconName;
    dom.soundIcon.replaceChildren(createIconSvg(iconName));
  }
}

function playMoveAndOutcomeSounds(move, gameStatus, playerSide) {
  if (!app.settings.soundEnabled || !move) return;
  let outcomeDelay = 0.22;

  if (move.isCapture && move.promotes) {
    playCapture();
    playKing(0.16);
    outcomeDelay = 0.38;
  } else if (move.promotes) {
    playKing();
    outcomeDelay = 0.34;
  } else if (move.isCapture) {
    playCapture();
    outcomeDelay = 0.26;
  } else {
    playMove();
  }

  if (gameStatus && gameStatus.over) {
    if (gameStatus.winner === 0) {
      playDraw(outcomeDelay);
    } else if (gameStatus.winner === playerSide) {
      playWin(outcomeDelay);
    } else {
      playLoss(outcomeDelay);
    }
  }
}

// --- Flujo de jugadas ---
function commitMove(move, isHuman) {
  cancelActiveAnimation();

  if (isHuman) {
    unlockAudio();
    app.undoStack.push(cloneState(app.state));
    app.hintSquares = [];
  }

  resetAnalysisState();
  app.state = applyMove(app.state, move);
  app.selectedSq = 0;
  app.stepPrefix = [];
  refreshGameDerivedState();
  const statusSnapshot = { ...app.gameStatus };
  const humanSide = getActiveMatchContext().playerSide;

  if (app.gameStatus.over && !app.outcomeRecorded && app.mode === 'match') {
    app.outcomeRecorded = true;
    const outcome =
      app.gameStatus.winner === 0
        ? 'draw'
        : app.gameStatus.winner === app.settings.playerSide
          ? 'win'
          : 'loss';
    const matchLevel = app.settings.level;
    const matchAiElo = getAiLevelElo(matchLevel);
    const matchPlayerSide = app.settings.playerSide;
    const finishedDate = new Date();
    const aiLabel = AI_LEVELS[matchLevel]?.label || 'Intermedio';

    app.stats = recordGameOutcome(matchLevel, outcome);

    const pdnText = buildPdnString({
      moveHistory: app.state.moveHistory,
      initialBoard: app.initialBoard,
      initialTurn: app.initialTurn,
      gameStatus: app.gameStatus,
      playerSide: matchPlayerSide,
      aiLevelLabel: `${aiLabel} ~${matchAiElo}`,
      mode: 'match',
      date: finishedDate,
    });
    const disambig = collectAmbiguousPaths(
      app.initialBoard,
      app.initialTurn,
      app.state.moveHistory
    );

    const savedHist = addGameHistoryEntry({
      playedAt: finishedDate.toISOString(),
      playerSide: matchPlayerSide,
      level: matchLevel,
      aiElo: matchAiElo,
      result: outcome,
      winner: app.gameStatus.winner,
      reason: app.gameStatus.reason,
      pliesCount: app.state.moveHistory.length,
      accuracyWhite: null,
      accuracyBlack: null,
      playerElo: null,
      aiPerfElo: null,
      pdn: pdnText,
      disambig,
    });
    app.history = savedHist.history;
    app.matchMeta = {
      level: matchLevel,
      aiElo: matchAiElo,
      playerSide: matchPlayerSide,
      historyId: savedHist.entry ? savedHist.entry.id : null,
      isReview: false,
      reviewPdn: null,
      playedAt: finishedDate.toISOString(),
    };
    clearActiveGame();
  } else if (!app.gameStatus.over) {
    persistCurrentGame();
  }

  animateMoveSequence(move).then((completed) => {
    if (!completed) return;
    playMoveAndOutcomeSounds(move, statusSnapshot, humanSide);
    renderAll();
    triggerAiMoveIfNeeded();
  });
}

function refreshGameDerivedState() {
  app.legalMoves = generateLegalMoves(app.state);
  app.gameStatus = getGameStatus(app.state, app.legalMoves, {
    allowImmediateOneVsOneDraw: app.mode === 'match',
  });
}

function persistCurrentGame() {
  saveActiveGame({
    state: app.state,
    initialBoard: app.initialBoard,
    initialTurn: app.initialTurn,
    undoStack: app.undoStack,
    playerSide: app.settings.playerSide,
    level: app.settings.level,
    mode: app.mode,
    practiceId: app.practiceId,
  });
}

// --- Selección y movimiento de piezas ---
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
  unlockAudio();
  if (app.analysis.open || app.isAnimating) return;
  if (sq === 0 || app.aiThinking || app.gameStatus.over) return;
  if (app.state.turn !== app.settings.playerSide) return;

  const piece = app.state.board[sq];

  if (app.selectedSq !== 0) {
    const candidates = getCandidateMovesForSelection();
    const nextStepIndex = app.stepPrefix.length;

    const matchingStep = candidates.filter((m) => m.path[nextStepIndex] === sq);
    if (matchingStep.length > 0) {
      if (matchingStep.length === 1 && matchingStep[0].path.length - 1 === nextStepIndex) {
        commitMove(matchingStep[0], true);
        return;
      }
      const finishedHere = matchingStep.filter((m) => m.path.length - 1 === nextStepIndex);
      if (finishedHere.length === 1 && matchingStep.length === 1) {
        commitMove(finishedHere[0], true);
        return;
      }
      app.stepPrefix.push(sq);
      updateBoardSelection();
      return;
    }

    const matchingFinal = candidates.filter((m) => m.to === sq);
    if (matchingFinal.length === 1) {
      commitMove(matchingFinal[0], true);
      return;
    }
  }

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
      updateBoardSelection();
      return;
    }
  }

  if (app.selectedSq !== 0) {
    app.selectedSq = 0;
    app.stepPrefix = [];
    updateBoardSelection();
  }
}

// --- Estado visual activo del tablero (juego en vivo o análisis post-partida) ---
function getDisplayedBoardContext() {
  if (app.analysis.open && app.analysis.report && app.analysis.states.length > 0) {
    const report = app.analysis.report;
    const cursor = app.analysis.cursor;

    if (
      app.analysis.pvPreviewStep > 0 &&
      app.analysis.pvPreviewStates[app.analysis.pvPreviewStep]
    ) {
      const pvList =
        cursor === 0
          ? report.initialBestPV
          : (report.plies[cursor - 1]?.bestPV || []);
      const pvMove = pvList[app.analysis.pvPreviewStep - 1] || null;
      return {
        state: app.analysis.pvPreviewStates[app.analysis.pvPreviewStep],
        lastMove: pvMove,
        arrowPath: pvMove ? pvMove.path : null,
        arrowVariant: 'pv',
        interactive: false,
      };
    }

    const displayState = app.analysis.states[cursor] || app.state;
    let arrowPath = null;
    if (cursor === 0 && report.initialBestMove) {
      arrowPath = report.initialBestMove.path;
    } else if (cursor > 0) {
      const plyInfo = report.plies[cursor - 1];
      if (plyInfo && !plyInfo.matchedBest && plyInfo.bestMove) {
        arrowPath = plyInfo.bestMove.path;
      }
    }

    return {
      state: displayState,
      lastMove: displayState.lastMove,
      arrowPath,
      arrowVariant: 'recommended',
      interactive: false,
    };
  }

  return {
    state: app.state,
    lastMove: app.state.lastMove,
    arrowPath: null,
    arrowVariant: 'recommended',
    interactive: true,
  };
}

// --- Renderizado incremental del tablero 8x8 y actualización quirúrgica de selección ---
const boardDom = {
  initialized: false,
  perspective: 0,
  interactive: null,
  darkCells: [],
  bySq: new Array(33).fill(null),
  lastFromSq: 0,
  lastToSq: 0,
  selectedSq: 0,
  mandatorySqs: new Set(),
  pendingCapturedSqs: new Set(),
  hintSqs: new Set(),
  arrowKey: '',
};

function formatSquareAriaLabel(sq, piece) {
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
  return `Casilla ${sq}, ${pieceDesc}`;
}

function ensureBoardGrid() {
  if (boardDom.initialized) return;

  const fragment = document.createDocumentFragment();
  for (let visRow = 0; visRow < 8; visRow++) {
    for (let visCol = 0; visCol < 8; visCol++) {
      const isDark = ((visRow + visCol) & 1) === 0;
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.setAttribute('role', 'gridcell');

      if (!isDark) {
        cell.className = 'cell cell-light';
        cell.tabIndex = -1;
        cell.setAttribute('aria-hidden', 'true');
        fragment.appendChild(cell);
        continue;
      }

      cell.className = 'cell cell-dark';
      const numSpan = document.createElement('span');
      numSpan.className = 'sq-number';
      cell.appendChild(numSpan);

      boardDom.darkCells.push({
        visRow,
        visCol,
        cell,
        numSpan,
        sq: 0,
        ariaSq: 0,
        pieceEl: null,
        pieceCode: EMPTY,
      });
      fragment.appendChild(cell);
    }
  }

  dom.board.replaceChildren(fragment);
  boardDom.initialized = true;
}

function clearBoardTransientVisuals() {
  if (boardDom.lastFromSq !== 0) {
    boardDom.bySq[boardDom.lastFromSq]?.cell.classList.remove('cell-last-from');
    boardDom.lastFromSq = 0;
  }
  if (boardDom.lastToSq !== 0) {
    boardDom.bySq[boardDom.lastToSq]?.cell.classList.remove('cell-last-to');
    boardDom.lastToSq = 0;
  }
  if (boardDom.selectedSq !== 0) {
    boardDom.bySq[boardDom.selectedSq]?.cell.classList.remove('cell-selected');
    boardDom.selectedSq = 0;
  }
  for (const sq of boardDom.mandatorySqs) {
    boardDom.bySq[sq]?.cell.classList.remove('cell-mandatory', 'cell-must-capture');
  }
  boardDom.mandatorySqs.clear();

  for (const sq of boardDom.pendingCapturedSqs) {
    boardDom.bySq[sq]?.pieceEl?.classList.remove('piece-captured-pending');
  }
  boardDom.pendingCapturedSqs.clear();

  for (const sq of boardDom.hintSqs) {
    boardDom.bySq[sq]?.cell.classList.remove('cell-hint');
  }
  boardDom.hintSqs.clear();
}

function syncBoardPerspective(perspective) {
  if (boardDom.perspective === perspective) return;

  if (boardDom.perspective !== 0) {
    clearBoardTransientVisuals();
  }

  boardDom.bySq.fill(null);
  for (let i = 0; i < boardDom.darkCells.length; i++) {
    const slot = boardDom.darkCells[i];
    const sq = visualToSq(slot.visRow, slot.visCol, perspective);
    slot.sq = sq;
    slot.cell.dataset.sq = String(sq);
    slot.numSpan.textContent = String(sq);
    boardDom.bySq[sq] = slot;
  }
  boardDom.perspective = perspective;
}

function syncBoardPieces(displayState, interactive) {
  if (boardDom.interactive !== interactive) {
    for (let i = 0; i < boardDom.darkCells.length; i++) {
      boardDom.darkCells[i].cell.classList.toggle('cell-playable', interactive);
    }
    boardDom.interactive = interactive;
  }

  for (let sq = 1; sq <= 32; sq++) {
    const slot = boardDom.bySq[sq];
    if (!slot) continue;

    const piece = displayState.board[sq];
    const pieceChanged = slot.pieceCode !== piece;

    if (pieceChanged) {
      if (slot.pieceEl) {
        slot.pieceEl.remove();
        slot.pieceEl = null;
      }
      if (piece !== EMPTY) {
        const pieceEl = buildPieceElement(piece);
        if (boardDom.pendingCapturedSqs.has(sq)) {
          pieceEl.classList.add('piece-captured-pending');
        }
        slot.cell.appendChild(pieceEl);
        slot.pieceEl = pieceEl;
      } else {
        boardDom.pendingCapturedSqs.delete(sq);
      }
      slot.pieceCode = piece;
    }

    if (pieceChanged || slot.ariaSq !== sq) {
      slot.cell.setAttribute('aria-label', formatSquareAriaLabel(sq, piece));
      slot.ariaSq = sq;
    }
  }
}

function syncLastMoveHighlight(lastMove) {
  const nextFrom = lastMove ? lastMove.from : 0;
  const nextTo = lastMove ? lastMove.to : 0;

  if (boardDom.lastFromSq !== nextFrom) {
    if (boardDom.lastFromSq !== 0) {
      boardDom.bySq[boardDom.lastFromSq]?.cell.classList.remove('cell-last-from');
    }
    if (nextFrom !== 0) {
      boardDom.bySq[nextFrom]?.cell.classList.add('cell-last-from');
    }
    boardDom.lastFromSq = nextFrom;
  }

  if (boardDom.lastToSq !== nextTo) {
    if (boardDom.lastToSq !== 0) {
      boardDom.bySq[boardDom.lastToSq]?.cell.classList.remove('cell-last-to');
    }
    if (nextTo !== 0) {
      boardDom.bySq[nextTo]?.cell.classList.add('cell-last-to');
    }
    boardDom.lastToSq = nextTo;
  }
}

// Actualiza exclusivamente selección sutil, avisos de captura obligatoria, capturas pendientes y pistas (sin marcar destinos válidos)
function updateBoardSelection(ctx = getDisplayedBoardContext()) {
  if (!boardDom.initialized) {
    renderBoard();
    return;
  }

  const nextSelected = ctx.interactive ? app.selectedSq : 0;
  const nextMandatory = new Set();
  const nextPendingCaptured = new Set();
  const nextHints = ctx.interactive ? new Set(app.hintSquares) : new Set();

  if (ctx.interactive) {
    const hasMandatoryCapture = app.legalMoves.length > 0 && app.legalMoves[0].isCapture;
    if (
      hasMandatoryCapture &&
      !app.aiThinking &&
      !app.isAnimating &&
      app.state.turn === app.settings.playerSide
    ) {
      for (const m of app.legalMoves) nextMandatory.add(m.from);
    }

    if (app.stepPrefix.length > 1) {
      const candidates = getCandidateMovesForSelection();
      if (candidates.length > 0) {
        const sample = candidates[0];
        for (let i = 0; i < app.stepPrefix.length - 1 && i < sample.captures.length; i++) {
          nextPendingCaptured.add(sample.captures[i]);
        }
      }
    }
  }

  // 1. Casilla seleccionada (tinte ámbar y marco dorado)
  if (boardDom.selectedSq !== nextSelected) {
    if (boardDom.selectedSq !== 0) {
      boardDom.bySq[boardDom.selectedSq]?.cell.classList.remove('cell-selected');
    }
    if (nextSelected !== 0) {
      boardDom.bySq[nextSelected]?.cell.classList.add('cell-selected');
    }
    boardDom.selectedSq = nextSelected;
  }

  // 2. Fichas con captura obligatoria (siempre visibles, incluso con ficha seleccionada)
  for (const sq of boardDom.mandatorySqs) {
    if (!nextMandatory.has(sq)) {
      boardDom.bySq[sq]?.cell.classList.remove('cell-mandatory', 'cell-must-capture');
    }
  }
  for (const sq of nextMandatory) {
    if (!boardDom.mandatorySqs.has(sq)) {
      boardDom.bySq[sq]?.cell.classList.add('cell-mandatory', 'cell-must-capture');
    }
  }
  boardDom.mandatorySqs = nextMandatory;

  // 3. Piezas pendientes de retirar en captura múltiple paso a paso
  for (const sq of boardDom.pendingCapturedSqs) {
    if (!nextPendingCaptured.has(sq)) {
      boardDom.bySq[sq]?.pieceEl?.classList.remove('piece-captured-pending');
    }
  }
  for (const sq of nextPendingCaptured) {
    if (!boardDom.pendingCapturedSqs.has(sq)) {
      boardDom.bySq[sq]?.pieceEl?.classList.add('piece-captured-pending');
    }
  }
  boardDom.pendingCapturedSqs = nextPendingCaptured;

  // 4. Casillas de pista en modo práctica
  for (const sq of boardDom.hintSqs) {
    if (!nextHints.has(sq)) {
      boardDom.bySq[sq]?.cell.classList.remove('cell-hint');
    }
  }
  for (const sq of nextHints) {
    if (!boardDom.hintSqs.has(sq)) {
      boardDom.bySq[sq]?.cell.classList.add('cell-hint');
    }
  }
  boardDom.hintSqs = nextHints;
}

function syncOverlayArrow(arrowPath, perspective, arrowVariant) {
  const pathKey = Array.isArray(arrowPath) && arrowPath.length >= 2 ? arrowPath.join(',') : '';
  const nextKey = `${perspective}|${arrowVariant}|${pathKey}`;
  if (boardDom.arrowKey === nextKey) return;
  renderOverlayArrow(dom.boardOverlay, arrowPath, perspective, arrowVariant);
  boardDom.arrowKey = nextKey;
}

function renderBoard() {
  ensureBoardGrid();
  const ctx = getDisplayedBoardContext();
  syncBoardPerspective(app.perspective);
  syncBoardPieces(ctx.state, ctx.interactive);
  syncLastMoveHighlight(ctx.lastMove);
  updateBoardSelection(ctx);
  syncOverlayArrow(ctx.arrowPath, app.perspective, ctx.arrowVariant);
}

// --- Barra de estado y controles ---
function getGameOverMessage(status) {
  if (status.winner === WHITE) {
    return status.reason === 'no_moves'
      ? 'Victoria blancas (ahogado)'
      : 'Victoria de las blancas';
  }
  if (status.winner === BLACK) {
    return status.reason === 'no_moves'
      ? 'Victoria negras (ahogado)'
      : 'Victoria de las negras';
  }
  if (status.reason === 'draw_1v1_kings') {
    return 'Tablas por insuficiencia de material (1D vs 1D)';
  }
  if (status.reason === 'draw_3v1_12') {
    return 'Tablas (12 jugadas en 3D vs 1D)';
  }
  if (status.reason === 'draw_repetition') {
    return 'Tablas por triple repetición';
  }
  if (status.reason === 'draw_40_moves') {
    return 'Tablas (40 jugadas sin peón/captura)';
  }
  return 'Tablas';
}

function formatPiecesSummary(total, kings) {
  return kings > 0 ? `${total} · ${kings}D` : String(total);
}

function renderCapturedStrip(container, count, capturedSide) {
  if (!container) return;
  if (count <= 0) {
    container.replaceChildren();
    container.setAttribute('aria-label', '0 fichas capturadas');
    return;
  }

  const frag = document.createDocumentFragment();
  const dotsWrap = document.createElement('span');
  dotsWrap.className = 'cap-dots';
  dotsWrap.setAttribute('aria-hidden', 'true');

  const dotCls = capturedSide === WHITE ? 'cap-dot cap-dot-w' : 'cap-dot cap-dot-b';
  const visibleDots = Math.min(count, 12);
  for (let i = 0; i < visibleDots; i++) {
    const dot = document.createElement('span');
    dot.className = dotCls;
    dotsWrap.appendChild(dot);
  }

  const countEl = document.createElement('span');
  countEl.className = 'cap-count';
  countEl.textContent = `×${count}`;

  frag.append(dotsWrap, countEl);
  container.replaceChildren(frag);
  container.setAttribute(
    'aria-label',
    `${count} ${count === 1 ? 'ficha capturada' : 'fichas capturadas'}`
  );
}

function renderScoreboard(ctx, counts) {
  if (!dom.scoreRowOpponent || !dom.scoreRowPlayer) return;

  const matchCtx = getActiveMatchContext();
  const playerSide = matchCtx.playerSide;
  const oppSide = playerSide === WHITE ? BLACK : WHITE;
  const aiLabel = AI_LEVELS[matchCtx.level]?.label || 'Intermedio';

  const initCounts = countPieces(app.initialBoard);
  const capturedByWhite = Math.max(0, initCounts.blackTotal - counts.blackTotal);
  const capturedByBlack = Math.max(0, initCounts.whiteTotal - counts.whiteTotal);

  const oppCapturedCount = oppSide === WHITE ? capturedByWhite : capturedByBlack;
  const playerCapturedCount = playerSide === WHITE ? capturedByWhite : capturedByBlack;

  const oppTotal = oppSide === WHITE ? counts.whiteTotal : counts.blackTotal;
  const oppKings = oppSide === WHITE ? counts.wKings : counts.bKings;
  const playerTotal = playerSide === WHITE ? counts.whiteTotal : counts.blackTotal;
  const playerKings = playerSide === WHITE ? counts.wKings : counts.bKings;

  const oppAdv = oppTotal - playerTotal;
  const playerAdv = playerTotal - oppTotal;

  const activeTurn = !app.gameStatus.over && !app.analysis.open ? ctx.state.turn : 0;
  dom.scoreRowOpponent.classList.toggle('is-turn', activeTurn === oppSide);
  dom.scoreRowPlayer.classList.toggle('is-turn', activeTurn === playerSide);

  dom.oppSideDot.className = oppSide === WHITE ? 'piece-dot piece-dot-w' : 'piece-dot piece-dot-b';
  dom.playerSideDot.className =
    playerSide === WHITE ? 'piece-dot piece-dot-w' : 'piece-dot piece-dot-b';

  dom.oppName.textContent = `IA · ${aiLabel}`;
  dom.playerName.textContent = 'Tú';

  dom.oppPieces.textContent = formatPiecesSummary(oppTotal, oppKings);
  dom.playerPieces.textContent = formatPiecesSummary(playerTotal, playerKings);

  renderCapturedStrip(dom.oppCaptured, oppCapturedCount, playerSide);
  renderCapturedStrip(dom.playerCaptured, playerCapturedCount, oppSide);

  if (oppAdv > 0) {
    dom.oppAdv.textContent = `+${oppAdv}`;
    dom.oppAdv.classList.remove('hidden');
  } else {
    dom.oppAdv.textContent = '';
    dom.oppAdv.classList.add('hidden');
  }

  if (playerAdv > 0) {
    dom.playerAdv.textContent = `+${playerAdv}`;
    dom.playerAdv.classList.remove('hidden');
  } else {
    dom.playerAdv.textContent = '';
    dom.playerAdv.classList.add('hidden');
  }
}

function renderStatus() {
  const ctx = getDisplayedBoardContext();
  const counts = countPieces(ctx.state.board);
  dom.countWhite.textContent = String(counts.whiteTotal);
  dom.countBlack.textContent = String(counts.blackTotal);
  renderScoreboard(ctx, counts);

  if (app.analysis.open) {
    dom.turnBadge.textContent = 'Análisis';
    dom.turnBadge.className = 'turn-badge turn-over';
    if (app.analysis.running) {
      dom.statusText.textContent = 'Analizando partida…';
    } else if (app.analysis.pvPreviewStep > 0) {
      dom.statusText.textContent = `Variante recomendada (paso ${app.analysis.pvPreviewStep})`;
    } else {
      dom.statusText.textContent = `Jugada ${app.analysis.cursor} de ${app.analysis.report ? app.analysis.report.plies.length : 0}`;
    }
    dom.captureAlert.classList.add('hidden');
    dom.statusText.title = '';
  } else if (app.gameStatus.over) {
    dom.turnBadge.textContent = 'Fin';
    dom.turnBadge.className = 'turn-badge turn-over';
    dom.statusText.textContent = getGameOverMessage(app.gameStatus);
    dom.statusText.title = dom.statusText.textContent;
    dom.captureAlert.classList.add('hidden');
  } else {
    const isWhiteTurn = app.state.turn === WHITE;
    dom.turnBadge.textContent = isWhiteTurn ? 'Blancas' : 'Negras';
    dom.turnBadge.className = isWhiteTurn ? 'turn-badge turn-white' : 'turn-badge turn-black';

    if (app.aiThinking) {
      dom.statusText.textContent = `IA (${AI_LEVELS[app.settings.level].label})…`;
    } else if (app.state.turn === app.settings.playerSide) {
      dom.statusText.textContent = 'Tu turno';
    } else {
      dom.statusText.textContent = isWhiteTurn ? 'Turno blancas' : 'Turno negras';
    }
    dom.statusText.title = '';

    const mustCapture =
      app.legalMoves.length > 0 &&
      app.legalMoves[0].isCapture &&
      app.state.turn === app.settings.playerSide &&
      !app.aiThinking;
    dom.captureAlert.classList.toggle('hidden', !mustCapture);
  }

  // Contadores reglamentarios de tablas
  if (!app.analysis.open && app.state.threeVsOneStrongSide !== 0) {
    dom.drawClock.textContent = `3D vs 1D: ${app.state.threeVsOneMoves}/12`;
    dom.drawClock.classList.remove('hidden');
  } else if (
    !app.analysis.open &&
    app.gameStatus.reason !== 'draw_1v1_kings' &&
    app.state.halfMoveClock >= 20
  ) {
    const fullMoves = Math.floor(app.state.halfMoveClock / 2);
    dom.drawClock.textContent = `40j: ${fullMoves}/40`;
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

function renderControls() {
  dom.selectLevel.value = app.settings.level;
  syncLevelSelectLabels();
  dom.tournamentWrap.classList.toggle('hidden', app.settings.level !== 'expert');
  dom.chkTournament.checked = app.settings.tournamentMode;

  const whiteActive = app.settings.playerSide === WHITE;
  dom.btnSideWhite.classList.toggle('active', whiteActive);
  dom.btnSideWhite.setAttribute('aria-pressed', String(whiteActive));
  dom.btnSideBlack.classList.toggle('active', !whiteActive);
  dom.btnSideBlack.setAttribute('aria-pressed', String(!whiteActive));

  dom.btnUndo.disabled = app.undoStack.length === 0 || app.analysis.running;

  const canAnalyze = app.gameStatus.over && app.state.moveHistory.length > 0;
  dom.btnAnalyze.classList.toggle('hidden', !canAnalyze);
  dom.btnAnalyze.disabled = app.analysis.running;
}

// --- Panel limpio de historial/notación de jugadas en curso ---
function createMovePairElement(moveNum, whiteText, whiteLatest, blackText, blackLatest) {
  const row = document.createElement('div');
  row.className = 'move-pair';

  const numEl = document.createElement('span');
  numEl.className = 'move-num';
  numEl.textContent = `${moveNum}.`;

  const wEl = document.createElement('span');
  wEl.className = `move-ply${whiteLatest ? ' move-ply-latest' : ''}`;
  wEl.textContent = whiteText;

  const bEl = document.createElement('span');
  bEl.className = `move-ply${blackLatest ? ' move-ply-latest' : ''}`;
  bEl.textContent = blackText;

  row.append(numEl, wEl, bEl);
  return row;
}

function renderLiveMoveNotation() {
  if (!dom.liveMovesList) return;
  const moves = app.state.moveHistory;
  const frag = document.createDocumentFragment();

  if (moves.length === 0) {
    if (dom.liveMovesMeta) {
      dom.liveMovesMeta.textContent = 'Inicio';
    }
    const empty = document.createElement('div');
    empty.className = 'moves-empty';
    empty.textContent =
      app.initialTurn === BLACK ? 'Salen las negras…' : 'Salen las blancas…';
    frag.appendChild(empty);
    dom.liveMovesList.replaceChildren(frag);
    app.lastRenderedMoveCount = 0;
    return;
  }

  const highlightIdx =
    app.analysis.open && app.analysis.report
      ? app.analysis.cursor - 1
      : moves.length - 1;

  let moveNum = 1;
  let idx = 0;

  if (app.initialTurn === BLACK) {
    frag.appendChild(
      createMovePairElement(moveNum, '…', false, moves[0].notation, highlightIdx === 0)
    );
    idx = 1;
    moveNum = 2;
  }

  while (idx < moves.length) {
    const whiteMove = moves[idx];
    const blackMove = moves[idx + 1] || null;
    frag.appendChild(
      createMovePairElement(
        moveNum,
        whiteMove.notation,
        highlightIdx === idx,
        blackMove ? blackMove.notation : '',
        Boolean(blackMove && highlightIdx === idx + 1)
      )
    );
    idx += 2;
    moveNum += 1;
  }

  if (dom.liveMovesMeta) {
    const fullMoves = moveNum - 1;
    dom.liveMovesMeta.textContent =
      fullMoves === 1 ? '1 jugada' : `${fullMoves} jugadas`;
  }

  dom.liveMovesList.replaceChildren(frag);

  if (app.analysis.open && app.analysis.report) {
    const activeToken = dom.liveMovesList.querySelector('.move-ply-latest');
    if (activeToken) {
      activeToken.scrollIntoView({ block: 'nearest' });
    }
  } else if (moves.length !== app.lastRenderedMoveCount) {
    dom.liveMovesList.scrollTop = dom.liveMovesList.scrollHeight;
    app.lastRenderedMoveCount = moves.length;
  }
}

function renderAnalysisMetricsBar(report) {
  if (!dom.analysisMetrics) return;
  const accuracy = report.accuracy || computeSideAccuracies(report.plies);
  const perf = report.performance || null;
  const wText = accuracy.white !== null ? `${accuracy.white}%` : '—';
  const bText = accuracy.black !== null ? `${accuracy.black}%` : '—';

  const frag = document.createDocumentFragment();
  const accGroup = document.createElement('div');
  accGroup.className = 'metrics-acc-group';

  const accLabel = document.createElement('span');
  accLabel.className = 'metrics-label';
  accLabel.textContent = 'Precisión:';

  const dotW = document.createElement('span');
  dotW.className = 'piece-dot piece-dot-w';
  dotW.setAttribute('aria-hidden', 'true');

  const valW = document.createElement('span');
  valW.className = `metrics-val${perf && perf.playerSide === WHITE ? ' metrics-val-player' : ''}`;
  valW.textContent = wText;

  const vs = document.createElement('span');
  vs.className = 'metrics-vs';
  vs.textContent = 'vs';

  const dotB = document.createElement('span');
  dotB.className = 'piece-dot piece-dot-b';
  dotB.setAttribute('aria-hidden', 'true');

  const valB = document.createElement('span');
  valB.className = `metrics-val${perf && perf.playerSide === BLACK ? ' metrics-val-player' : ''}`;
  valB.textContent = bText;

  accGroup.append(accLabel, dotW, valW, vs, dotB, valB);
  frag.appendChild(accGroup);

  if (perf) {
    const eloChip = document.createElement('span');
    eloChip.className = 'metrics-elo-chip';
    eloChip.textContent = `Elo est.: ${perf.playerElo}`;
    frag.appendChild(eloChip);

    const lvlLabel = AI_LEVELS[perf.aiLevel]?.label || 'IA';
    dom.analysisMetrics.title =
      `Precisión — Blancas: ${wText} · Negras: ${bText} | ` +
      `Elo estimado — Jugador: ${perf.playerElo} · IA (${lvlLabel} ~${perf.aiBaseElo}): ${perf.aiElo}`;
  } else {
    dom.analysisMetrics.title = `Precisión — Blancas: ${wText} · Negras: ${bText}`;
  }

  dom.analysisMetrics.replaceChildren(frag);
  dom.analysisMetrics.classList.remove('hidden');
}

// --- Panel de análisis post-partida (3 niveles sin cortes) ---
function renderAnalysisPanel() {
  dom.workspaceMain.classList.toggle('is-analyzing', app.analysis.open);
  dom.analysisPanel.classList.toggle('hidden', !app.analysis.open);
  if (!app.analysis.open) {
    dom.analysisPanel.classList.remove('list-open');
    return;
  }

  const showReport = !app.analysis.running && Boolean(app.analysis.report);
  dom.analysisTitle.classList.toggle('hidden', showReport);
  dom.analysisHeaderControls.classList.toggle('hidden', !showReport);
  dom.analysisProgressBox.classList.toggle('hidden', !app.analysis.running);
  dom.analysisBody.classList.toggle('hidden', !showReport);

  if (!showReport) {
    if (dom.analysisMetrics) dom.analysisMetrics.classList.add('hidden');
    dom.analysisPanel.classList.remove('list-open');
    return;
  }

  const report = app.analysis.report;
  const totalPlies = report.plies.length;
  const cursor = app.analysis.cursor;

  renderAnalysisMetricsBar(report);

  // Nivel 1: Contadores compactos en 1 sola línea junto a |< < > >| y [X]
  const summaryFrag = document.createDocumentFragment();
  const compactStats = [
    { cls: 'sum-opt', text: `${report.summary.optimal} Ópt` },
    { cls: 'sum-imp', text: `${report.summary.inaccuracy} Imp` },
    { cls: 'sum-err', text: `${report.summary.mistake} Err` },
    { cls: 'sum-grv', text: `${report.summary.blunder} Grv` },
  ];
  compactStats.forEach((stat, index) => {
    if (index > 0) {
      const sep = document.createElement('span');
      sep.className = 'sum-sep';
      sep.textContent = ' · ';
      summaryFrag.appendChild(sep);
    }
    const span = document.createElement('span');
    span.className = stat.cls;
    span.textContent = stat.text;
    summaryFrag.appendChild(span);
  });
  dom.analysisSummary.replaceChildren(summaryFrag);

  // Controles de navegación |< < > >|
  dom.btnNavFirst.disabled = cursor <= 0;
  dom.btnNavPrev.disabled = cursor <= 0;
  dom.btnNavNext.disabled = cursor >= totalPlies;
  dom.btnNavLast.disabled = cursor >= totalPlies;

  // Nivel 2: Estado del desplegable «Ver lista (N)»
  const isListOpen = Boolean(app.analysis.listOpen);
  dom.analysisPanel.classList.toggle('list-open', isListOpen);
  dom.analysisMoveList.classList.toggle('hidden', !isListOpen);
  dom.btnAnalysisListToggle.setAttribute('aria-expanded', String(isListOpen));
  dom.analysisListToggleLabel.textContent = isListOpen
    ? 'Ocultar lista'
    : `Ver lista (${totalPlies})`;
  dom.analysisListToggleIcon.replaceChildren(
    createIconSvg(isListOpen ? 'chevron-up' : 'chevron-down')
  );

  // Planilla completa bajo demanda
  if (isListOpen) {
    const listFrag = document.createDocumentFragment();
    for (let i = 0; i < totalPlies; i++) {
      const p = report.plies[i];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `analysis-move-item${cursor === p.ply ? ' active' : ''}`;
      btn.dataset.ply = String(p.ply);
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', String(cursor === p.ply));

      const num = document.createElement('span');
      num.className = 'analysis-move-num';
      num.textContent = p.turn === WHITE ? `${p.moveNumber}.` : `${p.moveNumber}…`;

      const not = document.createElement('span');
      not.className = 'analysis-move-not';
      not.textContent = p.playedMove.notation;

      const ev = document.createElement('span');
      ev.className = 'analysis-move-eval';
      ev.textContent = formatShortScore(p.scoreAfterWhite);

      const badge = document.createElement('span');
      badge.className = `cat-badge cat-${p.category}`;
      badge.textContent = p.categoryShort;

      btn.append(num, not, ev, badge);
      listFrag.appendChild(btn);
    }
    dom.analysisMoveList.replaceChildren(listFrag);

    const activeRow = dom.analysisMoveList.querySelector('.analysis-move-item.active');
    if (activeRow) {
      activeRow.scrollIntoView({ block: 'nearest' });
    }
  }

  // Nivel 2 (selector de jugada actual) + Nivel 3 (ficha de explicación)
  if (cursor === 0) {
    dom.analysisCurrentMove.textContent = 'Inicio';
    dom.detailBadge.className = 'cat-badge cat-optimal';
    dom.detailBadge.textContent = 'Posición inicial';
    if (report.initialBestMove) {
      dom.detailBestHint.textContent = `Sugerida: ${report.initialBestMove.notation}`;
      dom.detailBestHint.classList.remove('hidden');
    } else {
      dom.detailBestHint.textContent = '';
      dom.detailBestHint.classList.add('hidden');
    }
    renderPvSteps(report.initialBestPV || []);
    dom.detailExplanation.textContent =
      'Usa |< < > >| o pulsa «Ver lista» para saltar a cualquier jugada y revisar su variante recomendada.';
    dom.detailFactors.replaceChildren();
    updateEvalBar(report.initialScoreWhite);
    return;
  }

  const plyInfo = report.plies[cursor - 1];
  const movePrefix = plyInfo.turn === WHITE ? `${plyInfo.moveNumber}.` : `${plyInfo.moveNumber}…`;
  dom.analysisCurrentMove.textContent = `${movePrefix} ${plyInfo.playedMove.notation}`;
  dom.detailBadge.className = `cat-badge cat-${plyInfo.category}`;
  dom.detailBadge.textContent = plyInfo.categoryLabel;

  if (!plyInfo.matchedBest && plyInfo.bestMove) {
    dom.detailBestHint.textContent = `Mejor: ${plyInfo.bestMove.notation}`;
    dom.detailBestHint.classList.remove('hidden');
  } else {
    dom.detailBestHint.textContent = '';
    dom.detailBestHint.classList.add('hidden');
  }

  renderPvSteps(plyInfo.bestPV || []);
  dom.detailExplanation.textContent = plyInfo.explanation;

  // Desglose de los 5 factores del motor en cuadrícula compacta
  const facFrag = document.createDocumentFragment();
  for (const f of plyInfo.factors || []) {
    const pill = document.createElement('div');
    pill.className = 'factor-pill';

    const lbl = document.createElement('span');
    lbl.className = 'factor-label';
    lbl.textContent = FACTOR_SHORT_LABELS[f.key] || f.label;

    const val = document.createElement('span');
    const rounded = Math.round(f.delta);
    if (rounded > 0) {
      val.className = 'factor-delta-pos';
      val.textContent = `+${(rounded / 100).toFixed(2)}`;
    } else if (rounded < 0) {
      val.className = 'factor-delta-neg';
      val.textContent = `${(rounded / 100).toFixed(2)}`;
    } else {
      val.className = 'factor-delta-zero';
      val.textContent = '0.00';
    }

    pill.append(lbl, val);
    facFrag.appendChild(pill);
  }
  dom.detailFactors.replaceChildren(facFrag);
  updateEvalBar(plyInfo.scoreAfterWhite);
}

function renderPvSteps(pvMoves) {
  const hasPv = Array.isArray(pvMoves) && pvMoves.length > 0;
  dom.detailPvWrap.classList.toggle('hidden', !hasPv);
  dom.btnPvReset.classList.toggle('hidden', app.analysis.pvPreviewStep === 0);
  if (!hasPv) {
    dom.detailPvSteps.replaceChildren();
    return;
  }

  const frag = document.createDocumentFragment();
  for (let i = 0; i < pvMoves.length; i++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `btn btn-classic pv-step-btn${app.analysis.pvPreviewStep === i + 1 ? ' active' : ''}`;
    btn.dataset.pvStep = String(i + 1);
    btn.textContent = `${i + 1}. ${pvMoves[i].notation}`;
    frag.appendChild(btn);
  }
  dom.detailPvSteps.replaceChildren(frag);
}

function setAnalysisCursor(newCursor) {
  if (!app.analysis.report) return;
  const maxCursor = app.analysis.report.plies.length;
  app.analysis.cursor = Math.max(0, Math.min(maxCursor, newCursor));
  app.analysis.pvPreviewStep = 0;
  app.analysis.pvPreviewStates = [];
  renderAll();
}

function previewRecommendedPvStep(stepIndex) {
  if (!app.analysis.report) return;
  if (app.analysis.pvPreviewStep === stepIndex) {
    app.analysis.pvPreviewStep = 0;
    app.analysis.pvPreviewStates = [];
    renderAll();
    return;
  }
  const cursor = app.analysis.cursor;
  const pvMoves =
    cursor === 0
      ? app.analysis.report.initialBestPV
      : (app.analysis.report.plies[cursor - 1]?.bestPV || []);

  if (!pvMoves || pvMoves.length === 0) return;
  const baseState = cursor === 0 ? app.analysis.states[0] : app.analysis.states[cursor - 1];
  app.analysis.pvPreviewStates = buildPvStates(baseState, pvMoves);
  app.analysis.pvPreviewStep = Math.max(
    0,
    Math.min(stepIndex, app.analysis.pvPreviewStates.length - 1)
  );
  renderAll();
}

function startPostGameAnalysis() {
  if (!app.gameStatus.over || app.state.moveHistory.length === 0) return;

  // Si ya tenemos el análisis calculado de esta partida, simplemente reabrir el panel
  if (app.analysis.report && !app.analysis.running) {
    app.analysis.open = true;
    renderAll();
    return;
  }

  cancelActiveAnimation();
  cancelPendingWorker(true);
  app.analysis.open = true;
  app.analysis.running = true;
  app.analysis.report = null;
  app.analysis.pvPreviewStep = 0;
  app.analysis.pvPreviewStates = [];

  const totalNodes = app.state.moveHistory.length + 1;
  dom.analysisProgressBar.max = totalNodes;
  dom.analysisProgressBar.value = 0;
  dom.analysisProgressText.textContent = `Analizando posición 0 de ${totalNodes}…`;

  const reqId = app.activeRequestId;
  renderAll();

  app.worker.postMessage({
    type: 'ANALYZE_GAME',
    requestId: reqId,
    initialBoard: Array.from(app.initialBoard),
    initialTurn: app.initialTurn,
    moves: app.state.moveHistory,
    maxDepth: 10,
    timePerPlyMs: 320,
  });
}

function cancelPostGameAnalysis() {
  cancelPendingWorker(true);
  app.analysis.open = false;
  app.analysis.running = false;
  renderAll();
}

// --- Modales ---
function formatHistoryDate(isoString) {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

function disarmClearHistoryButton() {
  app.clearHistoryArmed = false;
  if (app.clearHistoryTimer) {
    window.clearTimeout(app.clearHistoryTimer);
    app.clearHistoryTimer = 0;
  }
  if (dom.btnClearHistory) {
    dom.btnClearHistory.textContent = 'Borrar historial';
  }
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

    const tdLvl = document.createElement('td');
    tdLvl.textContent = `${AI_LEVELS[key].label} `;
    const eloSpan = document.createElement('span');
    eloSpan.className = 'stats-level-elo';
    eloSpan.textContent = `(~${getAiLevelElo(key)})`;
    tdLvl.appendChild(eloSpan);
    tr.appendChild(tdLvl);

    for (const val of [s.wins, s.draws, s.losses, s.streak, s.bestStreak]) {
      const td = document.createElement('td');
      td.textContent = String(val);
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  dom.statsTableContainer.replaceChildren(table);
}

function renderHistoryList() {
  if (!dom.historyList) return;
  const entries = app.history;

  if (dom.historyTabCount) {
    dom.historyTabCount.textContent = entries.length > 0 ? `(${entries.length})` : '';
  }
  if (dom.historyCountMeta) {
    dom.historyCountMeta.textContent = `${entries.length} / ${MAX_HISTORY_GAMES} partidas guardadas`;
  }
  if (dom.btnClearHistory) {
    dom.btnClearHistory.disabled = entries.length === 0;
    if (entries.length === 0) disarmClearHistoryButton();
  }

  const frag = document.createDocumentFragment();
  if (entries.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'history-empty';
    empty.textContent =
      'Todavía no hay partidas finalizadas en el historial. Al concluir cada partida contra la IA se guardará automáticamente aquí (hasta 50 partidas).';
    frag.appendChild(empty);
    dom.historyList.replaceChildren(frag);
    return;
  }

  const resultMeta = {
    win: { label: 'Victoria', cls: 'res-win' },
    draw: { label: 'Tablas', cls: 'res-draw' },
    loss: { label: 'Derrota', cls: 'res-loss' },
  };

  for (const entry of entries) {
    const card = document.createElement('article');
    card.className = 'history-item';

    // Fila superior: resultado + bando + rival/Elo + fecha y jugadas
    const top = document.createElement('div');
    top.className = 'history-item-top';

    const mainInfo = document.createElement('div');
    mainInfo.className = 'history-item-main';

    const resInfo = resultMeta[entry.result] || resultMeta.draw;
    const badge = document.createElement('span');
    badge.className = `history-result-badge ${resInfo.cls}`;
    badge.textContent = resInfo.label;

    const matchup = document.createElement('span');
    matchup.className = 'history-matchup';
    const sideDot = document.createElement('span');
    sideDot.className = `piece-dot ${entry.playerSide === WHITE ? 'piece-dot-w' : 'piece-dot-b'}`;
    sideDot.setAttribute('aria-hidden', 'true');
    const sideLabel = entry.playerSide === WHITE ? 'Blancas' : 'Negras';
    const aiLabel = AI_LEVELS[entry.level]?.label || 'Intermedio';
    const matchupText = document.createElement('span');
    matchupText.textContent = `${sideLabel} vs IA ${aiLabel} (~${entry.aiElo})`;
    matchup.append(sideDot, matchupText);

    mainInfo.append(badge, matchup);

    const meta = document.createElement('span');
    meta.className = 'history-meta';
    const fullMoves = Math.max(1, Math.ceil((entry.pliesCount || 0) / 2));
    meta.textContent = `${formatHistoryDate(entry.playedAt)} · ${fullMoves} jug.`;

    top.append(mainInfo, meta);

    // Fila inferior: precisión + Elo estimado y acciones (Revisar, .pdn, borrar)
    const bottom = document.createElement('div');
    bottom.className = 'history-item-bottom';

    const metrics = document.createElement('div');
    metrics.className = 'history-metrics';
    const hasMetrics =
      entry.accuracyWhite !== null ||
      entry.accuracyBlack !== null ||
      entry.playerElo !== null;

    if (hasMetrics) {
      const wStr = entry.accuracyWhite !== null ? `${entry.accuracyWhite}%` : '—';
      const bStr = entry.accuracyBlack !== null ? `${entry.accuracyBlack}%` : '—';

      const accLbl = document.createElement('span');
      accLbl.className = 'metrics-label';
      accLbl.textContent = 'Prec.:';

      const dW = document.createElement('span');
      dW.className = 'piece-dot piece-dot-w';
      dW.setAttribute('aria-hidden', 'true');
      const vW = document.createElement('strong');
      vW.textContent = wStr;

      const vsSpan = document.createElement('span');
      vsSpan.className = 'metrics-vs';
      vsSpan.textContent = 'vs';

      const dB = document.createElement('span');
      dB.className = 'piece-dot piece-dot-b';
      dB.setAttribute('aria-hidden', 'true');
      const vB = document.createElement('strong');
      vB.textContent = bStr;

      metrics.append(accLbl, dW, vW, vsSpan, dB, vB);

      if (entry.playerElo !== null) {
        const eloPill = document.createElement('span');
        eloPill.className = 'history-elo-pill';
        eloPill.textContent = `Elo est.: ${entry.playerElo}`;
        if (entry.aiPerfElo !== null) {
          eloPill.title = `Elo estimado — Jugador: ${entry.playerElo} · IA: ${entry.aiPerfElo}`;
        }
        metrics.appendChild(eloPill);
      }
    } else {
      const pending = document.createElement('span');
      pending.className = 'history-metrics-pending';
      pending.textContent = 'Sin analizar · Pulsa «Revisar» para calcular precisión y Elo';
      metrics.appendChild(pending);
    }

    const actions = document.createElement('div');
    actions.className = 'history-item-actions';

    const btnReview = document.createElement('button');
    btnReview.type = 'button';
    btnReview.className = 'btn btn-classic active btn-xs';
    btnReview.dataset.historyAction = 'review';
    btnReview.dataset.historyId = entry.id;
    const revLbl = document.createElement('span');
    revLbl.textContent = 'Revisar';
    btnReview.append(createIconSvg('analyze'), revLbl);

    const btnPdn = document.createElement('button');
    btnPdn.type = 'button';
    btnPdn.className = 'btn btn-classic btn-xs';
    btnPdn.dataset.historyAction = 'pdn';
    btnPdn.dataset.historyId = entry.id;
    btnPdn.title = 'Descargar archivo .pdn';
    const pdnLbl = document.createElement('span');
    pdnLbl.textContent = '.pdn';
    btnPdn.append(createIconSvg('download'), pdnLbl);

    const btnDelete = document.createElement('button');
    btnDelete.type = 'button';
    btnDelete.className = 'btn btn-classic btn-xs btn-history-delete';
    btnDelete.dataset.historyAction = 'delete';
    btnDelete.dataset.historyId = entry.id;
    btnDelete.setAttribute('aria-label', 'Borrar partida del historial');
    btnDelete.title = 'Borrar partida';
    btnDelete.appendChild(createIconSvg('close'));

    actions.append(btnReview, btnPdn, btnDelete);
    bottom.append(metrics, actions);

    card.append(top, bottom);
    frag.appendChild(card);
  }

  dom.historyList.replaceChildren(frag);
}

function reviewHistoryEntry(entryId) {
  const entry = app.history.find((item) => item.id === entryId);
  if (!entry) return;

  const parsed = parsePdnGame(entry.pdn, entry.disambig || null);
  if (!parsed || parsed.moves.length === 0) {
    dom.aiTelemetry.textContent = 'No se pudo reconstruir el PDN';
    return;
  }

  cancelActiveAnimation();
  cancelPendingWorker(true);
  resetAnalysisState();

  app.mode = 'match';
  app.practiceId = null;
  app.hintSquares = [];
  app.initialBoard = parsed.initialBoard;
  app.initialTurn = parsed.initialTurn;
  app.state = parsed.finalState;
  app.undoStack = [];
  app.selectedSq = 0;
  app.stepPrefix = [];
  app.perspective = entry.playerSide;
  app.outcomeRecorded = true;
  app.evalScoreWhite = 0;
  app.lastRenderedMoveCount = -1;
  app.matchMeta = {
    level: entry.level,
    aiElo: entry.aiElo,
    playerSide: entry.playerSide,
    historyId: entry.id,
    isReview: true,
    reviewPdn: entry.pdn,
    playedAt: entry.playedAt,
  };

  refreshGameDerivedState();
  if (!app.gameStatus.over) {
    app.gameStatus = { over: true, winner: entry.winner, reason: entry.reason };
  }

  if (dom.statsDialog && dom.statsDialog.open) {
    dom.statsDialog.close();
  }
  startPostGameAnalysis();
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
    btn.className = 'btn btn-classic active btn-sm';
    btn.textContent = 'Cargar';
    btn.dataset.puzzleId = puzzle.id;

    item.append(textWrap, btn);
    frag.appendChild(item);
  }
  dom.practiceList.replaceChildren(frag);
}

function renderAll() {
  renderControls();
  renderStatus();
  renderLiveMoveNotation();
  renderAnalysisPanel();
  renderBoard();
  if (!app.analysis.open || !app.analysis.report) {
    updateEvalBar(app.evalScoreWhite);
  }
}

// --- Acciones de partida y descarga .pdn ---
function startNewMatch(playerSide = app.settings.playerSide) {
  cancelActiveAnimation();
  cancelPendingWorker(true);
  resetAnalysisState();
  resetMatchMeta();
  app.settings.playerSide = playerSide;
  saveSettings(app.settings);

  app.mode = 'match';
  app.practiceId = null;
  app.hintSquares = [];
  app.perspective = playerSide;
  app.state = createInitialState();
  app.initialBoard = new Uint8Array(app.state.board);
  app.initialTurn = app.state.turn;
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

  cancelActiveAnimation();
  cancelPendingWorker(true);
  resetAnalysisState();
  resetMatchMeta();
  app.mode = 'practice';
  app.practiceId = puzzle.id;
  app.hintSquares = [];
  app.settings.playerSide = puzzle.playerSide;
  app.perspective = puzzle.playerSide;
  app.state = createCustomState(puzzle.setup);
  app.initialBoard = new Uint8Array(app.state.board);
  app.initialTurn = app.state.turn;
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
  cancelActiveAnimation();
  cancelPendingWorker(true);
  resetAnalysisState();
  resetMatchMeta();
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

function handleDownloadPdn() {
  if (app.matchMeta.isReview && app.matchMeta.reviewPdn) {
    const revDate = app.matchMeta.playedAt ? new Date(app.matchMeta.playedAt) : new Date();
    downloadPdnFile(app.matchMeta.reviewPdn, buildPdnFilename(revDate));
    dom.aiTelemetry.textContent = 'Archivo .pdn descargado';
    return;
  }

  const ctx = getActiveMatchContext();
  const aiLabel = AI_LEVELS[ctx.level]?.label || 'Intermedio';
  const practiceTitle =
    app.mode === 'practice'
      ? (PRACTICE_PUZZLES.find((p) => p.id === app.practiceId)?.title || null)
      : null;

  const pdnText = buildPdnString({
    moveHistory: app.state.moveHistory,
    initialBoard: app.initialBoard,
    initialTurn: app.initialTurn,
    gameStatus: app.gameStatus,
    playerSide: ctx.playerSide,
    aiLevelLabel: `${aiLabel} ~${ctx.aiElo}`,
    mode: app.mode,
    practiceTitle,
  });

  downloadPdnFile(pdnText, buildPdnFilename());
  dom.aiTelemetry.textContent = 'Archivo .pdn descargado';
}

// --- Registro de eventos ---
function bindEvents() {
  const handleFirstUserGesture = () => {
    unlockAudio();
  };
  document.addEventListener('pointerdown', handleFirstUserGesture, {
    once: true,
    capture: true,
    passive: true,
  });
  document.addEventListener('keydown', handleFirstUserGesture, {
    once: true,
    capture: true,
    passive: true,
  });

  dom.board.addEventListener('click', (e) => {
    const cell = e.target.closest('.cell-playable');
    if (!cell || !cell.dataset.sq) return;
    handleSquareClick(Number(cell.dataset.sq));
  });

  dom.selectLevel.addEventListener('change', () => {
    app.settings.level = dom.selectLevel.value;
    saveSettings(app.settings);
    renderControls();
    renderStatus();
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

  dom.btnUndo.addEventListener('click', undoLastHumanMove);

  dom.btnFlip.addEventListener('click', () => {
    const wasAnimating = app.isAnimating;
    if (wasAnimating) {
      cancelActiveAnimation();
    }
    app.perspective = app.perspective === WHITE ? BLACK : WHITE;
    if (wasAnimating) {
      renderAll();
      if (!app.analysis.open && !app.aiThinking) {
        triggerAiMoveIfNeeded();
      }
    } else {
      renderBoard();
    }
  });

  dom.btnNewGame.addEventListener('click', () => startNewMatch(app.settings.playerSide));
  dom.btnDownloadPdn.addEventListener('click', handleDownloadPdn);
  if (dom.btnSound) {
    dom.btnSound.addEventListener('click', () => {
      unlockAudio();
      app.settings.soundEnabled = !app.settings.soundEnabled;
      saveSettings(app.settings);
      syncSoundButton();
      if (app.settings.soundEnabled) {
        playMove();
      }
    });
  }
  if (dom.btnUiMode) {
    dom.btnUiMode.addEventListener('click', () => {
      const nextMode = app.settings.uiMode === 'dark' ? 'light' : 'dark';
      applyUiMode(nextMode, true);
    });
  }
  dom.btnAnalyze.addEventListener('click', startPostGameAnalysis);

  // Análisis post-partida
  dom.btnAnalysisClose.addEventListener('click', () => {
    if (app.analysis.running) {
      cancelPostGameAnalysis();
    } else {
      app.analysis.open = false;
      app.analysis.listOpen = false;
      app.analysis.pvPreviewStep = 0;
      renderAll();
    }
  });
  dom.btnAnalysisCancel.addEventListener('click', cancelPostGameAnalysis);
  dom.btnNavFirst.addEventListener('click', () => setAnalysisCursor(0));
  dom.btnNavPrev.addEventListener('click', () => setAnalysisCursor(app.analysis.cursor - 1));
  dom.btnNavNext.addEventListener('click', () => setAnalysisCursor(app.analysis.cursor + 1));
  dom.btnNavLast.addEventListener('click', () => {
    if (app.analysis.report) setAnalysisCursor(app.analysis.report.plies.length);
  });

  dom.btnAnalysisListToggle.addEventListener('click', () => {
    app.analysis.listOpen = !app.analysis.listOpen;
    renderAnalysisPanel();
  });

  dom.analysisMoveList.addEventListener('click', (e) => {
    const item = e.target.closest('[data-ply]');
    if (!item) return;
    if (window.matchMedia(MOBILE_MEDIA_QUERY).matches) {
      app.analysis.listOpen = false;
    }
    setAnalysisCursor(Number(item.dataset.ply));
  });

  dom.detailPvSteps.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-pv-step]');
    if (!btn) return;
    previewRecommendedPvStep(Number(btn.dataset.pvStep));
  });

  dom.btnPvReset.addEventListener('click', () => {
    app.analysis.pvPreviewStep = 0;
    app.analysis.pvPreviewStates = [];
    renderAll();
  });

  // Navegación por teclado en menú de temas y modo análisis
  document.addEventListener('keydown', (e) => {
    if (isThemeMenuOpen() && e.key === 'Escape') {
      e.preventDefault();
      closeThemeMenu(true);
      return;
    }

    if (!app.analysis.open || app.analysis.running || !app.analysis.report) return;
    if (document.querySelector('dialog[open]')) return;

    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setAnalysisCursor(app.analysis.cursor - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setAnalysisCursor(app.analysis.cursor + 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setAnalysisCursor(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setAnalysisCursor(app.analysis.report.plies.length);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (app.analysis.listOpen) {
        app.analysis.listOpen = false;
        renderAnalysisPanel();
      } else {
        app.analysis.open = false;
        app.analysis.pvPreviewStep = 0;
        renderAll();
      }
    }
  });

  // Selector desplegable de tema y modales
  if (dom.btnTheme) {
    dom.btnTheme.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleThemeMenu();
    });
    dom.btnTheme.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        openThemeMenu(true);
      }
    });
  }

  if (dom.themeMenu) {
    dom.themeMenu.addEventListener('click', (e) => {
      const item = e.target.closest('[data-theme-id]');
      if (!item) return;
      applyTheme(item.dataset.themeId, true);
      closeThemeMenu(true);
    });

    dom.themeMenu.addEventListener('keydown', (e) => {
      const items = Array.from(dom.themeMenu.querySelectorAll('[data-theme-id]'));
      if (items.length === 0) return;
      const idx = items.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        items[(idx + 1 + items.length) % items.length].focus();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        items[(idx - 1 + items.length) % items.length].focus();
      } else if (e.key === 'Home') {
        e.preventDefault();
        items[0].focus();
      } else if (e.key === 'End') {
        e.preventDefault();
        items[items.length - 1].focus();
      } else if (e.key === 'Tab') {
        closeThemeMenu(false);
      }
    });
  }

  document.addEventListener('click', (e) => {
    if (!isThemeMenuOpen()) return;
    if (dom.themePicker && !dom.themePicker.contains(e.target)) {
      closeThemeMenu(false);
    }
  });
  dom.btnRules.addEventListener('click', () => dom.rulesDialog.showModal());
  dom.btnPractice.addEventListener('click', () => {
    renderPracticeDialogList();
    dom.practiceDialog.showModal();
  });
  dom.btnStats.addEventListener('click', () => {
    disarmClearHistoryButton();
    app.history = loadGameHistory();
    renderStatsDialogTable();
    renderHistoryList();
    dom.statsDialog.showModal();
  });

  document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.closeDialog);
      if (target && typeof target.close === 'function') target.close();
    });
  });

  // Pestañas independientes por cada modal (Reglas y Estadísticas/Historial)
  document.querySelectorAll('.modal-dialog .tab-btn').forEach((tab) => {
    tab.addEventListener('click', () => {
      const dialog = tab.closest('.modal-dialog');
      if (!dialog) return;
      const selected = tab.dataset.tab;
      dialog.querySelectorAll('.tab-btn').forEach((t) => {
        const isActive = t.dataset.tab === selected;
        t.classList.toggle('active', isActive);
        t.setAttribute('aria-selected', String(isActive));
      });
      dialog.querySelectorAll('.tab-panel').forEach((panel) => {
        panel.classList.toggle('hidden', panel.id !== `tab-${selected}`);
      });
      if (selected === 'stats-history') {
        disarmClearHistoryButton();
        renderHistoryList();
      }
    });
  });

  // Acciones dentro del historial de partidas (Revisar, .pdn, borrar individual)
  if (dom.historyList) {
    dom.historyList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-history-action]');
      if (!btn) return;
      const action = btn.dataset.historyAction;
      const id = btn.dataset.historyId;
      if (!id) return;

      if (action === 'review') {
        reviewHistoryEntry(id);
      } else if (action === 'pdn') {
        const entry = app.history.find((item) => item.id === id);
        if (entry) {
          downloadPdnFile(entry.pdn, buildPdnFilename(new Date(entry.playedAt)));
          dom.aiTelemetry.textContent = 'Archivo .pdn descargado';
        }
      } else if (action === 'delete') {
        app.history = deleteGameHistoryEntry(id);
        if (app.matchMeta.historyId === id) {
          app.matchMeta.historyId = null;
        }
        renderHistoryList();
      }
    });
  }

  // Borrado completo del historial con confirmación táctil en 2 pulsaciones
  if (dom.btnClearHistory) {
    dom.btnClearHistory.addEventListener('click', () => {
      if (app.history.length === 0) return;
      if (!app.clearHistoryArmed) {
        app.clearHistoryArmed = true;
        dom.btnClearHistory.textContent = 'Confirmar borrado';
        app.clearHistoryTimer = window.setTimeout(disarmClearHistoryButton, 3500);
        return;
      }
      disarmClearHistoryButton();
      app.history = clearGameHistory();
      app.matchMeta.historyId = null;
      renderHistoryList();
    });
  }

  // Adaptar etiquetas del selector de IA al ancho de pantalla
  const compactSelectMql = window.matchMedia(COMPACT_SELECT_MEDIA_QUERY);
  if (typeof compactSelectMql.addEventListener === 'function') {
    compactSelectMql.addEventListener('change', syncLevelSelectLabels);
  } else if (typeof compactSelectMql.addListener === 'function') {
    compactSelectMql.addListener(syncLevelSelectLabels);
  }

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
    updateBoardSelection();
  });

  dom.btnPracticeReset.addEventListener('click', () => {
    if (app.practiceId) startPracticePuzzle(app.practiceId);
  });

  dom.btnPracticeExit.addEventListener('click', () => startNewMatch(WHITE));

  dom.btnResetStats.addEventListener('click', () => {
    app.stats = resetStats();
    renderStatsDialogTable();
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
  applyTheme(app.settings.theme, false);
  hydrateButtonIcons(document);
  applyUiMode(app.settings.uiMode, false);
  syncSoundButton();
  syncLevelSelectLabels();
  initWorker();
  bindEvents();

  const saved = loadActiveGame();
  if (saved) {
    app.state = saved.state;
    app.undoStack = saved.undoStack;
    app.settings.playerSide = saved.playerSide;
    app.settings.level = saved.level;
    app.perspective = saved.playerSide;
    app.mode = saved.mode;
    app.practiceId = resolvePracticeId(saved.practiceId);

    if (saved.initialBoard) {
      app.initialBoard = saved.initialBoard;
      app.initialTurn = saved.initialTurn;
    } else if (saved.mode === 'practice' && app.practiceId) {
      const puz = PRACTICE_PUZZLES.find((p) => p.id === app.practiceId);
      const initSt = puz ? createCustomState(puz.setup) : createInitialState();
      app.initialBoard = new Uint8Array(initSt.board);
      app.initialTurn = initSt.turn;
    } else {
      app.initialBoard = createInitialBoard();
      app.initialTurn = WHITE;
    }
  } else {
    app.perspective = app.settings.playerSide;
    app.initialBoard = createInitialBoard();
    app.initialTurn = WHITE;
  }

  refreshGameDerivedState();
  renderAll();
  triggerAiMoveIfNeeded();
  registerServiceWorker();
}

bootstrap();
