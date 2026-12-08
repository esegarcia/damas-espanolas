// Exportación estándar PDN (Portable Draughts Notation) para Damas Españolas (GameType "26")
// 100 % offline, cero dependencias externas, compatible con CSP estricta.

import { WHITE, BLACK, boardToPdnFen, isStandardInitialBoard } from './rules.js';

function sanitizeTagValue(value) {
  return String(value ?? '')
    .replace(/[\r\n"]+/g, ' ')
    .trim();
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

export function formatPdnDate(date = new Date()) {
  const d = date instanceof Date ? date : new Date();
  return `${d.getFullYear()}.${pad2(d.getMonth() + 1)}.${pad2(d.getDate())}`;
}

export function formatResultToken(gameStatus) {
  if (!gameStatus || !gameStatus.over) return '*';
  if (gameStatus.winner === WHITE) return '1-0';
  if (gameStatus.winner === BLACK) return '0-1';
  return '1/2-1/2';
}

function wrapTokens(tokens, maxWidth = 80) {
  const lines = [];
  let current = '';
  for (const token of tokens) {
    if (!current) {
      current = token;
    } else if (current.length + 1 + token.length <= maxWidth) {
      current += ` ${token}`;
    } else {
      lines.push(current);
      current = token;
    }
  }
  if (current) lines.push(current);
  return lines.join('\n');
}

export function buildPdnString({
  moveHistory = [],
  initialBoard = null,
  initialTurn = WHITE,
  gameStatus = null,
  playerSide = WHITE,
  aiLevelLabel = 'Intermedio',
  mode = 'match',
  practiceTitle = null,
  date = new Date(),
} = {}) {
  const eventName =
    mode === 'practice' && practiceTitle
      ? `Práctica: ${practiceTitle}`
      : 'Damas Españolas (Reglamento clásico)';

  const aiName = `IA (${aiLevelLabel})`;
  const whiteName = playerSide === WHITE ? 'Jugador' : aiName;
  const blackName = playerSide === BLACK ? 'Jugador' : aiName;
  const resultToken = formatResultToken(gameStatus);

  const headers = [
    `[Event "${sanitizeTagValue(eventName)}"]`,
    `[Date "${formatPdnDate(date)}"]`,
    `[White "${sanitizeTagValue(whiteName)}"]`,
    `[Black "${sanitizeTagValue(blackName)}"]`,
    `[Result "${resultToken}"]`,
    `[GameType "26"]`,
  ];

  const hasCustomSetup =
    initialBoard && !isStandardInitialBoard(initialBoard, initialTurn);
  if (hasCustomSetup) {
    headers.push('[SetUp "1"]');
    headers.push(`[FEN "${boardToPdnFen(initialBoard, initialTurn)}"]`);
  }

  const tokens = [];
  let moveNumber = 1;
  let idx = 0;

  if (moveHistory.length > 0 && initialTurn === BLACK) {
    tokens.push(`${moveNumber}.`, '...', moveHistory[0].notation);
    idx = 1;
    moveNumber = 2;
  }

  while (idx < moveHistory.length) {
    const whiteMove = moveHistory[idx];
    const blackMove = moveHistory[idx + 1];
    tokens.push(`${moveNumber}.`, whiteMove.notation);
    if (blackMove) {
      tokens.push(blackMove.notation);
    }
    idx += 2;
    moveNumber += 1;
  }

  tokens.push(resultToken);

  return `${headers.join('\n')}\n\n${wrapTokens(tokens, 80)}\n`;
}

export function buildPdnFilename(date = new Date()) {
  const d = date instanceof Date ? date : new Date();
  const stamp = `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}`;
  return `damas-espanolas-${stamp}.pdn`;
}

export function downloadPdnFile(pdnText, filename = buildPdnFilename()) {
  const blob = new Blob([pdnText], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
