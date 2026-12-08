// Motor de reglas tradicionales — Damas Españolas (reglamento clásico)
// Representación: tablero de 32 casillas oscuras activas numeradas del 1 al 32.
// Esquina inferior derecha siempre oscura: casilla 1 para blancas abajo, casilla 32 para negras abajo.

export const EMPTY = 0;
export const W_PAWN = 1;
export const W_KING = 2;
export const B_PAWN = 3;
export const B_KING = 4;

export const WHITE = 1;
export const BLACK = 2;

export const MAIN_DIAGONAL = Object.freeze([1, 5, 10, 14, 19, 23, 28, 32]);
export const DOUBLE_DIAGONAL_A = Object.freeze([4, 7, 11, 14, 18, 21, 25]);
export const DOUBLE_DIAGONAL_B = Object.freeze([8, 12, 15, 19, 22, 26, 29]);

// Direcciones diagonales en coordenadas lógicas (row: 0=base blanca -> 7=base negra)
// 0 y 1: avance blanco (+row); 2 y 3: avance negro (-row)
const DIR_DELTAS = [
  [1, -1],
  [1, 1],
  [-1, -1],
  [-1, 1],
];

export const SQ_ROW = new Uint8Array(33);
export const SQ_COL = new Uint8Array(33);
export const RC_TO_SQ = new Uint8Array(64);
export const NEIGHBORS = Array.from({ length: 33 }, () => new Uint8Array(4));
export const RAYS = Array.from({ length: 33 }, () => [[], [], [], []]);

// Inicialización de tablas de geometría O(1)
(function initGeometry() {
  for (let sq = 1; sq <= 32; sq++) {
    const r = (sq - 1) >> 2;
    const c = ((sq - 1) & 3) * 2 + (r & 1);
    SQ_ROW[sq] = r;
    SQ_COL[sq] = c;
    RC_TO_SQ[r * 8 + c] = sq;
  }

  for (let sq = 1; sq <= 32; sq++) {
    const r0 = SQ_ROW[sq];
    const c0 = SQ_COL[sq];
    for (let d = 0; d < 4; d++) {
      const dr = DIR_DELTAS[d][0];
      const dc = DIR_DELTAS[d][1];
      const r1 = r0 + dr;
      const c1 = c0 + dc;
      if (r1 >= 0 && r1 < 8 && c1 >= 0 && c1 < 8) {
        NEIGHBORS[sq][d] = RC_TO_SQ[r1 * 8 + c1];
      }
      const ray = [];
      let r = r1;
      let c = c1;
      while (r >= 0 && r < 8 && c >= 0 && c < 8) {
        ray.push(RC_TO_SQ[r * 8 + c]);
        r += dr;
        c += dc;
      }
      RAYS[sq][d] = new Uint8Array(ray);
    }
  }
})();

// Tablas Zobrist deterministas de 64 bits (pares Uint32 para evitar GC de BigInt)
export const ZOBRIST_HI = Array.from({ length: 33 }, () => new Uint32Array(5));
export const ZOBRIST_LO = Array.from({ length: 33 }, () => new Uint32Array(5));
export let ZOBRIST_TURN_HI = 0;
export let ZOBRIST_TURN_LO = 0;

(function initZobrist() {
  let seed = 0x9e3779b9;
  function nextU32() {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  }

  for (let sq = 1; sq <= 32; sq++) {
    for (let p = 1; p <= 4; p++) {
      ZOBRIST_HI[sq][p] = nextU32();
      ZOBRIST_LO[sq][p] = nextU32();
    }
  }
  ZOBRIST_TURN_HI = nextU32();
  ZOBRIST_TURN_LO = nextU32();
})();

export function isWhitePiece(p) {
  return p === W_PAWN || p === W_KING;
}

export function isBlackPiece(p) {
  return p === B_PAWN || p === B_KING;
}

export function isKing(p) {
  return p === W_KING || p === B_KING;
}

