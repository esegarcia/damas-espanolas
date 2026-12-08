// Motor de IA competitivo para Damas Españolas
// Libro de aperturas clásico, Negamax + Alfa-Beta + PVS, Quiescence Search,
// Tabla de Transposición con Zobrist Hashing (64 bits), Killer Moves, History Heuristic
// e Iterative Deepening con gestión de tiempo.

import {
  EMPTY,
  W_PAWN,
  W_KING,
  B_PAWN,
  B_KING,
  WHITE,
  BLACK,
  SQ_ROW,
  SQ_COL,
  NEIGHBORS,
  RAYS,
  ZOBRIST_HI,
  ZOBRIST_LO,
  ZOBRIST_TURN_HI,
  ZOBRIST_TURN_LO,
  isKing,
  isPawn,
  isOwnPiece,
  isOpponentPiece,
  opponentOf,
  computeZobrist,
  zobristToString,
  createInitialState,
  generateLegalMovesFromBoard,
  hasAnyCapture,
  isOneVsOneKingsBoard,
  isOneVsOneKingsDraw,
  applyMove,
  findMoveByNotation,
} from './rules.js';

export const PAWN_VALUE = 100;
export const KING_VALUE = 340;
export const WIN_SCORE = 20000;
export const WIN_THRESHOLD = 18000;
const INF = 30000;
const MAX_PLY = 64;

const TT_BITS = 18;
const TT_SIZE = 1 << TT_BITS; // 262.144 entradas
const TT_MASK = TT_SIZE - 1;
const TT_EXACT = 1;
const TT_LOWER = 2;
const TT_UPPER = 3;

export const AI_LEVELS = Object.freeze({
  beginner: {
    id: 'beginner',
    label: 'Principiante',
    maxDepth: 2,
    timeLimitMs: 0,
    qMaxDepth: 2,
    useTT: false,
    useBook: false,
    maxBookPlies: 0,
    randomness: 65,
  },
  intermediate: {
    id: 'intermediate',
    label: 'Intermedio',
    maxDepth: 5,
    timeLimitMs: 0,
    qMaxDepth: 20,
    useTT: true,
    useBook: true,
    maxBookPlies: 2,
    randomness: 0,
  },
  hard: {
    id: 'hard',
    label: 'Difícil',
    maxDepth: 8,
    timeLimitMs: 0,
    qMaxDepth: 24,
    useTT: true,
    useBook: true,
    maxBookPlies: 6,
    randomness: 0,
  },
  expert: {
    id: 'expert',
    label: 'Experto',
    maxDepth: 20,
    timeLimitMs: 2500,
    tournamentTimeLimitMs: 5000,
    qMaxDepth: 24,
    useTT: true,
    useBook: true,
    maxBookPlies: 6,
    randomness: 0,
  },
});

// Tablas posicionales (PST) basadas en geometría española clásica:
// Gran diagonal / Calle larga: 1, 5, 10, 14, 19, 23, 28, 32
// Dobles calles: 4, 7, 11, 14, 18, 21, 25 y 8, 12, 15, 19, 22, 26, 29
// Centro clave: 14, 15, 18, 19
const MAIN_DIAG_MASK = new Uint8Array(33);
for (const sq of [1, 5, 10, 14, 19, 23, 28, 32]) MAIN_DIAG_MASK[sq] = 1;

const CENTER_MASK = new Uint8Array(33);
for (const sq of [14, 15, 18, 19]) CENTER_MASK[sq] = 2;
for (const sq of [10, 11, 22, 23]) CENTER_MASK[sq] = 1;

const EDGE_MASK = new Uint8Array(33);
for (const sq of [8, 9, 16, 17, 24, 25]) EDGE_MASK[sq] = 1;

const KING_PST = new Int16Array(33);
const PAWN_MID_WHITE = new Int16Array(33);
const PAWN_END_WHITE = new Int16Array(33);

(function initEvalTables() {
  const advanceMid = [0, 3, 8, 14, 22, 34, 52, 0];
  const advanceEnd = [0, 6, 14, 24, 38, 56, 82, 0];

  for (let sq = 1; sq <= 32; sq++) {
    const r = SQ_ROW[sq];
    const c = SQ_COL[sq];
    const centerDist = Math.abs(r - 3.5) + Math.abs(c - 3.5);

    // Dama: valora fuertemente la calle larga (1-32) y el centro
    let kVal = Math.round((7 - centerDist) * 4);
    if (MAIN_DIAG_MASK[sq]) {
      kVal += CENTER_MASK[sq] > 0 ? 30 : 20;
    }
    if (CENTER_MASK[sq] === 2) kVal += 12;
    else if (CENTER_MASK[sq] === 1) kVal += 6;
    if (EDGE_MASK[sq]) kVal -= 10;
    KING_PST[sq] = kVal;

    // Peón blanco (para peón negro se usa la casilla simétrica 33 - sq)
    let pMid = advanceMid[r];
    let pEnd = advanceEnd[r];
    if (CENTER_MASK[sq] === 2) {
      pMid += 16;
      pEnd += 8;
    } else if (CENTER_MASK[sq] === 1) {
      pMid += 10;
      pEnd += 5;
    }
    if (MAIN_DIAG_MASK[sq] && r >= 1 && r <= 5) {
      pMid += 8;
      pEnd += 6;
    }
    if (EDGE_MASK[sq]) {
      pMid -= 6;
      pEnd -= 3;
    }
    PAWN_MID_WHITE[sq] = pMid;
    PAWN_END_WHITE[sq] = pEnd;
  }
})();

// Libro de aperturas clásico español (validado automáticamente con rules.js)
export const BOOK_LINES = [
  // Apertura Real (10-14 23-19 14x23) y sus respuestas clásicas (27x20 y 28x19)
  { weight: 5, moves: ['10-14', '23-19', '14x23', '27x20', '6-10', '22-18'] },
  { weight: 4, moves: ['10-14', '23-19', '14x23', '27x20', '11-14', '22-18'] },
  { weight: 5, moves: ['10-14', '23-19', '14x23', '28x19', '6-10', '22-18'] },
  { weight: 4, moves: ['10-14', '23-19', '14x23', '28x19', '11-15', '27-23'] },
  { weight: 3, moves: ['10-14', '22-18', '11-15', '18x11', '7x14', '26-22'] },
  { weight: 2, moves: ['10-14', '21-17', '11-15', '22-18', '14x21', '25x18'] },
  // Salida Central / Simétrica (11-15)
  { weight: 4, moves: ['11-15', '22-18', '10-14', '18x11', '7x14', '26-22'] },
  { weight: 4, moves: ['11-15', '23-19', '7-11', '22-18', '15x22', '26x19'] },
  { weight: 3, moves: ['11-15', '22-18', '12-16', '21-17', '7-11', '26-22'] },
  // Salidas de flanco sólidas (9-13 y 12-16)
  { weight: 3, moves: ['9-13', '23-19', '5-9', '22-18', '13x22', '27x18'] },
  { weight: 2, moves: ['9-13', '22-18', '13x22', '26x19', '5-9', '27-22'] },
  { weight: 2, moves: ['12-16', '21-17', '11-15', '22-18', '8-12', '25-21'] },
];

