# Damas Españolas — PWA Offline

Jugable en: https://esegarcia.github.io/damas-espanolas/

`PWA 100 % Offline` · `HTML5 / CSS3 / Vanilla JS` · `Cero dependencias` · `CSP estricta` · `Vibecoding con Google Antigravity`

Aplicación web progresiva (PWA) estática y 100 % offline para jugar a las **Damas Españolas** según el reglamento clásico de las damas españolas, enfrentarte a un motor de IA local en cuatro niveles de dificultad, analizar tus partidas jugada a jugada y entrenar combinaciones y finales clásicos.

> [!NOTE]
> **Nota de autoría y transparencia (Vibecoding):** Todo el código fuente, el motor de reglas y de IA, el sistema de análisis post-partida, la interfaz artesanal en SVG/CSS puro y la arquitectura de esta aplicación han sido desarrollados mediante **vibecoding asistido por Google Antigravity**.

---

## Características principales

### 1. Reglas tradicionales de las Damas Españolas
- **Tablero y numeración clásica (1–32):** Tablero 8×8 con 32 casillas oscuras activas numeradas del `1` al `32`. La esquina inferior derecha del jugador es siempre una casilla oscura, manteniendo la calle larga (`1–5–10–14–19–23–28–32`) a mano derecha.
- **Disposición inicial:** 12 peones blancos en las casillas `1–12` y 12 peones negros en `21–32`. Siempre inician las blancas.
- **El Peón:** Avanza 1 casilla en diagonal hacia delante y captura saltando únicamente hacia delante (nunca hacia atrás).
- **La Dama voladora:** Un peón corona al concluir su turno en la última fila (`29–32` para blancas; `1–4` para negras). La dama se desplaza cualquier número de casillas libres en diagonal en los 4 sentidos y captura a distancia aterrizando en cualquier casilla libre detrás de la pieza saltada.
- **Captura obligatoria y Ley de la Cantidad:** Capturar es siempre obligatorio (no existe «soplar») y debe elegirse una secuencia que capture el **mayor número total de piezas**.
- **Sin prioridad de dama:** A igualdad de piezas capturadas, comer con dama no tiene preferencia sobre comer con peón; el jugador elige libremente.
- **Retirada diferida:** En capturas múltiples no se puede saltar dos veces sobre la misma pieza en un mismo turno; todas las piezas capturadas se retiran al finalizar la secuencia completa.
- **Victoria y tablas reglamentarias:** Gana quien captura todas las piezas rivales o las deja sin jugadas legales (ahogado/aprisionado). Se detectan automáticamente las tablas reglamentarias:
  - **Final de 3 damas contra 1 dama:** el bando fuerte dispone de un máximo de **12 jugadas** para ganar.
  - **Triple repetición** de posición.
  - **40 jugadas** consecutivas (80 medias jugadas) sin avance de peón ni captura.

### 2. Motor de IA local (Web Worker)
El motor de búsqueda (`js/engine.js`) se ejecuta íntegramente en un **Web Worker** (`js/ai-worker.js`) para mantener la interfaz fluida y responsiva en todo momento. Incluye **Negamax + Poda Alfa-Beta + PVS**, *Quiescence Search*, Tabla de Transposición con *Zobrist Hashing* de 64 bits, *Killer Moves*, *History Heuristic*, *Iterative Deepening* con gestión de tiempo y un libro de aperturas clásico español (*Apertura Real*, salidas centrales y de flanco).

| Nivel | Elo orientativo | Profundidad / Tiempo | Características |
| :--- | :---: | :--- | :--- |
| **Principiante** | `~800` | Profundidad 2 | Sin libro de aperturas, con variabilidad controlada |
| **Intermedio** | `~1250` | Profundidad 5 | Tabla de transposición y libro básico (2 medias jugadas) |
| **Difícil** | `~1650` | Profundidad 8 | Tabla de transposición y libro completo (6 medias jugadas) |
| **Experto** | `~2000` | Hasta prof. 20 · `2,5 s` (`5 s` en **Modo Torneo**) | *Iterative Deepening* con gestión de tiempo y libro completo |

