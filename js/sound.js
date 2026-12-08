// Síntesis acústica ligera y discreta con Web Audio API (cero archivos externos, fallo silencioso)

let audioCtx = null;
let audioUnavailable = false;
let soundEnabled = true;

function getAudioContext() {
  if (audioUnavailable) return null;
  if (audioCtx) return audioCtx;

  try {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (typeof AudioCtor !== 'function') {
      audioUnavailable = true;
      return null;
    }
    audioCtx = new AudioCtor();
    return audioCtx;
  } catch {
    audioUnavailable = true;
    return null;
  }
}

export function isSoundEnabled() {
  return soundEnabled;
}

export function setSoundEnabled(enabled) {
  soundEnabled = Boolean(enabled);
}

// Desbloqueo seguro de AudioContext en la interacción del usuario (Chrome / Brave móvil)
export function unlockAudio() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      const p = ctx.resume();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    }
    return true;
  } catch {
    return false;
  }
}

function getReadyContext() {
  if (!soundEnabled) return null;
  const ctx = getAudioContext();
  if (!ctx) return null;
  if (ctx.state === 'closed') return null;
  if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
    try {
      const p = ctx.resume();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    } catch {
      return null;
    }
  }
  return ctx;
}

function scheduleTone(
  ctx,
  {
    type = 'triangle',
    startFreq,
    endFreq = startFreq,
    startTime,
    duration,
    attack = 0.005,
    peakGain = 0.14,
    filterFreq = 1800,
    filterQ = 0.7,
  }
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  const safeStart = Math.max(ctx.currentTime, startTime);
  const safeDuration = Math.max(0.02, duration);
  const safeAttack = Math.min(Math.max(0.002, attack), safeDuration * 0.45);
  const endTime = safeStart + safeDuration;
  const floorGain = 0.0001;

  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(40, startFreq), safeStart);
  if (endFreq !== startFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), endTime);
  }

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.max(120, filterFreq), safeStart);
  filter.Q.setValueAtTime(filterQ, safeStart);

  gain.gain.setValueAtTime(floorGain, safeStart);
  gain.gain.linearRampToValueAtTime(Math.max(0.001, peakGain), safeStart + safeAttack);
  gain.gain.exponentialRampToValueAtTime(floorGain, endTime);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc.onended = () => {
    try {
      osc.disconnect();
      filter.disconnect();
      gain.disconnect();
    } catch {
      // Ignorar si ya fue desconectado
    }
  };

  osc.start(safeStart);
  osc.stop(endTime + 0.015);
}

function normalizeDelay(delaySec) {
  return typeof delaySec === 'number' && Number.isFinite(delaySec) && delaySec > 0
    ? delaySec
    : 0;
}

// Golpe seco y cálido corto de ficha sobre el tablero
export function playMove(delaySec = 0) {
  try {
    const ctx = getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime + normalizeDelay(delaySec);

    scheduleTone(ctx, {
      type: 'triangle',
      startFreq: 230,
      endFreq: 112,
      startTime: t,
      duration: 0.058,
      attack: 0.003,
      peakGain: 0.18,
      filterFreq: 950,
    });
    scheduleTone(ctx, {
      type: 'sine',
      startFreq: 420,
      endFreq: 185,
      startTime: t,
      duration: 0.024,
      attack: 0.002,
      peakGain: 0.06,
      filterFreq: 1400,
    });
  } catch {
    // Fallo silencioso
  }
}

// Golpe doble más marcado al capturar una o varias piezas
export function playCapture(delaySec = 0) {
  try {
    const ctx = getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime + normalizeDelay(delaySec);

    // Primer impacto seco
    scheduleTone(ctx, {
      type: 'triangle',
      startFreq: 270,
      endFreq: 125,
      startTime: t,
      duration: 0.065,
      attack: 0.003,
      peakGain: 0.21,
      filterFreq: 1100,
    });
    scheduleTone(ctx, {
      type: 'sine',
      startFreq: 510,
      endFreq: 210,
      startTime: t,
      duration: 0.025,
      attack: 0.002,
      peakGain: 0.065,
      filterFreq: 1500,
    });

    // Segundo impacto más firme y cálido
    const t2 = t + 0.075;
    scheduleTone(ctx, {
      type: 'triangle',
      startFreq: 215,
      endFreq: 94,
      startTime: t2,
      duration: 0.082,
      attack: 0.003,
      peakGain: 0.23,
      filterFreq: 980,
    });
    scheduleTone(ctx, {
      type: 'sine',
      startFreq: 380,
      endFreq: 165,
      startTime: t2,
      duration: 0.03,
      attack: 0.002,
      peakGain: 0.055,
      filterFreq: 1300,
    });
  } catch {
    // Fallo silencioso
  }
}

// Timbre breve ascendente al coronar dama
export function playKing(delaySec = 0) {
  try {
    const ctx = getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime + normalizeDelay(delaySec);
    const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5

    notes.forEach((freq, idx) => {
      const start = t + idx * 0.065;
      const isLast = idx === notes.length - 1;
      scheduleTone(ctx, {
        type: 'triangle',
        startFreq: freq,
        endFreq: freq,
        startTime: start,
        duration: isLast ? 0.19 : 0.11,
        attack: 0.007,
        peakGain: isLast ? 0.13 : 0.11,
        filterFreq: 2200,
      });
    });
  } catch {
    // Fallo silencioso
  }
}

// Secuencia corta de 3 notas ascendentes al ganar el usuario humano
export function playWin(delaySec = 0) {
  try {
    const ctx = getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime + normalizeDelay(delaySec);
    const notes = [
      { freq: 523.25, offset: 0, duration: 0.15, gain: 0.13 },     // C5
      { freq: 659.25, offset: 0.11, duration: 0.16, gain: 0.135 }, // E5
      { freq: 783.99, offset: 0.22, duration: 0.28, gain: 0.15 },  // G5
    ];

    for (const n of notes) {
      scheduleTone(ctx, {
        type: 'triangle',
        startFreq: n.freq,
        endFreq: n.freq,
        startTime: t + n.offset,
        duration: n.duration,
        attack: 0.01,
        peakGain: n.gain,
        filterFreq: 2100,
      });
    }
  } catch {
    // Fallo silencioso
  }
}

// Secuencia corta de 2 notas descendentes al perder el usuario humano
export function playLoss(delaySec = 0) {
  try {
    const ctx = getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime + normalizeDelay(delaySec);
    const notes = [
      { freq: 392.0, offset: 0, duration: 0.17, gain: 0.13 },      // G4
      { freq: 311.13, offset: 0.15, duration: 0.29, gain: 0.135 }, // Eb4
    ];

    for (const n of notes) {
      scheduleTone(ctx, {
        type: 'triangle',
        startFreq: n.freq,
        endFreq: n.freq * 0.992,
        startTime: t + n.offset,
        duration: n.duration,
        attack: 0.01,
        peakGain: n.gain,
        filterFreq: 1600,
      });
    }
  } catch {
    // Fallo silencioso
  }
}

// Doble pulso neutro en caso de empate/tablas
export function playDraw(delaySec = 0) {
  try {
    const ctx = getReadyContext();
    if (!ctx) return;
    const t = ctx.currentTime + normalizeDelay(delaySec);

    [0, 0.135].forEach((offset) => {
      scheduleTone(ctx, {
        type: 'sine',
        startFreq: 392.0,
        endFreq: 392.0,
        startTime: t + offset,
        duration: 0.11,
        attack: 0.008,
        peakGain: 0.12,
        filterFreq: 1700,
      });
    });
  } catch {
    // Fallo silencioso
  }
}
