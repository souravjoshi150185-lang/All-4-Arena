import { studioConfig } from './config.js';
import { soundEngine } from './audio.js';

export class WeaponArenaMode {
  constructor(utils) {
    this.utils = utils;
    this.fighters = new Array();
    this.allSpecs = new Array();
    this.powerups = new Array();
    this.arenaRadius = 0;
    this.baseRadius = 0;
    this.matchTimer = 0;
    this.powerupTimer = 0;
    this.roundOver = false;
    this.resetRound();
  }

  resetRound() {
    const { width, height, roundNumber, modeTitleEl, roundNumEl, eventBannerEl, updateLog } = this.utils;
    modeTitleEl.textContent = "WEAPON BALL ARENA";
    roundNumEl.textContent = String(roundNumber).padStart(2, '0');
    eventBannerEl.classList.add('hidden');
    this.roundOver = false;
    this.powerups = new Array();
    this.powerupTimer = 0;
    this.matchTimer = 0;
    soundEngine.switchScale();

    this.baseRadius = Math.min(width, height) * 0.40;
    this.arenaRadius = this.baseRadius;
    const cx = width / 2;
    const cy = height / 2 - 14;

    this.allSpecs = studioConfig.teams;

    this.fighters = this.allSpecs.map((s, idx) => {
      const angle = (idx * Math.PI) / 2 + Math.PI / 4;
      const dist = this.arenaRadius * 0.45;
      const speed = 2.1 + Math.random() * 0.4;
      // Aim slightly toward center so initial clashes happen immediately
      const toCenter = Math.atan2(cy - (cy + Math.sin(angle) * dist), cx - (cx + Math.cos(angle) * dist));
      const moveAngle = toCenter + (Math.random() - 0.5) * 0.8;
      return {
        name: s.name,
        color: s.color,
        x: cx + Math.cos(angle) * dist,
        y: cy + Math.sin(angle) * dist,
        vx: Math.cos(moveAngle) * speed,
        vy: Math.sin(moveAngle) * speed,
        radius: 23,
        hp: 100,
        maxHp: 100,
        weaponAngle: Math.random() * Math.PI * 2,
        rotSpeed: (idx % 2 === 0 ? 1 : -1) * 0.05,
        hitFlash: 0,
        trail: new Array()
      };
    });

    updateLog(`Round ${roundNumber} • 4 fighters competing`);
    this.updateHUD();
  }

  updateHUD() {
    const { leftStatEl, centerStatEl, rightStatEl, probFillEl } = this.utils;
    const sorted = this.fighters.slice().sort((a, b) => b.hp - a.hp);
    const leader = sorted[0];
    const totalHp = this.fighters.reduce((sum, f) => sum + Math.max(0, f.hp), 0);

    if (leader && totalHp > 0) {
      const winPct = Math.round((leader.hp / totalHp) * 100);
      leftStatEl.textContent = `TOP: ${leader.name} (${Math.ceil(leader.hp)})`;
      centerStatEl.textContent = `LEFT: ${this.fighters.length}/4`;
      rightStatEl.textContent = `ODDS: ${winPct}%`;
      probFillEl.style.width = `${Math.max(15, winPct)}%`;
    }
  }

  spawnPowerup() {
    const { width, height } = this.utils;
    const cx = width / 2;
    const cy = height / 2 - 14;
    const r = Math.random() * (this.arenaRadius * 0.52);
    const a = Math.random() * Math.PI * 2;
    const types = new Array(
      { type: "HEAL", color: "#34d399", label: "+20" },
      { type: "RAGE", color: "#fbbf24", label: "PWR" }
    );
    const pick = types[Math.floor(Math.random() * types.length)];
    this.powerups.push({
      x: cx + Math.cos(a) * r,
      y: cy + Math.sin(a) * r,
      radius: 13,
      pulse: 0,
      ...pick
    });
  }
  update(dt) {
    const { width, height, eventBannerEl, triggerShake, triggerFlash, spawnParticles, spawnShockwave, updateLog, onRoundComplete } = this.utils;
    const cx = width / 2;
    const cy = height / 2 - 14;

    this.matchTimer += dt;

    // Sudden Death: Shrink Arena after 14 seconds so matches NEVER stall!
    const minArenaRadius = 72;
    if (this.matchTimer > 840 && this.arenaRadius > minArenaRadius) {
      this.arenaRadius -= 0.14 * dt;
    }

    let timeScale = 1.0;
    if (this.fighters.length === 2 && (this.fighters[0].hp <= 28 || this.fighters[1].hp <= 28)) {
      timeScale = 0.45;
      eventBannerEl.textContent = "FINAL DUEL • SLOW MOTION";
      eventBannerEl.classList.remove('hidden');
    } else if (this.matchTimer > 840) {
      eventBannerEl.textContent = "SUDDEN DEATH • ARENA SHRINKING";
      eventBannerEl.classList.remove('hidden');
    } else {
      eventBannerEl.classList.add('hidden');
    }

    const step = dt * timeScale;
    this.powerupTimer += step;
    if (this.powerupTimer > 280 && this.powerups.length < 2 && this.arenaRadius > 105) {
      this.spawnPowerup();
      this.powerupTimer = 0;
    }

    // Magnetic Pull when 2 fighters remain so they never orbit without hitting
    if (this.fighters.length === 2) {
      const f1 = this.fighters[0];
      const f2 = this.fighters[1];
      const dx = f2.x - f1.x;
      const dy = f2.y - f1.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 1) {
        const pull = 0.045 * step;
        f1.vx += (dx / dist) * pull;
        f1.vy += (dy / dist) * pull;
        f2.vx -= (dx / dist) * pull;
        f2.vy -= (dy / dist) * pull;
      }
    }

