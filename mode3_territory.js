import { studioConfig } from './config.js';
import { soundEngine } from './audio.js';

export class TerritoryWarMode {
  constructor(utils) {
    this.utils = utils;
    this.cells = new Array();
    this.turrets = new Array();
    this.orbs = new Array();
    this.lasers = new Array();
    this.roundOver = false;
    this.strikeTimer = 0;
    this.hexRadius = 22;
    this.resetRound();
  }

  resetRound() {
    const { width, height, roundNumber, modeTitleEl, roundNumEl, eventBannerEl, updateLog } = this.utils;
    modeTitleEl.textContent = "EXP-03: HEX-GRID CONQUEST";
    roundNumEl.textContent = String(roundNumber).padStart(2, '0');
    eventBannerEl.classList.add('hidden');
    this.roundOver = false;
    this.orbs = new Array();
    this.lasers = new Array();
    this.strikeTimer = 0;
    soundEngine.switchScale();

    this.teams = studioConfig.teams;

    // Build Hexagonal Honeycomb Arena
    this.cells = new Array();
    const r = this.hexRadius;
    const dx = r * 1.75;
    const dy = r * 1.52;
    const marginX = 36;
    const marginY = 48;

    let rowIdx = 0;
    for (let y = marginY; y <= height - marginY; y += dy) {
      const offsetX = (rowIdx % 2 === 1) ? dx * 0.5 : 0;
      for (let x = marginX + offsetX; x <= width - marginX; x += dx) {
        const isBottom = y >= height * 0.5;
        const isRight = x >= width * 0.5;
        const teamId = (isBottom ? 2 : 0) + (isRight ? 1 : 0);
        this.cells.push({ x, y, team: teamId, pulse: 0 });
      }
      rowIdx++;
    }

    const pad = 32;
    this.turrets = new Array(
      { team: 0, x: pad, y: pad, angle: Math.PI * 0.25, dir: 1, cd: 0, boost: 0 },
      { team: 1, x: width - pad, y: pad, angle: Math.PI * 0.75, dir: -1, cd: 4, boost: 0 },
      { team: 2, x: pad, y: height - pad, angle: -Math.PI * 0.25, dir: -1, cd: 8, boost: 0 },
      { team: 3, x: width - pad, y: height - pad, angle: -Math.PI * 0.75, dir: 1, cd: 12, boost: 0 }
    );

    updateLog(`Hex-Grid Conquest #${roundNumber} live. First to 43% sector control wins.`);
    this.updateHUD();
  }

  updateHUD() {
    const { leftStatEl, centerStatEl, rightStatEl, probFillEl } = this.utils;
    const counts = new Array(0, 0, 0, 0);
    for (let i = 0; i < this.cells.length; i++) {
      counts[this.cells[i].team]++;
    }
    let maxIdx = 0;
    for (let i = 1; i < 4; i++) {
      if (counts[i] > counts[maxIdx]) maxIdx = i;
    }
    const pct = this.cells.length > 0 ? Math.round((counts[maxIdx] / this.cells.length) * 100) : 25;
    leftStatEl.textContent = `LEADER: ${this.teams[maxIdx].name}`;
    centerStatEl.textContent = `CONTROL: ${pct}%`;
    rightStatEl.textContent = `GOAL: 43%`;
    probFillEl.style.width = `${Math.min(100, Math.round((pct / 43) * 100))}%`;
    return pct;
  }
  triggerOrbitalStrike() {
    const { width, height, triggerShake, triggerFlash, spawnParticles, spawnShockwave, updateLog, eventBannerEl } = this.utils;
    const teamId = Math.floor(Math.random() * 4);
    const team = this.teams[teamId];
    const tx = width * (0.25 + Math.random() * 0.5);
    const ty = height * (0.25 + Math.random() * 0.5);

    // Capture a large cluster of hex cells around strike point
    for (let i = 0; i < this.cells.length; i++) {
      const c = this.cells[i];
      if (Math.hypot(c.x - tx, c.y - ty) < 88) {
        c.team = teamId;
        c.pulse = 1.0;
      }
    }

    this.lasers.push({ x: tx, y: ty, color: team.color, life: 1.0 });
    soundEngine.playShatterImpact();
    triggerShake(11);
    triggerFlash(0.25);
    spawnParticles(tx, ty, team.color, 40);
    spawnShockwave(tx, ty, team.color, 150);

    eventBannerEl.textContent = `${team.name} ORBITAL STRIKE!`;
    eventBannerEl.classList.remove('hidden');
    setTimeout(() => eventBannerEl.classList.add('hidden'), 1400);
    updateLog(`ORBITAL BEAM: ${team.name} vaporized enemy sector!`);
  }

