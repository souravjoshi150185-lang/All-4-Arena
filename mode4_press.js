import { studioConfig } from './config.js';
import { soundEngine } from './audio.js';

export class HydraulicPressMode {
  constructor(utils) {
    this.utils = utils;
    this.pressY = 60;
    this.state = "DESCEND";
    this.crushedCount = 0;
    this.targetCount = 4;
    this.resetRound();
  }

  resetRound() {
    const { roundNumber, modeTitleEl, roundNumEl, eventBannerEl, updateLog } = this.utils;
    modeTitleEl.textContent = "HYDRAULIC PRESS LAB";
    roundNumEl.textContent = String(roundNumber).padStart(2, '0');
    eventBannerEl.classList.add('hidden');
    this.crushedCount = 0;
    this.pressY = 55;
    this.state = "DESCEND";
    soundEngine.switchScale();
    this.spawnSpecimen();
    updateLog(`Press #${roundNumber} ready • 40,000 PSI hydraulic force`);
  }

  spawnSpecimen() {
    const { width, height, updateLog } = this.utils;
    const cx = width / 2;
    const anvilY = height - 65;
    const customList = studioConfig.customPressObjects;

    if (customList && customList.length > 0) {
      this.targetCount = customList.length;
      const item = customList[this.crushedCount % customList.length];
      const palette = new Array("#38bdf8", "#fb7185", "#fbbf24", "#34d399");
      this.specimen = {
        name: item.name,
        img: item.img,
        shape: "CUBE",
        color: palette[this.crushedCount % palette.length],
        size: 56,
        hp: 100,
        maxHp: 100,
        x: cx,
        y: anvilY - 56,
        squish: 0,
        shake: 0
      };
    } else {
      this.targetCount = 4;
      const objects = new Array(
        { name: "AQUA GLASS CUBE", shape: "CUBE", color: "#38bdf8", size: 52, hp: 100, maxHp: 100 },
        { name: "RUBY DIAMOND", shape: "DIAMOND", color: "#fb7185", size: 58, hp: 100, maxHp: 100 },
        { name: "GOLD PYRAMID", shape: "PYRAMID", color: "#fbbf24", size: 56, hp: 100, maxHp: 100 },
        { name: "EMERALD HEXAGON", shape: "HEXAGON", color: "#34d399", size: 54, hp: 100, maxHp: 100 }
      );
      const pick = objects[this.crushedCount % objects.length];
      this.specimen = { ...pick, img: null, x: cx, y: anvilY - pick.size, squish: 0, shake: 0 };
    }
    updateLog(`Testing: ${this.specimen.name}`);
    this.updateHUD();
  }

  updateHUD() {
    const { leftStatEl, centerStatEl, rightStatEl, probFillEl } = this.utils;
    const psi = Math.round((100 - this.specimen.hp) * 420);
    leftStatEl.textContent = `FORCE: ${psi} PSI`;
    centerStatEl.textContent = `CRUSHED: ${this.crushedCount}/${this.targetCount}`;
    rightStatEl.textContent = `SOLIDITY: ${Math.max(0, Math.ceil(this.specimen.hp))}%`;
    probFillEl.style.width = `${Math.max(8, 100 - this.specimen.hp)}%`;
  }
  update(dt) {
    const { height, triggerShake, triggerFlash, spawnParticles, spawnShockwave, updateLog, onRoundComplete } = this.utils;
    const anvilY = height - 65;

    if (this.state === "DESCEND") {
      const currentHeight = this.specimen.size * 2 * (1 - this.specimen.squish * 0.58);
      const contactY = anvilY - currentHeight;

      if (this.pressY < contactY) {
        this.pressY += 3.2 * dt;
      } else {
        this.pressY = contactY;
        this.specimen.hp -= 1.35 * dt;
        this.specimen.squish = Math.min(1, (100 - this.specimen.hp) / 100);
        this.specimen.shake = 3.5;

        if (Math.random() < 0.35) {
          soundEngine.playBounceNote(0.6 + this.specimen.squish * 0.6);
          spawnParticles(this.specimen.x + (Math.random() - 0.5) * 65, this.pressY, this.specimen.color, 3);
          triggerShake(2.2);
        }
        this.updateHUD();

        if (this.specimen.hp <= 0) {
          soundEngine.playShatterImpact();
          triggerShake(15);
          triggerFlash(0.32);
          spawnParticles(this.specimen.x, anvilY - 25, this.specimen.color, 55);
          spawnShockwave(this.specimen.x, anvilY - 25, this.specimen.color, 190);
          this.crushedCount++;
          updateLog(`${this.specimen.name} shattered!`);
          this.state = "RETRACT";
        }
      }
    } else if (this.state === "RETRACT") {
      this.pressY -= 6.5 * dt;
      if (this.pressY <= 55) {
        this.pressY = 55;
        if (this.crushedCount >= this.targetCount) {
          onRoundComplete();
        } else {
          this.spawnSpecimen();
          this.state = "DESCEND";
        }
      }
    }
  }

  drawShapePath(ctx, shape, cx, cy, rx, ry) {
    ctx.beginPath();
    if (shape === "CUBE") {
      ctx.roundRect(cx - rx, cy - ry, rx * 2, ry * 2, 10);
    } else if (shape === "DIAMOND") {
      ctx.moveTo(cx, cy - ry);
      ctx.lineTo(cx + rx, cy);
      ctx.lineTo(cx, cy + ry);
      ctx.lineTo(cx - rx, cy);
      ctx.closePath();
    } else if (shape === "PYRAMID") {
      ctx.moveTo(cx, cy - ry);
      ctx.lineTo(cx + rx * 1.15, cy + ry);
      ctx.lineTo(cx - rx * 1.15, cy + ry);
      ctx.closePath();
    } else {
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i;
        const px = cx + rx * Math.cos(a);
        const py = cy + ry * Math.sin(a);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    }
  }

  draw(ctx) {
    const { width, height } = this.utils;
    const cx = width / 2;
    const anvilY = height - 65;

    ctx.save();
    ctx.fillStyle = "#111522";
    ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx - 115, anvilY, 230, 26, 6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    if (this.specimen && this.specimen.hp > 0) {
      const s = this.specimen;
      const rx = s.size * (1 + s.squish * 0.55);
      const ry = s.size * (1 - s.squish * 0.58);
      const cy = anvilY - ry;
      const sx = (Math.random() - 0.5) * s.shake;

      ctx.save();
      if (s.img) {
        ctx.shadowBlur = 18;
        ctx.shadowColor = s.color;
        ctx.drawImage(s.img, cx + sx - rx, cy - ry, rx * 2, ry * 2);
      } else {
        this.drawShapePath(ctx, s.shape, cx + sx, cy, rx, ry);
        ctx.fillStyle = s.color + "28";
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 4;
        ctx.shadowBlur = 20;
        ctx.shadowColor = s.color;
        ctx.fill();
        ctx.stroke();

        this.drawShapePath(ctx, s.shape, cx + sx, cy, rx * 0.55, ry * 0.55);
        ctx.fillStyle = s.color + "44";
        ctx.fill();
      }

      ctx.fillStyle = "#ffffff";
      ctx.font = "800 13px JetBrains Mono, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${Math.ceil(s.hp)}%`, cx + sx, cy + (s.shape === "PYRAMID" ? ry * 0.25 : 0));
      ctx.restore();
    }

    ctx.save();
    ctx.fillStyle = "#161b2c";
    ctx.fillRect(cx - 26, 0, 52, this.pressY - 24);

    ctx.fillStyle = "#0f1320";
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(cx - 110, this.pressY - 24, 220, 24, 6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