const OPENING_BOOK = new Map();

(function buildOpeningBook() {
  for (const line of BOOK_LINES) {
    let state = createInitialState();
    for (let i = 0; i < line.moves.length; i++) {
      const notation = line.moves[i];
      const legal = findMoveByNotation(state, notation);
      if (!legal) break;

      const { hi, lo } = computeZobrist(state.board, state.turn);
      const key = zobristToString(hi, lo);
      let entries = OPENING_BOOK.get(key);
      if (!entries) {
        entries = [];
        OPENING_BOOK.set(key, entries);
      }
      const existing = entries.find((e) => e.notation === notation);
      if (existing) {
        existing.weight += line.weight;
      } else {
        entries.push({ notation, weight: line.weight, ply: i });
      }

      state = applyMove(state, legal);
    }
  }
})();

export function probeOpeningBook(board, turn, legalMoves, maxBookPlies = 6, currentPly = 0) {
  if (currentPly >= maxBookPlies) return null;
  const { hi, lo } = computeZobrist(board, turn);
  const entries = OPENING_BOOK.get(zobristToString(hi, lo));
  if (!entries || entries.length === 0) return null;

  const candidates = [];
  let totalWeight = 0;
  for (const entry of entries) {
    const match = legalMoves.find((m) => m.notation === entry.notation);
    if (match) {
      candidates.push({ move: match, weight: entry.weight });
      totalWeight += entry.weight;
    }
  }
  if (candidates.length === 0) return null;

  let pick = Math.random() * totalWeight;
  for (const c of candidates) {
    pick -= c.weight;
    if (pick <= 0) return c.move;
  }
  return candidates[0].move;
}

function hasAnyQuietMove(board, turn) {
  const dirStart = turn === WHITE ? 0 : 2;
  const dirEnd = dirStart + 2;
  for (let sq = 1; sq <= 32; sq++) {
    const p = board[sq];
    if (!isOwnPiece(p, turn)) continue;
    if (isKing(p)) {
      for (let d = 0; d < 4; d++) {
        const ray = RAYS[sq][d];
        if (ray.length > 0 && board[ray[0]] === EMPTY) return true;
      }
    } else {
      for (let d = dirStart; d < dirEnd; d++) {
        const to = NEIGHBORS[sq][d];
        if (to !== 0 && board[to] === EMPTY) return true;
      }
    }
  }
  return false;
}