  update(dt) {
    const { width, height, triggerShake, triggerFlash, spawnParticles, updateLog, onRoundComplete } = this.utils;
    if (this.roundOver) return;

    // Periodic Orbital Strike to create dramatic comebacks & fast finishes
    this.strikeTimer += dt;
    if (this.strikeTimer > 380) {
      this.strikeTimer = 0;
      this.triggerOrbitalStrike();
      const pct = this.updateHUD();
      if (pct >= 43
       && !this.roundOver) {
        this.finishMatch();
        return;
      }
    }

    // Update Hex Cell Pulse
    for (let i = 0; i < this.cells.length; i++) {
      if (this.cells[i].pulse > 0) {
        this.cells[i].pulse = Math.max(0, this.cells[i].pulse - 0.05 * dt);
      }
    }

    // Update Orbital Lasers
    for (let i = this.lasers.length - 1; i >= 0; i--) {
      this.lasers[i].life -= 0.04 * dt;
      if (this.lasers[i].life <= 0) this.lasers.splice(i, 1);
    }

    // Update Corner Cannons
    for (let i = 0; i < this.turrets.length; i++) {
      const t = this.turrets[i];
      t.angle += 0.036 * t.dir * dt;
      if (t.team === 0 && (t.angle > Math.PI * 0.48 || t.angle < 0.05)) t.dir *= -1;
      if (t.team === 1 && (t.angle > Math.PI - 0.05 || t.angle < Math.PI * 0.52)) t.dir *= -1;
      if (t.team === 2 && (t.angle > -0.05 || t.angle < -Math.PI * 0.48)) t.dir *= -1;
      if (t.team === 3 && (t.angle > -Math.PI * 0.52 || t.angle < -Math.PI + 0.05)) t.dir *= -1;

      t.cd -= dt;
      if (t.cd <= 0) {
        t.cd = 11;
        const speed = 6.2;
        this.orbs.push({
          team: t.team,
          x: t.x + Math.cos(t.angle) * 20,
          y: t.y + Math.sin(t.angle) * 20,
          vx: Math.cos(t.angle) * speed,
          vy: Math.sin(t.angle) * speed
        });
      }
    }

    // Update Plasma Orbs
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const b = this.orbs[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.x < 12 || b.x > width - 12) { b.vx *= -1; b.x = Math.max(12, Math.min(width - 12, b.x)); }
      if (b.y < 12 || b.y > height - 12) { b.vy *= -1; b.y = Math.max(12, Math.min(height - 12, b.y)); }

      // Check Hex Cell Capture
      for (let cIdx = 0; cIdx < this.cells.length; cIdx++) {
        const cell = this.cells[cIdx];
        if (cell.team !== b.team && Math.hypot(b.x - cell.x, b.y - cell.y) < this.hexRadius * 0.85) {
          cell.team = b.team;
          cell.pulse = 1.0;
          spawnParticles(cell.x, cell.y, this.teams[b.team].color, 5);
          if (Math.random() < 0.25) soundEngine.playBounceNote(0.6);
          this.orbs.splice(i, 1);

          const pct = this.updateHUD();
          if (pct >= 55 && !this.roundOver) {
            this.finishMatch();
          }
          break;
        }
      }
    }

    if (this.orbs.length > 90) {
      this.orbs.splice(0, this.orbs.length - 90);
    }
  }

  finishMatch() {
    const { triggerShake, triggerFlash, updateLog, onRoundComplete } = this.utils;
    this.roundOver = true;
    soundEngine.playShatterImpact();
    triggerShake(12);
    triggerFlash(0.3);
    updateLog(`SECTOR DOMINATED! Advancing to next experiment...`);
    setTimeout(() => onRoundComplete(), 1100);
  }

  drawHexagon(ctx, x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      const px = x + r * Math.cos(a);
      const py = y + r * Math.sin(a);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  draw(ctx) {
    const { height } = this.utils;

    // Draw Sleek Honeycomb Hex-Grid
    for (let i = 0; i < this.cells.length; i++) {
      const c = this.cells[i];
      const col = this.teams[c.team].color;
      const rad = this.hexRadius * 0.92 + c.pulse * 3;

      this.drawHexagon(ctx, c.x, c.y, rad);
      ctx.fillStyle = c.pulse > 0.1 ? col + "66" : col + "1F";
      ctx.fill();
      ctx.strokeStyle = c.pulse > 0.1 ? "#ffffff" : col + "55";
      ctx.lineWidth = c.pulse > 0.1 ? 2 : 1;
      ctx.stroke();
    }

    // Draw Orbital Laser Beams
    for (let i = 0; i < this.lasers.length; i++) {
      const l = this.lasers[i];
      ctx.save();
      ctx.strokeStyle = l.color;
      ctx.globalAlpha = l.life;
      ctx.lineWidth = 18 * l.life;
      ctx.shadowBlur = 25;
      ctx.shadowColor = l.color;
      ctx.beginPath();
      ctx.moveTo(l.x, 0);
      ctx.lineTo(l.x, l.y);
      ctx.stroke();
      ctx.restore();
    }

    // Draw Glowing Plasma Orbs
    for (let i = 0; i < this.orbs.length; i++) {
      const b = this.orbs[i];
      const col = this.teams[b.team].color;
      ctx.save();
      ctx.beginPath();
      ctx.arc(b.x, b.y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.shadowBlur = 12;
      ctx.shadowColor = col;
      ctx.fill();
      ctx.restore();
    }

    // Draw Corner Turrets
    for (let i = 0; i < this.turrets.length; i++) {
      const t = this.turrets[i];
      const col = this.teams[t.team].color;
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.rotate(t.angle);
      ctx.fillStyle = col;
      ctx.shadowBlur = 15;
      ctx.shadowColor = col;
      ctx.fillRect(0, -4.5, 22, 9);
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.arc(t.x, t.y, 15, 0, Math.PI * 2);
      ctx.fillStyle = "#090d1a";
      ctx.strokeStyle = col;
      ctx.lineWidth = 3.5;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}
