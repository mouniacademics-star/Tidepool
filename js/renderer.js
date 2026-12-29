(function (global) {
  'use strict';

  const Tidepool = (global.Tidepool = global.Tidepool || {});

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.width = Tidepool.CONFIG.WORLD_WIDTH;
      this.height = Tidepool.CONFIG.WORLD_HEIGHT;
    }

    render(state) {
      const { ctx } = this;
      const { level, player, pearls, jellies, particles, survey, time, goalUnlocked, shake } = state;

      ctx.save();
      if (shake > 0) {
        const sx = (Math.random() - 0.5) * shake * 10;
        const sy = (Math.random() - 0.5) * shake * 10;
        ctx.translate(sx, sy);
      }

      this.drawBackground(level.palette, time, state.levelIndex || 0);
      this.drawCurrents(level.currents, time);
      particles.drawAmbient(ctx);
      if (survey) survey.draw(ctx, time);
      this.drawRocks(level.rocks);
      this.drawGoal(level.goal, goalUnlocked, time);
      this.drawPearls(pearls, time);
      this.drawUrchins(level.urchins, time);
      this.drawJellies(jellies, time);
      this.drawPlayer(player, time);
      particles.drawBurst(ctx);
      this.drawDashGauge(player);

      ctx.restore();
    }

    drawBackground(palette, time, levelIndex = 0) {
      const { ctx, width, height } = this;

      const themes = [
        { sky: '#0c4b63', moon: '#fff7d6', halo: 'rgba(255, 240, 185, 0.45)', moonX: 0.78, moonR: 20, chasmGlow: 'rgba(110, 250, 235, 0.35)' },
        { sky: '#0a3f54', moon: '#eefcff', halo: 'rgba(130, 245, 230, 0.45)', moonX: 0.65, moonR: 22, chasmGlow: 'rgba(80, 255, 210, 0.42)' },
        { sky: '#093452', moon: '#d9f0ff', halo: 'rgba(120, 210, 255, 0.42)', moonX: 0.52, moonR: 21, chasmGlow: 'rgba(100, 225, 255, 0.45)' },
        { sky: '#182c52', moon: '#f4e6ff', halo: 'rgba(205, 155, 255, 0.46)', moonX: 0.32, moonR: 24, chasmGlow: 'rgba(210, 130, 255, 0.45)' },
        { sky: '#071c30', moon: '#e2fcff', halo: 'rgba(120, 255, 240, 0.52)', moonX: 0.5, moonR: 28, chasmGlow: 'rgba(60, 255, 220, 0.55)' },
      ];
      const theme = themes[levelIndex % themes.length];

      // 1. Sheltered Cove Ocean Gradient (unique per level)
      const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
      oceanGrad.addColorStop(0, theme.sky);
      oceanGrad.addColorStop(0.22, palette.top);
      oceanGrad.addColorStop(0.68, palette.bottom);
      oceanGrad.addColorStop(1, '#020e17');
      ctx.fillStyle = oceanGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Moonlight Sky Horizon & Distinct Moon
      const moonX = width * theme.moonX;
      const moonY = 58;
      const moonHalo = ctx.createRadialGradient(moonX, moonY, 10, moonX, moonY, 155);
      moonHalo.addColorStop(0, theme.halo);
      moonHalo.addColorStop(0.4, 'rgba(130, 225, 240, 0.14)');
      moonHalo.addColorStop(1, 'rgba(10, 58, 82, 0)');
      ctx.fillStyle = moonHalo;
      ctx.fillRect(moonX - 165, 0, 330, 225);

      ctx.save();
      ctx.fillStyle = theme.moon;
      ctx.shadowColor = theme.halo;
      ctx.shadowBlur = 24;
      ctx.beginPath();
      ctx.arc(moonX, moonY, theme.moonR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 2b. Moving Clouds & Flying Birds across the Moonlit Sky
      ctx.save();
      ctx.fillStyle = 'rgba(215, 240, 250, 0.14)';
      for (let i = 0; i < 4; i++) {
        const cx = ((time * (10 + i * 3) + i * 260) % (width + 220)) - 110;
        const cy = 34 + (i % 2) * 26;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 48 + i * 8, 12, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + 28, cy - 6, 32, 10, 0, 0, Math.PI * 2);
        ctx.ellipse(cx - 26, cy + 2, 28, 9, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Flying coastal seabirds
      ctx.strokeStyle = 'rgba(235, 250, 255, 0.72)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 4; i++) {
        const bx = ((time * (28 + i * 5) + i * 240) % (width + 120)) - 60;
        const by = 48 + i * 16 + Math.sin(time * 2 + i) * 6;
        const flap = Math.sin(time * 7.5 + i * 1.7) * 4;
        ctx.beginPath();
        ctx.moveTo(bx - 7, by + flap);
        ctx.quadraticCurveTo(bx - 3, by - 4, bx, by);
        ctx.quadraticCurveTo(bx + 3, by - 4, bx + 7, by + flap);
        ctx.stroke();
      }
      ctx.restore();

      // 2c. Animated Ocean Waves & Sea Foam Crests
      ctx.save();
      for (let w = 0; w < 3; w++) {
        const wy = 108 + w * 28;
        ctx.strokeStyle = `rgba(180, 248, 255, ${0.22 - w * 0.05})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = 0; x <= width; x += 24) {
          const y = wy + Math.sin(x * 0.02 + time * (1.8 + w * 0.3) + w * 1.4) * 5;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // Gentle sea foam along the cliff edges
      ctx.strokeStyle = 'rgba(230, 252, 255, 0.32)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let y = 140; y < height - 70; y += 26) {
        const fx = 34 + Math.sin(time * 2.4 + y * 0.05) * 6;
        ctx.moveTo(fx, y);
        ctx.lineTo(fx + 5, y + 10);
      }
      ctx.stroke();
      ctx.restore();

      // 3. Shimmering Moonlight Reflection & Caustic Rays
      ctx.save();
      for (let i = 0; i < 8; i++) {
        const y = 92 + i * 52;
        const w = 130 - i * 8 + Math.sin(time * 2.2 + i * 1.1) * 18;
        const x = moonX - w / 2 + Math.sin(time * 1.1 + i) * 10;
        ctx.fillStyle = `rgba(180, 248, 255, ${0.11 - i * 0.01})`;
        this.roundRect(x, y, Math.max(20, w), 5, 3);
        ctx.fill();
      }
      ctx.fillStyle = palette.ray;
      for (let i = 0; i < 5; i++) {
        const baseX = (i * 210 + Math.sin(time * 0.35 + i) * 26) % (width + 120) - 60;
        ctx.beginPath();
        ctx.moveTo(baseX, 0);
        ctx.lineTo(baseX + 70, 0);
        ctx.lineTo(baseX - 40, height);
        ctx.lineTo(baseX - 115, height);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // 4. Deep Chasm Trench along bottom edge
      ctx.save();
      const chasmGrad = ctx.createLinearGradient(0, height - 95, 0, height);
      chasmGrad.addColorStop(0, 'rgba(2, 14, 24, 0)');
      chasmGrad.addColorStop(0.55, 'rgba(1, 10, 18, 0.58)');
      chasmGrad.addColorStop(1, 'rgba(1, 6, 12, 0.92)');
      ctx.fillStyle = chasmGrad;
      ctx.beginPath();
      ctx.moveTo(0, height);
      ctx.lineTo(0, height - 56);
      ctx.quadraticCurveTo(width * 0.2, height - 32, width * 0.38, height - 68);
      ctx.quadraticCurveTo(width * 0.52, height - 92, width * 0.66, height - 48);
      ctx.quadraticCurveTo(width * 0.84, height - 20, width, height - 62);
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fill();

      // Subtle bioluminescent specks drifting over the deep chasm
      for (let i = 0; i < 10; i++) {
        const cx = ((i * 103 + 30) % (width - 60)) + 30;
        const cy = height - 18 - ((time * 10 + i * 19) % 52);
        const alpha = 0.25 + 0.35 * Math.sin(time * 2.5 + i);
        ctx.fillStyle = `rgba(95, 255, 225, ${alpha})`;
        ctx.beginPath();
        ctx.arc(cx, cy, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 5. Coastal Cliffs framing left & right of the sheltered cove
      ctx.save();
      // Left cliff silhouette
      ctx.fillStyle = '#0d2633';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(138, 0);
      ctx.lineTo(96, 62);
      ctx.lineTo(62, 138);
      ctx.lineTo(38, 220);
      ctx.lineTo(26, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(130, 220, 232, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(138, 0);
      ctx.lineTo(96, 62);
      ctx.lineTo(62, 138);
      ctx.lineTo(38, 220);
      ctx.stroke();

      // Right cliff silhouette
      ctx.fillStyle = '#0c2430';
      ctx.beginPath();
      ctx.moveTo(width, 0);
      ctx.lineTo(width - 148, 0);
      ctx.lineTo(width - 104, 70);
      ctx.lineTo(width - 68, 165);
      ctx.lineTo(width - 34, 285);
      ctx.lineTo(width - 20, height);
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(170, 235, 245, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(width - 148, 0);
      ctx.lineTo(width - 104, 70);
      ctx.lineTo(width - 68, 165);
      ctx.stroke();
      ctx.restore();

      // 6. Tidepool Station (wooden pier & glowing amber lantern)
      ctx.save();
      const sx = 24;
      const sy = 56;
      // Pier pilings
      ctx.fillStyle = '#2d1e15';
      ctx.fillRect(sx + 10, sy + 18, 6, 36);
      ctx.fillRect(sx + 68, sy + 18, 6, 36);
      // Deck planks
      ctx.fillStyle = '#6c4932';
      this.roundRect(sx, sy + 12, 86, 12, 4);
      ctx.fill();
      ctx.strokeStyle = '#9c7150';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // Small tidepool research hut
      ctx.fillStyle = '#3b5863';
      this.roundRect(sx + 8, sy - 14, 38, 28, 3);
      ctx.fill();
      // Roof
      ctx.fillStyle = '#223842';
      ctx.beginPath();
      ctx.moveTo(sx + 2, sy - 12);
      ctx.lineTo(sx + 27, sy - 28);
      ctx.lineTo(sx + 52, sy - 12);
      ctx.closePath();
      ctx.fill();
      // Warm cabin window
      ctx.fillStyle = '#ffd98a';
      ctx.fillRect(sx + 18, sy - 6, 16, 10);
      // Lantern post & glow
      ctx.fillStyle = '#2b1f18';
      ctx.fillRect(sx + 74, sy - 16, 4, 28);
      const lGlow = ctx.createRadialGradient(sx + 76, sy - 18, 2, sx + 76, sy - 18, 28);
      lGlow.addColorStop(0, 'rgba(255, 224, 130, 0.85)');
      lGlow.addColorStop(1, 'rgba(255, 190, 80, 0)');
      ctx.fillStyle = lGlow;
      ctx.beginPath();
      ctx.arc(sx + 76, sy - 18, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      ctx.arc(sx + 76, sy - 18, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawCurrents(currents, time) {
      const { ctx } = this;
      for (const c of currents) {
        ctx.save();
        ctx.fillStyle = Tidepool.CONFIG.COLORS.CURRENT;
        this.roundRect(c.x, c.y, c.w, c.h, 14);
        ctx.fill();

        ctx.strokeStyle = 'rgba(140, 245, 255, 0.35)';
        ctx.lineWidth = 2;
        ctx.setLineDash([12, 12]);
        const dir = Math.atan2(c.fy, c.fx);
        const speed = 42;
        ctx.lineDashOffset = -time * speed;

        ctx.beginPath();
        if (Math.abs(c.fx) >= Math.abs(c.fy)) {
          const rows = Math.max(2, Math.floor(c.h / 32));
          for (let i = 1; i <= rows; i++) {
            const y = c.y + (c.h * i) / (rows + 1);
            const startX = c.fx >= 0 ? c.x + 12 : c.x + c.w - 12;
            const endX = c.fx >= 0 ? c.x + c.w - 12 : c.x + 12;
            ctx.moveTo(startX, y);
            ctx.lineTo(endX, y);
          }
        } else {
          const cols = Math.max(2, Math.floor(c.w / 32));
          for (let i = 1; i <= cols; i++) {
            const x = c.x + (c.w * i) / (cols + 1);
            const startY = c.fy >= 0 ? c.y + 12 : c.y + c.h - 12;
            const endY = c.fy >= 0 ? c.y + c.h - 12 : c.y + 12;
            ctx.moveTo(x, startY);
            ctx.lineTo(x, endY);
          }
        }
        ctx.stroke();

        // Center chevron arrow
        const cx = c.x + c.w / 2;
        const cy = c.y + c.h / 2;
        ctx.setLineDash([]);
        ctx.translate(cx, cy);
        ctx.rotate(dir);
        ctx.strokeStyle = 'rgba(220, 255, 255, 0.7)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-10, -9);
        ctx.lineTo(4, 0);
        ctx.lineTo(-10, 9);
        ctx.stroke();
        ctx.restore();
      }
    }

    drawRocks(rocks) {
      const { ctx } = this;
      const { ROCK_DARK, ROCK_MID, ROCK_LIGHT } = Tidepool.CONFIG.COLORS;

      for (const r of rocks) {
        ctx.save();
        // Drop shadow
        ctx.fillStyle = 'rgba(2, 12, 20, 0.42)';
        this.roundRect(r.x + 5, r.y + 7, r.w, r.h, 14);
        ctx.fill();

        const grad = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
        grad.addColorStop(0, ROCK_LIGHT);
        grad.addColorStop(0.5, ROCK_MID);
        grad.addColorStop(1, ROCK_DARK);
        ctx.fillStyle = grad;
        this.roundRect(r.x, r.y, r.w, r.h, 14);
        ctx.fill();

        ctx.strokeStyle = 'rgba(130, 215, 225, 0.25)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Small coral accent highlight
        ctx.fillStyle = 'rgba(95, 225, 195, 0.16)';
        ctx.beginPath();
        ctx.ellipse(r.x + r.w * 0.35, r.y + r.h * 0.28, r.w * 0.22, Math.min(18, r.h * 0.18), -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    drawPearls(pearls, time) {
      const { ctx } = this;
      for (const p of pearls) {
        if (p.collected) continue;
        const bob = Math.sin(time * 3.2 + p.x * 0.05) * 4;
        const py = p.y + bob;

        ctx.save();
        // Outer glow
        const glow = ctx.createRadialGradient(p.x, py, 2, p.x, py, 22);
        glow.addColorStop(0, 'rgba(140, 255, 245, 0.75)');
        glow.addColorStop(1, 'rgba(140, 255, 245, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(p.x, py, 22, 0, Math.PI * 2);
        ctx.fill();

        // Pearl body
        const body = ctx.createRadialGradient(p.x - 3, py - 3, 1, p.x, py, 10);
        body.addColorStop(0, '#ffffff');
        body.addColorStop(0.65, '#b8fff8');
        body.addColorStop(1, '#3ce6d4');
        ctx.fillStyle = body;
        ctx.beginPath();
        ctx.arc(p.x, py, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    drawUrchins(urchins, time) {
      const { ctx } = this;
      const { URCHIN, URCHIN_SPIKE } = Tidepool.CONFIG.COLORS;

      for (const u of urchins) {
        ctx.save();
        ctx.translate(u.x, u.y);
        ctx.rotate(time * 0.4 + u.x * 0.01);

        const spikes = 12;
        ctx.fillStyle = URCHIN_SPIKE;
        for (let i = 0; i < spikes; i++) {
          const a = (Math.PI * 2 * i) / spikes;
          const pulse = 1 + Math.sin(time * 4 + i) * 0.08;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a - 0.16) * (u.r * 0.65), Math.sin(a - 0.16) * (u.r * 0.65));
          ctx.lineTo(Math.cos(a) * (u.r * 1.28 * pulse), Math.sin(a) * (u.r * 1.28 * pulse));
          ctx.lineTo(Math.cos(a + 0.16) * (u.r * 0.65), Math.sin(a + 0.16) * (u.r * 0.65));
          ctx.closePath();
          ctx.fill();
        }

        ctx.fillStyle = URCHIN;
        ctx.beginPath();
        ctx.arc(0, 0, u.r * 0.78, 0, Math.PI * 2);
        ctx.fill();

        // Glowing eye dot
        ctx.fillStyle = '#ff6b7a';
        ctx.beginPath();
        ctx.arc(-3, -3, 2.5, 0, Math.PI * 2);
        ctx.arc(4, -2, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    drawJellies(jellies, time) {
      const { ctx } = this;
      for (const j of jellies) {
        const pulse = Math.sin(time * 5 + j.phase);
        const bellR = j.r * (0.95 + pulse * 0.08);

        ctx.save();
        ctx.translate(j.x, j.y);

        // Glow
        const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, bellR * 1.8);
        glow.addColorStop(0, 'rgba(255, 127, 163, 0.45)');
        glow.addColorStop(1, 'rgba(255, 127, 163, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, bellR * 1.8, 0, Math.PI * 2);
        ctx.fill();

        // Tentacles
        ctx.strokeStyle = 'rgba(255, 165, 195, 0.85)';
        ctx.lineWidth = 2.2;
        for (let i = -2; i <= 2; i++) {
          const tx = i * 5;
          const sway = Math.sin(time * 6 + j.phase + i) * 5;
          ctx.beginPath();
          ctx.moveTo(tx, 2);
          ctx.quadraticCurveTo(tx + sway, 14, tx - sway * 0.6, 24);
          ctx.stroke();
        }

        // Bell
        const bellGrad = ctx.createLinearGradient(0, -bellR, 0, bellR * 0.4);
        bellGrad.addColorStop(0, '#ffd4e2');
        bellGrad.addColorStop(0.5, '#ff7fa3');
        bellGrad.addColorStop(1, '#c9406c');
        ctx.fillStyle = bellGrad;
        ctx.beginPath();
        ctx.arc(0, 2, bellR, Math.PI, 0, false);
        ctx.quadraticCurveTo(bellR * 0.5, 8, 0, 5);
        ctx.quadraticCurveTo(-bellR * 0.5, 8, -bellR, 2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    drawGoal(goal, unlocked, time) {
      const { ctx } = this;
      ctx.save();
      ctx.translate(goal.x, goal.y);

      if (unlocked) {
        const pulse = 1 + Math.sin(time * 4.5) * 0.1;
        const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, goal.r * 2.1 * pulse);
        glow.addColorStop(0, 'rgba(255, 220, 110, 0.85)');
        glow.addColorStop(1, 'rgba(255, 209, 102, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, goal.r * 2.1 * pulse, 0, Math.PI * 2);
        ctx.fill();
      }

      // Shell shape
      ctx.fillStyle = unlocked ? '#ffd166' : '#537380';
      ctx.strokeStyle = unlocked ? '#fff4cc' : '#8aa6b2';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 4, goal.r, Math.PI, 0, false);
      ctx.lineTo(goal.r * 0.55, goal.r * 0.68);
      ctx.lineTo(-goal.r * 0.55, goal.r * 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Shell ridges
      ctx.strokeStyle = unlocked ? 'rgba(160, 95, 0, 0.45)' : 'rgba(20, 40, 50, 0.4)';
      ctx.lineWidth = 1.8;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(0, goal.r * 0.6);
        ctx.lineTo(i * 9, -goal.r * 0.65);
        ctx.stroke();
      }

      // Small lock indicator if pearls remain
      if (!unlocked) {
        ctx.fillStyle = 'rgba(235, 248, 250, 0.85)';
        ctx.font = 'bold 12px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('LOCKED', 0, goal.r + 18);
      }
      ctx.restore();
    }

    drawPlayer(player, time) {
      const { ctx } = this;
      const blink = player.invulnTimer > 0 && Math.floor(time * 16) % 2 === 0;
      if (blink) return;

      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.rotate(player.angle);

      // Tail fin animation
      const wag = Math.sin(player.swimPhase) * 6;
      ctx.fillStyle = '#3ce6d4';
      ctx.beginPath();
      ctx.moveTo(-player.radius * 0.7, 0);
      ctx.lineTo(-player.radius * 1.45, -10 + wag * 0.5);
      ctx.lineTo(-player.radius * 1.45, 10 + wag * 0.5);
      ctx.closePath();
      ctx.fill();

      // Side fins
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.ellipse(-2, -player.radius * 0.85, 7, 4, -0.5, 0, Math.PI * 2);
      ctx.ellipse(-2, player.radius * 0.85, 7, 4, 0.5, 0, Math.PI * 2);
      ctx.fill();

      // Body
      const bodyGrad = ctx.createRadialGradient(4, -5, 2, 0, 0, player.radius * 1.15);
      bodyGrad.addColorStop(0, '#fff7d6');
      bodyGrad.addColorStop(0.45, '#ff9f43');
      bodyGrad.addColorStop(1, '#e85d3c');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, player.radius * 1.1, player.radius * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Dash ring glow
      if (player.dashTimer > 0) {
        ctx.strokeStyle = 'rgba(150, 255, 245, 0.85)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, player.radius + 5, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Eyes
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(8, -5, 4.2, 0, Math.PI * 2);
      ctx.arc(8, 5, 4.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#07222e';
      ctx.beginPath();
      ctx.arc(9.3, -5, 2.2, 0, Math.PI * 2);
      ctx.arc(9.3, 5, 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    drawDashGauge(player) {
      const { ctx } = this;
      const cd = Tidepool.CONFIG.PLAYER.DASH_COOLDOWN;
      const ratio = 1 - Math.min(1, player.dashCooldown / cd);
      if (ratio >= 1) return;

      const w = 36;
      const h = 5;
      const x = player.x - w / 2;
      const y = player.y + player.radius + 10;

      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      this.roundRect(x, y, w, h, 3);
      ctx.fill();
      ctx.fillStyle = '#3ce6d4';
      this.roundRect(x, y, w * ratio, h, 3);
      ctx.fill();
      ctx.restore();
    }

    roundRect(x, y, w, h, r) {
      const { ctx } = this;
      const rad = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rad, y);
      ctx.arcTo(x + w, y, x + w, y + h, rad);
      ctx.arcTo(x + w, y + h, x, y + h, rad);
      ctx.arcTo(x, y + h, x, y, rad);
      ctx.arcTo(x, y, x + w, y, rad);
      ctx.closePath();
    }
  }

  Tidepool.Renderer = Renderer;
})(window);
