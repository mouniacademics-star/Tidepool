(function (global) {
  'use strict';

  const Tidepool = (global.Tidepool = global.Tidepool || {});

  /**
   * Interactive Survey & Viaduct Construction System:
   * - Rotating theodolites (Q / E keys or drag)
   * - Adjusting scope range (Z / X keys or mouse wheel)
   * - Activating laser beams (L key or right-click a theodolite)
   * - Selecting survey nodes (Left-click node or Tab to cycle)
   * - Constructing viaducts between nodes (V key or click a second node)
   */
  class SurveySystem {
    constructor(canvas, sound, particles) {
      this.canvas = canvas;
      this.sound = sound;
      this.particles = particles;

      this.theodolites = [
        {
          id: 0,
          x: 165,
          y: 120,
          angle: 0.45,
          targetAngle: 0.45,
          elevation: 0,
          targetElevation: 0,
          scope: 180,
          targetScope: 180,
          laserOn: false,
          lockedNodeId: null,
          label: 'T1',
        },
        {
          id: 1,
          x: 790,
          y: 135,
          angle: 2.65,
          targetAngle: 2.65,
          elevation: 0,
          targetElevation: 0,
          scope: 180,
          targetScope: 180,
          laserOn: false,
          lockedNodeId: null,
          label: 'T2',
        },
      ];
      this.nodes = [
        { id: 0, x: 185, y: 315, type: 'start', label: 'S1' },
        { id: 1, x: 350, y: 245, type: 'energy', label: 'E1' },
        { id: 2, x: 480, y: 365, type: 'special', label: 'X1' },
        { id: 3, x: 615, y: 255, type: 'energy', label: 'E2' },
        { id: 4, x: 775, y: 320, type: 'destination', label: 'D1' },
      ];
      this.viaducts = [];
      this.eddies = [
        { x: 350, y: 310, baseX: 350, baseY: 310, r: 34, ampX: 0, ampY: 115, speed: 0.9, phase: 0, dirX: 0, dirY: 1 },
        { x: 605, y: 335, baseX: 605, baseY: 335, r: 32, ampX: 85, ampY: 45, speed: 0.75, phase: 1.8, dirX: 1, dirY: 0.5 },
      ];
      this.blockedMsgTimer = 0;

      this.activeTheodolite = 0;
      this.selectedNode = null;
      this.prevNode = null;
      this.draggingTheodolite = null;
      this.keys = new Set();
      this.levelIndex = 0;
      this.configureForLevel(0);

      this.bindEvents();
    }

    configureForLevel(index) {
      this.levelIndex = index;
      this.viaducts = [];
      this.selectedNode = null;
      this.prevNode = null;
      this.blockedMsgTimer = 0;

      if (index === 0) {
        // Level 1: Calm guided practice — 2 nodes, 1 chasm, 1 viaduct, no eddies
        this.nodes = [
          { id: 0, x: 260, y: 315, type: 'start', label: 'S1' },
          { id: 1, x: 700, y: 315, type: 'destination', label: 'D1' },
        ];
        this.eddies = [];
      } else if (index === 1) {
        // Level 2: 3 nodes, 2 viaducts max, collectible energy crystals, basic combos, 90-second timer
        this.nodes = [
          { id: 0, x: 200, y: 315, type: 'start', label: 'S1' },
          { id: 1, x: 480, y: 235, type: 'energy', label: 'E1' },
          { id: 2, x: 760, y: 315, type: 'destination', label: 'D1' },
        ];
        this.eddies = [
          { x: 340, y: 295, baseX: 340, baseY: 295, r: 28, ampX: 0, ampY: 85, speed: 0.75, phase: 0, dirX: 0, dirY: 1 },
        ];
        this.crystals = [
          { x: 335, y: 215, collected: false },
          { x: 480, y: 155, collected: false },
          { x: 625, y: 215, collected: false },
          { x: 480, y: 365, collected: false },
        ];
        this.viaductBudget = 2;
        this.levelTimer = 90;
        this.combo = 0;
        this.comboTimer = 0;
      } else if (index === 2) {
        // Level 3: 4 nodes, 3 viaducts, moving eddies, temporary route blockages, 75-second timer
        this.nodes = [
          { id: 0, x: 185, y: 310, type: 'start', label: 'S1' },
          { id: 1, x: 385, y: 205, type: 'energy', label: 'E1' },
          { id: 2, x: 565, y: 365, type: 'special', label: 'X1' },
          { id: 3, x: 775, y: 270, type: 'destination', label: 'D1' },
        ];
        this.eddies = [
          { x: 300, y: 280, baseX: 300, baseY: 280, r: 34, ampX: 55, ampY: 105, speed: 0.95, phase: 0, dirX: 0, dirY: 1 },
          { x: 645, y: 300, baseX: 645, baseY: 300, r: 34, ampX: 75, ampY: 95, speed: 1.05, phase: 1.5, dirX: 1, dirY: 0 },
        ];
        this.crystals = [];
        this.viaductBudget = 3;
        this.levelTimer = 75;
        this.combo = 0;
        this.comboTimer = 0;
      } else if (index === 3) {
        // Level 4: 5 nodes, 4 viaducts, stronger eddies, limited energy, 60-second timer
        this.nodes = [
          { id: 0, x: 175, y: 315, type: 'start', label: 'S1' },
          { id: 1, x: 335, y: 185, type: 'energy', label: 'E1' },
          { id: 2, x: 480, y: 385, type: 'special', label: 'X1' },
          { id: 3, x: 635, y: 195, type: 'energy', label: 'E2' },
          { id: 4, x: 785, y: 315, type: 'destination', label: 'D1' },
        ];
        this.eddies = [
          { x: 280, y: 265, baseX: 280, baseY: 265, r: 36, ampX: 55, ampY: 120, speed: 1.25, phase: 0, dirX: 0, dirY: 1 },
          { x: 480, y: 265, baseX: 480, baseY: 265, r: 38, ampX: 95, ampY: 75, speed: 1.15, phase: 1.2, dirX: 1, dirY: 0 },
          { x: 690, y: 285, baseX: 690, baseY: 285, r: 36, ampX: 55, ampY: 115, speed: 1.3, phase: 2.4, dirX: 0, dirY: -1 },
        ];
        this.crystals = [
          { x: 335, y: 130, collected: false },
          { x: 635, y: 140, collected: false },
        ];
        this.viaductBudget = 4;
        this.energy = 100;
        this.levelTimer = 60;
        this.combo = 0;
        this.comboTimer = 0;
      } else {
        // Level 5 (Finale): 6 nodes, 5 viaducts, 4 powerful eddies, limited energy, combos, 50-second timer
        this.nodes = [
          { id: 0, x: 150, y: 315, type: 'start', label: 'S1' },
          { id: 1, x: 290, y: 175, type: 'energy', label: 'E1' },
          { id: 2, x: 425, y: 395, type: 'special', label: 'X1' },
          { id: 3, x: 545, y: 165, type: 'energy', label: 'E2' },
          { id: 4, x: 675, y: 385, type: 'special', label: 'X2' },
          { id: 5, x: 815, y: 270, type: 'destination', label: 'D1' },
        ];
        this.eddies = [
          { x: 225, y: 245, baseX: 225, baseY: 245, r: 36, ampX: 40, ampY: 115, speed: 1.35, phase: 0, dirX: 0, dirY: 1 },
          { x: 365, y: 285, baseX: 365, baseY: 285, r: 38, ampX: 55, ampY: 115, speed: 1.4, phase: 1.1, dirX: 1, dirY: 0 },
          { x: 595, y: 275, baseX: 595, baseY: 275, r: 38, ampX: 60, ampY: 120, speed: 1.45, phase: 2.2, dirX: 0, dirY: -1 },
          { x: 745, y: 315, baseX: 745, baseY: 315, r: 36, ampX: 45, ampY: 110, speed: 1.35, phase: 3.1, dirX: -1, dirY: 0 },
        ];
        this.crystals = [
          { x: 290, y: 120, collected: false },
          { x: 480, y: 270, collected: false },
          { x: 545, y: 110, collected: false },
        ];
        this.viaductBudget = 5;
        this.energy = 100;
        this.levelTimer = 50;
        this.combo = 0;
        this.comboTimer = 0;
      }
    }

    toWorldCoords(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * Tidepool.CONFIG.WORLD_WIDTH,
        y: ((clientY - rect.top) / rect.height) * Tidepool.CONFIG.WORLD_HEIGHT,
      };
    }

    bindEvents() {
      global.addEventListener('keydown', (e) => {
        this.keys.add(e.code);

        if (e.code === 'KeyL' && !e.repeat) {
          this.toggleLaser(this.activeTheodolite);
        } else if (e.code === 'Tab') {
          e.preventDefault();
          this.cycleNode();
        } else if (e.code === 'KeyV' && !e.repeat) {
          this.constructViaduct();
        } else if (e.code === 'Digit1') {
          this.activeTheodolite = 0;
          this.sound.playClick();
        } else if (e.code === 'Digit2') {
          this.activeTheodolite = 1;
          this.sound.playClick();
        }
      });

      global.addEventListener('keyup', (e) => {
        this.keys.delete(e.code);
      });

      this.canvas.addEventListener('pointerdown', (e) => {
        const pt = this.toWorldCoords(e.clientX, e.clientY);

        // Check theodolites first
        for (const t of this.theodolites) {
          if (Math.hypot(pt.x - t.x, pt.y - t.y) <= 22) {
            this.activeTheodolite = t.id;
            if (e.button === 2) {
              this.toggleLaser(t.id);
            } else {
              this.draggingTheodolite = t;
            }
            return;
          }
        }

        // Check survey nodes
        for (const n of this.nodes) {
          if (Math.hypot(pt.x - n.x, pt.y - n.y) <= 20) {
            this.selectNode(n.id);
            return;
          }
        }
      });

      this.canvas.addEventListener('pointermove', (e) => {
        if (!this.draggingTheodolite) return;
        const pt = this.toWorldCoords(e.clientX, e.clientY);
        const t = this.draggingTheodolite;
        t.targetAngle = Math.atan2(pt.y - t.y, pt.x - t.x);
        t.targetScope = Math.max(80, Math.min(460, Math.hypot(pt.x - t.x, pt.y - t.y)));
      });

      global.addEventListener('pointerup', () => {
        this.draggingTheodolite = null;
      });

      this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

      this.canvas.addEventListener(
        'wheel',
        (e) => {
          const t = this.theodolites[this.activeTheodolite];
          if (!t) return;
          e.preventDefault();
          const delta = e.deltaY < 0 ? 22 : -22;
          t.targetScope = Math.max(80, Math.min(460, t.targetScope + delta));
        },
        { passive: false }
      );
    }

    resetAlignment() {
      const defaults = [
        { angle: 0.45, scope: 180 },
        { angle: 2.65, scope: 180 },
      ];
      this.theodolites.forEach((t, idx) => {
        const d = defaults[idx] || defaults[0];
        t.angle = d.angle;
        t.targetAngle = d.angle;
        t.scope = d.scope;
        t.targetScope = d.scope;
        t.elevation = 0;
        t.targetElevation = 0;
        t.laserOn = false;
      });
      this.selectedNode = null;
      this.prevNode = null;
      this.sound.playClick();
    }

    toggleLaser(id) {
      const t = this.theodolites[id];
      if (!t) return;
      t.laserOn = !t.laserOn;
      this.particles.burst(t.x, t.y, t.laserOn ? '#3ce6d4' : '#78909c', 8, 65);
      if (this.sound.playLaserToggle) this.sound.playLaserToggle(t.laserOn);
    }

    selectNode(id) {
      if (this.selectedNode !== null && this.selectedNode !== id) {
        this.prevNode = this.selectedNode;
      }
      this.selectedNode = id;
      const n = this.nodes[id];
      this.particles.burst(n.x, n.y, '#ffd166', 10, 70);
      this.sound.playClick();
    }

    cycleNode() {
      const next = this.selectedNode === null ? 0 : (this.selectedNode + 1) % this.nodes.length;
      this.selectNode(next);
    }

    isSegmentBlocked(x1, y1, x2, y2) {
      const abx = x2 - x1;
      const aby = y2 - y1;
      const lenSq = abx * abx + aby * aby || 1;
      for (const e of this.eddies) {
        const t = Math.max(0, Math.min(1, ((e.x - x1) * abx + (e.y - y1) * aby) / lenSq));
        const cx = x1 + abx * t;
        const cy = y1 + aby * t;
        if (Math.hypot(e.x - cx, e.y - cy) <= e.r + 4) {
          return e;
        }
      }
      return null;
    }

    constructViaduct() {
      if (this.prevNode === null || this.selectedNode === null || this.prevNode === this.selectedNode) {
        return;
      }
      const a = Math.min(this.prevNode, this.selectedNode);
      const b = Math.max(this.prevNode, this.selectedNode);
      const exists = this.viaducts.some((v) => v.a === a && v.b === b);
      if (exists) return;

      // Enforce limited viaduct resource budget on Level 2
      if (this.viaducts.length >= (this.viaductBudget || Infinity)) {
        this.blockedMsgTimer = 1.4;
        this.sound.playHit();
        return;
      }

      const nA = this.nodes[a];
      const nB = this.nodes[b];
      const blocker = this.isSegmentBlocked(nA.x, nA.y, nB.x, nB.y);
      if (blocker) {
        this.blockedMsgTimer = 1.6;
        this.particles.burst(blocker.x, blocker.y, '#ff6b7a', 14, 110);
        if (this.sound.playEddyWarn) this.sound.playEddyWarn();
        else this.sound.playHit();
        return;
      }

      this.viaducts.push({ a, b, progress: 0 });
      if (this.levelIndex === 3) {
        this.energy = Math.max(0, (this.energy || 100) - 25);
      } else if (this.levelIndex === 4) {
        this.energy = Math.max(0, (this.energy || 100) - 20);
      }
      this.combo = (this.combo || 0) + 1;
      this.comboTimer = 5.0;
      this.particles.burst((nA.x + nB.x) / 2, (nA.y + nB.y) / 2, '#ffd166', 16, 110);
      if (this.sound.playViaductBuild) this.sound.playViaductBuild();
      else this.sound.playUnlock();
      if (this.combo > 1 && this.sound.playCombo) this.sound.playCombo(this.combo);
    }

    update(dt) {
      const active = this.theodolites[this.activeTheodolite];
      if (active) {
        if (this.keys.has('KeyQ')) active.targetAngle -= 1.65 * dt;
        if (this.keys.has('KeyE')) active.targetAngle += 1.65 * dt;
        if (this.keys.has('KeyZ')) active.targetScope = Math.max(80, active.targetScope - 150 * dt);
        if (this.keys.has('KeyX')) active.targetScope = Math.min(460, active.targetScope + 150 * dt);
        if (this.keys.has('BracketLeft')) active.targetElevation = Math.max(-0.5, active.targetElevation - 1.2 * dt);
        if (this.keys.has('BracketRight')) active.targetElevation = Math.min(0.5, active.targetElevation + 1.2 * dt);
      }

      const smooth = 1 - Math.exp(-10 * dt);
      for (const t of this.theodolites) {
        // Smooth shortest-arc angular interpolation
        let diff = ((t.targetAngle - t.angle + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (diff < -Math.PI) diff += Math.PI * 2;
        t.angle += diff * smooth;
        t.scope += (t.targetScope - t.scope) * smooth;
        t.elevation += (t.targetElevation - t.elevation) * smooth;

        // Angular alignment calculation against the closest connection node
        let bestErrDeg = 180;
        let bestNode = null;
        for (const n of this.nodes) {
          const desiredAngle = Math.atan2(n.y - t.y, n.x - t.x);
          let delta = Math.abs(desiredAngle - t.angle) % (Math.PI * 2);
          if (delta > Math.PI) delta = Math.PI * 2 - delta;
          const errDeg = (delta * 180) / Math.PI;
          if (errDeg < bestErrDeg) {
            bestErrDeg = errDeg;
            bestNode = n;
          }
        }
        t.alignError = bestErrDeg;
        t.targetNode = bestNode;
        if (bestErrDeg <= 4.5) {
          t.alignState = 'perfect'; // green
          t.lockedNodeId = bestNode ? bestNode.id : null;
        } else if (bestErrDeg <= 14) {
          t.alignState = 'approx'; // yellow
          t.lockedNodeId = null;
        } else {
          t.alignState = 'wrong'; // red
          t.lockedNodeId = null;
        }
      }

      for (const v of this.viaducts) {
        if (v.progress < 1) {
          v.progress = Math.min(1, v.progress + dt * 2.2);
        }
      }

      // Move & recede moon-tide eddies
      this.blockedMsgTimer = Math.max(0, this.blockedMsgTimer - dt);
      if (this.levelTimer !== null && this.levelTimer !== undefined) {
        this.levelTimer = Math.max(0, this.levelTimer - dt);
      }
      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) this.combo = 0;
      }
      const tNow = performance.now() / 1000;
      for (const e of this.eddies) {
        const s = Math.sin(tNow * e.speed + e.phase);
        const c = Math.cos(tNow * e.speed + e.phase);
        e.x = e.baseX + s * e.ampX;
        e.y = e.baseY + s * e.ampY;
        e.dirX = c * e.ampX;
        e.dirY = c * e.ampY;
        e.r = 28 + Math.sin(tNow * 1.4 + e.phase) * 7; // receding & swelling tide radius
      }
    }

    /**
     * Checks if a circle (player) collides with / rides any constructed laser viaduct.
     * Returns the colliding viaduct object or null.
     */
    getViaductCollision(x, y, radius) {
      for (const v of this.viaducts) {
        if (v.progress < 0.9) continue;
        const a = this.nodes[v.a];
        const b = this.nodes[v.b];
        const abx = b.x - a.x;
        const aby = b.y - a.y;
        const lenSq = abx * abx + aby * aby || 1;
        const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (y - a.y) * aby) / lenSq));
        const cx = a.x + abx * t;
        const cy = a.y + aby * t;
        const dist = Math.hypot(x - cx, y - cy);
        if (dist <= radius + 8) {
          return { viaduct: v, cx, cy };
        }
      }
      return null;
    }

    draw(ctx, time) {
      // 0. Moving Receding Moon-Tide Eddies (warning rings & movement indicators)
      for (const e of this.eddies) {
        const warn = 0.55 + Math.sin(time * 7 + e.phase) * 0.35;
        const moveAngle = Math.atan2(e.dirY, e.dirX);
        ctx.save();
        ctx.translate(e.x, e.y);

        // Swirling vortex body
        const vGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, e.r);
        vGrad.addColorStop(0, 'rgba(6, 20, 38, 0.92)');
        vGrad.addColorStop(0.55, 'rgba(20, 75, 110, 0.55)');
        vGrad.addColorStop(1, 'rgba(130, 225, 255, 0)');
        ctx.fillStyle = vGrad;
        ctx.beginPath();
        ctx.arc(0, 0, e.r, 0, Math.PI * 2);
        ctx.fill();

        // Rotating spiral arms
        ctx.strokeStyle = 'rgba(155, 235, 255, 0.45)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          const start = time * 2.6 + (Math.PI * 2 * i) / 3;
          ctx.arc(0, 0, e.r * 0.62, start, start + 1.25);
          ctx.stroke();
        }

        // Pulsing warning ring
        ctx.strokeStyle = `rgba(255, 107, 122, ${warn})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, e.r + 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Movement direction indicator arrow
        ctx.save();
        ctx.rotate(moveAngle);
        ctx.strokeStyle = 'rgba(255, 209, 102, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(e.r + 6, -5);
        ctx.lineTo(e.r + 13, 0);
        ctx.lineTo(e.r + 6, 5);
        ctx.stroke();
        ctx.restore();

        // Compact warning label
        ctx.fillStyle = '#ff99a5';
        ctx.font = 'bold 10px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', 0, 0.5);
        ctx.restore();
      }

      // Guided instruction banner on Level 1 (calm, unlimited practice time)
      if (this.levelIndex === 0) {
        let guide = 'Step 1: Click node S1 (or press Tab) to begin your viaduct.';
        if (this.viaducts.length > 0) {
          guide = '✓ Viaduct complete! Collect all pearls and enter the Golden Shell.';
        } else if (this.prevNode !== null && this.selectedNode !== null) {
          guide = 'Step 3: Press V to construct your laser viaduct across the chasm!';
        } else if (this.selectedNode !== null) {
          guide = 'Step 2: Now click the other node (D1) to set the viaduct destination.';
        }

        ctx.save();
        ctx.fillStyle = 'rgba(4, 28, 40, 0.86)';
        ctx.strokeStyle = this.viaducts.length > 0 ? '#2ee59d' : '#3ce6d4';
        ctx.lineWidth = 1.5;
        ctx.fillRect(190, 16, 580, 28);
        ctx.strokeRect(190, 16, 580, 28);
        ctx.fillStyle = '#eefcf9';
        ctx.font = 'bold 12px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(guide, 480, 30);
        ctx.restore();
      }

      // Level 2–5 Status Bar (timer, viaduct budget, energy & combo)
      if (this.levelIndex >= 1) {
        const secs = Math.ceil(this.levelTimer || 0);
        const rem = Math.max(0, (this.viaductBudget || 2) - this.viaducts.length);
        const extra =
          this.levelIndex === 3
            ? `⚡ ${Math.max(0, Math.round(this.energy || 0))}%`
            : this.levelIndex === 4
              ? `⚡ ${Math.max(0, Math.round(this.energy || 0))}% | x${Math.max(1, this.combo || 1)}`
              : `Combo: x${Math.max(1, this.combo || 1)}`;
        const label = `⏱ ${secs}s   |   Viaducts: ${rem}/${this.viaductBudget}   |   ${extra}`;
        ctx.save();
        ctx.fillStyle = secs <= 15 ? 'rgba(65, 18, 28, 0.88)' : 'rgba(4, 28, 40, 0.86)';
        ctx.strokeStyle = secs <= 15 ? '#ff6b7a' : '#ffd166';
        ctx.lineWidth = 1.5;
        ctx.fillRect(280, 16, 400, 28);
        ctx.strokeRect(280, 16, 400, 28);
        ctx.fillStyle = secs <= 15 ? '#ffd6dc' : '#fff4cc';
        ctx.font = 'bold 12px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, 480, 30);
        ctx.restore();
      }

      // Collectible Energy Crystals
      if (this.crystals && this.crystals.length > 0) {
        for (const c of this.crystals) {
          if (c.collected) continue;
          const bob = Math.sin(time * 3.8 + c.x * 0.04) * 4;
          ctx.save();
          ctx.translate(c.x, c.y + bob);
          ctx.rotate(Math.sin(time * 2 + c.x) * 0.15);
          ctx.fillStyle = '#56f0ff';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(0, -12);
          ctx.lineTo(8, 0);
          ctx.lineTo(0, 12);
          ctx.lineTo(-8, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      // Temporary route-blocked banner
      if (this.blockedMsgTimer > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(65, 12, 22, 0.88)';
        ctx.strokeStyle = '#ff6b7a';
        ctx.lineWidth = 1.5;
        ctx.fillRect(340, 18, 280, 28);
        ctx.strokeRect(340, 18, 280, 28);
        ctx.fillStyle = '#ffd6dc';
        ctx.font = 'bold 12px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⚠ ROUTE BLOCKED BY MOON-TIDE EDDY', 480, 32);
        ctx.restore();
      }

      // 1. Animated Straight Laser Viaducts (glowing beams + traveling energy particles)
      for (let idx = 0; idx < this.viaducts.length; idx++) {
        const v = this.viaducts[idx];
        const nA = this.nodes[v.a];
        const nB = this.nodes[v.b];
        const ex = nA.x + (nB.x - nA.x) * v.progress;
        const ey = nA.y + (nB.y - nA.y) * v.progress;
        const pulse = 0.78 + Math.sin(time * 7 + idx * 1.4) * 0.22;

        ctx.save();
        ctx.lineCap = 'round';

        // Outer glowing halo
        ctx.strokeStyle = `rgba(60, 230, 255, ${0.28 * pulse})`;
        ctx.lineWidth = 22;
        ctx.beginPath();
        ctx.moveTo(nA.x, nA.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        // Mid laser beam
        ctx.strokeStyle = `rgba(255, 209, 102, ${0.72 * pulse})`;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(nA.x, nA.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        // Sharp incandescent core
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(nA.x, nA.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        // Traveling energy particles along the viaduct
        for (let i = 0; i < 4; i++) {
          const t = ((time * 0.55 + i * 0.25 + idx * 0.13) % 1) * v.progress;
          const px = nA.x + (nB.x - nA.x) * t;
          const py = nA.y + (nB.y - nA.y) * t;
          ctx.fillStyle = '#e8fbff';
          ctx.shadowColor = '#3ce6d4';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(px, py, 3.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 2. Typed Connection Nodes (Start, Destination, Energy, Special)
      for (const n of this.nodes) {
        const isSelected = n.id === this.selectedNode;
        const isPrev = n.id === this.prevNode;
        const pulse = Math.sin(time * 4 + n.id * 1.3);

        ctx.save();
        ctx.translate(n.x, n.y);

        // Selection or previous-node ring
        if (isSelected || isPrev) {
          ctx.strokeStyle = isSelected
            ? `rgba(255, 220, 120, ${0.6 + pulse * 0.3})`
            : 'rgba(60, 230, 212, 0.75)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, 20 + pulse * 1.5, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Small rocky platform pad beneath each node
        ctx.fillStyle = '#183b4a';
        ctx.strokeStyle = 'rgba(130, 215, 225, 0.32)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(0, 7, 17, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Distinct visual style per node type
        if (n.type === 'start') {
          // Starting Node: Emerald Beacon Circle
          const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 18);
          g.addColorStop(0, 'rgba(72, 245, 165, 0.55)');
          g.addColorStop(1, 'rgba(72, 245, 165, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, 18, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#2ee59d';
          ctx.strokeStyle = '#eafff5';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (n.type === 'destination') {
          // Destination Node: Golden Target Ring
          const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 20);
          g.addColorStop(0, 'rgba(255, 209, 102, 0.6)');
          g.addColorStop(1, 'rgba(255, 209, 102, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, 20, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#ffd166';
          ctx.strokeStyle = '#fff8e1';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (n.type === 'energy') {
          // Energy Node: Pulsing Cyan Diamond
          const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 18 + pulse * 3);
          g.addColorStop(0, 'rgba(60, 230, 255, 0.65)');
          g.addColorStop(1, 'rgba(60, 230, 255, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, 18 + pulse * 3, 0, Math.PI * 2);
          ctx.fill();

          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = '#38d9f5';
          ctx.strokeStyle = '#e8fbff';
          ctx.lineWidth = 2;
          ctx.fillRect(-9, -9, 18, 18);
          ctx.strokeRect(-9, -9, 18, 18);
          ctx.rotate(-Math.PI / 4);
        } else {
          // Special Connection Point: Violet Rotating Star/Hexagon
          const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 20);
          g.addColorStop(0, 'rgba(190, 120, 255, 0.6)');
          g.addColorStop(1, 'rgba(190, 120, 255, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, 20, 0, Math.PI * 2);
          ctx.fill();

          ctx.save();
          ctx.rotate(time * 0.8);
          ctx.fillStyle = '#b46bff';
          ctx.strokeStyle = '#f5e8ff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = (Math.PI * 2 * i) / 6;
            const px = Math.cos(a) * 12;
            const py = Math.sin(a) * 12;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // Crisp node code label
        ctx.fillStyle = '#041a24';
        ctx.font = 'bold 9px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(n.label, 0, 0.5);
        ctx.restore();
      }

      // 3. Animated Theodolite Instruments (rotating base, transit scope, angle readout, laser & gears)
      for (const t of this.theodolites) {
        const active = t.id === this.activeTheodolite;
        const tx = t.x + Math.cos(t.angle) * t.scope;
        const ty = t.y + Math.sin(t.angle) * t.scope;
        const deg = Math.round((((t.angle * 180) / Math.PI) % 360 + 360) % 360);
        const degLabel = String(deg).padStart(3, '0') + '°';
        const scopeLen = 14 + ((t.scope - 80) / 380) * 14;

        ctx.save();
        // Scope sightline & angular arc
        ctx.strokeStyle = active ? 'rgba(60, 230, 212, 0.35)' : 'rgba(160, 220, 230, 0.16)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(t.x, t.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.setLineDash([]);

        // Alignment color (Red = incorrect, Yellow = approximate, Green = perfect)
        const alignColor =
          t.alignState === 'perfect'
            ? '#2ee59d'
            : t.alignState === 'approx'
              ? '#ffd166'
              : '#ff6b7a';
        const errText = `${(t.alignError || 0).toFixed(1)}°`;

        // Compass arc showing rotation from 0°
        ctx.strokeStyle = alignColor;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(t.x, t.y, 26, 0, t.angle, t.angle < 0);
        ctx.stroke();

        // Glowing Laser Pointer Beam + traveling energy pulses
        if (t.laserOn) {
          const pulse = 0.75 + Math.sin(time * 12 + t.id) * 0.25;
          ctx.strokeStyle = `rgba(255, 70, 105, ${0.32 * pulse})`;
          ctx.lineWidth = 9;
          ctx.beginPath();
          ctx.moveTo(t.x, t.y);
          ctx.lineTo(tx, ty);
          ctx.stroke();

          ctx.strokeStyle = '#ff6b81';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(t.x, t.y);
          ctx.lineTo(tx, ty);
          ctx.stroke();

          // Traveling laser pulse dot
          const travel = (time * 1.4 + t.id * 0.5) % 1;
          const px = t.x + (tx - t.x) * travel;
          const py = t.y + (ty - t.y) * travel;
          ctx.fillStyle = '#fff5f7';
          ctx.beginPath();
          ctx.arc(px, py, 3.2, 0, Math.PI * 2);
          ctx.fill();

          // Target reticle at beam endpoint
          ctx.strokeStyle = '#ff8fa3';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(tx, ty, 7 + Math.sin(time * 8) * 1.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(tx, ty, 3, 0, Math.PI * 2);
          ctx.fill();
        }

        // Tripod legs
        ctx.strokeStyle = '#5c4028';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(t.x, t.y);
        ctx.lineTo(t.x - 16, t.y + 20);
        ctx.moveTo(t.x, t.y);
        ctx.lineTo(t.x + 16, t.y + 20);
        ctx.moveTo(t.x, t.y);
        ctx.lineTo(t.x, t.y + 22);
        ctx.stroke();

        // Rotating Base Ring with Engraved Brass Ticks & Mechanical Gear Teeth
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.rotate(t.angle * 0.5);
        ctx.fillStyle = active ? '#174857' : '#12303c';
        ctx.strokeStyle = active ? '#ffd166' : '#789ba8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        for (let i = 0; i < 8; i++) {
          const a = (Math.PI * 2 * i) / 8;
          ctx.fillStyle = active ? '#ffd166' : '#789ba8';
          ctx.beginPath();
          ctx.arc(Math.cos(a) * 15, Math.sin(a) * 15, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // Inner Rotating Turret & Adjustable Transit Scope
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.rotate(t.angle);

        // Turret housing
        ctx.fillStyle = active ? '#3ce6d4' : '#6c92a0';
        ctx.strokeStyle = '#062633';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Telescoping transit scope barrel
        ctx.fillStyle = '#c89b3c';
        ctx.fillRect(2, -4.5, scopeLen * 0.65, 9);
        ctx.fillStyle = '#ffd98a';
        ctx.fillRect(scopeLen * 0.55, -3.2, scopeLen * 0.55, 6.4);
        // Glass objective lens with glint
        ctx.fillStyle = t.laserOn ? '#ff6b81' : '#b8fff8';
        ctx.fillRect(scopeLen * 1.08, -3.6, 3.2, 7.2);
        ctx.restore();

        // Crisp Angular Readout + Red/Yellow/Green Accuracy Badge
        ctx.fillStyle = 'rgba(4, 24, 34, 0.88)';
        ctx.strokeStyle = alignColor;
        ctx.lineWidth = 1.6;
        ctx.fillRect(t.x - 32, t.y - 44, 64, 18);
        ctx.strokeRect(t.x - 32, t.y - 44, 64, 18);

        // Status LED dot
        ctx.fillStyle = alignColor;
        ctx.beginPath();
        ctx.arc(t.x - 23, t.y - 35, 3.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = alignColor;
        ctx.font = 'bold 10px Consolas, monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(t.alignState === 'perfect' ? 'LOCK' : errText, t.x - 15, t.y - 34.5);

        // Highlight locked target node
        if (t.lockedNodeId !== null) {
          const ln = this.nodes[t.lockedNodeId];
          ctx.strokeStyle = '#2ee59d';
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(ln.x, ln.y, 24, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        ctx.restore();
      }
    }
  }

  Tidepool.SurveySystem = SurveySystem;
})(window);
