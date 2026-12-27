import { soundEngine } from './audio.js';
import { WeaponArenaMode } from './mode2_arena.js';
import { TerritoryWarMode } from './mode3_territory.js';
import { HydraulicPressMode } from './mode4_press.js';
import { initCreatorPanel, applyCreatorSettings } from './config.js';

const startOverlay = document.getElementById('start-overlay');
const initBtn = document.getElementById('init-btn');
const canvas = document.getElementById('sim-canvas');
const ctx = canvas.getContext('2d');
const waveCanvas = document.getElementById('audio-wave');
const waveCtx = waveCanvas.getContext('2d');

const modeTitleEl = document.getElementById('mode-title');
const roundNumEl = document.getElementById('round-num');
const leftStatEl = document.getElementById('left-stat');
const centerStatEl = document.getElementById('center-stat');
const rightStatEl = document.getElementById('right-stat');
const probFillEl = document.getElementById('prob-fill');
const aiLogEl = document.getElementById('ai-log');
const tickerTextEl = document.getElementById('ticker-text');
const eventBannerEl = document.getElementById('event-banner');

let width, height, dpr;
let roundNumber = 1;
let allTimeRecord = 12;
let winStreak = 0;
let timeScale = 1.0;
let shakeIntensity = 0;
let flashAlpha = 0;
let particles = [];
let shockwaves = [];
let currentModeIndex = 0;
let roundsInCurrentMode = 0;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  width = rect.width;
  height = rect.height;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.scale(dpr, dpr);

  const wRect = waveCanvas.getBoundingClientRect();
  waveCanvas.width = wRect.width * dpr;
  waveCanvas.height = wRect.height * dpr;
  waveCtx.scale(dpr, dpr);
}
window.addEventListener('resize', resize);

function triggerShake(amount) {
  shakeIntensity = Math.min(shakeIntensity + amount, 18);
}

function triggerFlash(alpha = 0.25) {
  flashAlpha = alpha;
}

function spawnParticles(x, y, color, count = 25) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.5 + Math.random() * 5.5;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1.0,
      decay: 0.015 + Math.random() * 0.025,
      size: 2 + Math.random() * 3.5,
      color
    });
  }
}

function spawnShockwave(x, y, color, maxRadius = 150) {
  shockwaves.push({ x, y, radius: 10, maxRadius, color, life: 1.0 });
}

function updateLog(msg) {
  aiLogEl.textContent = msg;
}

function updateTicker() {
  tickerTextEl.innerHTML = `ALL-TIME RECORD: ${allTimeRecord} RINGS CLEARED &nbsp;///&nbsp; CURRENT STREAK: ${winStreak} &nbsp;///&nbsp; MULTI-MODE AUTONOMOUS LAB &nbsp;///&nbsp; 100% PROCEDURAL ENGINE`;
}
class GravityRingsMode {
  constructor() {
    this.rings = [];
    this.ball = null;
    this.trail = [];
    this.ringsCleared = 0;
    this.hueBase = 180;
    this.roundOver = false;
    this.resetRound();
  }

  resetRound() {
    modeTitleEl.textContent = "EXP-01: MUSICAL GRAVITY RINGS";
    roundNumEl.textContent = String(roundNumber).padStart(2, '0');
    this.rings = [];
    this.trail = [];
    this.ringsCleared = 0;
    this.roundOver = false;
    this.hueBase = (roundNumber * 55) % 360;
    timeScale = 1.0;
    eventBannerEl.classList.add('hidden');
    soundEngine.switchScale();

    const cx = width / 2;
    const cy = height / 2;
    const maxR = Math.min(width, height) * 0.43;
    const ringCount = 9;
    const spacing = (maxR - 45) / ringCount;

    for (let i = 0; i < ringCount; i++) {
      const radius = 48 + i * spacing;
      const gapSize = Math.max(0.58 - i * 0.015, 0.38);
      const rotSpeed = (i % 2 === 0 ? 1 : -1) * (0.012 + i * 0.0022);
      const hue = (this.hueBase + i * 24) % 360;
      this.rings.push({
        radius,
        angle: Math.random() * Math.PI * 2,
        gapSize,
        rotSpeed,
        color: `hsl(${hue}, 100%, 60%)`,
        glow: `hsla(${hue}, 100%, 60%, 0.6)`,
        pulse: 0
      });
    }

    const startAngle = Math.random() * Math.PI * 2;
    const speed = 3.2;
    this.ball = {
      x: cx, y: cy - 10,
      vx: Math.cos(startAngle) * speed,
      vy: Math.sin(startAngle) * speed,
      radius: 9,
      color: '#ffffff',
      glow: `hsl(${this.hueBase}, 100%, 65%)`
    };

    updateLog(`Round ${roundNumber} initialized. ${ringCount} containment rings active.`);
    this.updateHUD();
  }

