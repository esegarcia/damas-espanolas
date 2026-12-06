// Web Worker del motor de IA — Damas Españolas
// Ejecuta la búsqueda Minimax/Alfa-Beta/Iterative Deepening fuera del hilo de la UI.

import { DraughtsEngine } from './engine.js';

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
  }
});
