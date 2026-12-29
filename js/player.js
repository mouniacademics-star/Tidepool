(function (global) {
  'use strict';

  const Tidepool = (global.Tidepool = global.Tidepool || {});

  class Player {
    constructor(x, y) {
      this.x = x;
      this.y = y;
      this.vx = 0;
      this.vy = 0;
      this.angle = 0;
      this.radius = Tidepool.CONFIG.PLAYER.RADIUS;
      this.dashTimer = 0;
      this.dashCooldown = 0;
      this.invulnTimer = 0;
      this.swimPhase = 0;
      this.bubbleTimer = 0;
    }

    reset(x, y) {
      this.x = x;
      this.y = y;
      this.vx = 0;
      this.vy = 0;
      this.angle = 0;
      this.dashTimer = 0;
      this.dashCooldown = 0;
      this.invulnTimer = 0.6;
    }

    update(dt, input, level, particles, sound) {
      const cfg = Tidepool.CONFIG.PLAYER;
      const move = input.getVector();

      this.dashCooldown = Math.max(0, this.dashCooldown - dt);
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      this.swimPhase += dt * (Math.hypot(this.vx, this.vy) * 0.04 + 4);

      if (input.consumeDash() && this.dashCooldown <= 0) {
        const dx = move.x !== 0 || move.y !== 0 ? move.x : Math.cos(this.angle);
        const dy = move.x !== 0 || move.y !== 0 ? move.y : Math.sin(this.angle);
        this.vx = dx * cfg.DASH_SPEED;
        this.vy = dy * cfg.DASH_SPEED;
        this.dashTimer = cfg.DASH_DURATION;
        this.dashCooldown = cfg.DASH_COOLDOWN;
        particles.burst(this.x, this.y, '#9efcf4', 10, 95);
        sound.playDash();
      }

      if (this.dashTimer > 0) {
        this.dashTimer -= dt;
      } else {
        this.vx += move.x * cfg.ACCEL * dt;
        this.vy += move.y * cfg.ACCEL * dt;
        const damping = Math.exp(-cfg.DRAG * dt);
        this.vx *= damping;
        this.vy *= damping;

        const speed = Math.hypot(this.vx, this.vy);
        if (speed > cfg.MAX_SPEED) {
          this.vx = (this.vx / speed) * cfg.MAX_SPEED;
          this.vy = (this.vy / speed) * cfg.MAX_SPEED;
        }
      }

      // Apply water currents
      for (const c of level.currents) {
        if (this.x >= c.x && this.x <= c.x + c.w && this.y >= c.y && this.y <= c.y + c.h) {
          this.vx += c.fx * dt * 2.2;
          this.vy += c.fy * dt * 2.2;
        }
      }

      this.x += this.vx * dt;
      this.y += this.vy * dt;

      if (Math.hypot(this.vx, this.vy) > 15) {
        this.angle = Math.atan2(this.vy, this.vx);
      }

      // Bubble trail while moving fast
      this.bubbleTimer -= dt;
      if (this.bubbleTimer <= 0 && Math.hypot(this.vx, this.vy) > 95) {
        particles.bubble(
          this.x - Math.cos(this.angle) * this.radius,
          this.y - Math.sin(this.angle) * this.radius
        );
        this.bubbleTimer = this.dashTimer > 0 ? 0.025 : 0.1;
      }

      // World bounds
      const { WORLD_WIDTH, WORLD_HEIGHT } = Tidepool.CONFIG;
      if (this.x < this.radius) {
        this.x = this.radius;
        this.vx = Math.abs(this.vx) * 0.3;
      } else if (this.x > WORLD_WIDTH - this.radius) {
        this.x = WORLD_WIDTH - this.radius;
        this.vx = -Math.abs(this.vx) * 0.3;
      }
      if (this.y < this.radius) {
        this.y = this.radius;
        this.vy = Math.abs(this.vy) * 0.3;
      } else if (this.y > WORLD_HEIGHT - this.radius) {
        this.y = WORLD_HEIGHT - this.radius;
        this.vy = -Math.abs(this.vy) * 0.3;
      }

      // Rock collisions (circle vs AABB)
      for (const r of level.rocks) {
        const closestX = Math.max(r.x, Math.min(this.x, r.x + r.w));
        const closestY = Math.max(r.y, Math.min(this.y, r.y + r.h));
        const dx = this.x - closestX;
        const dy = this.y - closestY;
        const distSq = dx * dx + dy * dy;

        if (distSq < this.radius * this.radius) {
          const dist = Math.sqrt(distSq) || 0.001;
          const overlap = this.radius - dist;
          const nx = dx / dist;
          const ny = dy / dist;
          this.x += nx * overlap;
          this.y += ny * overlap;

          const vn = this.vx * nx + this.vy * ny;
          if (vn < 0) {
            this.vx -= vn * nx * 1.25;
            this.vy -= vn * ny * 1.25;
          }
        }
      }
    }
  }

  Tidepool.Player = Player;
})(window);