    for (let i = 0; i < this.fighters.length; i++) {
      const f = this.fighters[i];

      // Maintain healthy speed (neither too slow nor too fast)
      const currentSpeed = Math.hypot(f.vx, f.vy);
      if (currentSpeed < 1.9 && currentSpeed > 0.01) {
        f.vx = (f.vx / currentSpeed) * 1.9;
        f.vy = (f.vy / currentSpeed) * 1.9;
      } else if (currentSpeed > 3.2) {
        f.vx = (f.vx / currentSpeed) * 3.2;
        f.vy = (f.vy / currentSpeed) * 3.2;
      }

      f.x += f.vx * step;
      f.y += f.vy * step;
      f.weaponAngle += f.rotSpeed * step;
      if (f.hitFlash > 0) f.hitFlash = Math.max(0, f.hitFlash - 0.08 * step);

      f.trail.push({ x: f.x, y: f.y });
      if (f.trail.length > 10) f.trail.shift();

      // Arena Wall Bounce with slight inward deflection
      const dx = f.x - cx;
      const dy = f.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist + f.radius + 6 > this.arenaRadius) {
        const nx = dx / dist;
        const ny = dy / dist;
        f.x = cx + nx * (this.arenaRadius - f.radius - 6);
        f.y = cy + ny * (this.arenaRadius - f.radius - 6);
        const dot = f.vx * nx + f.vy * ny;
        f.vx -= 2 * dot * nx;
        f.vy -= 2 * dot * ny;
        // Slight random angle jitter so balls never get stuck in infinite loops
        const jitter = (Math.random() - 0.5) * 0.25;
        const spd = Math.hypot(f.vx, f.vy);
        const ang = Math.atan2(f.vy, f.vx) + jitter;
        f.vx = Math.cos(ang) * spd;
        f.vy = Math.sin(ang) * spd;
        soundEngine.playBounceNote(0.45);
      }

