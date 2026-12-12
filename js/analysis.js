// Módulo de análisis post-partida para Damas Españolas
// Clasificación de jugadas por caída de evaluación y explicación causal basada en PV y factores reales del motor.

import {
  WHITE,
  BLACK,
  getPositionKey,
  getThreeVsOneStrongSide,
  createInitialState,
  createCustomState,
  generateLegalMoves,
  applyMove,
  getGameStatus,
  isSameMove,
} from './rules.js';
import {
  WIN_SCORE,
  WIN_THRESHOLD,
  evaluateBreakdown,
} from './engine.js';

export const AI_LEVEL_ELO = Object.freeze({
  beginner: 800,
  intermediate: 1250,
  hard: 1650,
  expert: 2000,
});

export function getAiLevelElo(level) {
  return AI_LEVEL_ELO[level] ?? AI_LEVEL_ELO.intermediate;
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function scoreToWinPercent(scoreSide) {
  let effective = scoreSide;
  if (scoreSide >= WIN_THRESHOLD) effective = 1200;
  else if (scoreSide <= -WIN_THRESHOLD) effective = -1200;
  else effective = clamp(scoreSide, -1200, 1200);
  const sigmoid = 2 / (1 + Math.exp(-0.00368208 * effective)) - 1;
  return 50 + 50 * sigmoid;
}

export function computeMoveAccuracy({ bestScoreSide, afterScoreSide, matchedBest = false }) {
  if (matchedBest) return 100;
  const bestIsWin = bestScoreSide >= WIN_THRESHOLD;
  const afterIsWin = afterScoreSide >= WIN_THRESHOLD;
  const bestIsLoss = bestScoreSide <= -WIN_THRESHOLD;
  const afterIsLoss = afterScoreSide <= -WIN_THRESHOLD;
  if ((bestIsWin && afterIsWin) || (bestIsLoss && afterIsLoss)) {
    return 100;
  }
  const winBefore = scoreToWinPercent(bestScoreSide);
  const winAfter = scoreToWinPercent(afterScoreSide);
  const winLoss = Math.max(0, winBefore - winAfter);
  if (winLoss <= 0) return 100;
  const acc = 103.1668 * Math.exp(-0.04354 * winLoss) - 3.1669;
  return clamp(acc, 0, 100);
}

// Calcula el porcentaje de precisión (0–100 %) por separado para Blancas y Negras,
// excluyendo jugadas únicas forzadas (p. ej. capturas obligatorias sin elección).
export function computeSideAccuracies(plies = []) {
  const sums = { [WHITE]: 0, [BLACK]: 0 };
  const counts = { [WHITE]: 0, [BLACK]: 0 };

  for (let i = 0; i < plies.length; i++) {
    const p = plies[i];
    if (!p || p.isForced) continue;
    const side = p.turn === BLACK ? BLACK : WHITE;
    let bestScoreSide = 0;
    let afterScoreSide = 0;
    if (
      typeof p.scoreBeforeWhite === 'number' &&
      typeof p.scoreAfterWhite === 'number' &&
      Number.isFinite(p.scoreBeforeWhite) &&
      Number.isFinite(p.scoreAfterWhite)
    ) {
      bestScoreSide = side === WHITE ? p.scoreBeforeWhite : -p.scoreBeforeWhite;
      afterScoreSide = side === WHITE ? p.scoreAfterWhite : -p.scoreAfterWhite;
    } else {
      afterScoreSide = -(Number.isFinite(p.evalLoss) ? Math.max(0, p.evalLoss) : 0);
    }

    const moveAcc = computeMoveAccuracy({
      bestScoreSide,
      afterScoreSide,
      matchedBest: Boolean(p.matchedBest),
    });
    sums[side] += moveAcc;
    counts[side] += 1;
  }

  const whiteAcc =
    counts[WHITE] > 0 ? clamp(Math.round(sums[WHITE] / counts[WHITE]), 0, 100) : null;
  const blackAcc =
    counts[BLACK] > 0 ? clamp(Math.round(sums[BLACK] / counts[BLACK]), 0, 100) : null;

  return {
    [WHITE]: whiteAcc,
    [BLACK]: blackAcc,
    white: whiteAcc,
    black: blackAcc,
    eligiblePlies: {
      [WHITE]: counts[WHITE],
      [BLACK]: counts[BLACK],
    },
  };
}

// Estima el Elo de rendimiento por partida (escala 500–2200) para jugador e IA
// tomando como base el Elo orientativo del nivel, resultado y precisión real de ambos bandos.
export function computePerformanceElo({
  aiLevel = 'intermediate',
  aiBaseElo = null,
  playerSide = WHITE,
  winner = 0,
  over = true,
  accuracyWhite = null,
  accuracyBlack = null,
} = {}) {
  const baseElo =
    typeof aiBaseElo === 'number' && Number.isFinite(aiBaseElo) && aiBaseElo >= 500
      ? Math.round(aiBaseElo)
      : getAiLevelElo(aiLevel);
  const pSide = playerSide === BLACK ? BLACK : WHITE;
  const expectedAcc = clamp(60 + (baseElo - 800) * 0.025, 55, 92);

  const rawPlayerAcc = pSide === WHITE ? accuracyWhite : accuracyBlack;
  const rawAiAcc = pSide === WHITE ? accuracyBlack : accuracyWhite;
  const playerAcc =
    typeof rawPlayerAcc === 'number' && Number.isFinite(rawPlayerAcc)
      ? clamp(rawPlayerAcc, 0, 100)
      : expectedAcc;
  const aiAcc =
    typeof rawAiAcc === 'number' && Number.isFinite(rawAiAcc)
      ? clamp(rawAiAcc, 0, 100)
      : expectedAcc;

  let playerScore = 0.5;
  if (over) {
    if (winner === pSide) playerScore = 1;
    else if (winner === WHITE || winner === BLACK) playerScore = 0;
  }
  const aiScore = 1 - playerScore;

  const playerElo = clamp(
    Math.round(
      baseElo +
        (playerScore - 0.5) * 260 +
        clamp((playerAcc - aiAcc) * 4.0, -180, 180) +
        clamp((playerAcc - expectedAcc) * 3.5, -180, 180)
    ),
    500,
    2200
  );

  const aiElo = clamp(
    Math.round(
      baseElo +
        (aiScore - 0.5) * 260 +
        clamp((aiAcc - playerAcc) * 4.0, -180, 180) +
        clamp((aiAcc - expectedAcc) * 3.5, -180, 180)
    ),
    500,
    2200
  );

  return {
    aiLevel,
    aiBaseElo: baseElo,
    playerSide: pSide,
    playerElo,
    aiElo,
    whiteElo: pSide === WHITE ? playerElo : aiElo,
    blackElo: pSide === BLACK ? playerElo : aiElo,
  };
}

export const MAX_PDN_BYTES = 256 * 1024; // 256 KB máx. en UTF-8
const MAX_PDN_FEN_LENGTH = 512;
const MAX_PDN_MOVES = 1000;
const CONTROL_CHAR_REGEX = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/;
const FORBIDDEN_HEADER_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function getUtf8ByteLength(text) {
  if (typeof TextEncoder === 'function') {
    return new TextEncoder().encode(text).length;
  }
  return text.length * 3;
}

export function validatePdnPlainText(pdnText) {
  if (typeof pdnText !== 'string') return false;
  if (pdnText.length > MAX_PDN_BYTES) return false;
  if (getUtf8ByteLength(pdnText) > MAX_PDN_BYTES) return false;
  if (CONTROL_CHAR_REGEX.test(pdnText)) return false;
  return true;
}

// Parsea una etiqueta FEN estándar PDN (ej. W:W1,2,K29:B21,K28) a un estado jugable
export function parsePdnFen(fen) {
  if (
    typeof fen !== 'string' ||
    !fen.trim() ||
    fen.length > MAX_PDN_FEN_LENGTH ||
    CONTROL_CHAR_REGEX.test(fen)
  ) {
    return createInitialState();
  }
  const parts = fen.trim().split(':');
  const turn = parts[0].toUpperCase() === 'B' ? BLACK : WHITE;
  const whitePawns = [];
  const whiteKings = [];
  const blackPawns = [];
  const blackKings = [];

  for (let i = 1; i < parts.length; i++) {
    const seg = parts[i].trim();
    if (!seg) continue;
    const color = seg[0].toUpperCase();
    if (color !== 'W' && color !== 'B') continue;
    const listStr = seg.slice(1).trim();
    if (!listStr) continue;
    const tokens = listStr.split(',');
    for (const rawTok of tokens) {
      const tok = rawTok.trim();
      if (!tok) continue;
      const isK = tok[0] === 'K' || tok[0] === 'k';
      const sq = Number.parseInt(isK ? tok.slice(1) : tok, 10);
      if (!Number.isInteger(sq) || sq < 1 || sq > 32) continue;
      if (color === 'W') {
        if (isK) whiteKings.push(sq);
        else whitePawns.push(sq);
      } else if (isK) {
        blackKings.push(sq);
      } else {
        blackPawns.push(sq);
      }
    }
  }

  return createCustomState({
    whitePawns,
    whiteKings,
    blackPawns,
    blackKings,
    turn,
  });
}

function matchPathExact(move, expectedPath) {
  if (!move || !Array.isArray(move.path) || !Array.isArray(expectedPath)) return false;
  if (move.path.length !== expectedPath.length) return false;
  for (let i = 0; i < expectedPath.length; i++) {
    if (move.path[i] !== expectedPath[i]) return false;
  }
  return true;
}

function moveMatchesToken(move, token) {
  if (move.notation === token) return true;
  if (move.isCapture && Array.isArray(move.path) && move.path.length > 2) {
    if (move.path.join('x') === token) return true;
  }
  return false;
}

// Reconstruye una partida completa a partir de una cadena PDN estándar (GameType 26)
export function parsePdnGame(pdnText, disambig = null) {
  if (!validatePdnPlainText(pdnText)) return null;

  const headers = Object.create(null);
  const text = pdnText;

  const tagRegex = /\[([A-Za-z0-9_]+)\s+"([^"]*)"\]/g;
  let match;
  while ((match = tagRegex.exec(text)) !== null) {
    const key = match[1];
    if (!FORBIDDEN_HEADER_KEYS.has(key)) {
      headers[key] = match[2];
    }
  }

  const initialState = headers.FEN ? parsePdnFen(headers.FEN) : createInitialState();
  const body = text
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/\$\d+/g, ' ');

  const rawTokens = body.trim().split(/\s+/).filter(Boolean);
  const moveTokens = [];
  let truncated = false;
  for (const tok of rawTokens) {
    if (/^\d+\.+$/.test(tok)) continue;
    if (tok === '...' || tok === '1-0' || tok === '0-1' || tok === '1/2-1/2' || tok === '*') {
      continue;
    }
    if (/^\d{1,2}[-x]\d{1,2}(?:x\d{1,2})*$/i.test(tok)) {
      if (moveTokens.length >= MAX_PDN_MOVES) {
        truncated = true;
        break;
      }
      moveTokens.push(tok.toLowerCase());
    }
  }

  let current = initialState;

  for (let i = 0; i < moveTokens.length; i++) {
    const tok = moveTokens[i];
    const legal = generateLegalMoves(current);
    let chosen = null;

    const hintPath = disambig && typeof disambig === 'object' ? disambig[i] : null;
    if (Array.isArray(hintPath) && hintPath.length >= 2) {
      chosen = legal.find((m) => matchPathExact(m, hintPath)) || null;
    }

    if (!chosen) {
      const matches = legal.filter((m) => moveMatchesToken(m, tok));
      if (matches.length === 1) {
        chosen = matches[0];
      } else if (matches.length > 1) {
        const nextTok = moveTokens[i + 1];
        if (nextTok) {
          chosen =
            matches.find((cand) => {
              const after = applyMove(current, cand);
              return generateLegalMoves(after).some((nm) => moveMatchesToken(nm, nextTok));
            }) || matches[0];
        } else {
          chosen = matches[0];
        }
      }
    }

    if (!chosen) {
      truncated = true;
      break;
    }
    current = applyMove(current, chosen);
  }

  return {
    headers,
    initialBoard: new Uint8Array(initialState.board),
    initialTurn: initialState.turn,
    moves: current.moveHistory,
    finalState: current,
    gameStatus: getGameStatus(current),
    truncated,
  };
}

