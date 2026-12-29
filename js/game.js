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
      this.survey = new Tidepool.SurveySystem(canvas, this.sound, this.particles);
      this.input = new Tidepool.InputManager(() => {
        if (this.mode === 'playing') {
          this.loadLevel(this.levelIndex, false);
        }
      });

      this.mode = 'menu'; // 'menu' | 'playing' | 'levelClear' | 'gameOver' | 'victory' | 'exit'
      this.levelIndex = 0;
      this.score = 0;
      this.lives = Tidepool.CONFIG.MAX_LIVES;
      this.completedLevels = new Set();
      this.bestScores = {};
      this.earnedStars = {};
      this.achievements = new Set();
      this.loadProgress();
      this.time = 0;
      this.lastTimestamp = 0;
      this.shake = 0;
      this.goalUnlocked = false;

      this.pearls = [];
      this.jellies = [];
      this.player = new Tidepool.Player(0, 0);

      this.bindUI();
      this.syncAudioUI();
      this.loadLevel(0, true);
      this.showMenuOverlay();
      this.loop = this.loop.bind(this);
      requestAnimationFrame(this.loop);
    }

    loadProgress() {
      try {
        const completed = JSON.parse(localStorage.getItem('tidepool_completed_levels') || '[]');
        this.completedLevels = new Set(Array.isArray(completed) ? completed : []);
        this.bestScores = JSON.parse(localStorage.getItem('tidepool_best_scores') || '{}');
        this.earnedStars = JSON.parse(localStorage.getItem('tidepool_stars') || '{}');
        const ach = JSON.parse(localStorage.getItem('tidepool_achievements') || '[]');
        this.achievements = new Set(Array.isArray(ach) ? ach : []);
      } catch (err) {
        this.completedLevels = new Set();
        this.bestScores = {};
        this.earnedStars = {};
        this.achievements = new Set();
      }
    }

    saveProgress(levelIdx, levelScore) {
      this.completedLevels.add(levelIdx);
      const prevBest = this.bestScores[levelIdx] || 0;
      if (levelScore > prevBest) {
        this.bestScores[levelIdx] = levelScore;
      }
      const stars = levelScore >= 600 ? 3 : levelScore >= 350 ? 2 : 1;
      if (stars > (this.earnedStars[levelIdx] || 0)) {
        this.earnedStars[levelIdx] = stars;
      }

      // Unlock 7 achievements
      this.achievements.add('first_clear');
      if (this.survey && this.survey.theodolites.some((t) => t.alignState === 'perfect')) {
        this.achievements.add('perfect_align');
      }
      if (this.survey && this.survey.viaducts.length >= 2) {
        this.achievements.add('consecutive_conn');
      }
      if (this.survey && (this.survey.combo || 0) >= 3) {
        this.achievements.add('combo_chain');
      }
      if (this.survey && (this.survey.energy === undefined || this.survey.energy >= 40)) {
        this.achievements.add('efficient_energy');
      }
      if (this.survey && this.survey.eddies.length > 0 && this.survey.blockedMsgTimer <= 0) {
        this.achievements.add('eddy_avoidance');
      }
      if (this.completedLevels.size >= Tidepool.LEVELS.length) {
        this.achievements.add('all_levels');
      }

      try {
        localStorage.setItem('tidepool_completed_levels', JSON.stringify(Array.from(this.completedLevels)));
        localStorage.setItem('tidepool_best_scores', JSON.stringify(this.bestScores));
        localStorage.setItem('tidepool_stars', JSON.stringify(this.earnedStars));
        localStorage.setItem('tidepool_achievements', JSON.stringify(Array.from(this.achievements)));
      } catch (err) {
        // Ignore storage quota errors gracefully
      }
    }

    setActiveView(viewName) {
      const views = {
        main: this.ui.viewMain,
        levels: this.ui.viewLevels,
        instructions: this.ui.viewInstructions,
        settings: this.ui.viewSettings,
        pause: this.ui.viewPause,
        status: this.ui.viewStatus,
      };
      Object.entries(views).forEach(([key, el]) => {
        if (!el) return;
        el.classList.toggle('hidden', key !== viewName);
      });
      this.ui.overlay.classList.add('visible');
    }

    syncAudioUI() {
      const musicOn = this.sound.musicEnabled;
      const sfxOn = this.sound.sfxEnabled;
      const volPct = Math.round(this.sound.volume * 100);

      this.ui.musicState.textContent = musicOn ? 'ON' : 'OFF';
      this.ui.btnMusicToggle.classList.toggle('active', musicOn);
      this.ui.btnMusicToggle.setAttribute('aria-pressed', String(musicOn));

      this.ui.soundState.textContent = sfxOn ? 'ON' : 'OFF';
      this.ui.btnSoundToggle.classList.toggle('active', sfxOn);
      this.ui.btnSoundToggle.setAttribute('aria-pressed', String(sfxOn));
      this.ui.btnMute.textContent = sfxOn ? '🔊' : '🔇';

      this.ui.chkMusic.checked = musicOn;
      this.ui.chkSound.checked = sfxOn;
      this.ui.rngVolume.value = String(volPct);
      this.ui.volumeValue.textContent = `${volPct}%`;
    }

    bindUI() {
      // Main menu buttons
      this.ui.btnPlay.addEventListener('click', () => {
        this.sound.ensureContext();
        this.sound.playClick();
        if (this.sound.musicEnabled) this.sound.startMusic();
        this.score = 0;
        this.loadLevel(this.levelIndex, true);
        this.mode = 'playing';
        this.hideOverlay();
      });

      this.ui.btnLevelSelect.addEventListener('click', () => {
        this.sound.playClick();
        this.renderLevelButtons();
        this.setActiveView('levels');
      });

      this.ui.btnInstructions.addEventListener('click', () => {
        this.sound.playClick();
        this.setActiveView('instructions');
      });

      this.ui.btnSettings.addEventListener('click', () => {
        this.sound.playClick();
        this.syncAudioUI();
        this.setActiveView('settings');
      });

      this.ui.btnExit.addEventListener('click', () => {
        this.sound.playClick();
        this.sound.stopMusic();
        this.mode = 'exit';
        this.ui.badge.textContent = 'THANKS FOR PLAYING';
        this.ui.title.textContent = 'See You Soon!';
        this.ui.text.textContent = 'You can safely close this browser tab, or return to the Tidepool menu.';
        this.ui.btnPrimary.textContent = 'Return to Menu';
        this.ui.btnSecondary.classList.add('hidden');
        this.setActiveView('status');
      });

      // Back buttons for sub-views
      this.ui.btnLevelsBack.addEventListener('click', () => {
        this.sound.playClick();
        this.showMenuOverlay();
      });
      this.ui.btnInstructionsBack.addEventListener('click', () => {
        this.sound.playClick();
        this.showMenuOverlay();
      });
      this.ui.btnSettingsBack.addEventListener('click', () => {
        this.sound.playClick();
        this.showMenuOverlay();
      });

      // Music & Sound quick toggles on Main Menu
      this.ui.btnMusicToggle.addEventListener('click', () => {
        this.sound.ensureContext();
        this.sound.toggleMusic();
        this.sound.playClick();
        this.syncAudioUI();
      });

      this.ui.btnSoundToggle.addEventListener('click', () => {
        this.sound.ensureContext();
        const enabled = this.sound.toggleSfx();
        if (enabled) this.sound.playClick();
        this.syncAudioUI();
      });

      // Settings controls
      this.ui.chkMusic.addEventListener('change', () => {
        this.sound.ensureContext();
        if (this.ui.chkMusic.checked !== this.sound.musicEnabled) {
          this.sound.toggleMusic();
        }
        this.syncAudioUI();
      });

      this.ui.chkSound.addEventListener('change', () => {
        this.sound.ensureContext();
        if (this.ui.chkSound.checked !== this.sound.sfxEnabled) {
          this.sound.toggleSfx();
        }
        this.syncAudioUI();
      });

      this.ui.rngVolume.addEventListener('input', () => {
        const val = Number(this.ui.rngVolume.value) / 100;
        this.sound.setVolume(val);
        this.ui.volumeValue.textContent = `${this.ui.rngVolume.value}%`;
      });

      // Status view buttons
      this.ui.btnPrimary.addEventListener('click', () => {
        this.sound.ensureContext();
        this.sound.playClick();
        if (this.mode === 'exit') {
          this.showMenuOverlay();
          return;
        }
        if (this.mode === 'gameOver' || this.mode === 'victory') {
          if (this.mode === 'victory') {
            this.score = 0;
            this.levelIndex = 0;
          }
          this.loadLevel(this.levelIndex, true);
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
        this.sound.playClick();
        this.showMenuOverlay();
      });

      // HUD buttons
      if (this.ui.btnConnectBridge) {
        this.ui.btnConnectBridge.addEventListener('click', () => {
          this.sound.ensureContext();
          this.survey.constructViaduct();
        });
      }
      if (this.ui.btnResetAlign) {
        this.ui.btnResetAlign.addEventListener('click', () => {
          this.sound.ensureContext();
          this.survey.resetAlignment();
        });
      }
      if (this.ui.btnPause) {
        this.ui.btnPause.addEventListener('click', () => {
          if (this.mode === 'playing') {
            this.mode = 'paused';
            this.sound.playClick();
            this.setActiveView('pause');
          } else if (this.mode === 'paused') {
            this.mode = 'playing';
            this.sound.playClick();
            this.hideOverlay();
          }
        });
      }
      if (this.ui.btnResume) {
        this.ui.btnResume.addEventListener('click', () => {
          this.mode = 'playing';
          this.sound.playClick();
          this.hideOverlay();
        });
      }
      if (this.ui.btnPauseRestart) {
        this.ui.btnPauseRestart.addEventListener('click', () => {
          this.loadLevel(this.levelIndex, false);
          this.mode = 'playing';
          this.hideOverlay();
        });
      }
      if (this.ui.btnPauseLevels) {
        this.ui.btnPauseLevels.addEventListener('click', () => {
          this.sound.playClick();
          this.renderLevelButtons();
          this.setActiveView('levels');
        });
      }
      if (this.ui.btnPauseMenu) {
        this.ui.btnPauseMenu.addEventListener('click', () => {
          this.sound.playClick();
          this.showMenuOverlay();
        });
      }
      this.ui.btnMenu.addEventListener('click', () => {
        this.sound.playClick();
        this.showMenuOverlay();
      });

      this.ui.btnMute.addEventListener('click', () => {
        this.sound.ensureContext();
        this.sound.toggleSfx();
        this.syncAudioUI();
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

      const meta = [
        { diff: 'Practice', desc: '2 nodes, 1 viaduct, calm cove & unlimited time.', preview: 'linear-gradient(155deg,#0f6f8c 0%,#06354a 65%,#02131c 100%)' },
        { diff: 'Easy', desc: '3 nodes, 2 viaducts, crystals, combos & 90s timer.', preview: 'linear-gradient(155deg,#12637f 0%,#082c42 65%,#02101a 100%)' },
        { diff: 'Medium', desc: '4 nodes, 3 viaducts, moving eddies & 75s timer.', preview: 'linear-gradient(155deg,#0e5878 0%,#06263a 65%,#020e17 100%)' },
        { diff: 'Hard', desc: '5 nodes, 4 viaducts, limited energy & 60s timer.', preview: 'linear-gradient(155deg,#194c6e 0%,#092034 65%,#020b14 100%)' },
        { diff: 'Master', desc: '6 nodes, 5 viaducts, powerful eddies & 50s timer.', preview: 'linear-gradient(155deg,#123d59 0%,#061826 65%,#02080f 100%)' },
      ];

      let bestScores = {};
      try {
        bestScores = JSON.parse(localStorage.getItem('tidepool_best_scores') || '{}');
      } catch (err) {
        bestScores = {};
      }

      Tidepool.LEVELS.forEach((lvl, idx) => {
        const info = meta[idx] || meta[0];
        const unlocked = idx === 0 || this.completedLevels.has(idx - 1);
        const completed = this.completedLevels.has(idx);
        const best = bestScores[idx] || 0;
        const stars = completed ? (best >= 600 ? 3 : best >= 350 ? 2 : 1) : 0;

        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'level-card' + (unlocked ? '' : ' locked');
        card.title = unlocked ? `Play ${lvl.name}` : `Clear Level ${idx} to unlock`;
        card.innerHTML = `
          <div class="level-preview" style="background:${info.preview}">
            <span class="level-diff">${info.diff}</span>
            <span class="level-lock">${unlocked ? (completed ? '✓' : '▶') : '🔒'}</span>
          </div>
          <div class="level-body">
            <div class="level-card-title">${idx + 1}. ${lvl.name}</div>
            <div class="level-card-desc">${info.desc}</div>
            <div class="level-card-meta">
              <span class="level-stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</span>
              <span class="level-best">Best: ${best}</span>
            </div>
          </div>
        `;

        if (unlocked) {
          card.addEventListener('click', () => {
            this.sound.ensureContext();
            this.sound.playClick();
            if (this.sound.musicEnabled) this.sound.startMusic();
            this.levelIndex = idx;
            this.loadLevel(idx, true);
            this.mode = 'playing';
            this.hideOverlay();
          });
        }
        container.appendChild(card);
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
      this.survey.configureForLevel(index);
      this.sound.setLevelTheme(index);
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
      this.ui.hudLives.textContent =
        '♥'.repeat(Math.max(0, this.lives)) + '♡'.repeat(Math.max(0, Tidepool.CONFIG.MAX_LIVES - this.lives));

      if (this.survey && this.ui.hudTimer) {
        const secs = this.survey.levelTimer;
        this.ui.hudTimer.textContent = secs !== null && secs !== undefined ? `${Math.ceil(secs)}s` : '∞';
        this.ui.hudEnergy.textContent = `${Math.max(0, Math.round(this.survey.energy !== undefined ? this.survey.energy : 100))}%`;
        const budget = this.survey.viaductBudget;
        const built = this.survey.viaducts.length;
        this.ui.hudViaducts.textContent = String(built);
        this.ui.hudResources.textContent = Number.isFinite(budget) ? String(Math.max(0, budget - built)) : '∞';

        const activeT = this.survey.theodolites[this.survey.activeTheodolite];
        if (activeT) {
          const stateText =
            activeT.alignState === 'perfect' ? 'LOCK' : activeT.alignState === 'approx' ? 'NEAR' : `${(activeT.alignError || 0).toFixed(0)}°`;
          this.ui.hudAccuracy.textContent = stateText;
          this.ui.hudAccuracy.style.color =
            activeT.alignState === 'perfect' ? '#2ee59d' : activeT.alignState === 'approx' ? '#ffd166' : '#ff6b7a';
        }
        this.ui.hudCombo.textContent = `x${Math.max(1, this.survey.combo || 1)}`;

        if (this.survey.eddies && this.survey.eddies.length > 0) {
          const arrows = this.survey.eddies.map((e) => {
            const a = Math.atan2(e.dirY, e.dirX);
            const dirs = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
            return dirs[(Math.round((a / Math.PI) * 4) + 8) % 8];
          });
          this.ui.hudEddies.textContent = arrows.join(' ');
        } else {
          this.ui.hudEddies.textContent = 'CALM';
        }
      }
    }

    showMenuOverlay() {
      this.mode = 'menu';
      this.syncAudioUI();
      this.setActiveView('main');
    }

    showLevelClearOverlay() {
      this.mode = 'levelClear';
      const stars = this.score >= 600 ? 3 : this.score >= 350 ? 2 : 1;
      const secs = this.survey.levelTimer !== null && this.survey.levelTimer !== undefined
        ? `${Math.ceil(this.survey.levelTimer)}s`
        : '∞';
      const built = this.survey.viaducts.length;
      const lvlName = Tidepool.LEVELS[this.levelIndex].name;
      const nextName = Tidepool.LEVELS[this.levelIndex + 1].name;

      this.ui.badge.textContent = '🎉 CONGRATULATIONS!';
      this.ui.title.textContent = `Level ${this.levelIndex + 1} Complete!`;
      this.ui.text.innerHTML = `
        <div style="font-size:1.75rem;color:#ffd166;margin-bottom:8px;letter-spacing:4px;">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;text-align:left;font-size:0.86rem;margin:8px 0 12px;background:rgba(10,56,74,0.6);padding:10px 12px;border-radius:12px;">
          <span>Stage: <strong>${lvlName}</strong></span>
          <span>Score: <strong>${this.score}</strong></span>
          <span>Time Left: <strong>${secs}</strong></span>
          <span>Viaducts: <strong>${built} built</strong></span>
        </div>
        <div>Objectives cleared! Ready for <strong>${nextName}</strong>?</div>
      `;
      this.ui.btnPrimary.textContent = 'Next Level →';
      this.ui.btnSecondary.classList.remove('hidden');
      this.setActiveView('status');

      // Celebratory confetti/spark bursts
      this.particles.burst(480, 220, '#ffd166', 24, 190);
      this.particles.burst(340, 260, '#3ce6d4', 18, 160);
      this.particles.burst(620, 260, '#ff7fa3', 18, 160);
    }

    showVictoryOverlay() {
      this.mode = 'victory';
      this.ui.badge.textContent = 'ALL 5 LEVELS CLEARED';
      this.ui.title.textContent = 'Ocean Champion!';
      this.ui.text.textContent = `You conquered every tidepool with a final score of ${this.score}.`;
      this.ui.btnPrimary.textContent = 'Play Again';
      this.ui.btnSecondary.classList.remove('hidden');
      this.setActiveView('status');
    }

    showGameOverOverlay(reason = 'Out of hearts — hit by a cove hazard.') {
      this.mode = 'gameOver';
      const secs = this.survey.levelTimer !== null && this.survey.levelTimer !== undefined
        ? `${Math.ceil(this.survey.levelTimer)}s`
        : '∞';
      const remainingPearls = this.pearls.filter((p) => !p.collected).length;

      this.ui.badge.textContent = '⚠ GAME OVER';
      this.ui.title.textContent = 'Swept Away';
      this.ui.text.innerHTML = `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;text-align:left;font-size:0.86rem;margin:8px 0 12px;background:rgba(56,16,26,0.65);padding:10px 12px;border-radius:12px;border:1px solid rgba(255,107,122,0.35);">
          <span>Level: <strong>${this.levelIndex + 1} / ${Tidepool.LEVELS.length}</strong></span>
          <span>Final Score: <strong>${this.score}</strong></span>
          <span>Time Left: <strong>${secs}</strong></span>
          <span>Pearls Left: <strong>${remainingPearls}</strong></span>
        </div>
        <div style="color:#ffb3bc;">Failed objective: ${reason}</div>
      `;
      this.ui.btnPrimary.textContent = '↺ Try Again';
      this.ui.btnSecondary.classList.remove('hidden');
      this.setActiveView('status');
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
        this.sound.playDefeat();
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

      for (const j of this.jellies) {
        const t = (Math.sin(this.time * j.speed + j.phase) + 1) * 0.5;
        j.x = j.x1 + (j.x2 - j.x1) * t;
        j.y = j.y1 + (j.y2 - j.y1) * t;
      }

      this.particles.update(dt, this.time);
      this.survey.update(dt);
      this.updateHUD();

      if (this.mode !== 'playing') return;

      this.player.update(dt, this.input, lvl, this.particles, this.sound);

      // Laser viaduct collision detection (energized spark & subtle speed boost)
      const hitViaduct = this.survey.getViaductCollision(this.player.x, this.player.y, this.player.radius);
      if (hitViaduct) {
        this.player.vx *= 1.03;
        this.player.vy *= 1.03;
        if (Math.random() < 0.35) {
          this.particles.bubble(hitViaduct.cx, hitViaduct.cy, 'rgba(125, 255, 240, 0.9)');
        }
      }

      // Collect Level 2 energy crystals & increment combo
      if (this.survey.crystals) {
        for (const c of this.survey.crystals) {
          if (c.collected) continue;
          if (Math.hypot(this.player.x - c.x, this.player.y - c.y) < this.player.radius + 14) {
            c.collected = true;
            this.survey.combo = (this.survey.combo || 0) + 1;
            this.survey.comboTimer = 5.0;
            this.score += 75 * this.survey.combo;
            this.particles.burst(c.x, c.y, '#56f0ff', 14, 130);
            this.sound.playPearl();
            this.updateHUD();
          }
        }
      }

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

      for (const u of lvl.urchins) {
        const dist = Math.hypot(this.player.x - u.x, this.player.y - u.y);
        if (dist < this.player.radius + u.r * 0.78) {
          this.handleDamage();
          return;
        }
      }

      for (const j of this.jellies) {
        const dist = Math.hypot(this.player.x - j.x, this.player.y - j.y);
        if (dist < this.player.radius + j.r * 0.85) {
          this.handleDamage();
          return;
        }
      }

      if (this.goalUnlocked) {
        const dist = Math.hypot(this.player.x - lvl.goal.x, this.player.y - lvl.goal.y);
        if (dist < this.player.radius + lvl.goal.r * 0.85) {
          this.score += Tidepool.CONFIG.LEVEL_CLEAR_BONUS;
          this.saveProgress(this.levelIndex, this.score);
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
        levelIndex: this.levelIndex,
        player: this.player,
        pearls: this.pearls,
        jellies: this.jellies,
        particles: this.particles,
        survey: this.survey,
        time: this.time,
        goalUnlocked: this.goalUnlocked,
        shake: this.shake,
      });

      requestAnimationFrame(this.loop);
    }
  }

  Tidepool.Game = Game;
})(window);
