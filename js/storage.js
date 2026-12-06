// Persistencia local defensiva con localStorage (try/catch + validación estricta de esquema)

import { WHITE, BLACK } from './rules.js';

const KEYS = Object.freeze({
  SETTINGS: 'damas_espanolas_v1_settings',
  STATS: 'damas_espanolas_v1_stats',
  GAME: 'damas_espanolas_v1_game',
});

const VALID_LEVELS = new Set(['beginner', 'intermediate', 'hard', 'expert']);

export const DEFAULT_SETTINGS = Object.freeze({
  level: 'intermediate',
  tournamentMode: false,
  playerSide: WHITE,
  showNumbers: true,
  showEvalBar: true,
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
    if (!raw || raw.length > 200_000) return null;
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
  };
}

export function saveSettings(settings) {
  const clean = {
    level: VALID_LEVELS.has(settings.level) ? settings.level : DEFAULT_SETTINGS.level,
    tournamentMode: Boolean(settings.tournamentMode),
    playerSide: settings.playerSide === BLACK ? BLACK : WHITE,
    showNumbers: Boolean(settings.showNumbers),
    showEvalBar: Boolean(settings.showEvalBar),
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

export function saveActiveGame({ state, undoStack, playerSide, level, mode, practiceId }) {
  if (!state) return false;
  const payload = {
    state: serializeState(state),
    undoStack: Array.isArray(undoStack) ? undoStack.slice(-40).map(serializeState) : [],
    playerSide: playerSide === BLACK ? BLACK : WHITE,
    level: VALID_LEVELS.has(level) ? level : DEFAULT_SETTINGS.level,
    mode: mode === 'practice' ? 'practice' : 'match',
    practiceId: typeof practiceId === 'string' ? practiceId : null,
  };
  return safeWriteJSON(KEYS.GAME, payload);
}

export function loadActiveGame() {
  const raw = safeReadJSON(KEYS.GAME);
  if (!raw || typeof raw !== 'object') return null;

  const state = validateSavedState(raw.state);
  if (!state) return null;

  const undoStack = [];
  if (Array.isArray(raw.undoStack)) {
    for (const item of raw.undoStack) {
      const valid = validateSavedState(item);
      if (valid) undoStack.push(valid);
    }
  }

  return {
    state,
    undoStack,
    playerSide: raw.playerSide === BLACK ? BLACK : WHITE,
    level: VALID_LEVELS.has(raw.level) ? raw.level : DEFAULT_SETTINGS.level,
    mode: raw.mode === 'practice' ? 'practice' : 'match',
    practiceId: typeof raw.practiceId === 'string' ? raw.practiceId : null,
  };
}

export function clearActiveGame() {
  return safeRemove(KEYS.GAME);
}