  updateHUD() {
    const total = 9;
    const pct = Math.round(((total - this.rings.length) / total) * 100);
    leftStatEl.textContent = `CLEARED: ${this.ringsCleared}/${total}`;
    centerStatEl.textContent = `RECORD: ${allTimeRecord}`;
    rightStatEl.textContent = `ENERGY: ${Math.min(100, 40 + this.ringsCleared * 8)}%`;
    probFillEl.style.width = `${Math.max(10, pct)}%`;
  }

  update(dt) {
    const cx = width / 2;
    const cy = height / 2;

    if (this.rings.length === 1) {
      const dist = Math.hypot(this.ball.x - cx, this.ball.y - cy);
      if (Math.abs(dist - this.rings[0].radius) < 28) {
        timeScale = 0.35;
        eventBannerEl.textContent = "FINAL RING CLUTCH // 0.3x";
        eventBannerEl.classList.remove('hidden');
      } else {
        timeScale = 1.0;
        eventBannerEl.classList.add('hidden');
      }
    }

    const step = dt * timeScale;
    this.ball.vy += 0.14 * step;
    this.ball.x += this.ball.vx * step;
    this.ball.y += this.ball.vy * step;

    this.trail.push({ x: this.ball.x, y: this.ball.y });
    if (this.trail.length > 22) this.trail.shift();

    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      r.angle = (r.angle + r.rotSpeed * step) % (Math.PI * 2);
      if (r.angle < 0) r.angle += Math.PI * 2;
      if (r.pulse > 0) r.pulse = Math.max(0, r.pulse - 0.08 * step);
    }