export function isPawn(p) {
  return p === W_PAWN || p === B_PAWN;
}

export function pieceOwner(p) {
  if (p === EMPTY) return 0;
  return p <= W_KING ? WHITE : BLACK;
}

export function opponentOf(side) {
  return side === WHITE ? BLACK : WHITE;
}

export function isOwnPiece(p, side) {
  return side === WHITE ? (p === W_PAWN || p === W_KING) : (p === B_PAWN || p === B_KING);
}

export function isOpponentPiece(p, side) {
  return side === WHITE ? (p === B_PAWN || p === B_KING) : (p === W_PAWN || p === W_KING);
}

export function isPromotionSquare(sq, side) {
  return side === WHITE ? sq >= 29 : sq <= 4;
}

export function rcToSq(row, col) {
  if (row < 0 || row > 7 || col < 0 || col > 7) return 0;
  return RC_TO_SQ[row * 8 + col];
}

// Convierte coordenadas visuales (0..7, 0..7) del tablero en pantalla a casilla 1..32 (o 0 si es clara)
// Esquina inferior derecha (visRow=7, visCol=7) siempre es casilla oscura: 1 con blancas abajo, 32 con negras abajo.
export function visualToSq(visRow, visCol, perspective = WHITE) {
  const r = perspective === WHITE ? 7 - visRow : visRow;
  const c = perspective === WHITE ? 7 - visCol : visCol;
  return RC_TO_SQ[r * 8 + c];
}

export function sqToVisual(sq, perspective = WHITE) {
  const r = SQ_ROW[sq];
  const c = SQ_COL[sq];
  return perspective === WHITE
    ? { row: 7 - r, col: 7 - c }
    : { row: r, col: c };
}

export function computeZobrist(board, turn) {
  let hi = 0;
  let lo = 0;
  for (let sq = 1; sq <= 32; sq++) {
    const p = board[sq];
    if (p !== EMPTY) {
      hi = (hi ^ ZOBRIST_HI[sq][p]) >>> 0;
      lo = (lo ^ ZOBRIST_LO[sq][p]) >>> 0;
    }
  }
  if (turn === BLACK) {
    hi = (hi ^ ZOBRIST_TURN_HI) >>> 0;
    lo = (lo ^ ZOBRIST_TURN_LO) >>> 0;
  }
  return { hi, lo };
}

export function zobristToString(hi, lo) {
  return `${hi.toString(16)}_${lo.toString(16)}`;
}

export function getPositionKey(board, turn) {
  const { hi, lo } = computeZobrist(board, turn);
  return zobristToString(hi, lo);
}

export function countPieces(board) {
  let wPawns = 0;
  let wKings = 0;
  let bPawns = 0;
  let bKings = 0;
  for (let sq = 1; sq <= 32; sq++) {
    const p = board[sq];
    if (p === W_PAWN) wPawns++;
    else if (p === W_KING) wKings++;
    else if (p === B_PAWN) bPawns++;
    else if (p === B_KING) bKings++;
  }
  return {
    wPawns,
    wKings,
    bPawns,
    bKings,
    whiteTotal: wPawns + wKings,
    blackTotal: bPawns + bKings,
  };
}

export function getThreeVsOneStrongSide(board) {
  const c = countPieces(board);
  if (c.wPawns === 0 && c.bPawns === 0) {
    if (c.wKings === 3 && c.bKings === 1) return WHITE;
    if (c.bKings === 3 && c.wKings === 1) return BLACK;
  }
  return 0;
}

export function isOneVsOneKingsBoard(board) {
  let wKings = 0;
  let bKings = 0;
  for (let sq = 1; sq <= 32; sq++) {
    const p = board[sq];
    if (p === EMPTY) continue;
    if (p === W_KING) {
      wKings++;
      if (wKings > 1) return false;
    } else if (p === B_KING) {
      bKings++;
      if (bKings > 1) return false;
    } else {
      return false;
    }
  }
  return wKings === 1 && bKings === 1;
}

