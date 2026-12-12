// Persistencia local defensiva con localStorage (try/catch + validación estricta de esquema)

import { WHITE, BLACK } from './rules.js';

export const STORAGE_PREFIX = 'damas_espanolas_';

const KEYS = Object.freeze({
  SETTINGS: `${STORAGE_PREFIX}v1_settings`,
  STATS: `${STORAGE_PREFIX}v1_stats`,
  GAME: `${STORAGE_PREFIX}v1_game`,
  HISTORY: `${STORAGE_PREFIX}v1_history`,
});

export const MAX_HISTORY_GAMES = 50;

const VALID_LEVELS = new Set(['beginner', 'intermediate', 'hard', 'expert']);
const VALID_RESULTS = new Set(['win', 'loss', 'draw']);
const VALID_REASONS = new Set([
  'no_pieces',
  'no_moves',
  'draw_1v1_kings',
  'draw_3v1_12',
  'draw_repetition',
  'draw_40_moves',
]);
const LEVEL_DEFAULT_ELO = Object.freeze({
  beginner: 800,
  intermediate: 1250,
  hard: 1650,
  expert: 2000,
});
export const VALID_THEMES = Object.freeze(['classic', 'slate', 'blue', 'red', 'green', 'night', 'torneo']);
const VALID_THEME_SET = new Set(VALID_THEMES);
export const VALID_UI_MODES = Object.freeze(['light', 'dark']);
const VALID_UI_MODE_SET = new Set(VALID_UI_MODES);

export const DEFAULT_SETTINGS = Object.freeze({
  level: 'intermediate',
  tournamentMode: false,
  playerSide: WHITE,
  showNumbers: true,
  showEvalBar: true,
  showMoveSheet: true,
  theme: 'classic',
  uiMode: 'light',
  soundEnabled: true,
});

function createEmptyLevelStats() {
  return { wins: 0, losses: 0, draws: 0, streak: 0, bestStreak: 0 };
}

export function createDefaultStats() {
  return {
    beginner: createEmptyLevelStats(),
    intermediate: createEmptyLevelStats(),
    hard: createEmptyLevelStats(),
    expert: createEmptyLevelStats(),
  };
}

