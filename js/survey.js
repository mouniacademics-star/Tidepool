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
        { id: 0, x: 165, y: 120, angle: 0.45, scope: 180, laserOn: false, label: 'T1' },
        { id: 1, x: 790, y: 135, angle: 2.65, scope: 180, laserOn: false, label: 'T2' },
      ];
      this.nodes = [
        { id: 0, x: 240, y: 400, label: 'N1' },
        { id: 1, x: 480, y: 350, label: 'N2' },
        { id: 2, x: 720, y: 410, label: 'N3' },
      ];
      this.viaducts = [];

      this.activeTheodolite = 0;
      this.selectedNode = null;
      this.prevNode = null;
      this.draggingTheodolite = null;
      this.keys = new Set();

      this.bindEvents();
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
        t.angle = Math.atan2(pt.y - t.y, pt.x - t.x);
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
          const delta = e.deltaY < 0 ? 18 : -18;
          t.scope = Math.max(80, Math.min(460, t.scope + delta));
        },
        { passive: false }
      );
    }

    toggleLaser(id) {
      const t = this.theodolites[id];
      if (!t) return;
      t.laserOn = !t.laserOn;
      this.particles.burst(t.x, t.y, t.laserOn ? '#3ce6d4' : '#78909c', 8, 65);
      this.sound.playTone({
        type: 'sine',
        startFreq: t.laserOn ? 680 : 380,
        endFreq: t.laserOn ? 920 : 240,
        duration: 0.1,
        gain: 0.08,
      });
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

    constructViaduct() {
      if (this.prevNode === null || this.selectedNode === null || this.prevNode === this.selectedNode) {
        return;
      }
      const a = Math.min(this.prevNode, this.selectedNode);
      const b = Math.max(this.prevNode, this.selectedNode);
      const exists = this.viaducts.some((v) => v.a === a && v.b === b);
      if (exists) return;

      this.viaducts.push({ a, b, progress: 0 });
      const nA = this.nodes[a];
      const nB = this.nodes[b];
      this.particles.burst((nA.x + nB.x) / 2, (nA.y + nB.y) / 2, '#ffd166', 16, 110);
      this.sound.playUnlock();
    }

    update(dt) {
      const t = this.theodolites[this.activeTheodolite];
      if (t) {
        if (this.keys.has('KeyQ')) t.angle -= 1.6 * dt;
        if (this.keys.has('KeyE')) t.angle += 1.6 * dt;
        if (this.keys.has('KeyZ')) t.scope = Math.max(80, t.scope - 140 * dt);
        if (this.keys.has('KeyX')) t.scope = Math.min(460, t.scope + 140 * dt);
      }

      for (const v of this.viaducts) {
        if (v.progress < 1) {
          v.progress = Math.min(1, v.progress + dt * 2.2);
        }
      }
    }

    draw(ctx, time) {
      // 1. Constructed Viaducts
      for (const v of this.viaducts) {
        const nA = this.nodes[v.a];
        const nB = this.nodes[v.b];
        const ex = nA.x + (nB.x - nA.x) * v.progress;
        const ey = nA.y + (nB.y - nA.y) * v.progress;

        ctx.save();
        ctx.strokeStyle = 'rgba(255, 209, 102, 0.35)';
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(nA.x, nA.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        ctx.strokeStyle = '#ffd98a';
        ctx.lineWidth = 4;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.moveTo(nA.x, nA.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.restore();
      }

      // 2. Survey Nodes
      for (const n of this.nodes) {
        const isSelected = n.id === this.selectedNode;
        const isPrev = n.id === this.prevNode;
        ctx.save();
        ctx.translate(n.x, n.y);
        if (isSelected) {
          ctx.strokeStyle = `rgba(255, 209, 102, ${0.55 + Math.sin(time * 5) * 0.3})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, 17, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = isSelected ? '#ffd166' : isPrev ? '#3ce6d4' : '#264f61';
        ctx.strokeStyle = '#eefcf9';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#031d26';
        ctx.font = 'bold 9px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(n.label, 0, 0.5);
        ctx.restore();
      }

      // 3. Theodolites, Scopes & Laser Beams
      for (const t of this.theodolites) {
        const active = t.id === this.activeTheodolite;
        const tx = t.x + Math.cos(t.angle) * t.scope;
        const ty = t.y + Math.sin(t.angle) * t.scope;

        ctx.save();
        // Scope cone
        ctx.strokeStyle = active ? 'rgba(60, 230, 212, 0.35)' : 'rgba(160, 220, 230, 0.18)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(t.x, t.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.setLineDash([]);

        // Active Laser Beam
        if (t.laserOn) {
          ctx.strokeStyle = 'rgba(255, 85, 110, 0.4)';
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.moveTo(t.x, t.y);
          ctx.lineTo(tx, ty);
          ctx.stroke();

          ctx.strokeStyle = '#ff6b81';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(t.x, t.y);
          ctx.lineTo(tx, ty);
          ctx.stroke();

          ctx.fillStyle = '#fff0f3';
          ctx.beginPath();
          ctx.arc(tx, ty, 4, 0, Math.PI * 2);
          ctx.fill();
        }

        // Tripod & Theodolite body
        ctx.translate(t.x, t.y);
        ctx.fillStyle = active ? '#3ce6d4' : '#6c92a0';
        ctx.strokeStyle = '#062633';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Rotating barrel
        ctx.rotate(t.angle);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(4, -3.5, 16, 7);
        ctx.restore();
      }
    }
  }

  Tidepool.SurveySystem = SurveySystem;
})(window);