// Función de evaluación posicional desglosada por factores (perspectiva de Blancas)
export function evaluateBreakdown(board) {
  let wPawns = 0;
  let wKings = 0;
  let bPawns = 0;
  let bKings = 0;

  const wPawnSqs = [];
  const bPawnSqs = [];
  const wKingSqs = [];
  const bKingSqs = [];

  for (let sq = 1; sq <= 32; sq++) {
    const p = board[sq];
    if (p === EMPTY) continue;
    if (p === W_PAWN) {
      wPawns++;
      wPawnSqs.push(sq);
    } else if (p === W_KING) {
      wKings++;
      wKingSqs.push(sq);
    } else if (p === B_PAWN) {
      bPawns++;
      bPawnSqs.push(sq);
    } else if (p === B_KING) {
      bKings++;
      bKingSqs.push(sq);
    }
  }

  const wTotal = wPawns + wKings;
  const bTotal = bPawns + bKings;
  if (wTotal === 0 || bTotal === 0) {
    const terminalScore = wTotal === 0 ? -WIN_SCORE : WIN_SCORE;
    return {
      material: terminalScore,
      promotion: 0,
      mainDiagonal: 0,
      center: 0,
      mobility: 0,
      total: terminalScore,
      counts: { wPawns, wKings, bPawns, bKings },
    };
  }

  const totalPieces = wTotal + bTotal;
  const egRatio = Math.max(0, Math.min(1, (20 - totalPieces) / 14));
  const mgRatio = 1 - egRatio;
  const advanceMid = [0, 3, 8, 14, 22, 34, 52, 0];
  const advanceEnd = [0, 6, 14, 24, 38, 56, 82, 0];

  // 1. Material + simplificación con ventaja clara
  let material = (wPawns - bPawns) * PAWN_VALUE + (wKings - bKings) * KING_VALUE;
  if (material >= 100) material += (24 - totalPieces) * 3;
  else if (material <= -100) material -= (24 - totalPieces) * 3;

  // 2. Coronación (avance de peones, peones francos y defensa de fila base)
  let promotion = 0;
  if (bPawns > 0) {
    const defScale = Math.min(1, bPawns / 5);
    let wBack = 0;
    if (board[2] === W_PAWN) wBack += 14;
    if (board[3] === W_PAWN) wBack += 14;
    if (board[2] === W_PAWN && board[3] === W_PAWN) wBack += 12;
    if (board[1] === W_PAWN) wBack += 12;
    if (board[4] === W_PAWN) wBack += 8;
    promotion += Math.round(wBack * defScale);
  }
  if (wPawns > 0) {
    const defScale = Math.min(1, wPawns / 5);
    let bBack = 0;
    if (board[30] === B_PAWN) bBack += 14;
    if (board[31] === B_PAWN) bBack += 14;
    if (board[30] === B_PAWN && board[31] === B_PAWN) bBack += 12;
    if (board[32] === B_PAWN) bBack += 12;
    if (board[29] === B_PAWN) bBack += 8;
    promotion -= Math.round(bBack * defScale);
  }

  let mainDiagonal = 0;
  let center = 0;
  let mobility = 0;

  // Peones blancos
  for (let i = 0; i < wPawnSqs.length; i++) {
    const sq = wPawnSqs[i];
    const r = SQ_ROW[sq];
    promotion += Math.round(advanceMid[r] * mgRatio + advanceEnd[r] * egRatio);

    if (CENTER_MASK[sq] === 2) center += Math.round(16 * mgRatio + 8 * egRatio);
    else if (CENTER_MASK[sq] === 1) center += Math.round(10 * mgRatio + 5 * egRatio);
    if (EDGE_MASK[sq]) center -= Math.round(6 * mgRatio + 3 * egRatio);

    if (MAIN_DIAG_MASK[sq] && r >= 1 && r <= 5) {
      mainDiagonal += Math.round(8 * mgRatio + 6 * egRatio);
    }

    let mob = 0;
    const n0 = NEIGHBORS[sq][0];
    const n1 = NEIGHBORS[sq][1];
    if (n0 !== 0) {
      if (board[n0] === EMPTY) mob++;
      else if (isOpponentPiece(board[n0], WHITE)) {
        const land = NEIGHBORS[n0][0];
        if (land !== 0 && board[land] === EMPTY) mob++;
      }
    }
    if (n1 !== 0) {
      if (board[n1] === EMPTY) mob++;
      else if (isOpponentPiece(board[n1], WHITE)) {
        const land = NEIGHBORS[n1][1];
        if (land !== 0 && board[land] === EMPTY) mob++;
      }
    }
    if (mob === 0) mobility -= 12;
    else mobility += mob * 3;

    if (r >= 3) {
      const c = SQ_COL[sq];
      let passed = true;
      for (let j = 0; j < bPawnSqs.length; j++) {
        const bsq = bPawnSqs[j];
        const br = SQ_ROW[bsq];
        if (br > r) {
          const distR = br - r;
          if (Math.abs(SQ_COL[bsq] - c) <= distR + 1) {
            passed = false;
            break;
          }
        }
      }
      if (passed) promotion += 18 + (r - 2) * 10;
    }
  }

  // Peones negros
  for (let i = 0; i < bPawnSqs.length; i++) {
    const sq = bPawnSqs[i];
    const sym = 33 - sq;
    const sr = SQ_ROW[sym];
    promotion -= Math.round(advanceMid[sr] * mgRatio + advanceEnd[sr] * egRatio);

    if (CENTER_MASK[sym] === 2) center -= Math.round(16 * mgRatio + 8 * egRatio);
    else if (CENTER_MASK[sym] === 1) center -= Math.round(10 * mgRatio + 5 * egRatio);
    if (EDGE_MASK[sym]) center += Math.round(6 * mgRatio + 3 * egRatio);

    if (MAIN_DIAG_MASK[sym] && sr >= 1 && sr <= 5) {
      mainDiagonal -= Math.round(8 * mgRatio + 6 * egRatio);
    }

    let mob = 0;
    const n2 = NEIGHBORS[sq][2];
    const n3 = NEIGHBORS[sq][3];
    if (n2 !== 0) {
      if (board[n2] === EMPTY) mob++;
      else if (isOpponentPiece(board[n2], BLACK)) {
        const land = NEIGHBORS[n2][2];
        if (land !== 0 && board[land] === EMPTY) mob++;
      }
    }
    if (n3 !== 0) {
      if (board[n3] === EMPTY) mob++;
      else if (isOpponentPiece(board[n3], BLACK)) {
        const land = NEIGHBORS[n3][3];
        if (land !== 0 && board[land] === EMPTY) mob++;
      }
    }
    if (mob === 0) mobility += 12;
    else mobility -= mob * 3;

    const r = SQ_ROW[sq];
    if (r <= 4) {
      const c = SQ_COL[sq];
      let passed = true;
      for (let j = 0; j < wPawnSqs.length; j++) {
        const wsq = wPawnSqs[j];
        const wr = SQ_ROW[wsq];
        if (wr < r) {
          const distR = r - wr;
          if (Math.abs(SQ_COL[wsq] - c) <= distR + 1) {
            passed = false;
            break;
          }
        }
      }
      if (passed) promotion -= 18 + (5 - r) * 10;
    }
  }

  // Damas blancas
  for (let i = 0; i < wKingSqs.length; i++) {
    const sq = wKingSqs[i];
    const centerDist = Math.abs(SQ_ROW[sq] - 3.5) + Math.abs(SQ_COL[sq] - 3.5);
    center += Math.round((7 - centerDist) * 4);
    if (CENTER_MASK[sq] === 2) center += 12;
    else if (CENTER_MASK[sq] === 1) center += 6;
    if (EDGE_MASK[sq]) center -= 10;
    if (MAIN_DIAG_MASK[sq]) {
      mainDiagonal += CENTER_MASK[sq] > 0 ? 30 : 20;
    }

    let reach = 0;
    for (let d = 0; d < 4; d++) {
      const ray = RAYS[sq][d];
      for (let k = 0; k < ray.length; k++) {
        if (board[ray[k]] === EMPTY) reach++;
        else break;
      }
    }
    if (reach === 0) mobility -= 45;
    else if (reach === 1) mobility -= 18;
    else mobility += Math.min(reach, 9) * 3;
  }

  // Damas negras
  for (let i = 0; i < bKingSqs.length; i++) {
    const sq = bKingSqs[i];
    const centerDist = Math.abs(SQ_ROW[sq] - 3.5) + Math.abs(SQ_COL[sq] - 3.5);
    center -= Math.round((7 - centerDist) * 4);
    if (CENTER_MASK[sq] === 2) center -= 12;
    else if (CENTER_MASK[sq] === 1) center -= 6;
    if (EDGE_MASK[sq]) center += 10;
    if (MAIN_DIAG_MASK[sq]) {
      mainDiagonal -= CENTER_MASK[sq] > 0 ? 30 : 20;
    }

    let reach = 0;
    for (let d = 0; d < 4; d++) {
      const ray = RAYS[sq][d];
      for (let k = 0; k < ray.length; k++) {
        if (board[ray[k]] === EMPTY) reach++;
        else break;
      }
    }
    if (reach === 0) mobility += 45;
    else if (reach === 1) mobility += 18;
    else mobility -= Math.min(reach, 9) * 3;
  }

  // Heurística de finales de damas
  if (wPawns === 0 && bPawns === 0 && wKings !== bKings) {
    if (wKings > bKings && bKingSqs.length === 1) {
      const target = bKingSqs[0];
      const tr = SQ_ROW[target];
      const tc = SQ_COL[target];
      center += Math.round((Math.abs(tr - 3.5) + Math.abs(tc - 3.5)) * 7);
      if (!MAIN_DIAG_MASK[target]) mainDiagonal += 25;
      for (let i = 0; i < wKingSqs.length; i++) {
        const k = wKingSqs[i];
        const dist = Math.abs(SQ_ROW[k] - tr) + Math.abs(SQ_COL[k] - tc);
        mobility += (14 - dist) * 3;
      }
    } else if (bKings > wKings && wKingSqs.length === 1) {
      const target = wKingSqs[0];
      const tr = SQ_ROW[target];
      const tc = SQ_COL[target];
      center -= Math.round((Math.abs(tr - 3.5) + Math.abs(tc - 3.5)) * 7);
      if (!MAIN_DIAG_MASK[target]) mainDiagonal -= 25;
      for (let i = 0; i < bKingSqs.length; i++) {
        const k = bKingSqs[i];
        const dist = Math.abs(SQ_ROW[k] - tr) + Math.abs(SQ_COL[k] - tc);
        mobility -= (14 - dist) * 3;
      }
    }
  }

  return {
    material,
    promotion,
    mainDiagonal,
    center,
    mobility,
    total: material + promotion + mainDiagonal + center + mobility,
    counts: { wPawns, wKings, bPawns, bKings },
  };
}