    if (this.rings.length > 0) {
      const activeRing = this.rings[0];
      const dx = this.ball.x - cx;
      const dy = this.ball.y - cy;
      const dist = Math.hypot(dx, dy);

      if (dist + this.ball.radius >= activeRing.radius) {
        let ballAngle = Math.atan2(dy, dx);
        if (ballAngle < 0) ballAngle += Math.PI * 2;
        let diff = Math.abs(ballAngle - activeRing.angle);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;

        if (diff < activeRing.gapSize * 0.5) {
          this.rings.shift();
          this.ringsCleared++;
          if (this.ringsCleared > allTimeRecord) {
            allTimeRecord = this.ringsCleared;
            updateTicker();
          }

          soundEngine.playShatterImpact();
          triggerShake(9);
          triggerFlash(0.22);
          spawnParticles(this.ball.x, this.ball.y, activeRing.color, 35);
          spawnShockwave(cx, cy, activeRing.color, activeRing.radius + 40);
          updateLog(`Ring breached! ${this.rings.length} barriers remaining.`);
          this.updateHUD();

          if (this.rings.length === 0 && !this.roundOver) {
            this.roundOver = true;
            winStreak++;
            updateTicker();
            updateLog(`CONTAINMENT BREACHED! Advancing simulation...`);
            setTimeout(() => handleRoundComplete(), 900);
          }
        } else {
          const nx = dx / dist;
          const ny = dy / dist;
          this.ball.x = cx + nx * (activeRing.radius - this.ball.radius - 1);
          this.ball.y = cy + ny * (activeRing.radius - this.ball.radius - 1);

          const dot = this.ball.vx * nx + this.ball.vy * ny;
          this.ball.vx = (this.ball.vx - 2 * dot * nx) * 1.015;
          this.ball.vy = (this.ball.vy - 2 * dot * ny) * 1.015;

          const speed = Math.hypot(this.ball.vx, this.ball.vy);
          if (speed > 11.5) {
            this.ball.vx = (this.ball.vx / speed) * 11.5;
            this.ball.vy = (this.ball.vy / speed) * 11.5;
          }

          activeRing.pulse = 1.0;
          soundEngine.playBounceNote(Math.min(1.2, speed / 7));
          triggerShake(2.5);
          spawnParticles(this.ball.x, this.ball.y, activeRing.color, 8);
        }
      }
    }
  }

  draw(ctx) {
    const cx = width / 2;
    const cy = height / 2;

    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      const startAngle = r.angle + r.gapSize * 0.5;
      const endAngle = r.angle + Math.PI * 2 - r.gapSize * 0.5;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r.radius + r.pulse * 4, startAngle, endAngle);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = i === 0 ? 5.5 : 3.5;
      ctx.lineCap = 'round';
      ctx.shadowBlur = i === 0 ? 18 : 10;
      ctx.shadowColor = r.glow;
      ctx.stroke();
      ctx.restore();
    }

    for (let i = 0; i < this.trail.length; i++) {
      const t = this.trail[i];
      const ratio = i / this.trail.length;
      ctx.beginPath();
      ctx.arc(t.x, t.y, this.ball.radius * ratio * 0.85, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${this.hueBase}, 100%, 65%, ${ratio * 0.45})`;
      ctx.fill();
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(this.ball.x, this.ball.y, this.ball.radius, 0, Math.PI * 2);
    ctx.fillStyle = this.ball.color;
    ctx.shadowBlur = 22;
    ctx.shadowColor = this.ball.glow;
    ctx.fill();
    ctx.restore();
  }
}

let currentSim = null;

function createSimulation(index) {
  const utils = {
    width, height, roundNumber, allTimeRecord,
    modeTitleEl, roundNumEl, leftStatEl, centerStatEl, rightStatEl,
    probFillEl, eventBannerEl,
    triggerShake, triggerFlash, spawnParticles, spawnShockwave, updateLog,
    onRoundComplete: handleRoundComplete
  };
  if (index === 0) return new GravityRingsMode();
  if (index === 1) return new WeaponArenaMode(utils);
  if (index === 2) return new TerritoryWarMode(utils);
  return new HydraulicPressMode(utils);
}

function handleRoundComplete() {
  roundNumber++;
  roundsInCurrentMode++;
  if (roundsInCurrentMode >= 2) {
    roundsInCurrentMode = 0;
    currentModeIndex = (currentModeIndex + 1) % 4;
    triggerFlash(0.45);
    currentSim = createSimulation(currentModeIndex);
  } else {
    currentSim.resetRound();
  }
}

function drawAudioVisualizer() {
  const w = waveCanvas.width / dpr;
  const h = waveCanvas.height / dpr;
  waveCtx.clearRect(0, 0, w, h);
  const data = soundEngine.getWaveformData();
  if (!data) return;
  const barCount = 32;
  const barWidth = (w / barCount) - 2;
  for (let i = 0; i < barCount; i++) {
    const val = data[i] || 0;
    const barHeight = Math.max(2, (val / 255) * (h - 4));
    waveCtx.fillStyle = `rgba(0, 243, 255, ${0.35 + (val / 255) * 0.65})`;
    waveCtx.fillRect(i * (barWidth + 2), (h - barHeight) / 2, barWidth, barHeight);
  }
}

function updateAndDrawEffects(dt) {
  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const s = shockwaves[i];
    s.radius += (s.maxRadius - s.radius) * 0.12 * dt;
    s.life -= 0.03 * dt;
    if (s.life <= 0) { shockwaves.splice(i, 1); continue; }
    ctx.save();
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
    ctx.strokeStyle = s.color;
    ctx.globalAlpha = s.life * 0.6;
    ctx.lineWidth = 3 * s.life;
    ctx.stroke();
    ctx.restore();
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt * timeScale;
    p.y += p.vy * dt * timeScale;
    p.vy += 0.05 * dt * timeScale;
    p.life -= p.decay * dt;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    ctx.save();
    ctx.globalAlpha = p.life;
    ctx.fillStyle = p.color;
    ctx.shadowBlur = 10;
    ctx.shadowColor = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min((now - lastTime) / 16.667, 2.0);
  lastTime = now;

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  if (shakeIntensity > 0.1) {
    ctx.translate((Math.random() - 0.5) * shakeIntensity, (Math.random() - 0.5) * shakeIntensity);
    shakeIntensity *= 0.88;
  } else {
    shakeIntensity = 0;
  }

  if (currentSim) {
    currentSim.update(dt);
    currentSim.draw(ctx);
  }

  updateAndDrawEffects(dt);
  ctx.restore();

  if (flashAlpha > 0.01) {
    ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha})`;
    ctx.fillRect(0, 0, width, height);
    flashAlpha *= 0.85;
  }

  drawAudioVisualizer();
  requestAnimationFrame(loop);
}

initCreatorPanel();

initBtn.addEventListener('click', () => {
  applyCreatorSettings();
  soundEngine.init();
  startOverlay.style.opacity = '0';
  setTimeout(() => { startOverlay.style.display = 'none'; }, 300);
  resize();
  currentSim = createSimulation(0);
  requestAnimationFrame(loop);
});