export const MOVE_CATEGORIES = Object.freeze({
  optimal: { id: 'optimal', label: 'Óptima', short: 'Óptima' },
  inaccuracy: { id: 'inaccuracy', label: 'Imprecisión', short: 'Imprec.' },
  mistake: { id: 'mistake', label: 'Error', short: 'Error' },
  blunder: { id: 'blunder', label: 'Error grave', short: 'Grave' },
});

const FACTOR_META = Object.freeze([
  { key: 'material', label: 'Material', phraseBetter: 'conserva mejor balance material', phraseGood: 'mejora o asegura el material' },
  { key: 'promotion', label: 'Coronación', phraseBetter: 'impulsa la coronación y protege la fila base', phraseGood: 'favorece el avance hacia la coronación' },
  { key: 'mainDiagonal', label: 'Calle larga (1–32)', phraseBetter: 'refuerza el control de la calle larga (1–32)', phraseGood: 'controla la calle larga (1–32)' },
  { key: 'center', label: 'Centro', phraseBetter: 'consolida el dominio del centro (14, 15, 18, 19)', phraseGood: 'afianza las casillas centrales' },
  { key: 'mobility', label: 'Movilidad', phraseBetter: 'otorga mayor movilidad y evita piezas bloqueadas', phraseGood: 'mantiene buena movilidad de piezas' },
]);