// Función de evaluación posicional desde la perspectiva de `turn`
export function evaluatePosition(board, turn) {
  let wPawns = 0;
  let wKings = 0;
  let bPawns = 0;
  let bKings = 0;

  const wPawnSqs = [];
  const bPawnSqs = [];
  const wKingSqs = [];
  const bKingSqs = [];

  for (let sq = 1; sq <= 32; sq++) {
    const p = board[sq];
    if (p === EMPTY) continue;
    if (p === W_PAWN) {
      wPawns++;
      wPawnSqs.push(sq);
    } else if (p === W_KING) {
      wKings++;
      wKingSqs.push(sq);
    } else if (p === B_PAWN) {
      bPawns++;
      bPawnSqs.push(sq);
    } else if (p === B_KING) {
      bKings++;
      bKingSqs.push(sq);
    }
  }

  const wTotal = wPawns + wKings;
  const bTotal = bPawns + bKings;
  if (wTotal === 0) return turn === WHITE ? -WIN_SCORE : WIN_SCORE;
  if (bTotal === 0) return turn === BLACK ? -WIN_SCORE : WIN_SCORE;

  const totalPieces = wTotal + bTotal;
  // Factor de final: 0 en apertura (24 piezas), 1 en final (<= 6 piezas)
  const egRatio = Math.max(0, Math.min(1, (20 - totalPieces) / 14));
  const mgRatio = 1 - egRatio;

  let scoreWhite = (wPawns - bPawns) * PAWN_VALUE + (wKings - bKings) * KING_VALUE;

  // Bonificación por simplificación cuando hay ventaja material clara
  const matDiff = (wPawns - bPawns) * PAWN_VALUE + (wKings - bKings) * KING_VALUE;
  if (matDiff >= 100) {
    scoreWhite += (24 - totalPieces) * 3;
  } else if (matDiff <= -100) {
    scoreWhite -= (24 - totalPieces) * 3;
  }

  // Conservación de la fila base defensiva (mientras el rival conserve peones)
  if (bPawns > 0) {
    const defScale = Math.min(1, bPawns / 5);
    let wBack = 0;
    if (board[2] === W_PAWN) wBack += 14;
    if (board[3] === W_PAWN) wBack += 14;
    if (board[2] === W_PAWN && board[3] === W_PAWN) wBack += 12;
    if (board[1] === W_PAWN) wBack += 12;
    if (board[4] === W_PAWN) wBack += 8;
    scoreWhite += Math.round(wBack * defScale);
  }
  if (wPawns > 0) {
    const defScale = Math.min(1, wPawns / 5);
    let bBack = 0;
    if (board[30] === B_PAWN) bBack += 14;
    if (board[31] === B_PAWN) bBack += 14;
    if (board[30] === B_PAWN && board[31] === B_PAWN) bBack += 12;
    if (board[32] === B_PAWN) bBack += 12;
    if (board[29] === B_PAWN) bBack += 8;
    scoreWhite -= Math.round(bBack * defScale);
  }

  // Evaluación de peones blancos (PST, movilidad, bloqueados y peones francos)
  for (let i = 0; i < wPawnSqs.length; i++) {
    const sq = wPawnSqs[i];
    scoreWhite += Math.round(PAWN_MID_WHITE[sq] * mgRatio + PAWN_END_WHITE[sq] * egRatio);

    // Movilidad y detección de peón aprisionado/bloqueado
    let mob = 0;
    const n0 = NEIGHBORS[sq][0];
    const n1 = NEIGHBORS[sq][1];
    if (n0 !== 0) {
      if (board[n0] === EMPTY) mob++;
      else if (isOpponentPiece(board[n0], WHITE)) {
        const land = NEIGHBORS[n0][0];
        if (land !== 0 && board[land] === EMPTY) mob++;
      }
    }
    if (n1 !== 0) {
      if (board[n1] === EMPTY) mob++;
      else if (isOpponentPiece(board[n1], WHITE)) {
        const land = NEIGHBORS[n1][1];
        if (land !== 0 && board[land] === EMPTY) mob++;
      }
    }
    if (mob === 0) scoreWhite -= 12;
    else scoreWhite += mob * 3;

    // Peón franco (pasado): avanzado y sin peones rivales en su cono de coronación
    const r = SQ_ROW[sq];
    if (r >= 3) {
      const c = SQ_COL[sq];
      let passed = true;
      for (let j = 0; j < bPawnSqs.length; j++) {
        const bsq = bPawnSqs[j];
        const br = SQ_ROW[bsq];
        if (br > r) {
          const distR = br - r;
          if (Math.abs(SQ_COL[bsq] - c) <= distR + 1) {
            passed = false;
            break;
          }
        }
      }
      if (passed) {
        scoreWhite += 18 + (r - 2) * 10;
      }
    }
  }

  // Evaluación de peones negros (simetría 33 - sq)
  for (let i = 0; i < bPawnSqs.length; i++) {
    const sq = bPawnSqs[i];
    const sym = 33 - sq;
    scoreWhite -= Math.round(PAWN_MID_WHITE[sym] * mgRatio + PAWN_END_WHITE[sym] * egRatio);

    let mob = 0;
    const n2 = NEIGHBORS[sq][2];
    const n3 = NEIGHBORS[sq][3];
    if (n2 !== 0) {
      if (board[n2] === EMPTY) mob++;
      else if (isOpponentPiece(board[n2], BLACK)) {
        const land = NEIGHBORS[n2][2];
        if (land !== 0 && board[land] === EMPTY) mob++;
      }
    }
    if (n3 !== 0) {
      if (board[n3] === EMPTY) mob++;
      else if (isOpponentPiece(board[n3], BLACK)) {
        const land = NEIGHBORS[n3][3];
        if (land !== 0 && board[land] === EMPTY) mob++;
      }
    }
    if (mob === 0) scoreWhite += 12;
    else scoreWhite -= mob * 3;

    const r = SQ_ROW[sq];
    if (r <= 4) {
      const c = SQ_COL[sq];
      let passed = true;
      for (let j = 0; j < wPawnSqs.length; j++) {
        const wsq = wPawnSqs[j];
        const wr = SQ_ROW[wsq];
        if (wr < r) {
          const distR = r - wr;
          if (Math.abs(SQ_COL[wsq] - c) <= distR + 1) {
            passed = false;
            break;
          }
        }
      }
      if (passed) {
        scoreWhite -= 18 + (5 - r) * 10;
      }
    }
  }

  // Evaluación de damas blancas (calle larga, centro, movilidad, atrapamiento)
  for (let i = 0; i < wKingSqs.length; i++) {
    const sq = wKingSqs[i];
    scoreWhite += KING_PST[sq];

    let reach = 0;
    for (let d = 0; d < 4; d++) {
      const ray = RAYS[sq][d];
      for (let k = 0; k < ray.length; k++) {
        if (board[ray[k]] === EMPTY) reach++;
        else break;
      }
    }
    if (reach === 0) scoreWhite -= 45;
    else if (reach === 1) scoreWhite -= 18;
    else scoreWhite += Math.min(reach, 9) * 3;
  }

  // Evaluación de damas negras
  for (let i = 0; i < bKingSqs.length; i++) {
    const sq = bKingSqs[i];
    scoreWhite -= KING_PST[sq];

    let reach = 0;
    for (let d = 0; d < 4; d++) {
      const ray = RAYS[sq][d];
      for (let k = 0; k < ray.length; k++) {
        if (board[ray[k]] === EMPTY) reach++;
        else break;
      }
    }
    if (reach === 0) scoreWhite += 45;
    else if (reach === 1) scoreWhite += 18;
    else scoreWhite -= Math.min(reach, 9) * 3;
  }

  // Heurística de finales de damas (ej. 3D vs 1D o 2D vs 1D): acorralar y controlar la calle larga
  if (wPawns === 0 && bPawns === 0 && wKings !== bKings) {
    if (wKings > bKings && bKingSqs.length === 1) {
      const target = bKingSqs[0];
      const tr = SQ_ROW[target];
      const tc = SQ_COL[target];
      // Premiar empujar a la dama solitaria lejos del centro y fuera de la calle larga
      const edgePush = Math.round((Math.abs(tr - 3.5) + Math.abs(tc - 3.5)) * 7);
      scoreWhite += edgePush;
      if (!MAIN_DIAG_MASK[target]) scoreWhite += 25;
      for (let i = 0; i < wKingSqs.length; i++) {
        const k = wKingSqs[i];
        const dist = Math.abs(SQ_ROW[k] - tr) + Math.abs(SQ_COL[k] - tc);
        scoreWhite += (14 - dist) * 3;
      }
    } else if (bKings > wKings && wKingSqs.length === 1) {
      const target = wKingSqs[0];
      const tr = SQ_ROW[target];
      const tc = SQ_COL[target];
      const edgePush = Math.round((Math.abs(tr - 3.5) + Math.abs(tc - 3.5)) * 7);
      scoreWhite -= edgePush;
      if (!MAIN_DIAG_MASK[target]) scoreWhite -= 25;
      for (let i = 0; i < bKingSqs.length; i++) {
        const k = bKingSqs[i];
        const dist = Math.abs(SQ_ROW[k] - tr) + Math.abs(SQ_COL[k] - tc);
        scoreWhite -= (14 - dist) * 3;
      }
    }
  }

  return turn === WHITE ? scoreWhite : -scoreWhite;
}

