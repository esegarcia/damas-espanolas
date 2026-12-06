# Contexto y Arquitectura — Damas Españolas PWA

## Objetivo
PWA 100 % estática, offline-first y sin dependencias externas para jugar a las **Damas españolas** contra varios niveles de IA y practicar finales/táctica.

## Reglas oficiales obligatorias (Govert Westerveld — Tomo I / FEDA)
- **Tablero y numeración:** 8×8 con 32 casillas oscuras activas numeradas del 1 al 32. La esquina inferior derecha del jugador debe ser siempre una casilla oscura (diagonal larga a mano derecha).
- **Disposición inicial:** 12 peones blancos en casillas 1–12 y 12 peones negros en casillas 21–32. Salen siempre las blancas.
- **Peones:** Mueven 1 casilla en diagonal hacia delante y capturan saltando solo hacia delante (nunca hacia atrás).
- **Dama voladora:** Al coronar en la última fila (siempre que termine allí su turno), mueve cualquier número de casillas libres en diagonal en los 4 sentidos y captura a distancia aterrizando en cualquier casilla libre detrás de la pieza saltada.
- **Captura obligatoria:**
  1. **Obligación de comer y Ley de la Cantidad:** Es obligatorio capturar y elegir la secuencia que capture el mayor número total de piezas (no existe "soplar").
  2. **Sin prioridad de dama:** Comer con dama NO tiene preferencia sobre comer con peón; a igualdad de piezas capturadas, el jugador tiene libertad de elección (salvo que por reglamento de torneo aplique calidad, dejar libertad entre peón y dama según Westerveld §2.7).
  3. **Retirada diferida:** No se puede saltar dos veces sobre la misma pieza en un mismo turno; las piezas capturadas se retiran solo al finalizar la secuencia completa.
- **Finales y Tablas:** Gana quien captura todas las piezas rivales o las deja sin movimientos legales (ahogado/aprisionado). En final de 3 damas contra 1 dama, el bando fuerte dispone de un máximo de 12 jugadas para ganar antes de declararse tablas (también tablas por triple repetición o 40 jugadas sin avance de peón ni captura).

## Arquitectura y Seguridad
- **Cero dependencias externas:** HTML5, CSS3 y Vanilla JS modular (`js/rules.js`, `js/engine.js`, `js/ai-worker.js`, `js/ui.js`, `js/storage.js`).
- **Rendimiento:** El motor Minimax + Poda Alfa-Beta + Iterative Deepening debe ejecutarse en un `Worker` (`js/ai-worker.js`) para no bloquear la UI.
- **CSP estricta:** Sin scripts/estilos inline (`style="..."` ni `<script>` inline), `worker-src 'self'`, `connect-src 'none'`.
- **DOM seguro:** Prohibido `innerHTML`, `insertAdjacentHTML` y `eval`. Construir tablero y fichas SVG exclusivamente con `document.createElement` / `document.createElementNS` y `textContent`.
- **Persistencia local:** Exclusivamente `localStorage` validado con `try/catch`.
- **Control de Git:** Prohibido ejecutar `git add`, `git commit`, `git push` o modificar `.gitignore`.