function normalizeMoveObj(move) {
  if (!move) return null;
  return {
    from: move.from,
    to: move.to,
    path: Array.isArray(move.path) ? move.path.slice() : [move.from, move.to],
    captures: Array.isArray(move.captures) ? move.captures.slice() : [],
    isCapture: Boolean(move.isCapture),
    promotes: Boolean(move.promotes),
    notation: move.notation || `${move.from}${move.isCapture ? 'x' : '-'}${move.to}`,
  };
}

export function classifyMove({ bestScoreSide, afterScoreSide, isForced, matchedBest }) {
  if (isForced || matchedBest) {
    return { ...MOVE_CATEGORIES.optimal, evalLoss: 0 };
  }

  const bestIsWin = bestScoreSide >= WIN_THRESHOLD;
  const afterIsWin = afterScoreSide >= WIN_THRESHOLD;
  const bestIsLoss = bestScoreSide <= -WIN_THRESHOLD;
  const afterIsLoss = afterScoreSide <= -WIN_THRESHOLD;

  // Si la posición ya estaba perdidamente forzada antes y después, no penalizar injustamente
  if (bestIsLoss && afterIsLoss) {
    return { ...MOVE_CATEGORIES.optimal, evalLoss: 0 };
  }

  // Dejar escapar una victoria forzada o caer en una derrota forzada es Error grave
  if ((bestIsWin && !afterIsWin) || (!bestIsLoss && afterIsLoss)) {
    const rawLoss = Math.max(250, Math.round(bestScoreSide - afterScoreSide));
    return { ...MOVE_CATEGORIES.blunder, evalLoss: rawLoss };
  }

  const evalLoss = Math.max(0, Math.round(bestScoreSide - afterScoreSide));

  if (evalLoss < 25) {
    return { ...MOVE_CATEGORIES.optimal, evalLoss };
  }
  if (evalLoss < 75) {
    return { ...MOVE_CATEGORIES.inaccuracy, evalLoss };
  }
  if (evalLoss < 180) {
    return { ...MOVE_CATEGORIES.mistake, evalLoss };
  }
  return { ...MOVE_CATEGORIES.blunder, evalLoss };
}