function captureSignature(move) {
  let sig = move.captures.length;
  for (let i = 0; i < move.captures.length; i++) {
    sig = ((sig * 37) + move.captures[i]) & 0xffff;
  }
  return sig;
}

export class DraughtsEngine {
  constructor() {
    this.ttKeyHi = new Uint32Array(TT_SIZE);
    this.ttKeyLo = new Uint32Array(TT_SIZE);
    this.ttDepth = new Int8Array(TT_SIZE);
    this.ttFlag = new Uint8Array(TT_SIZE);
    this.ttScore = new Int16Array(TT_SIZE);
    this.ttFrom = new Uint8Array(TT_SIZE);
    this.ttTo = new Uint8Array(TT_SIZE);
    this.ttCapSig = new Uint16Array(TT_SIZE);
    this.ttGen = new Uint8Array(TT_SIZE);
    this.generation = 1;

    this.killersFrom = Array.from({ length: MAX_PLY }, () => new Uint8Array(2));
    this.killersTo = Array.from({ length: MAX_PLY }, () => new Uint8Array(2));
    this.history = [null, new Int32Array(33 * 33), new Int32Array(33 * 33)];

    this.pathHi = new Uint32Array(MAX_PLY + 32);
    this.pathLo = new Uint32Array(MAX_PLY + 32);

    this.resetStats();
    this.clearTT();
  }

  clearTT() {
    this.ttDepth.fill(-1);
    this.ttFlag.fill(0);
    this.generation = 1;
  }

  resetStats() {
    this.nodes = 0;
    this.qNodes = 0;
    this.ttHits = 0;
    this.ttCutoffs = 0;
    this.aborted = false;
    this.deadline = 0;
  }

  clearHeuristics() {
    for (let i = 0; i < MAX_PLY; i++) {
      this.killersFrom[i][0] = 0;
      this.killersFrom[i][1] = 0;
      this.killersTo[i][0] = 0;
      this.killersTo[i][1] = 0;
    }
    this.history[WHITE].fill(0);
    this.history[BLACK].fill(0);
  }

  isTimeUp() {
    if (this.deadline === 0) return false;
    if ((this.nodes & 2047) === 0 && performance.now() >= this.deadline) {
      this.aborted = true;
    }
    return this.aborted;
  }

  probeTT(hi, lo, depth, alpha, beta, ply) {
    const idx = (lo ^ (hi >>> 5)) & TT_MASK;
    if (this.ttFlag[idx] === 0) return null;
    if (this.ttKeyHi[idx] !== hi || this.ttKeyLo[idx] !== lo) return null;

    this.ttHits++;
    const ttFrom = this.ttFrom[idx];
    const ttTo = this.ttTo[idx];
    const ttCapSig = this.ttCapSig[idx];

    if (this.ttDepth[idx] >= depth) {
      let score = this.ttScore[idx];
      if (score > WIN_THRESHOLD) score -= ply;
      else if (score < -WIN_THRESHOLD) score += ply;

      const flag = this.ttFlag[idx];
      if (flag === TT_EXACT) {
        this.ttCutoffs++;
        return { cutoff: true, score, ttFrom, ttTo, ttCapSig };
      }
      if (flag === TT_LOWER && score >= beta) {
        this.ttCutoffs++;
        return { cutoff: true, score, ttFrom, ttTo, ttCapSig };
      }
      if (flag === TT_UPPER && score <= alpha) {
        this.ttCutoffs++;
        return { cutoff: true, score, ttFrom, ttTo, ttCapSig };
      }
    }

    return { cutoff: false, score: 0, ttFrom, ttTo, ttCapSig };
  }

  storeTT(hi, lo, depth, flag, score, move, ply) {
    const idx = (lo ^ (hi >>> 5)) & TT_MASK;
    const sameKey = this.ttFlag[idx] !== 0 && this.ttKeyHi[idx] === hi && this.ttKeyLo[idx] === lo;
    const replace =
      this.ttFlag[idx] === 0 ||
      this.ttGen[idx] !== this.generation ||
      sameKey ||
      depth >= this.ttDepth[idx];

    if (!replace) return;

    let storeScore = score;
    if (storeScore > WIN_THRESHOLD) storeScore += ply;
    else if (storeScore < -WIN_THRESHOLD) storeScore -= ply;

    this.ttKeyHi[idx] = hi;
    this.ttKeyLo[idx] = lo;
    this.ttDepth[idx] = depth;
    this.ttFlag[idx] = flag;
    this.ttScore[idx] = storeScore;
    this.ttGen[idx] = this.generation;
    if (move) {
      this.ttFrom[idx] = move.from;
      this.ttTo[idx] = move.to;
      this.ttCapSig[idx] = captureSignature(move);
    } else {
      this.ttFrom[idx] = 0;
      this.ttTo[idx] = 0;
      this.ttCapSig[idx] = 0;
    }
  }