export function isOneVsOneKingsDraw(board, turn, precomputedLegalMoves = null) {
  if (!isOneVsOneKingsBoard(board)) return false;
  if (precomputedLegalMoves) {
    return !(precomputedLegalMoves.length > 0 && precomputedLegalMoves[0].isCapture);
  }
  return !hasAnyCapture(board, turn);
}

export function createInitialBoard() {
  const board = new Uint8Array(33);
  for (let sq = 1; sq <= 12; sq++) board[sq] = W_PAWN;
  for (let sq = 21; sq <= 32; sq++) board[sq] = B_PAWN;
  return board;
}

export function createInitialState() {
  const board = createInitialBoard();
  const key = getPositionKey(board, WHITE);
  return {
    board,
    turn: WHITE,
    halfMoveClock: 0,
    threeVsOneStrongSide: 0,
    threeVsOneMoves: 0,
    positionCounts: { [key]: 1 },
    moveHistory: [],
    lastMove: null,
  };
}

export function createCustomState({
  whitePawns = [],
  whiteKings = [],
  blackPawns = [],
  blackKings = [],
  turn = WHITE,
  halfMoveClock = 0,
  threeVsOneMoves = 0,
} = {}) {
  const board = new Uint8Array(33);
  for (const sq of whitePawns) {
    if (sq >= 1 && sq <= 32) board[sq] = W_PAWN;
  }
  for (const sq of whiteKings) {
    if (sq >= 1 && sq <= 32) board[sq] = W_KING;
  }
  for (const sq of blackPawns) {
    if (sq >= 1 && sq <= 32) board[sq] = B_PAWN;
  }
  for (const sq of blackKings) {
    if (sq >= 1 && sq <= 32) board[sq] = B_KING;
  }
  const strongSide = getThreeVsOneStrongSide(board);
  const key = getPositionKey(board, turn);
  return {
    board,
    turn,
    halfMoveClock,
    threeVsOneStrongSide: strongSide,
    threeVsOneMoves: strongSide ? threeVsOneMoves : 0,
    positionCounts: { [key]: 1 },
    moveHistory: [],
    lastMove: null,
  };
}

export function cloneState(state) {
  return {
    board: new Uint8Array(state.board),
    turn: state.turn,
    halfMoveClock: state.halfMoveClock,
    threeVsOneStrongSide: state.threeVsOneStrongSide,
    threeVsOneMoves: state.threeVsOneMoves,
    positionCounts: { ...state.positionCounts },
    moveHistory: state.moveHistory.slice(),
    lastMove: state.lastMove ? { ...state.lastMove } : null,
  };
}

export function formatMoveNotation(move) {
  return move.isCapture ? `${move.from}x${move.to}` : `${move.from}-${move.to}`;
}

// Generación de capturas para peón (solo hacia delante, con retirada diferida)
function generatePawnCaptures(board, startSq, side, results) {
  const dirStart = side === WHITE ? 0 : 2;
  const dirEnd = dirStart + 2;
  const movingPiece = board[startSq];
  board[startSq] = EMPTY;

  const path = [startSq];
  const captures = [];

  function dfs(sq, capturedMask) {
    let extended = false;
    for (let d = dirStart; d < dirEnd; d++) {
      const mid = NEIGHBORS[sq][d];
      if (mid === 0) continue;
      const midPiece = board[mid];
      if (!isOpponentPiece(midPiece, side)) continue;
      const bit = 1 << (mid - 1);
      if ((capturedMask & bit) !== 0) continue; // Retirada diferida: no se puede saltar dos veces
      const land = NEIGHBORS[mid][d];
      if (land === 0 || board[land] !== EMPTY) continue;

      extended = true;
      path.push(land);
      captures.push(mid);
      // Los peones no pueden capturar hacia atrás; si alcanzan la última fila no habrá vecinos hacia delante
      dfs(land, capturedMask | bit);
      captures.pop();
      path.pop();
    }

    if (!extended && captures.length > 0) {
      const to = path[path.length - 1];
      results.push({
        from: startSq,
        to,
        path: path.slice(),
        captures: captures.slice(),
        isCapture: true,
        promotes: isPromotionSquare(to, side),
        piece: movingPiece,
        notation: `${startSq}x${to}`,
      });
    }
  }

  dfs(startSq, 0);
  board[startSq] = movingPiece;
}

