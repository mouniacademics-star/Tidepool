(function (global) {
  'use strict';

  const Tidepool = (global.Tidepool = global.Tidepool || {});

  class InputManager {
    constructor(onRestart) {
      this.keys = new Set();
      this.dashQueued = false;
      this.onRestart = onRestart;

      this._onKeyDown = (e) => {
        const code = e.code;
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
          e.preventDefault();
        }
        if ((code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') && !this.keys.has(code)) {
          this.dashQueued = true;
        }
        if (code === 'KeyR' && !e.repeat && typeof this.onRestart === 'function') {
          this.onRestart();
        }
        this.keys.add(code);
      };

      this._onKeyUp = (e) => {
        this.keys.delete(e.code);
      };

      this._onBlur = () => {
        this.keys.clear();
        this.dashQueued = false;
      };

      global.addEventListener('keydown', this._onKeyDown, { passive: false });
      global.addEventListener('keyup', this._onKeyUp);
      global.addEventListener('blur', this._onBlur);

      this.bindTouchControls();
    }

    bindTouchControls() {
      const buttons = document.querySelectorAll('.touch-btn[data-key]');
      buttons.forEach((btn) => {
        const code = btn.getAttribute('data-key');
        const press = (e) => {
          e.preventDefault();
          if (code === 'Space') this.dashQueued = true;
          this.keys.add(code);
        };
        const release = (e) => {
          e.preventDefault();
          this.keys.delete(code);
        };
        btn.addEventListener('pointerdown', press);
        btn.addEventListener('pointerup', release);
        btn.addEventListener('pointercancel', release);
        btn.addEventListener('pointerleave', release);
      });
    }

    getVector() {
      let x = 0;
      let y = 0;
      if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) x -= 1;
      if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) x += 1;
      if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) y -= 1;
      if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) y += 1;
      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.SQRT2;
        x *= inv;
        y *= inv;
      }
      return { x, y };
    }

    consumeDash() {
      const val = this.dashQueued;
      this.dashQueued = false;
      return val;
    }

    clear() {
      this.keys.clear();
      this.dashQueued = false;
    }
  }

  Tidepool.InputManager = InputManager;
})(window);