  orderMoves(moves, board, turn, ply, ttFrom, ttTo, ttCapSig) {
    const n = moves.length;
    if (n <= 1) return moves;

    const kFrom0 = ply < MAX_PLY ? this.killersFrom[ply][0] : 0;
    const kTo0 = ply < MAX_PLY ? this.killersTo[ply][0] : 0;
    const kFrom1 = ply < MAX_PLY ? this.killersFrom[ply][1] : 0;
    const kTo1 = ply < MAX_PLY ? this.killersTo[ply][1] : 0;
    const hist = this.history[turn];

    const scores = new Int32Array(n);
    for (let i = 0; i < n; i++) {
      const m = moves[i];
      let s = 0;
      if (m.from === ttFrom && m.to === ttTo && captureSignature(m) === ttCapSig) {
        s = 2_000_000;
      } else if (m.isCapture) {
        let capVal = 0;
        for (let j = 0; j < m.captures.length; j++) {
          capVal += isKing(board[m.captures[j]]) ? 340 : 100;
        }
        s = 1_000_000 + capVal * 10 + (m.promotes ? 5000 : 0);
      } else if (m.promotes) {
        s = 900_000;
      } else if (m.from === kFrom0 && m.to === kTo0) {
        s = 800_000;
      } else if (m.from === kFrom1 && m.to === kTo1) {
        s = 750_000;
      } else {
        s = hist[m.from * 33 + m.to];
        if (CENTER_MASK[m.to] === 2) s += 80;
        else if (MAIN_DIAG_MASK[m.to]) s += 50;
      }
      scores[i] = s;
    }

    // Insertion sort (óptimo para el factor de ramificación típico de damas: 4-14 jugadas)
    for (let i = 1; i < n; i++) {
      const keyScore = scores[i];
      const keyMove = moves[i];
      let j = i - 1;
      while (j >= 0 && scores[j] < keyScore) {
        scores[j + 1] = scores[j];
        moves[j + 1] = moves[j];
        j--;
      }
      scores[j + 1] = keyScore;
      moves[j + 1] = keyMove;
    }
    return moves;
  }

  recordKiller(ply, move) {
    if (ply >= MAX_PLY || move.isCapture) return;
    if (this.killersFrom[ply][0] !== move.from || this.killersTo[ply][0] !== move.to) {
      this.killersFrom[ply][1] = this.killersFrom[ply][0];
      this.killersTo[ply][1] = this.killersTo[ply][0];
      this.killersFrom[ply][0] = move.from;
      this.killersTo[ply][0] = move.to;
    }
  }

  makeMoveInPlace(board, move, turn, hi, lo, undo) {
    const movingPiece = board[move.from];
    undo.movingPiece = movingPiece;
    undo.capCount = move.captures.length;

    board[move.from] = EMPTY;
    hi = (hi ^ ZOBRIST_HI[move.from][movingPiece]) >>> 0;
    lo = (lo ^ ZOBRIST_LO[move.from][movingPiece]) >>> 0;

    for (let i = 0; i < undo.capCount; i++) {
      const cSq = move.captures[i];
      const cPiece = board[cSq];
      undo.capPieces[i] = cPiece;
      board[cSq] = EMPTY;
      hi = (hi ^ ZOBRIST_HI[cSq][cPiece]) >>> 0;
      lo = (lo ^ ZOBRIST_LO[cSq][cPiece]) >>> 0;
    }

    const finalPiece = move.promotes ? (turn === WHITE ? W_KING : B_KING) : movingPiece;
    board[move.to] = finalPiece;
    hi = (hi ^ ZOBRIST_HI[move.to][finalPiece]) >>> 0;
    lo = (lo ^ ZOBRIST_LO[move.to][finalPiece]) >>> 0;

    hi = (hi ^ ZOBRIST_TURN_HI) >>> 0;
    lo = (lo ^ ZOBRIST_TURN_LO) >>> 0;
    return { hi, lo };
  }

  unmakeMoveInPlace(board, move, undo) {
    board[move.to] = EMPTY;
    for (let i = 0; i < undo.capCount; i++) {
      board[move.captures[i]] = undo.capPieces[i];
    }
    board[move.from] = undo.movingPiece;
  }

  isRepetition(hi, lo, ply, historyCounts) {
    for (let i = ply - 2; i >= 0; i -= 2) {
      if (this.pathHi[i] === hi && this.pathLo[i] === lo) {
        return true;
      }
    }
    if (historyCounts) {
      const key = zobristToString(hi, lo);
      if ((historyCounts[key] || 0) >= 2) return true;
    }
    return false;
  }