// Generación de capturas para dama voladora (4 sentidos, a distancia, con retirada diferida)
function generateKingCaptures(board, startSq, side, results) {
  const movingPiece = board[startSq];
  board[startSq] = EMPTY;

  const path = [startSq];
  const captures = [];

  function dfs(sq, capturedMask) {
    let extended = false;
    for (let d = 0; d < 4; d++) {
      const ray = RAYS[sq][d];
      const len = ray.length;
      let i = 0;

      // Deslizar por casillas vacías hasta el primer obstáculo
      while (i < len && board[ray[i]] === EMPTY) {
        i++;
      }
      if (i >= len) continue;

      const victimSq = ray[i];
      const victimPiece = board[victimSq];
      // Si es propia o ya capturada en este turno (retirada diferida), bloquea el rayo
      if (!isOpponentPiece(victimPiece, side)) continue;
      const bit = 1 << (victimSq - 1);
      if ((capturedMask & bit) !== 0) continue;

      // Explorar todas las casillas vacías detrás de la pieza saltada
      let j = i + 1;
      const nextMask = capturedMask | bit;
      while (j < len && board[ray[j]] === EMPTY) {
        const land = ray[j];
        extended = true;
        path.push(land);
        captures.push(victimSq);
        dfs(land, nextMask);
        captures.pop();
        path.pop();
        j++;
      }
    }

    if (!extended && captures.length > 0) {
      const to = path[path.length - 1];
      results.push({
        from: startSq,
        to,
        path: path.slice(),
        captures: captures.slice(),
        isCapture: true,
        promotes: false,
        piece: movingPiece,
        notation: `${startSq}x${to}`,
      });
    }
  }

  dfs(startSq, 0);
  board[startSq] = movingPiece;
}

// Genera todos los movimientos legales aplicando Obligación de Comer y Ley de la Cantidad
// (Sin prioridad de dama sobre peón ante igualdad de piezas capturadas)
export function generateLegalMovesFromBoard(board, turn) {
  const allCaptures = [];

  for (let sq = 1; sq <= 32; sq++) {
    const p = board[sq];
    if (!isOwnPiece(p, turn)) continue;
    if (isKing(p)) {
      generateKingCaptures(board, sq, turn, allCaptures);
    } else {
      generatePawnCaptures(board, sq, turn, allCaptures);
    }
  }

  if (allCaptures.length > 0) {
    let maxCap = 0;
    for (let i = 0; i < allCaptures.length; i++) {
      const n = allCaptures[i].captures.length;
      if (n > maxCap) maxCap = n;
    }
    const legal = [];
    for (let i = 0; i < allCaptures.length; i++) {
      if (allCaptures[i].captures.length === maxCap) {
        legal.push(allCaptures[i]);
      }
    }
    return legal;
  }

  // Sin capturas obligatorias: generar movimientos silenciosos
  const quietMoves = [];
  const dirStart = turn === WHITE ? 0 : 2;
  const dirEnd = dirStart + 2;

  for (let sq = 1; sq <= 32; sq++) {
    const p = board[sq];
    if (!isOwnPiece(p, turn)) continue;

    if (isKing(p)) {
      for (let d = 0; d < 4; d++) {
        const ray = RAYS[sq][d];
        for (let i = 0; i < ray.length; i++) {
          const to = ray[i];
          if (board[to] !== EMPTY) break;
          quietMoves.push({
            from: sq,
            to,
            path: [sq, to],
            captures: [],
            isCapture: false,
            promotes: false,
            piece: p,
            notation: `${sq}-${to}`,
          });
        }
      }
    } else {
      for (let d = dirStart; d < dirEnd; d++) {
        const to = NEIGHBORS[sq][d];
        if (to !== 0 && board[to] === EMPTY) {
          quietMoves.push({
            from: sq,
            to,
            path: [sq, to],
            captures: [],
            isCapture: false,
            promotes: isPromotionSquare(to, turn),
            piece: p,
            notation: `${sq}-${to}`,
          });
        }
      }
    }
  }

  return quietMoves;
}

