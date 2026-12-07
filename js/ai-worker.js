// Web Worker del motor de IA y análisis post-partida — Damas Españolas
// Ejecuta la búsqueda Minimax/Alfa-Beta/Iterative Deepening y el análisis histórico fuera del hilo de la UI.

import { DraughtsEngine } from './engine.js';
import { analyzeFullGame } from './analysis.js';

const engine = new DraughtsEngine();

self.addEventListener('message', (event) => {
  const msg = event.data;
  if (!msg || typeof msg !== 'object') return;

  if (msg.type === 'RESET') {
    engine.clearTT();
    return;
  }

  if (msg.type === 'SEARCH') {
    const { requestId, state, level, tournamentMode } = msg;
    try {
      const board = new Uint8Array(state.board);
      const searchState = {
        board,
        turn: state.turn,
        positionCounts: state.positionCounts || {},
        moveHistory: state.moveHistory || [],
      };

      const result = engine.searchBestMove(searchState, {
        level,
        tournamentMode: Boolean(tournamentMode),
        onProgress: (info) => {
          self.postMessage({
            type: 'PROGRESS',
            requestId,
            ...info,
          });
        },
      });

      self.postMessage({
        type: 'RESULT',
        requestId,
        ...result,
      });
    } catch (err) {
      self.postMessage({
        type: 'ERROR',
        requestId,
        message: err instanceof Error ? err.message : 'Error interno del motor de IA',
      });
    }
    return;
  }

  if (msg.type === 'ANALYZE_GAME') {
    const { requestId, initialBoard, initialTurn, moves, maxDepth, timePerPlyMs } = msg;
    try {
      const report = analyzeFullGame(engine, {
        initialBoard: new Uint8Array(initialBoard),
        initialTurn,
        moves: Array.isArray(moves) ? moves : [],
        maxDepth: maxDepth || 10,
        timePerPlyMs: timePerPlyMs || 340,
        onProgress: (prog) => {
          self.postMessage({
            type: 'ANALYSIS_PROGRESS',
            requestId,
            current: prog.current,
            total: prog.total,
          });
        },
      });

      self.postMessage({
        type: 'ANALYSIS_RESULT',
        requestId,
        report,
      });
    } catch (err) {
      self.postMessage({
        type: 'ERROR',
        requestId,
        message: err instanceof Error ? err.message : 'Error durante el análisis de la partida',
      });
    }
  }
});