  // Quiescence Search: en Damas Españolas las capturas son obligatorias, por lo que
  // cualquier nodo con captura pendiente se resuelve por completo hasta una posición tranquila.
  quiesce(board, turn, alpha, beta, hi, lo, ply, qPly, qMaxDepth) {
    this.nodes++;
    this.qNodes++;
    if (this.isTimeUp()) return 0;

    if (!hasAnyCapture(board, turn)) {
      if (!hasAnyQuietMove(board, turn)) {
        return -(WIN_SCORE - ply);
      }
      if (isOneVsOneKingsBoard(board)) {
        return 0;
      }
      return evaluatePosition(board, turn);
    }

    if (qPly >= qMaxDepth || ply >= MAX_PLY - 1) {
      return evaluatePosition(board, turn);
    }

    const moves = generateLegalMovesFromBoard(board, turn);
    if (moves.length === 0) {
      return -(WIN_SCORE - ply);
    }

    const nextTurn = opponentOf(turn);
    const undo = { movingPiece: 0, capCount: 0, capPieces: new Uint8Array(12) };
    let bestScore = -INF;

    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      const nextHash = this.makeMoveInPlace(board, m, turn, hi, lo, undo);
      const score = -this.quiesce(
        board,
        nextTurn,
        -beta,
        -alpha,
        nextHash.hi,
        nextHash.lo,
        ply + 1,
        qPly + 1,
        qMaxDepth
      );
      this.unmakeMoveInPlace(board, m, undo);

      if (this.aborted) return 0;
      if (score > bestScore) bestScore = score;
      if (score > alpha) {
        alpha = score;
        if (alpha >= beta) break;
      }
    }
    return bestScore;
  }

  negamax(board, turn, depth, alpha, beta, hi, lo, ply, extCount, config, historyCounts) {
    this.nodes++;
    if (this.isTimeUp()) return 0;

    if (
      ply > 0 &&
      (this.isRepetition(hi, lo, ply, historyCounts) || isOneVsOneKingsDraw(board, turn))
    ) {
      return 0;
    }

    if (depth <= 0 || ply >= MAX_PLY - 1) {
      return this.quiesce(board, turn, alpha, beta, hi, lo, ply, 0, config.qMaxDepth);
    }

    const alphaOrig = alpha;
    let ttFrom = 0;
    let ttTo = 0;
    let ttCapSig = 0;

    if (config.useTT) {
      const tt = this.probeTT(hi, lo, depth, alpha, beta, ply);
      if (tt) {
        if (tt.cutoff) return tt.score;
        ttFrom = tt.ttFrom;
        ttTo = tt.ttTo;
        ttCapSig = tt.ttCapSig;
      }
    }

    const moves = generateLegalMovesFromBoard(board, turn);
    if (moves.length === 0) {
      return -(WIN_SCORE - ply);
    }

    this.pathHi[ply] = hi;
    this.pathLo[ply] = lo;

    // Extensión de jugada única (captura o respuesta forzada): clave para ver combinaciones largas
    const extension = moves.length === 1 && extCount < 8 && depth <= 10 ? 1 : 0;
    const nextDepth = depth - 1 + extension;
    const nextExt = extCount + extension;

    if (moves.length > 1) {
      this.orderMoves(moves, board, turn, ply, ttFrom, ttTo, ttCapSig);
    }

    const nextTurn = opponentOf(turn);
    const undo = { movingPiece: 0, capCount: 0, capPieces: new Uint8Array(12) };
    let bestScore = -INF;
    let bestMove = moves[0];

    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      const nextHash = this.makeMoveInPlace(board, m, turn, hi, lo, undo);

      let score;
      if (i === 0) {
        score = -this.negamax(
          board,
          nextTurn,
          nextDepth,
          -beta,
          -alpha,
          nextHash.hi,
          nextHash.lo,
          ply + 1,
          nextExt,
          config,
          historyCounts
        );
      } else {
        // Principal Variation Search (PVS) con ventana nula
        score = -this.negamax(
          board,
          nextTurn,
          nextDepth,
          -alpha - 1,
          -alpha,
          nextHash.hi,
          nextHash.lo,
          ply + 1,
          nextExt,
          config,
          historyCounts
        );
        if (!this.aborted && score > alpha && score < beta) {
          score = -this.negamax(
            board,
            nextTurn,
            nextDepth,
            -beta,
            -alpha,
            nextHash.hi,
            nextHash.lo,
            ply + 1,
            nextExt,
            config,
            historyCounts
          );
        }
      }

      this.unmakeMoveInPlace(board, m, undo);

      if (this.aborted) return 0;

      if (score > bestScore) {
        bestScore = score;
        bestMove = m;
      }
      if (score > alpha) {
        alpha = score;
        if (alpha >= beta) {
          this.recordKiller(ply, m);
          if (!m.isCapture) {
            const idx = m.from * 33 + m.to;
            this.history[turn][idx] = Math.min(500_000, this.history[turn][idx] + depth * depth);
          }
          break;
        }
      }
    }

    if (config.useTT && !this.aborted) {
      let flag = TT_EXACT;
      if (bestScore <= alphaOrig) flag = TT_UPPER;
      else if (bestScore >= beta) flag = TT_LOWER;
      this.storeTT(hi, lo, depth, flag, bestScore, bestMove, ply);
    }

    return bestScore;
  }

  // Reconstruye la Variante Principal (PV) desde la Tabla de Transposición verificando legalidad
  extractPV(board, turn, firstMove, maxPlies = 6) {
    if (!firstMove) return [];
    const simBoard = new Uint8Array(board);
    let simTurn = turn;
    let hash = computeZobrist(simBoard, simTurn);
    const visited = new Set([zobristToString(hash.hi, hash.lo)]);
    const pv = [];
    const undo = { movingPiece: 0, capCount: 0, capPieces: new Uint8Array(12) };

    let currentMove = firstMove;
    for (let step = 0; step < maxPlies && currentMove; step++) {
      pv.push({
        from: currentMove.from,
        to: currentMove.to,
        path: currentMove.path.slice(),
        captures: currentMove.captures.slice(),
        isCapture: Boolean(currentMove.isCapture),
        promotes: Boolean(currentMove.promotes),
        notation: currentMove.notation,
      });

      hash = this.makeMoveInPlace(simBoard, currentMove, simTurn, hash.hi, hash.lo, undo);
      simTurn = opponentOf(simTurn);
      const key = zobristToString(hash.hi, hash.lo);
      if (visited.has(key)) break;
      visited.add(key);

      const legal = generateLegalMovesFromBoard(simBoard, simTurn);
      if (legal.length === 0) break;
      if (legal.length === 1) {
        currentMove = legal[0];
        continue;
      }

      const idx = (hash.lo ^ (hash.hi >>> 5)) & TT_MASK;
      if (
        this.ttFlag[idx] !== 0 &&
        this.ttKeyHi[idx] === hash.hi &&
        this.ttKeyLo[idx] === hash.lo &&
        this.ttFrom[idx] !== 0
      ) {
        const f = this.ttFrom[idx];
        const t = this.ttTo[idx];
        const sig = this.ttCapSig[idx];
        currentMove =
          legal.find((m) => m.from === f && m.to === t && captureSignature(m) === sig) || null;
      } else {
        currentMove = null;
      }
    }

    return pv;
  }

  // Búsqueda principal con Iterative Deepening, Aspiration Windows y soporte de progreso
  searchBestMove(state, options = {}) {
    const levelKey = options.level && AI_LEVELS[options.level] ? options.level : 'hard';
    const baseCfg = AI_LEVELS[levelKey];
    const tournamentMode = Boolean(options.tournamentMode);
    const timeLimitMs =
      options.timeLimitMs !== undefined
        ? options.timeLimitMs
        : levelKey === 'expert'
          ? (tournamentMode ? baseCfg.tournamentTimeLimitMs : baseCfg.timeLimitMs)
          : baseCfg.timeLimitMs;
    const maxDepth = options.maxDepth || baseCfg.maxDepth;
    const useBook = options.useBook !== undefined ? options.useBook : baseCfg.useBook;
    const disableRandom = Boolean(options.disableRandom);
    const pvMaxPlies = options.pvMaxPlies || 6;
    const onProgress = typeof options.onProgress === 'function' ? options.onProgress : null;

    const startTime = performance.now();
    const board = new Uint8Array(state.board);
    const turn = state.turn;
    const legalMoves = generateLegalMovesFromBoard(board, turn);

    if (legalMoves.length === 0) {
      return {
        move: null,
        score: -WIN_SCORE,
        depth: 0,
        nodes: 0,
        timeMs: 0,
        fromBook: false,
        ttHits: 0,
      };
    }

    // Jugada única legal: respuesta instantánea
    if (legalMoves.length === 1) {
      const quickEval = evaluatePosition(board, turn);
      return {
        move: legalMoves[0],
        score: turn === WHITE ? quickEval : -quickEval,
        depth: 1,
        nodes: 1,
        timeMs: Math.round(performance.now() - startTime),
        fromBook: false,
        ttHits: 0,
      };
    }

    // Consulta del libro de aperturas clásico
    const currentPly = Array.isArray(state.moveHistory) ? state.moveHistory.length : 0;
    if (useBook && currentPly < baseCfg.maxBookPlies) {
      const bookMove = probeOpeningBook(board, turn, legalMoves, baseCfg.maxBookPlies, currentPly);
      if (bookMove) {
        return {
          move: bookMove,
          score: 0,
          depth: 0,
          nodes: 0,
          timeMs: Math.round(performance.now() - startTime),
          fromBook: true,
          ttHits: 0,
        };
      }
    }

    this.resetStats();
    this.clearHeuristics();
    if (!baseCfg.useTT) {
      this.clearTT();
    } else {
      this.generation = (this.generation + 1) & 255;
      if (this.generation === 0) this.generation = 1;
    }

    this.deadline = timeLimitMs > 0 ? startTime + timeLimitMs : 0;

    const rootHash = computeZobrist(board, turn);
    this.pathHi[0] = rootHash.hi;
    this.pathLo[0] = rootHash.lo;

    const historyCounts = state.positionCounts || null;
    const nextTurn = opponentOf(turn);
    const undo = { movingPiece: 0, capCount: 0, capPieces: new Uint8Array(12) };

    let bestMove = legalMoves[0];
    let bestScore = 0;
    let completedDepth = 0;
    let rootScoredMoves = legalMoves.map((m) => ({ move: m, score: 0 }));

    // Búsqueda iterativa desde profundidad 1 hasta maxDepth o límite de tiempo
    for (let depth = 1; depth <= maxDepth; depth++) {
      // Ordenar raíz colocando la mejor jugada de la iteración previa primero
      let ttFrom = bestMove.from;
      let ttTo = bestMove.to;
      let ttCapSig = captureSignature(bestMove);
      if (baseCfg.useTT && depth === 1) {
        const tt = this.probeTT(rootHash.hi, rootHash.lo, 1, -INF, INF, 0);
        if (tt && tt.ttFrom) {
          ttFrom = tt.ttFrom;
          ttTo = tt.ttTo;
          ttCapSig = tt.ttCapSig;
        }
      }
      this.orderMoves(legalMoves, board, turn, 0, ttFrom, ttTo, ttCapSig);

      // Aspiration Windows a partir de profundidad 5
      let alpha = -INF;
      let beta = INF;
      let aspDelta = 55;
      if (depth >= 5 && Math.abs(bestScore) < WIN_THRESHOLD) {
        alpha = bestScore - aspDelta;
        beta = bestScore + aspDelta;
      }

      let iterBestMove = legalMoves[0];
      let iterBestScore = -INF;
      let iterScores = [];

      while (true) {
        let curAlpha = alpha;
        iterBestScore = -INF;
        iterScores = [];

        for (let i = 0; i < legalMoves.length; i++) {
          const m = legalMoves[i];
          const nextHash = this.makeMoveInPlace(board, m, turn, rootHash.hi, rootHash.lo, undo);

          let score;
          if (i === 0) {
            score = -this.negamax(
              board,
              nextTurn,
              depth - 1,
              -beta,
              -curAlpha,
              nextHash.hi,
              nextHash.lo,
              1,
              0,
              baseCfg,
              historyCounts
            );
          } else {
            score = -this.negamax(
              board,
              nextTurn,
              depth - 1,
              -curAlpha - 1,
              -curAlpha,
              nextHash.hi,
              nextHash.lo,
              1,
              0,
              baseCfg,
              historyCounts
            );
            if (!this.aborted && score > curAlpha && score < beta) {
              score = -this.negamax(
                board,
                nextTurn,
                depth - 1,
                -beta,
                -curAlpha,
                nextHash.hi,
                nextHash.lo,
                1,
                0,
                baseCfg,
                historyCounts
              );
            }
          }

          this.unmakeMoveInPlace(board, m, undo);
          if (this.aborted) break;

          iterScores.push({ move: m, score });
          if (score > iterBestScore) {
            iterBestScore = score;
            iterBestMove = m;
          }
          if (score > curAlpha) {
            curAlpha = score;
          }
          if (curAlpha >= beta) break;
        }

        if (this.aborted) break;

        if (iterBestScore <= alpha && alpha > -INF) {
          alpha = Math.max(-INF, alpha - aspDelta * 3);
          aspDelta *= 3;
          continue;
        }
        if (iterBestScore >= beta && beta < INF) {
          beta = Math.min(INF, beta + aspDelta * 3);
          aspDelta *= 3;
          continue;
        }
        break;
      }

      if (this.aborted) {
        // Si ya completamos al menos profundidad 1, conservar el resultado completo anterior
        if (completedDepth === 0 && iterBestMove) {
          bestMove = iterBestMove;
          bestScore = iterBestScore;
          completedDepth = 1;
        }
        break;
      }

      bestMove = iterBestMove;
      bestScore = iterBestScore;
      completedDepth = depth;
      rootScoredMoves = iterScores;

      if (baseCfg.useTT) {
        this.storeTT(rootHash.hi, rootHash.lo, depth, TT_EXACT, bestScore, bestMove, 0);
      }

      const elapsed = Math.max(1, performance.now() - startTime);
      if (onProgress) {
        onProgress({
          depth: completedDepth,
          score: turn === WHITE ? bestScore : -bestScore,
          nodes: this.nodes,
          nps: Math.round((this.nodes * 1000) / elapsed),
          bestMoveNotation: bestMove.notation,
          timeMs: Math.round(elapsed),
        });
      }

      // Parada anticipada si se encontró victoria forzada segura
      if (Math.abs(bestScore) > WIN_THRESHOLD) {
        break;
      }

      // Si queda menos del 30 % del presupuesto de tiempo, no iniciar una iteración mucho más profunda
      if (timeLimitMs > 0 && elapsed >= timeLimitMs * 0.72) {
        break;
      }
    }

    // Aleatoriedad controlada solo en nivel Principiante
    if (!disableRandom && baseCfg.randomness > 0 && rootScoredMoves.length > 1) {
      const threshold = bestScore - baseCfg.randomness;
      const pool = rootScoredMoves.filter((item) => item.score >= threshold);
      if (pool.length > 1) {
        const chosen = pool[Math.floor(Math.random() * pool.length)];
        bestMove = chosen.move;
        bestScore = chosen.score;
      }
    }

    const pv = this.extractPV(board, turn, bestMove, pvMaxPlies);
    const totalTime = Math.round(performance.now() - startTime);
    return {
      move: bestMove,
      pv,
      // Puntuación normalizada desde la perspectiva de Blancas (+ favorable a Blancas, - favorable a Negras)
      score: turn === WHITE ? bestScore : -bestScore,
      depth: completedDepth,
      nodes: this.nodes,
      qNodes: this.qNodes,
      ttHits: this.ttHits,
      ttCutoffs: this.ttCutoffs,
      timeMs: totalTime,
      fromBook: false,
    };
  }
}
