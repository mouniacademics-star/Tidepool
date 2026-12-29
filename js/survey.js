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
