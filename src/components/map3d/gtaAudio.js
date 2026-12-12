// ============================================================================
// PROCEDURAL WEB AUDIO ENGINE ALA GTA VI
// Engine hum dinamis, klakson (H), radio dalam mobil (R), langkah, & chime misi
// ============================================================================

export const RADIO_STATIONS = [
  { id: 'off', name: 'Radio Mati', genre: 'Hening', accent: '#64748b' },
  {
    id: 'muallimin_fm',
    name: "MU'ALLIMIN FM",
    genre: 'Vice Synthwave Senja',
    accent: '#ff5fb2',
    bpm: 102,
    notes: [220, 261.63, 329.63, 392, 329.63, 293.66, 246.94, 293.66],
    bass: [110, 110, 87.31, 87.31, 98, 98, 82.41, 82.41],
    wave: 'sawtooth',
  },
  {
    id: 'sedayu_lofi',
    name: 'SEDAYU LOFI',
    genre: 'Chill Sunset Beats',
    accent: '#f59e0b',
    bpm: 80,
    notes: [261.63, 329.63, 392, 493.88, 440, 392, 329.63, 293.66],
    bass: [130.81, 130.81, 110, 110, 87.31, 87.31, 98, 98],
    wave: 'triangle',
  },
  {
    id: 'tonti_march',
    name: 'TONTI MARCH',
    genre: 'Semangat LBB 2027',
    accent: '#10b981',
    bpm: 120,
    notes: [293.66, 293.66, 349.23, 440, 392, 349.23, 329.63, 293.66],
    bass: [146.83, 110, 146.83, 110, 130.81, 98, 146.83, 146.83],
    wave: 'square',
  },
];

export function createGtaAudio() {
  let ctx = null;
  let masterGain = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;
  let stationIdx = 0;
  let radioTimer = null;
  let stepIdx = 0;

  function ensureCtx() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return true;
    }
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return false;
    try {
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.35;
      masterGain.connect(ctx.destination);

      // Engine oscillator (idle silent until driving)
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 58;
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 180;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(masterGain);
      engineOsc.start();
      return true;
    } catch {
      return false;
    }
  }

  function playTone(freq, dur, type = 'sine', vol = 0.18, delay = 0) {
    if (muted || !ensureCtx()) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  function stopRadioLoop() {
    if (radioTimer) {
      clearInterval(radioTimer);
      radioTimer = null;
    }
  }

  function startRadioLoop() {
    stopRadioLoop();
    const st = RADIO_STATIONS[stationIdx];
    if (!st || st.id === 'off') return;
    const beatMs = Math.round((60 / st.bpm) * 500);
    radioTimer = setInterval(() => {
      if (muted || !ctx || ctx.state !== 'running') return;
      const n = st.notes[stepIdx % st.notes.length];
      const b = st.bass[stepIdx % st.bass.length];
      playTone(n, 0.28, st.wave, 0.065);
      if (stepIdx % 2 === 0) {
        playTone(b, 0.36, 'sine', 0.09);
      }
      stepIdx++;
    }, beatMs);
  }

  return {
    unlock() {
      ensureCtx();
    },
    setMuted(m) {
      muted = Boolean(m);
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(muted ? 0 : 0.35, ctx.currentTime, 0.05);
      }
    },
    isMuted: () => muted,
    updateEngine(driving, speed, turbo) {
      if (!ctx || !engineGain || !engineOsc) return;
      const now = ctx.currentTime;
      if (!driving || muted) {
        engineGain.gain.setTargetAtTime(0, now, 0.08);
        return;
      }
      const targetFreq = 56 + Math.min(1, Math.abs(speed) / 36) * 115 + (turbo ? 38 : 0);
      const targetVol = 0.055 + Math.min(1, Math.abs(speed) / 36) * 0.075 + (turbo ? 0.04 : 0);
      engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.06);
      engineGain.gain.setTargetAtTime(targetVol, now, 0.06);
    },
    playHorn() {
      // Klakson dual-tone khas mobil Indonesia
      playTone(392, 0.28, 'sawtooth', 0.14, 0);
      playTone(493.88, 0.28, 'sawtooth', 0.14, 0);
    },
    playCheckpoint() {
      playTone(587.33, 0.16, 'triangle', 0.16, 0);
      playTone(880, 0.28, 'triangle', 0.18, 0.09);
    },
    playMissionPassed() {
      // Ikonik GTA synth chord
      const chord = [261.63, 329.63, 392, 523.25, 659.25];
      chord.forEach((f, i) => playTone(f, 0.9, 'triangle', 0.14, i * 0.07));
    },
    playZoneDiscover() {
      playTone(440, 0.18, 'sine', 0.09, 0);
      playTone(659.25, 0.26, 'sine', 0.1, 0.1);
    },
    playJump() {
      playTone(210, 0.12, 'sine', 0.08, 0);
      playTone(340, 0.12, 'sine', 0.06, 0.05);
    },
    setRadio(index) {
      stationIdx = ((index % RADIO_STATIONS.length) + RADIO_STATIONS.length) % RADIO_STATIONS.length;
      if (stationIdx > 0) ensureCtx();
      startRadioLoop();
      return RADIO_STATIONS[stationIdx];
    },
    cycleRadio() {
      return this.setRadio(stationIdx + 1);
    },
    getRadio: () => RADIO_STATIONS[stationIdx],
    dispose() {
      stopRadioLoop();
      if (ctx) {
        ctx.close().catch(() => {});
        ctx = null;
      }
    },
  };
}