export function generateLegalMoves(state) {
  return generateLegalMovesFromBoard(state.board, state.turn);
}

// Comprueba rápidamente si existen capturas obligatorias (útil para Quiescence Search)
export function hasAnyCapture(board, turn) {
  const dirStart = turn === WHITE ? 0 : 2;
  const dirEnd = dirStart + 2;
  for (let sq = 1; sq <= 32; sq++) {
    const p = board[sq];
    if (!isOwnPiece(p, turn)) continue;
    if (isKing(p)) {
      for (let d = 0; d < 4; d++) {
        const ray = RAYS[sq][d];
        const len = ray.length;
        let i = 0;
        while (i < len && board[ray[i]] === EMPTY) i++;
        if (i + 1 < len && isOpponentPiece(board[ray[i]], turn) && board[ray[i + 1]] === EMPTY) {
          return true;
        }
      }
    } else {
      for (let d = dirStart; d < dirEnd; d++) {
        const mid = NEIGHBORS[sq][d];
        if (mid !== 0 && isOpponentPiece(board[mid], turn)) {
          const land = NEIGHBORS[mid][d];
          if (land !== 0 && board[land] === EMPTY) return true;
        }
      }
    }
  }
  return false;
}

// Aplica un movimiento sobre una copia inmutable del estado (para UI y pruebas)
export function applyMove(state, move) {
  const nextBoard = new Uint8Array(state.board);
  const movingPiece = nextBoard[move.from];
  nextBoard[move.from] = EMPTY;

  if (move.isCapture) {
    for (let i = 0; i < move.captures.length; i++) {
      nextBoard[move.captures[i]] = EMPTY;
    }
  }

  let finalPiece = movingPiece;
  if (move.promotes || (isPawn(movingPiece) && isPromotionSquare(move.to, state.turn))) {
    finalPiece = state.turn === WHITE ? W_KING : B_KING;
  }
  nextBoard[move.to] = finalPiece;

  const nextTurn = opponentOf(state.turn);
  const resetClock = move.isCapture || isPawn(movingPiece);
  const halfMoveClock = resetClock ? 0 : state.halfMoveClock + 1;

  // Regla de 12 jugadas en final de 3 damas contra 1 dama
  const strongSide = getThreeVsOneStrongSide(nextBoard);
  let threeVsOneStrongSide = 0;
  let threeVsOneMoves = 0;
  if (strongSide !== 0) {
    threeVsOneStrongSide = strongSide;
    if (state.threeVsOneStrongSide === strongSide) {
      threeVsOneMoves = state.threeVsOneMoves + (state.turn === strongSide ? 1 : 0);
    } else {
      threeVsOneMoves = 0;
    }
  }

  const nextKey = getPositionKey(nextBoard, nextTurn);
  const positionCounts = { ...state.positionCounts };
  positionCounts[nextKey] = (positionCounts[nextKey] || 0) + 1;

  const notation = move.notation || formatMoveNotation(move);
  const moveRecord = {
    from: move.from,
    to: move.to,
    path: move.path.slice(),
    captures: move.captures.slice(),
    isCapture: move.isCapture,
    promotes: finalPiece !== movingPiece,
    turn: state.turn,
    notation,
  };

  return {
    board: nextBoard,
    turn: nextTurn,
    halfMoveClock,
    threeVsOneStrongSide,
    threeVsOneMoves,
    positionCounts,
    moveHistory: [...state.moveHistory, moveRecord],
    lastMove: moveRecord,
  };
}

