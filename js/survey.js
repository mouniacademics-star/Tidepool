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

        // Compass arc showing rotation from 0°
        ctx.strokeStyle = active ? 'rgba(255, 209, 102, 0.5)' : 'rgba(160, 220, 230, 0.2)';
        ctx.lineWidth = 2;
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

        // Crisp Angular Readout Badge
        ctx.fillStyle = 'rgba(4, 24, 34, 0.85)';
        ctx.strokeStyle = active ? '#3ce6d4' : 'rgba(130, 200, 215, 0.45)';
        ctx.lineWidth = 1;
        ctx.fillRect(t.x - 22, t.y - 38, 44, 15);
        ctx.strokeRect(t.x - 22, t.y - 38, 44, 15);
        ctx.fillStyle = active ? '#eefcf9' : '#9ecad4';
        ctx.font = 'bold 10px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(degLabel, t.x, t.y - 30.5);

        ctx.restore();
      }
    }
  }

  Tidepool.SurveySystem = SurveySystem;
})(window);