function safeReadJSON(key) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw || raw.length > 600_000) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function safeWriteJSON(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function safeRemove(key) {
  try {
    window.localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

function toNonNegInt(val) {
  return Number.isInteger(val) && val >= 0 && val < 1_000_000 ? val : 0;
}

export function loadSettings() {
  const raw = safeReadJSON(KEYS.SETTINGS);
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS };

  return {
    level: VALID_LEVELS.has(raw.level) ? raw.level : DEFAULT_SETTINGS.level,
    tournamentMode: typeof raw.tournamentMode === 'boolean' ? raw.tournamentMode : DEFAULT_SETTINGS.tournamentMode,
    playerSide: raw.playerSide === BLACK ? BLACK : WHITE,
    showNumbers: typeof raw.showNumbers === 'boolean' ? raw.showNumbers : DEFAULT_SETTINGS.showNumbers,
    showEvalBar: typeof raw.showEvalBar === 'boolean' ? raw.showEvalBar : DEFAULT_SETTINGS.showEvalBar,
    showMoveSheet: typeof raw.showMoveSheet === 'boolean' ? raw.showMoveSheet : DEFAULT_SETTINGS.showMoveSheet,
    theme: VALID_THEME_SET.has(raw.theme) ? raw.theme : DEFAULT_SETTINGS.theme,
    uiMode: VALID_UI_MODE_SET.has(raw.uiMode) ? raw.uiMode : DEFAULT_SETTINGS.uiMode,
    soundEnabled: typeof raw.soundEnabled === 'boolean' ? raw.soundEnabled : DEFAULT_SETTINGS.soundEnabled,
  };
}

export function saveSettings(settings) {
  const clean = {
    level: VALID_LEVELS.has(settings.level) ? settings.level : DEFAULT_SETTINGS.level,
    tournamentMode: Boolean(settings.tournamentMode),
    playerSide: settings.playerSide === BLACK ? BLACK : WHITE,
    showNumbers: Boolean(settings.showNumbers),
    showEvalBar: Boolean(settings.showEvalBar),
    showMoveSheet: typeof settings.showMoveSheet === 'boolean' ? settings.showMoveSheet : DEFAULT_SETTINGS.showMoveSheet,
    theme: VALID_THEME_SET.has(settings.theme) ? settings.theme : DEFAULT_SETTINGS.theme,
    uiMode: VALID_UI_MODE_SET.has(settings.uiMode) ? settings.uiMode : DEFAULT_SETTINGS.uiMode,
    soundEnabled: typeof settings.soundEnabled === 'boolean' ? settings.soundEnabled : DEFAULT_SETTINGS.soundEnabled,
  };
  return safeWriteJSON(KEYS.SETTINGS, clean);
}

export function loadStats() {
  const raw = safeReadJSON(KEYS.STATS);
  const stats = createDefaultStats();
  if (!raw || typeof raw !== 'object') return stats;

  for (const lvl of VALID_LEVELS) {
    const entry = raw[lvl];
    if (entry && typeof entry === 'object') {
      stats[lvl] = {
        wins: toNonNegInt(entry.wins),
        losses: toNonNegInt(entry.losses),
        draws: toNonNegInt(entry.draws),
        streak: toNonNegInt(entry.streak),
        bestStreak: toNonNegInt(entry.bestStreak),
      };
    }
  }
  return stats;
}

export function saveStats(stats) {
  return safeWriteJSON(KEYS.STATS, stats);
}

export function recordGameOutcome(level, outcome) {
  if (!VALID_LEVELS.has(level)) return loadStats();
  const stats = loadStats();
  const s = stats[level];

  if (outcome === 'win') {
    s.wins += 1;
    s.streak += 1;
    if (s.streak > s.bestStreak) s.bestStreak = s.streak;
  } else if (outcome === 'loss') {
    s.losses += 1;
    s.streak = 0;
  } else if (outcome === 'draw') {
    s.draws += 1;
    s.streak = 0;
  }

  saveStats(stats);
  return stats;
}

export function resetStats() {
  const fresh = createDefaultStats();
  saveStats(fresh);
  return fresh;
}

function validateSavedState(rawState) {
  if (!rawState || typeof rawState !== 'object') return null;
  if (!Array.isArray(rawState.board) || rawState.board.length !== 33) return null;

  const board = new Uint8Array(33);
  for (let i = 1; i <= 32; i++) {
    const v = rawState.board[i];
    if (!Number.isInteger(v) || v < 0 || v > 4) return null;
    board[i] = v;
  }

  const turn = rawState.turn === BLACK ? BLACK : (rawState.turn === WHITE ? WHITE : null);
  if (!turn) return null;

  const positionCounts = {};
  if (rawState.positionCounts && typeof rawState.positionCounts === 'object') {
    for (const [k, v] of Object.entries(rawState.positionCounts)) {
      if (typeof k === 'string' && k.length <= 32 && Number.isInteger(v) && v >= 1 && v <= 10) {
        positionCounts[k] = v;
      }
    }
  }

  const moveHistory = [];
  if (Array.isArray(rawState.moveHistory)) {
    for (const m of rawState.moveHistory.slice(0, 600)) {
      if (
        m &&
        typeof m === 'object' &&
        Number.isInteger(m.from) &&
        Number.isInteger(m.to) &&
        typeof m.notation === 'string' &&
        m.notation.length <= 16
      ) {
        moveHistory.push({
          from: m.from,
          to: m.to,
          path: Array.isArray(m.path) ? m.path.filter((x) => Number.isInteger(x) && x >= 1 && x <= 32) : [m.from, m.to],
          captures: Array.isArray(m.captures) ? m.captures.filter((x) => Number.isInteger(x) && x >= 1 && x <= 32) : [],
          isCapture: Boolean(m.isCapture),
          promotes: Boolean(m.promotes),
          turn: m.turn === BLACK ? BLACK : WHITE,
          notation: m.notation,
        });
      }
    }
  }

  const strongSide =
    rawState.threeVsOneStrongSide === WHITE || rawState.threeVsOneStrongSide === BLACK
      ? rawState.threeVsOneStrongSide
      : 0;

  return {
    board,
    turn,
    halfMoveClock: toNonNegInt(rawState.halfMoveClock),
    threeVsOneStrongSide: strongSide,
    threeVsOneMoves: toNonNegInt(rawState.threeVsOneMoves),
    positionCounts,
    moveHistory,
    lastMove: moveHistory.length > 0 ? moveHistory[moveHistory.length - 1] : null,
  };
}

function serializeState(state) {
  return {
    board: Array.from(state.board),
    turn: state.turn,
    halfMoveClock: state.halfMoveClock,
    threeVsOneStrongSide: state.threeVsOneStrongSide,
    threeVsOneMoves: state.threeVsOneMoves,
    positionCounts: state.positionCounts,
    moveHistory: state.moveHistory,
  };
}

function validateBoardArray(rawBoard) {
  if (!Array.isArray(rawBoard) || rawBoard.length !== 33) return null;
  const board = new Uint8Array(33);
  for (let i = 1; i <= 32; i++) {
    const v = rawBoard[i];
    if (!Number.isInteger(v) || v < 0 || v > 4) return null;
    board[i] = v;
  }
  return board;
}

export function saveActiveGame({
  state,
  initialBoard,
  initialTurn,
  undoStack,
  playerSide,
  level,
}) {
  if (!state) return false;
  const payload = {
    state: serializeState(state),
    initialBoard: initialBoard ? Array.from(initialBoard) : null,
    initialTurn: initialTurn === BLACK ? BLACK : WHITE,
    undoStack: Array.isArray(undoStack) ? undoStack.slice(-40).map(serializeState) : [],
    playerSide: playerSide === BLACK ? BLACK : WHITE,
    level: VALID_LEVELS.has(level) ? level : DEFAULT_SETTINGS.level,
    mode: 'match',
  };
  return safeWriteJSON(KEYS.GAME, payload);
}

export function loadActiveGame() {
  const raw = safeReadJSON(KEYS.GAME);
  if (!raw || typeof raw !== 'object') return null;

  // Migración silenciosa: si el usuario tenía guardado el modo Práctica (retirado en v18),
  // limpiar el estado obsoleto y redirigir al modo de juego estándar por defecto sin error.
  if (raw.mode === 'practice' || (typeof raw.practiceId === 'string' && raw.practiceId.length > 0)) {
    clearActiveGame();
    return null;
  }

  const state = validateSavedState(raw.state);
  if (!state) return null;

  const undoStack = [];
  if (Array.isArray(raw.undoStack)) {
    for (const item of raw.undoStack) {
      const valid = validateSavedState(item);
      if (valid) undoStack.push(valid);
    }
  }

  const initialBoard = validateBoardArray(raw.initialBoard);
  const initialTurn = raw.initialTurn === BLACK ? BLACK : WHITE;

  return {
    state,
    initialBoard,
    initialTurn,
    undoStack,
    playerSide: raw.playerSide === BLACK ? BLACK : WHITE,
    level: VALID_LEVELS.has(raw.level) ? raw.level : DEFAULT_SETTINGS.level,
    mode: 'match',
  };
}

export function clearActiveGame() {
  return safeRemove(KEYS.GAME);
}

// --- Historial persistente de partidas revisables (máx. 50 en localStorage) ---
function toNullableBoundedInt(val, min, max) {
  if (val === null || val === undefined) return null;
  if (typeof val !== 'number' || !Number.isFinite(val)) return null;
  const rounded = Math.round(val);
  if (rounded < min || rounded > max) return null;
  return rounded;
}

function validateDisambigMap(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const clean = {};
  let count = 0;
  for (const [k, path] of Object.entries(raw)) {
    const idx = Number.parseInt(k, 10);
    if (!Number.isInteger(idx) || idx < 0 || idx > 1000) continue;
    if (!Array.isArray(path) || path.length < 2 || path.length > 16) continue;
    const validPath = path.filter((sq) => Number.isInteger(sq) && sq >= 1 && sq <= 32);
    if (validPath.length !== path.length) continue;
    clean[idx] = validPath;
    count += 1;
    if (count >= 40) break;
  }
  return count > 0 ? clean : null;
}

function validateHistoryEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (typeof raw.id !== 'string' || !raw.id || raw.id.length > 64) return null;
  if (typeof raw.pdn !== 'string' || !raw.pdn.trim() || raw.pdn.length > 20_000) return null;

  const playedDate = new Date(raw.playedAt);
  const playedAt = Number.isNaN(playedDate.getTime())
    ? new Date().toISOString()
    : playedDate.toISOString();

  const level = VALID_LEVELS.has(raw.level) ? raw.level : DEFAULT_SETTINGS.level;
  const aiElo = toNullableBoundedInt(raw.aiElo, 500, 2500) ?? LEVEL_DEFAULT_ELO[level];
  const playerSide = raw.playerSide === BLACK ? BLACK : WHITE;
  const result = VALID_RESULTS.has(raw.result) ? raw.result : 'draw';
  const winner =
    raw.winner === WHITE || raw.winner === BLACK ? raw.winner : 0;
  const reason = VALID_REASONS.has(raw.reason) ? raw.reason : null;
  const pliesCount = toNonNegInt(raw.pliesCount);

  const accuracyWhite = toNullableBoundedInt(raw.accuracyWhite, 0, 100);
  const accuracyBlack = toNullableBoundedInt(raw.accuracyBlack, 0, 100);
  const playerElo = toNullableBoundedInt(raw.playerElo, 500, 2200);
  const aiPerfElo = toNullableBoundedInt(raw.aiPerfElo, 500, 2200);
  const disambig = validateDisambigMap(raw.disambig);

  const entry = {
    id: raw.id,
    playedAt,
    playerSide,
    level,
    aiElo,
    result,
    winner,
    reason,
    pliesCount,
    accuracyWhite,
    accuracyBlack,
    playerElo,
    aiPerfElo,
    pdn: raw.pdn,
  };
  if (disambig) {
    entry.disambig = disambig;
  }
  return entry;
}

function writeHistoryList(list) {
  let trimmed = list.slice(0, MAX_HISTORY_GAMES);
  while (trimmed.length >= 0) {
    if (safeWriteJSON(KEYS.HISTORY, trimmed)) return trimmed;
    if (trimmed.length === 0) return [];
    // Si la cuota de localStorage está llena, rotar las entradas más antiguas
    trimmed = trimmed.slice(0, trimmed.length - 1);
  }
  return [];
}

export function loadGameHistory() {
  const raw = safeReadJSON(KEYS.HISTORY);
  if (!Array.isArray(raw)) return [];
  const list = [];
  const seenIds = new Set();
  for (const item of raw) {
    const valid = validateHistoryEntry(item);
    if (valid && !seenIds.has(valid.id)) {
      seenIds.add(valid.id);
      list.push(valid);
      if (list.length >= MAX_HISTORY_GAMES) break;
    }
  }
  return list;
}

export function addGameHistoryEntry(rawEntry) {
  const withId = {
    ...rawEntry,
    id:
      typeof rawEntry?.id === 'string' && rawEntry.id
        ? rawEntry.id
        : `g_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    playedAt: rawEntry?.playedAt || new Date().toISOString(),
  };
  const valid = validateHistoryEntry(withId);
  if (!valid) return { entry: null, history: loadGameHistory() };

  const existing = loadGameHistory().filter((item) => item.id !== valid.id);
  const updated = writeHistoryList([valid, ...existing]);
  return { entry: valid, history: updated };
}

export function updateGameHistoryMetrics(
  id,
  { accuracyWhite = null, accuracyBlack = null, playerElo = null, aiPerfElo = null } = {}
) {
  if (typeof id !== 'string' || !id) return loadGameHistory();
  const list = loadGameHistory();
  const idx = list.findIndex((item) => item.id === id);
  if (idx === -1) return list;

  const updatedEntry = validateHistoryEntry({
    ...list[idx],
    accuracyWhite,
    accuracyBlack,
    playerElo,
    aiPerfElo,
  });
  if (!updatedEntry) return list;

  const nextList = list.slice();
  nextList[idx] = updatedEntry;
  return writeHistoryList(nextList);
}

export function deleteGameHistoryEntry(id) {
  if (typeof id !== 'string' || !id) return loadGameHistory();
  const nextList = loadGameHistory().filter((item) => item.id !== id);
  return writeHistoryList(nextList);
}

export function clearGameHistory() {
  return writeHistoryList([]);
}
