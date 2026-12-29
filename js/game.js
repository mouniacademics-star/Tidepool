(function (global) {
  'use strict';

  const Tidepool = (global.Tidepool = global.Tidepool || {});

  class Game {
    constructor(canvas, ui) {
      this.canvas = canvas;
      this.ui = ui;
      this.renderer = new Tidepool.Renderer(canvas);
      this.sound = new Tidepool.SoundEngine();
      this.particles = new Tidepool.ParticleSystem();
      this.input = new Tidepool.InputManager(() => {
        if (this.mode === 'playing') {
          this.loadLevel(this.levelIndex, false);
        }
      });

      this.mode = 'menu'; // 'menu' | 'playing' | 'levelClear' | 'gameOver' | 'victory'
      this.levelIndex = 0;
      this.score = 0;
      this.lives = Tidepool.CONFIG.MAX_LIVES;
      this.completedLevels = new Set();
      this.time = 0;
      this.lastTimestamp = 0;
      this.shake = 0;
      this.goalUnlocked = false;

      this.pearls = [];
      this.jellies = [];
      this.player = new Tidepool.Player(0, 0);

      this.bindUI();
      this.loadLevel(0, true);
      this.showMenuOverlay();
      this.loop = this.loop.bind(this);
      requestAnimationFrame(this.loop);
    }

    bindUI() {
      this.ui.btnPrimary.addEventListener('click', () => {
        this.sound.ensureContext();
        if (this.mode === 'menu' || this.mode === 'gameOver' || this.mode === 'victory') {
          if (this.mode !== 'menu') {
            this.score = 0;
            this.lives = Tidepool.CONFIG.MAX_LIVES;
            if (this.mode === 'victory') this.levelIndex = 0;
          }
          this.loadLevel(this.levelIndex, this.mode === 'gameOver');
          this.mode = 'playing';
          this.hideOverlay();
        } else if (this.mode === 'levelClear') {
          this.levelIndex += 1;
          this.loadLevel(this.levelIndex, false);
          this.mode = 'playing';
          this.hideOverlay();
        }
      });

      this.ui.btnSecondary.addEventListener('click', () => {
        this.showMenuOverlay();
      });

      this.ui.btnMute.addEventListener('click', () => {
        const muted = this.sound.toggleMute();
        this.ui.btnMute.textContent = muted ? '🔇' : '🔊';
      });

      this.ui.btnRestart.addEventListener('click', () => {
        if (this.mode === 'playing') {
          this.loadLevel(this.levelIndex, false);
        }
      });
    }

    renderLevelButtons() {
      const container = this.ui.levelSelect;
      container.innerHTML = '';
      Tidepool.LEVELS.forEach((lvl, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'level-btn';
        if (idx === this.levelIndex) btn.classList.add('active');
        if (this.completedLevels.has(idx)) btn.classList.add('completed');
        btn.textContent = String(idx + 1);
        btn.title = lvl.name;
        btn.addEventListener('click', () => {
          this.levelIndex = idx;
          this.loadLevel(idx, false);
          this.renderLevelButtons();
          this.updateHUD();
        });
        container.appendChild(btn);
      });
    }

    loadLevel(index, resetLives) {
      this.levelIndex = index;
      const lvl = Tidepool.LEVELS[index];
      this.pearls = lvl.pearls.map((p) => ({ x: p.x, y: p.y, collected: false }));
      this.jellies = lvl.jellies.map((j) => ({
        ...j,
        x: j.x1,
        y: j.y1,
      }));
      this.player.reset(lvl.spawn.x, lvl.spawn.y);
      this.goalUnlocked = this.pearls.length === 0;
      this.shake = 0;
      this.input.clear();
      if (resetLives) {
        this.lives = Tidepool.CONFIG.MAX_LIVES;
      }
      this.updateHUD();
    }

    updateHUD() {
      const lvl = Tidepool.LEVELS[this.levelIndex];
      const collected = this.pearls.filter((p) => p.collected).length;
      this.ui.hudLevel.textContent = `${this.levelIndex + 1} / ${Tidepool.LEVELS.length}`;
      this.ui.hudPearls.textContent = `${collected} / ${this.pearls.length}`;
      this.ui.hudTitle.textContent = lvl.name;
      this.ui.hudScore.textContent = String(this.score);
      this.ui.hudLives.textContent = '♥'.repeat(Math.max(0, this.lives)) + '♡'.repeat(Math.max(0, Tidepool.CONFIG.MAX_LIVES - this.lives));
    }

    showMenuOverlay() {
      this.mode = 'menu';
      this.ui.badge.textContent = '5 LEVELS';
      this.ui.title.textContent = 'Tidepool';
      this.ui.text.textContent =
        'Glide through sunlit coastal pools, gather every glowing pearl, dodge sea urchins & jellyfish, and enter the Golden Shell to advance.';
      this.ui.btnPrimary.textContent = 'Play';
      this.ui.btnSecondary.classList.add('hidden');
      this.ui.levelSelect.classList.remove('hidden');
      this.renderLevelButtons();
      this.ui.overlay.classList.add('visible');
    }

    showLevelClearOverlay() {
      this.mode = 'levelClear';
      this.ui.badge.textContent = `LEVEL ${this.levelIndex + 1} CLEAR`;
      this.ui.title.textContent = Tidepool.LEVELS[this.levelIndex].name;
      this.ui.text.textContent = `Nice swim! +${Tidepool.CONFIG.LEVEL_CLEAR_BONUS} bonus points. Ready for Level ${this.levelIndex + 2}: ${Tidepool.LEVELS[this.levelIndex + 1].name}?`;
      this.ui.btnPrimary.textContent = 'Next Level';
      this.ui.btnSecondary.classList.remove('hidden');
      this.ui.levelSelect.classList.add('hidden');
      this.ui.overlay.classList.add('visible');
    }

    showVictoryOverlay() {
      this.mode = 'victory';
      this.ui.badge.textContent = 'ALL 5 LEVELS CLEARED';
      this.ui.title.textContent = 'Ocean Champion!';
      this.ui.text.textContent = `You conquered every tidepool with a final score of ${this.score}.`;
      this.ui.btnPrimary.textContent = 'Play Again';
      this.ui.btnSecondary.classList.remove('hidden');
      this.ui.levelSelect.classList.add('hidden');
      this.ui.overlay.classList.add('visible');
    }

    showGameOverOverlay() {
      this.mode = 'gameOver';
      this.ui.badge.textContent = 'OUT OF HEARTS';
      this.ui.title.textContent = 'Swept Away';
      this.ui.text.textContent = `You reached Level ${this.levelIndex + 1} with ${this.score} points. Try again?`;
      this.ui.btnPrimary.textContent = 'Retry Level';
      this.ui.btnSecondary.classList.remove('hidden');
      this.ui.levelSelect.classList.add('hidden');
      this.ui.overlay.classList.add('visible');
    }

    hideOverlay() {
      this.ui.overlay.classList.remove('visible');
    }

    handleDamage() {
      if (this.player.invulnTimer > 0) return;
      this.lives -= 1;
      this.shake = 1.0;
      this.sound.playHit();
      this.particles.burst(this.player.x, this.player.y, '#ff6b7a', 18, 150);
      this.updateHUD();

      if (this.lives <= 0) {
        this.showGameOverOverlay();
      } else {
        const lvl = Tidepool.LEVELS[this.levelIndex];
        this.player.reset(lvl.spawn.x, lvl.spawn.y);
        this.player.invulnTimer = Tidepool.CONFIG.PLAYER.INVULN_TIME;
      }
    }

    update(dt) {
      this.time += dt;
      this.shake = Math.max(0, this.shake - dt * 3.5);
      const lvl = Tidepool.LEVELS[this.levelIndex];

      // Animate patrolling jellyfish
      for (const j of this.jellies) {
        const t = (Math.sin(this.time * j.speed + j.phase) + 1) * 0.5;
        j.x = j.x1 + (j.x2 - j.x1) * t;
        j.y = j.y1 + (j.y2 - j.y1) * t;
      }

      this.particles.update(dt, this.time);

      if (this.mode !== 'playing') return;

      this.player.update(dt, this.input, lvl, this.particles, this.sound);

      // Collect pearls
      let remaining = 0;
      for (const p of this.pearls) {
        if (p.collected) continue;
        const dist = Math.hypot(this.player.x - p.x, this.player.y - p.y);
        if (dist < this.player.radius + 14) {
          p.collected = true;
          this.score += Tidepool.CONFIG.PEARL_SCORE;
          this.particles.burst(p.x, p.y, '#7ff8ee', 14, 120);
          this.sound.playPearl();
          this.updateHUD();
        } else {
          remaining += 1;
        }
      }

      if (!this.goalUnlocked && remaining === 0) {
        this.goalUnlocked = true;
        this.particles.burst(lvl.goal.x, lvl.goal.y, '#ffd166', 22, 160);
        this.sound.playUnlock();
      }

      // Check urchin collisions
      for (const u of lvl.urchins) {
        const dist = Math.hypot(this.player.x - u.x, this.player.y - u.y);
        if (dist < this.player.radius + u.r * 0.78) {
          this.handleDamage();
          return;
        }
      }

      // Check jellyfish collisions
      for (const j of this.jellies) {
        const dist = Math.hypot(this.player.x - j.x, this.player.y - j.y);
        if (dist < this.player.radius + j.r * 0.85) {
          this.handleDamage();
          return;
        }
      }

      // Check goal shell
      if (this.goalUnlocked) {
        const dist = Math.hypot(this.player.x - lvl.goal.x, this.player.y - lvl.goal.y);
        if (dist < this.player.radius + lvl.goal.r * 0.85) {
          this.score += Tidepool.CONFIG.LEVEL_CLEAR_BONUS;
          this.completedLevels.add(this.levelIndex);
          this.sound.playWin();
          this.particles.burst(lvl.goal.x, lvl.goal.y, '#ffd166', 28, 190);
          this.updateHUD();

          if (this.levelIndex + 1 >= Tidepool.LEVELS.length) {
            this.showVictoryOverlay();
          } else {
            this.showLevelClearOverlay();
          }
        }
      }
    }

    loop(timestamp) {
      if (!this.lastTimestamp) this.lastTimestamp = timestamp;
      const dt = Math.min(0.05, (timestamp - this.lastTimestamp) / 1000);
      this.lastTimestamp = timestamp;

      this.update(dt);
      this.renderer.render({
        level: Tidepool.LEVELS[this.levelIndex],
        player: this.player,
        pearls: this.pearls,
        jellies: this.jellies,
        particles: this.particles,
        time: this.time,
        goalUnlocked: this.goalUnlocked,
        shake: this.shake,
      });

      requestAnimationFrame(this.loop);
    }
  }

  Tidepool.Game = Game;
})(window);
