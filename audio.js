// Procedural Web Audio Engine for ASMR & Impact Sound Design
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.analyser = null;
    this.dataArray = null;
    this.isInitialized = false;
    
    // Pentatonic & Lydian scales for soothing, never-harsh musical notes
    this.scales = [
      [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25, 783.99, 880.00], // C Major Pentatonic
      [220.00, 261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25, 783.99], // A Minor Pentatonic
      [196.00, 246.94, 293.66, 369.99, 440.00, 493.88, 587.33, 739.99, 880.00]          // G Lydian Dreamy
    ];
    this.currentScale = 0;
    this.noteIndex = 0;
  }

  init() {
    if (this.isInitialized) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioContext();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 64;
    this.dataArray = new Uint8Array(this.analyser.frequencyBinCount);
    this.isInitialized = true;
  }

  switchScale() {
    this.currentScale = (this.currentScale + 1) % this.scales.length;
    this.noteIndex = 0;
  }

  // Soothing ASMR Pluck / Marimba Note on Bounce
  playBounceNote(intensity = 1) {
    if (!this.isInitialized) return;
    const now = this.ctx.currentTime;
    const scale = this.scales[this.currentScale];
    const freq = scale[this.noteIndex % scale.length];
    this.noteIndex++;

    const osc = this.ctx.createOscillator();
    const subOsc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    // Subtle harmonic overtone
    subOsc.type = 'triangle';
    subOsc.frequency.setValueAtTime(freq * 2, now);

    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(0.08 * intensity, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.25 * intensity, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

    osc.connect(gain);
    subOsc.connect(subGain);
    subGain.connect(gain);
    gain.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);

    osc.start(now);
    subOsc.start(now);
    osc.stop(now + 0.7);
    subOsc.stop(now + 0.4);
  }

  // Deep Cinematic Bass & Glass Shatter when Ring Breaks / Object Explodes
  playShatterImpact() {
    if (!this.isInitialized) return;
    const now = this.ctx.currentTime;

    // 1. Sub-bass drop
    const bass = this.ctx.createOscillator();
    const bassGain = this.ctx.createGain();
    bass.type = 'sine';
    bass.frequency.setValueAtTime(140, now);
    bass.frequency.exponentialRampToValueAtTime(38, now + 0.45);

    bassGain.gain.setValueAtTime(0.45, now);
    bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

    bass.connect(bassGain);
    bassGain.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);
    bass.start(now);
    bass.stop(now + 0.55);

    // 2. Crisp high-frequency sparkle burst
    const bufferSize = this.ctx.sampleRate * 0.25;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.05));
    }

    const whiteNoise = this.ctx.createBufferSource();
    whiteNoise.buffer = noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 3200;

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.18, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    whiteNoise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.analyser);
    whiteNoise.start(now);
  }

  getWaveformData() {
    if (!this.isInitialized) return null;
    this.analyser.getByteFrequencyData(this.dataArray);
    return this.dataArray;
  }
}

export const soundEngine = new SoundEngine();
