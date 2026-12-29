(function (global) {
  'use strict';

  const Tidepool = (global.Tidepool = global.Tidepool || {});

  class ParticleSystem {
    constructor() {
      this.particles = [];
      this.ambient = [];
      this.initAmbient();
    }

    initAmbient() {
      const { WORLD_WIDTH, WORLD_HEIGHT } = Tidepool.CONFIG;
      this.ambient = [];
      for (let i = 0; i < 28; i++) {
        this.ambient.push({
          x: Math.random() * WORLD_WIDTH,
          y: Math.random() * WORLD_HEIGHT,
          r: 1.5 + Math.random() * 3.5,
          speedY: 12 + Math.random() * 24,
          drift: Math.random() * Math.PI * 2,
          alpha: 0.12 + Math.random() * 0.25,
        });
      }
    }

    burst(x, y, color, count = 12, speed = 110) {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
        const mag = speed * (0.45 + Math.random() * 0.75);
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * mag,
          vy: Math.sin(angle) * mag,
          r: 2.5 + Math.random() * 3.5,
          life: 0.35 + Math.random() * 0.35,
          maxLife: 0.7,
          color,
        });
      }
    }

    bubble(x, y, color = 'rgba(200, 250, 255, 0.7)') {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * 20,
        vy: -30 - Math.random() * 35,
        r: 2 + Math.random() * 3,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        color,
      });
    }

    update(dt, time) {
      const { WORLD_WIDTH, WORLD_HEIGHT } = Tidepool.CONFIG;

      for (const b of this.ambient) {
        b.y -= b.speedY * dt;
        b.x += Math.sin(time * 0.9 + b.drift) * 8 * dt;
        if (b.y < -10) {
          b.y = WORLD_HEIGHT + 10;
          b.x = Math.random() * WORLD_WIDTH;
        }
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
        }
      }
    }

    drawAmbient(ctx) {
      ctx.save();
      for (const b of this.ambient) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(190, 248, 255, ${b.alpha})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();
    }

    drawBurst(ctx) {
      ctx.save();
      for (const p of this.particles) {
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (0.5 + 0.5 * alpha), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  Tidepool.ParticleSystem = ParticleSystem;
})(window);