function simulateLine(initialState, lineMoves, maxSteps) {
  let st = initialState;
  let stepsApplied = 0;
  for (let i = 0; i < lineMoves.length && stepsApplied < maxSteps; i++) {
    const m = lineMoves[i];
    if (!m) break;
    const legal = generateLegalMoves(st);
    const matched = legal.find((lm) => isSameMove(lm, m));
    if (!matched) break;
    st = applyMove(st, matched);
    stepsApplied++;
  }
  return { state: st, stepsApplied };
}

function formatEvalPawns(cp) {
  if (Math.abs(cp) >= WIN_THRESHOLD) {
    return cp > 0 ? 'victoria forzada' : 'derrota forzada';
  }
  const pawns = (cp / 100).toFixed(2);
  return `${cp >= 0 ? '+' : ''}${pawns} peones`;
}

function toSideBreakdown(bd, side) {
  const sign = side === WHITE ? 1 : -1;
  return {
    material: bd.material * sign,
    promotion: bd.promotion * sign,
    mainDiagonal: bd.mainDiagonal * sign,
    center: bd.center * sign,
    mobility: bd.mobility * sign,
    counts: bd.counts,
  };
}

export function buildCausalExplanation({
  stateBefore,
  playedMove,
  bestMove,
  bestPV,
  playedPV,
  side,
  classification,
  bestScoreSide,
  afterScoreSide,
  isForced,
}) {
  const pvLimit = Math.max(
    1,
    Math.min(
      5,
      Math.max(bestPV.length, playedPV.length)
    )
  );
  const equalDepth =
    bestPV.length > 0 && playedPV.length > 0
      ? Math.min(pvLimit, Math.max(2, Math.min(bestPV.length, playedPV.length)))
      : pvLimit;

  const beforeBd = toSideBreakdown(evaluateBreakdown(stateBefore.board), side);
  const playedSim = simulateLine(stateBefore, playedPV, equalDepth);
  const bestSim = simulateLine(stateBefore, bestPV, equalDepth);
  const playedBd = toSideBreakdown(evaluateBreakdown(playedSim.state.board), side);
  const bestBd = toSideBreakdown(evaluateBreakdown(bestSim.state.board), side);

  const isOptimal = classification.id === 'optimal';

  const factors = FACTOR_META.map((meta) => {
    const delta = isOptimal
      ? playedBd[meta.key] - beforeBd[meta.key]
      : bestBd[meta.key] - playedBd[meta.key];
    return {
      key: meta.key,
      label: meta.label,
      delta,
      playedValue: playedBd[meta.key],
      bestValue: bestBd[meta.key],
      phraseBetter: meta.phraseBetter,
      phraseGood: meta.phraseGood,
    };
  });

  const bestLineStr = bestPV.slice(0, 5).map((m) => m.notation).join(' ');
  const playedLineStr = playedPV.slice(0, 4).map((m) => m.notation).join(' ');

  if (isForced) {
    return {
      text: `Jugada única legal (${playedMove.notation}) por captura obligatoria o respuesta forzada. Continuación principal: ${bestLineStr || playedMove.notation}.`,
      factors,
      bestLineStr,
      playedLineStr,
    };
  }

  const ranked = factors
    .slice()
    .sort((a, b) => b.delta - a.delta);

  if (isOptimal) {
    const positives = ranked.filter((f) => f.delta >= 8).slice(0, 2);
    let reason;
    if (positives.length >= 2) {
      reason = `${positives[0].phraseGood} y ${positives[1].phraseGood}`;
    } else if (positives.length === 1) {
      reason = positives[0].phraseGood;
    } else {
      reason = 'mantiene el equilibrio táctico y posicional de la posición';
    }
    const text = `Jugada precisa (${playedMove.notation}): ${reason}. Variante esperada: ${bestLineStr || playedMove.notation}.`;
    return { text, factors, bestLineStr, playedLineStr };
  }

  // Imprecisión, Error o Error grave
  const lossText =
    bestScoreSide >= WIN_THRESHOLD && afterScoreSide < WIN_THRESHOLD
      ? 'deja escapar una victoria forzada'
      : bestScoreSide > -WIN_THRESHOLD && afterScoreSide <= -WIN_THRESHOLD
        ? 'permite una derrota forzada'
        : `cede ${(classification.evalLoss / 100).toFixed(2)} peones (${formatEvalPawns(bestScoreSide)} → ${formatEvalPawns(afterScoreSide)})`;

  const topGains = ranked.filter((f) => f.delta >= 8).slice(0, 3);
  let factorReason = '';
  if (topGains.length > 0) {
    const parts = topGains.map((f) => {
      if (f.key === 'material' && Math.abs(f.delta) >= 80) {
        const diffPawns = (f.delta / 100).toFixed(1);
        return `${f.phraseBetter} (+${diffPawns} p.)`;
      }
      return f.phraseBetter;
    });
    if (parts.length === 1) factorReason = parts[0];
    else if (parts.length === 2) factorReason = `${parts[0]} y ${parts[1]}`;
    else factorReason = `${parts[0]}, ${parts[1]} y ${parts[2]}`;
  } else {
    factorReason = 'evita concesiones tácticas en los siguientes tiempos';
  }

  const bestNotation = bestMove ? bestMove.notation : playedMove.notation;
  const text = `${playedMove.notation} ${lossText}. La alternativa ${bestNotation} (variante: ${bestLineStr}) ${factorReason}.`;

  return {
    text,
    factors,
    bestLineStr,
    playedLineStr,
  };
}

