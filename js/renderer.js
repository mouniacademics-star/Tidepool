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
      const { level, player, pearls, jellies, particles, time, goalUnlocked, shake } = state;

      ctx.save();
      if (shake > 0) {
        const sx = (Math.random() - 0.5) * shake * 10;
        const sy = (Math.random() - 0.5) * shake * 10;
        ctx.translate(sx, sy);
      }

      this.drawBackground(level.palette, time);
      this.drawCurrents(level.currents, time);
      particles.drawAmbient(ctx);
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

    drawBackground(palette, time) {
      const { ctx, width, height } = this;
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, palette.top);
      grad.addColorStop(1, palette.bottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Sunbeams / caustic light rays
      ctx.save();
      ctx.fillStyle = palette.ray;
      for (let i = 0; i < 6; i++) {
        const baseX = (i * 185 + Math.sin(time * 0.4 + i) * 30) % (width + 120) - 60;
        ctx.beginPath();
        ctx.moveTo(baseX, 0);
        ctx.lineTo(baseX + 75, 0);
        ctx.lineTo(baseX - 35, height);
        ctx.lineTo(baseX - 115, height);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Subtle sandy floor band
      const sandGrad = ctx.createLinearGradient(0, height - 38, 0, height);
      sandGrad.addColorStop(0, 'rgba(210, 190, 145, 0)');
      sandGrad.addColorStop(1, 'rgba(180, 160, 115, 0.22)');
      ctx.fillStyle = sandGrad;
      ctx.fillRect(0, height - 38, width, 38);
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