// Evalúa si la partida ha terminado (victoria por eliminación/ahogado o tablas reglamentarias)
export function getGameStatus(
  state,
  precomputedLegalMoves = null,
  { allowImmediateOneVsOneDraw = true } = {}
) {
  const counts = countPieces(state.board);
  if (counts.whiteTotal === 0) {
    return { over: true, winner: BLACK, reason: 'no_pieces' };
  }
  if (counts.blackTotal === 0) {
    return { over: true, winner: WHITE, reason: 'no_pieces' };
  }

  const legalMoves = precomputedLegalMoves || generateLegalMoves(state);
  if (legalMoves.length === 0) {
    return { over: true, winner: opponentOf(state.turn), reason: 'no_moves' };
  }

  // Comprobar tablas reglamentarias (siempre después de verificar si la jugada provocó victoria/ahogado)
  if (
    allowImmediateOneVsOneDraw &&
    counts.wPawns === 0 &&
    counts.bPawns === 0 &&
    counts.wKings === 1 &&
    counts.bKings === 1 &&
    !legalMoves[0].isCapture
  ) {
    return { over: true, winner: 0, reason: 'draw_1v1_kings' };
  }
  if (state.threeVsOneStrongSide !== 0 && state.threeVsOneMoves >= 12) {
    return { over: true, winner: 0, reason: 'draw_3v1_12' };
  }
  if (state.halfMoveClock >= 80) {
    return { over: true, winner: 0, reason: 'draw_40_moves' };
  }

  const key = getPositionKey(state.board, state.turn);
  if ((state.positionCounts[key] || 0) >= 3) {
    return { over: true, winner: 0, reason: 'draw_repetition' };
  }

  return { over: false, winner: 0, reason: null };
}

// Busca un movimiento legal por su notación clásica (ej. '10-14', '23x14')
export function findMoveByNotation(state, notation) {
  const moves = generateLegalMoves(state);
  return moves.find((m) => m.notation === notation) || null;
}

// Compara dos jugadas de forma exacta (origen, destino y secuencia de saltos)
export function isSameMove(a, b) {
  if (!a || !b) return false;
  if (a.from !== b.from || a.to !== b.to) return false;
  const pa = Array.isArray(a.path) ? a.path : [a.from, a.to];
  const pb = Array.isArray(b.path) ? b.path : [b.from, b.to];
  if (pa.length !== pb.length) return false;
  for (let i = 0; i < pa.length; i++) {
    if (pa[i] !== pb[i]) return false;
  }
  return true;
}

// Serializa el tablero al formato FEN estándar de PDN (ej. W:W1,2,3:BK28)
export function boardToPdnFen(board, turn = WHITE) {
  const whiteList = [];
  const blackList = [];
  for (let sq = 1; sq <= 32; sq++) {
    const p = board[sq];
    if (p === W_PAWN) whiteList.push(String(sq));
    else if (p === W_KING) whiteList.push(`K${sq}`);
    else if (p === B_PAWN) blackList.push(String(sq));
    else if (p === B_KING) blackList.push(`K${sq}`);
  }
  const sideChar = turn === BLACK ? 'B' : 'W';
  return `${sideChar}:W${whiteList.join(',')}:B${blackList.join(',')}`;
}

// Comprueba si un tablero coincide exactamente con la posición inicial estándar
export function isStandardInitialBoard(board, turn = WHITE) {
  if (turn !== WHITE || !board || board.length < 33) return false;
  for (let sq = 1; sq <= 12; sq++) {
    if (board[sq] !== W_PAWN) return false;
  }
  for (let sq = 13; sq <= 20; sq++) {
    if (board[sq] !== EMPTY) return false;
  }
  for (let sq = 21; sq <= 32; sq++) {
    if (board[sq] !== B_PAWN) return false;
  }
  return true;
}