function buildStateFromBoard(board, turn) {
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

// Recorre toda la partida histórica en el Worker evaluando cada jugada a profundidad alta
export function analyzeFullGame(
  engine,
  {
    initialBoard,
    initialTurn = WHITE,
    moves = [],
    maxDepth = 10,
    timePerPlyMs = 340,
    onProgress = null,
  } = {}
) {
  engine.clearTT();

  // Reconstruir los estados históricos state_0 .. state_N
  const states = [buildStateFromBoard(initialBoard, initialTurn)];
  const playedMoves = [];

  for (let i = 0; i < moves.length; i++) {
    const prev = states[states.length - 1];
    const legal = generateLegalMoves(prev);
    const req = moves[i];
    const matched = legal.find((m) => isSameMove(m, req));
    if (!matched) break;
    playedMoves.push(normalizeMoveObj(matched));
    states.push(applyMove(prev, matched));
  }

  const totalPlies = playedMoves.length;
  const totalNodes = states.length;
  const nodeEvals = new Array(totalNodes);

  for (let k = 0; k < totalNodes; k++) {
    const st = states[k];
    const legal = generateLegalMoves(st);
    const status = getGameStatus(st, legal);

    if (status.over) {
      let scoreWhite = 0;
      if (status.winner === WHITE) scoreWhite = WIN_SCORE;
      else if (status.winner === BLACK) scoreWhite = -WIN_SCORE;
      nodeEvals[k] = {
        scoreWhite,
        bestMove: null,
        pv: [],
        depth: 0,
        isForced: false,
        terminal: true,
      };
    } else if (legal.length === 1 && k < totalPlies) {
      // Jugada forzada: se propagará la evaluación profunda desde k+1 para evitar ruido mid-captura
      nodeEvals[k] = {
        scoreWhite: 0,
        bestMove: normalizeMoveObj(legal[0]),
        pv: [normalizeMoveObj(legal[0])],
        depth: 0,
        isForced: true,
        terminal: false,
      };
    } else {
      const res = engine.searchBestMove(st, {
        level: 'expert',
        maxDepth,
        timeLimitMs: timePerPlyMs,
        useBook: false,
        disableRandom: true,
        pvMaxPlies: 6,
      });
      nodeEvals[k] = {
        scoreWhite: res.score,
        bestMove: normalizeMoveObj(res.move),
        pv: Array.isArray(res.pv) ? res.pv.map(normalizeMoveObj) : [],
        depth: res.depth,
        isForced: legal.length === 1,
        terminal: false,
      };
    }

    if (typeof onProgress === 'function') {
      onProgress({
        current: k + 1,
        total: totalNodes,
      });
    }
  }

  // Propagación hacia atrás para nodos con jugada única forzada
  for (let k = totalNodes - 2; k >= 0; k--) {
    if (nodeEvals[k].isForced && !nodeEvals[k].terminal) {
      const next = nodeEvals[k + 1];
      nodeEvals[k].scoreWhite = next.scoreWhite;
      nodeEvals[k].depth = next.depth;
      const forcedMove = nodeEvals[k].bestMove;
      nodeEvals[k].pv = [forcedMove, ...next.pv].slice(0, 6);
    }
  }

  // Clasificar y explicar cada jugada 1..N
  const summary = {
    total: totalPlies,
    optimal: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0,
    bySide: {
      [WHITE]: { optimal: 0, inaccuracy: 0, mistake: 0, blunder: 0 },
      [BLACK]: { optimal: 0, inaccuracy: 0, mistake: 0, blunder: 0 },
    },
  };

  const plies = [];

  for (let i = 0; i < totalPlies; i++) {
    const stateBefore = states[i];
    const side = stateBefore.turn;
    const playedMove = playedMoves[i];
    const evalBefore = nodeEvals[i];
    const evalAfter = nodeEvals[i + 1];

    const bestMove = evalBefore.bestMove || playedMove;
    const matchedBest = isSameMove(playedMove, bestMove);

    const bestScoreSide = side === WHITE ? evalBefore.scoreWhite : -evalBefore.scoreWhite;
    const afterScoreSide = side === WHITE ? evalAfter.scoreWhite : -evalAfter.scoreWhite;

    const classification = classifyMove({
      bestScoreSide,
      afterScoreSide,
      isForced: evalBefore.isForced,
      matchedBest,
    });

    summary[classification.id] += 1;
    summary.bySide[side][classification.id] += 1;

    const bestPV =
      evalBefore.pv.length > 0 ? evalBefore.pv : [bestMove];
    const playedPV = matchedBest
      ? bestPV
      : [playedMove, ...evalAfter.pv].slice(0, 6);

    const explanation = buildCausalExplanation({
      stateBefore,
      playedMove,
      bestMove,
      bestPV,
      playedPV,
      side,
      classification,
      bestScoreSide,
      afterScoreSide,
      isForced: evalBefore.isForced,
    });

    plies.push({
      ply: i + 1,
      moveNumber: Math.floor(i / 2) + 1,
      turn: side,
      playedMove,
      bestMove,
      matchedBest,
      isForced: evalBefore.isForced,
      scoreBeforeWhite: evalBefore.scoreWhite,
      scoreAfterWhite: evalAfter.scoreWhite,
      evalLoss: classification.evalLoss,
      category: classification.id,
      categoryLabel: classification.label,
      categoryShort: classification.short,
      depth: evalBefore.depth,
      bestPV,
      playedPV,
      explanation: explanation.text,
      factors: explanation.factors,
      bestLineStr: explanation.bestLineStr,
    });
  }

  const accuracy = computeSideAccuracies(plies);
  const finalStatus = getGameStatus(states[states.length - 1]);

  return {
    initialScoreWhite: nodeEvals[0] ? nodeEvals[0].scoreWhite : 0,
    initialBestMove: nodeEvals[0] ? nodeEvals[0].bestMove : null,
    initialBestPV: nodeEvals[0] ? nodeEvals[0].pv : [],
    plies,
    summary,
    accuracy,
    finalStatus,
  };
}
