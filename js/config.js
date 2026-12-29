(function (global) {
  'use strict';

  const Tidepool = (global.Tidepool = global.Tidepool || {});

  Tidepool.CONFIG = {
    WORLD_WIDTH: 960,
    WORLD_HEIGHT: 540,
    MAX_LIVES: 3,
    PEARL_SCORE: 100,
    LEVEL_CLEAR_BONUS: 250,
    PLAYER: {
      RADIUS: 16,
      ACCEL: 1550,
      MAX_SPEED: 260,
      DRAG: 6.5,
      DASH_SPEED: 540,
      DASH_DURATION: 0.16,
      DASH_COOLDOWN: 0.9,
      INVULN_TIME: 1.35,
    },
    COLORS: {
      ROCK_DARK: '#153240',
      ROCK_MID: '#1e4657',
      ROCK_LIGHT: '#2b6174',
      PEARL_CORE: '#ffffff',
      PEARL_GLOW: '#7ff8ee',
      URCHIN: '#281d38',
      URCHIN_SPIKE: '#a655d6',
      JELLY: '#ff7fa3',
      CURRENT: 'rgba(110, 240, 255, 0.22)',
      SHELL_GOLD: '#ffd166',
      SHELL_LOCKED: '#5c7f8c',
    },
  };
})(window);