### 3. Estética artesanal clásica y 3 temas visuales integrales
Inspirada en los juegos de mesa clásicos de PC, toda la estética —marco, vetas de madera/piedra, botones táctiles 3D y fichas torneadas con canto, doble surco, brillo especular y corona heráldica— está construida al **100 % con SVG vectorial y CSS puro** (sin imágenes raster externas ni estilos inline). Incluye **3 temas visuales** intercambiables desde la barra principal y persistentes en el navegador:

- **Nogal y Baquelita** *(por defecto)*: acabado clásico cálido en tonos madera y marfil/baquelita.
- **Olivo y Pizarra**: paleta serena inspirada en un club de tablero europeo.
- **Mármol y Caoba**: estilo luminoso de alto contraste y elegancia clásica.

### 4. Análisis post-partida, evaluación en vivo e historial `.pdn`
- **Barra de evaluación y planilla en vivo:** Indicador visual continuo de la ventaja posicional junto con una planilla de jugadas plegable en tiempo real.
- **Panel de análisis post-partida en 3 niveles** (ejecutado también en Web Worker):
  1. **Nivel 1 — Cabecera compacta:** Controles de navegación (`|<`, `<`, `>`, `>|`) y resumen global por categoría (*Óptima*, *Imprecisión*, *Error*, *Error grave*).
  2. **Nivel 2 — Selector de jugada y planilla desplegable:** Muestra la jugada actual con su clasificación y permite abrir bajo demanda la planilla completa analizada.
  3. **Nivel 3 — Ficha explicativa causal:** Presenta la variante principal recomendada (navegable en el tablero), explicación en español y desglose de factores reales del motor (*Material*, *Coronación*, *Calle larga 1–32*, *Centro* y *Movilidad*).
- **Precisión (%) y Elo estimado:** Calcula el porcentaje de precisión por separado para Blancas y Negras (excluyendo jugadas únicas forzadas) y estima un **Elo de rendimiento** por partida (escala `500–2200`) según el nivel del rival, el resultado y la precisión obtenida.
- **Estadísticas e historial local (`.pdn`):**
  - Tabla de estadísticas por nivel (victorias, derrotas, tablas, racha actual y mejor racha).
  - Historial persistente en `localStorage` de hasta **50 partidas revisables y reanalizables**, almacenadas y reconstruidas internamente en formato estándar **PDN (`GameType "26"`, con soporte `SetUp` y `FEN`)**.
  - **Exportación directa a archivo `.pdn`** tanto de la partida en curso como de cualquier partida guardada en el historial.

### 5. Modo Práctica, reglas integradas y ergonomía móvil/escritorio
- **Modo Práctica:** Incluye 4 diagramas tácticos clásicos (**Diagramas 45, 47, 50 y 51**) con botón de pista y reinicio rápido, además del entrenamiento interactivo del **final clásico de 3 Damas contra 1 Dama**.
- **Reglas y estrategia integradas:** Modal accesible en cualquier momento con el reglamento clásico resumido y principios estratégicos fundamentales (calle larga, centro, dobles calles, fila base y salidas clásicas).
- **Diseño responsive sin scroll (`100dvh`):** Adaptado tanto a escritorio como a **móvil en vertical con manejo cómodo con una sola mano** (acciones clave agrupadas en la zona inferior), con controles rápidos de *Nueva partida*, *Deshacer*, *Girar tablero* y selección de bando (*Blancas* / *Negras*).

---

## Arquitectura y seguridad

- **Cero dependencias externas:** 100 % HTML5, CSS3 y Vanilla JavaScript modular (ES Modules). Sin frameworks, sin paquetes npm, sin fuentes externas, sin analítica ni telemetría.
- **Política de Seguridad de Contenidos (CSP) estricta:** Definida en `index.html`:
  - `default-src 'self'`, `script-src 'self'`, `style-src 'self'`, `img-src 'self' data:`, `worker-src 'self'`, `connect-src 'none'`, `font-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'none'`, `manifest-src 'self'`.
  - Sin scripts inline ni atributos `style="..."`.
