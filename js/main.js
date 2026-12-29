(function (global) {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('game-canvas');
    const ui = {
      hudLevel: document.getElementById('hud-level'),
      hudPearls: document.getElementById('hud-pearls'),
      hudTitle: document.getElementById('hud-title'),
      hudTimer: document.getElementById('hud-timer'),
      hudEnergy: document.getElementById('hud-energy'),
      hudResources: document.getElementById('hud-resources'),
      hudViaducts: document.getElementById('hud-viaducts'),
      hudAccuracy: document.getElementById('hud-accuracy'),
      hudCombo: document.getElementById('hud-combo'),
      hudEddies: document.getElementById('hud-eddies'),
      hudScore: document.getElementById('hud-score'),
      hudLives: document.getElementById('hud-lives'),
      btnConnectBridge: document.getElementById('btn-connect-bridge'),
      btnResetAlign: document.getElementById('btn-reset-align'),
      btnPause: document.getElementById('btn-pause'),
      viewPause: document.getElementById('view-pause'),
      btnResume: document.getElementById('btn-resume'),
      btnPauseRestart: document.getElementById('btn-pause-restart'),
      btnPauseLevels: document.getElementById('btn-pause-levels'),
      btnPauseMenu: document.getElementById('btn-pause-menu'),
      btnMenu: document.getElementById('btn-menu'),
      btnMute: document.getElementById('btn-mute'),
      btnRestart: document.getElementById('btn-restart'),
      overlay: document.getElementById('overlay'),
      viewMain: document.getElementById('view-main'),
      viewLevels: document.getElementById('view-levels'),
      viewInstructions: document.getElementById('view-instructions'),
      viewSettings: document.getElementById('view-settings'),
      viewStatus: document.getElementById('view-status'),
      btnPlay: document.getElementById('btn-play'),
      btnLevelSelect: document.getElementById('btn-level-select'),
      btnInstructions: document.getElementById('btn-instructions'),
      btnSettings: document.getElementById('btn-settings'),
      btnMusicToggle: document.getElementById('btn-music-toggle'),
      btnSoundToggle: document.getElementById('btn-sound-toggle'),
      musicState: document.getElementById('music-state'),
      soundState: document.getElementById('sound-state'),
      btnExit: document.getElementById('btn-exit'),
      btnLevelsBack: document.getElementById('btn-levels-back'),
      btnInstructionsBack: document.getElementById('btn-instructions-back'),
      btnSettingsBack: document.getElementById('btn-settings-back'),
      chkMusic: document.getElementById('chk-music'),
      chkSound: document.getElementById('chk-sound'),
      rngVolume: document.getElementById('rng-volume'),
      volumeValue: document.getElementById('volume-value'),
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
