(function (global) {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('game-canvas');
    const ui = {
      hudLevel: document.getElementById('hud-level'),
      hudPearls: document.getElementById('hud-pearls'),
      hudTitle: document.getElementById('hud-title'),
      hudScore: document.getElementById('hud-score'),
      hudLives: document.getElementById('hud-lives'),
      btnMute: document.getElementById('btn-mute'),
      btnRestart: document.getElementById('btn-restart'),
      overlay: document.getElementById('overlay'),
      badge: document.getElementById('overlay-badge'),
      title: document.getElementById('overlay-title'),
      text: document.getElementById('overlay-text'),
      levelSelect: document.getElementById('level-select'),
      btnPrimary: document.getElementById('btn-primary'),
      btnSecondary: document.getElementById('btn-secondary'),
    };

    if (canvas && global.Tidepool && global.Tidepool.Game) {
      global.tidepoolApp = new global.Tidepool.Game(canvas, ui);
    }
  });
})(window);