- **Construcción segura del DOM:** Todo el tablero, fichas SVG, planillas, gráficos y modales se generan exclusivamente mediante `document.createElement`, `document.createElementNS` y `textContent` (sin `innerHTML`, `insertAdjacentHTML` ni `eval`).
- **100 % offline y PWA instalable:**
  - **Service Worker (`sw.js`):** Estrategia *offline-first* con precaché completo de los recursos estáticos y limpieza automática de versiones anteriores.
  - **Manifiesto PWA (`manifest.webmanifest`):** Instalable en móvil y escritorio en modo `standalone` con iconos vectoriales y PNG.
  - **Persistencia defensiva (`js/storage.js`):** Almacenamiento exclusivo en `localStorage` protegido con `try/catch`, límites de cuota/rotación automática y validación estricta de esquema para ajustes, partida activa, estadísticas e historial.

### Estructura del proyecto

```text
damas-espanolas/
├── index.html             # Estructura semántica, CSP estricta, defs SVG y modales
├── favicon.ico            # Favicon multi-resolución (16×16 y 32×32)
├── manifest.webmanifest   # Manifiesto PWA instalable (modo standalone)
├── sw.js                  # Service Worker offline-first con precaché
├── css/
│   └── styles.css         # 3 temas visuales integrales, texturas SVG y layout 100dvh
├── icons/
│   ├── favicon-16x16.png  # Favicon PNG 16×16
│   ├── favicon-32x32.png  # Favicon PNG 32×32
│   ├── apple-touch-icon.png # Icono iOS 180×180
│   ├── icon-192.png       # Icono PWA 192×192 (any)
│   ├── icon-512.png       # Icono PWA 512×512 (any)
│   └── icon-maskable.png  # Icono PWA 512×512 (maskable)
└── js/
    ├── rules.js           # Motor de reglas tradicionales de las damas españolas y Zobrist
    ├── engine.js          # IA Negamax + Alfa-Beta + PVS + Quiescence + TT + Libro
    ├── ai-worker.js       # Web Worker para búsqueda de IA y análisis post-partida
    ├── analysis.js        # Clasificación de jugadas, explicación causal, precisión, Elo y parser PDN
    ├── pdn.js             # Generación y descarga estándar de archivos .pdn (GameType 26)
    ├── icons.js           # Generación vectorial SVG segura (fichas 3D, flechas e iconos)
    ├── storage.js         # Persistencia localStorage validada (ajustes, partida, stats e historial)
    └── ui.js              # Controlador de interfaz, eventos, práctica, análisis y temas
```

---

## Uso y despliegue local

> [!TIP]
> Dado que la aplicación utiliza **módulos ES (`type="module"`)**, **Web Workers** y **Service Worker**, debe servirse a través de un servidor HTTP local (no abriendo `index.html` directamente con `file://`).

### Probar en local

Desde la raíz del proyecto, inicia un servidor estático con Python 3:

```bash
python3 -m http.server 4173 --bind 0.0.0.0
```

Después abre en tu navegador:
- En el mismo equipo: `http://localhost:4173`
- Desde un móvil o tableta en la misma red Wi-Fi: `http://<IP-local-de-tu-equipo>:4173`

*(También puedes usar cualquier otro servidor estático equivalente, como `npx serve . -l 4173`.)*

### Despliegue directo en GitHub Pages

El proyecto no requiere compilación ni *build step* y utiliza rutas relativas (`./`), por lo que funciona directamente tanto en dominios raíz como en subrutas de GitHub Pages (`https://<usuario>.github.io/<repositorio>/`):

1. Sube el contenido del repositorio a GitHub.
2. En el repositorio, entra en **Settings → Pages**.
3. En **Build and deployment → Source**, elige **Deploy from a branch**.
4. Selecciona tu rama principal (por ejemplo `main`) y la carpeta **`/ (root)`**, y pulsa **Save**.
5. En unos instantes la PWA estará publicada sobre HTTPS, lista para jugar y para instalarse en el dispositivo con soporte offline completo.