      for (let p = this.powerups.length - 1; p >= 0; p--) {
        const pw = this.powerups[p];
        if (Math.hypot(f.x - pw.x, f.y - pw.y) < f.radius + pw.radius) {
          if (pw.type === "HEAL") {
            f.hp = Math.min(f.maxHp, f.hp + 20);
            updateLog(`${f.name} picked up +20 HP`);
          } else {
            f.vx *= 1.15;
            f.vy *= 1.15;
            f.rotSpeed *= 1.25;
            updateLog(`${f.name} gained speed boost`);
          }
          spawnParticles(pw.x, pw.y, pw.color, 18);
          soundEngine.playBounceNote(1.0);
          this.powerups.splice(p, 1);
          this.updateHUD();
        }
      }
    }

    for (let i = 0; i < this.fighters.length; i++) {
      for (let j = i + 1; j < this.fighters.length; j++) {
        const a = this.fighters[i];
        const b = this.fighters[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.radius + b.radius + 12;

        if (dist < minDist && dist > 0) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = minDist - dist;
          a.x -= nx * overlap * 0.52;
          a.y -= ny * overlap * 0.52;
          b.x += nx * overlap * 0.52;
          b.y += ny * overlap * 0.52;

          const tempVx = a.vx;
          const tempVy = a.vy;
          a.vx = b.vx;
          a.vy = b.vy;
          b.vx = tempVx;
          b.vy = tempVy;

          // Solid damage (10 to 16 HP per hit) so battles finish cleanly in ~25 seconds
          a.hp -= 10 + Math.random() * 6;
          b.hp -= 10 + Math.random() * 6;
          a.hitFlash = 1.0;
          b.hitFlash = 1.0;

          soundEngine.playBounceNote(1.1);
          triggerShake(4.5);
          spawnParticles((a.x + b.x) / 2, (a.y + b.y) / 2, "#ffffff", 14);
          this.updateHUD();
        }
      }
    }

    for (let i = this.fighters.length - 1; i >= 0; i--) {
      if (this.fighters[i].hp <= 0) {
        const dead = this.fighters[i];
        soundEngine.playShatterImpact();
        triggerShake(12);
        triggerFlash(0.28);
        spawnParticles(dead.x, dead.y, dead.color, 45);
        spawnShockwave(dead.x, dead.y, dead.color, 160);
        updateLog(`${dead.name} eliminated!`);
        this.fighters.splice(i, 1);
        this.updateHUD();
      }
    }

    if (this.fighters.length <= 1 && !this.roundOver) {
      this.roundOver = true;
      const winner = this.fighters[0];
      updateLog(winner ? `Winner: ${winner.name}!` : "Double knockout!");
      setTimeout(() => onRoundComplete(), 1200);
    }
  }

  draw(ctx) {
    const { width, height } = this.utils;
    const cx = width / 2;
    const cy = height / 2 - 14;

    // Arena Ring (Turns reddish-pink during Sudden Death shrink)
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, this.arenaRadius, 0, Math.PI * 2);
    ctx.strokeStyle = this.matchTimer > 840 ? "rgba(251, 113, 133, 0.55)" : "rgba(255, 255, 255, 0.16)";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    for (const pw of this.powerups) {
      pw.pulse += 0.06;
      const r = pw.radius + Math.sin(pw.pulse) * 2;
      ctx.save();
      ctx.beginPath();
      ctx.arc(pw.x, pw.y, r, 0, Math.PI * 2);
      ctx.fillStyle = pw.color;
      ctx.fill();
      ctx.fillStyle = "#050507";
      ctx.font = "800 10px Plus Jakarta Sans, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(pw.label, pw.x, pw.y);
      ctx.restore();
    }

    for (const f of this.fighters) {
      for (let i = 0; i < f.trail.length; i++) {
        const t = f.trail[i];
        const ratio = i / f.trail.length;
        ctx.beginPath();
        ctx.arc(t.x, t.y, f.radius * ratio * 0.65, 0, Math.PI * 2);
        ctx.fillStyle = f.color + "24";
        ctx.fill();
      }

      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.weaponAngle);
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 3.5;
      ctx.lineCap = "round";
      for (let b = 0; b < 4; b++) {
        const a = (b * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (f.radius + 3), Math.sin(a) * (f.radius + 3));
        ctx.lineTo(Math.cos(a) * (f.radius + 11), Math.sin(a) * (f.radius + 11));
        ctx.stroke();
      }
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
      ctx.fillStyle = f.hitFlash > 0.2 ? "#ffffff" : "#0b0e17";
      ctx.shadowBlur = 16;
      ctx.shadowColor = f.color;
      ctx.fill();

      const hpRatio = Math.max(0, f.hp / f.maxHp);
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius - 1.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * hpRatio);
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = f.hitFlash > 0.2 ? "#000000" : "#ffffff";
      ctx.font = "800 13px JetBrains Mono, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(Math.max(0, Math.ceil(f.hp)), f.x, f.y + 1);
      ctx.restore();
    }

    const legendY = height - 18;
    const itemW = (width - 28) / 4;
    for (let i = 0; i < this.allSpecs.length; i++) {
      const spec = this.allSpecs[i];
      const active = this.fighters.find(f => f.name === spec.name);
      const hpVal = active ? Math.ceil(active.hp) : 0;

      ctx.save();
      ctx.globalAlpha = active ? 1.0 : 0.35;
      ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
      ctx.beginPath();
      ctx.roundRect(14 + i * itemW + 3, legendY - 13, itemW - 6, 24, 8);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(14 + i * itemW + 13, legendY - 1, 4, 0, Math.PI * 2);
      ctx.fillStyle = spec.color;
      ctx.fill();

      ctx.fillStyle = "#f1f5f9";
      ctx.font = "700 10px Plus Jakarta Sans, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(`${spec.name} ${hpVal}`, 14 + i * itemW + 21, legendY);
      ctx.restore();
    }
  }
}
