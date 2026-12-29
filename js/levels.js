(function (global) {
  'use strict';

  const Tidepool = (global.Tidepool = global.Tidepool || {});

  /**
   * Five handcrafted playable levels.
   * Each level defines:
   * - name, palette (top, bottom, rayColor)
   * - spawn {x, y}, goal {x, y, r}
   * - pearls [{x, y}]
   * - rocks [{x, y, w, h}]
   * - urchins [{x, y, r}]
   * - jellies [{x1, y1, x2, y2, speed, r, phase}]
   * - currents [{x, y, w, h, fx, fy}]
   */
  Tidepool.LEVELS = [
    {
      name: 'Sunlit Shallows',
      palette: { top: '#0e6e8c', bottom: '#053144', ray: 'rgba(155, 250, 240, 0.08)' },
      spawn: { x: 90, y: 270 },
      goal: { x: 870, y: 270, r: 26 },
      pearls: [
        { x: 240, y: 170 },
        { x: 240, y: 370 },
        { x: 480, y: 270 },
        { x: 670, y: 150 },
        { x: 670, y: 390 },
      ],
      rocks: [
        { x: 355, y: 110, w: 60, h: 120 },
        { x: 545, y: 310, w: 60, h: 120 },
      ],
      urchins: [
        { x: 480, y: 120, r: 19 },
        { x: 480, y: 420, r: 19 },
      ],
      jellies: [],
      currents: [],
    },
    {
      name: 'Coral Corridor',
      palette: { top: '#11637e', bottom: '#072a3d', ray: 'rgba(120, 240, 220, 0.07)' },
      spawn: { x: 80, y: 460 },
      goal: { x: 880, y: 86, r: 26 },
      pearls: [
        { x: 185, y: 130 },
        { x: 360, y: 270 },
        { x: 480, y: 430 },
        { x: 600, y: 110 },
        { x: 760, y: 390 },
        { x: 760, y: 210 },
      ],
      rocks: [
        { x: 250, y: 0, w: 54, h: 290 },
        { x: 455, y: 190, w: 54, h: 180 },
        { x: 660, y: 250, w: 54, h: 290 },
      ],
      urchins: [
        { x: 160, y: 280, r: 18 },
        { x: 580, y: 310, r: 18 },
        { x: 840, y: 280, r: 18 },
      ],
      jellies: [
        { x1: 375, y1: 90, x2: 375, y2: 450, speed: 0.9, r: 18, phase: 0 },
        { x1: 775, y1: 110, x2: 775, y2: 440, speed: 1.05, r: 18, phase: 1.6 },
      ],
      currents: [],
    },
    {
      name: 'Riptide Basin',
      palette: { top: '#0c5978', bottom: '#042538', ray: 'rgba(130, 235, 255, 0.08)' },
      spawn: { x: 85, y: 100 },
      goal: { x: 875, y: 440, r: 26 },
      pearls: [
        { x: 300, y: 95 },
        { x: 620, y: 95 },
        { x: 480, y: 270 },
        { x: 220, y: 430 },
        { x: 540, y: 435 },
        { x: 830, y: 210 },
      ],
      rocks: [
        { x: 180, y: 180, w: 180, h: 46 },
        { x: 600, y: 310, w: 180, h: 46 },
        { x: 460, y: 120, w: 40, h: 90 },
      ],
      urchins: [
        { x: 130, y: 360, r: 19 },
        { x: 390, y: 470, r: 19 },
        { x: 760, y: 100, r: 19 },
        { x: 860, y: 315, r: 18 },
      ],
      jellies: [
        { x1: 280, y1: 310, x2: 520, y2: 310, speed: 1.1, r: 18, phase: 0.4 },
      ],
      currents: [
        { x: 180, y: 40, w: 540, h: 90, fx: 210, fy: 0 },
        { x: 120, y: 390, w: 560, h: 90, fx: -195, fy: 0 },
      ],
    },
    {
      name: 'Jellyfish Garden',
      palette: { top: '#134e6f', bottom: '#082032', ray: 'rgba(200, 170, 255, 0.06)' },
      spawn: { x: 80, y: 270 },
      goal: { x: 880, y: 270, r: 26 },
      pearls: [
        { x: 220, y: 95 },
        { x: 220, y: 445 },
        { x: 400, y: 270 },
        { x: 560, y: 270 },
        { x: 740, y: 95 },
        { x: 740, y: 445 },
        { x: 480, y: 95 },
      ],
      rocks: [
        { x: 445, y: 230, w: 70, h: 80 },
        { x: 165, y: 200, w: 42, h: 140 },
        { x: 753, y: 200, w: 42, h: 140 },
      ],
      urchins: [
        { x: 310, y: 180, r: 18 },
        { x: 310, y: 360, r: 18 },
        { x: 650, y: 180, r: 18 },
        { x: 650, y: 360, r: 18 },
      ],
      jellies: [
        { x1: 265, y1: 70, x2: 265, y2: 470, speed: 1.15, r: 18, phase: 0 },
        { x1: 480, y1: 165, x2: 480, y2: 465, speed: 1.2, r: 18, phase: 2.1 },
        { x1: 695, y1: 70, x2: 695, y2: 470, speed: 1.15, r: 18, phase: 1.0 },
        { x1: 240, y1: 95, x2: 720, y2: 95, speed: 0.95, r: 17, phase: 0.5 },
      ],
      currents: [],
    },
    {
      name: 'Abyssal Crown',
      palette: { top: '#0c3f59', bottom: '#041624', ray: 'rgba(110, 255, 225, 0.06)' },
      spawn: { x: 78, y: 270 },
      goal: { x: 882, y: 270, r: 28 },
      pearls: [
        { x: 200, y: 90 },
        { x: 200, y: 450 },
        { x: 380, y: 170 },
        { x: 380, y: 370 },
        { x: 480, y: 270 },
        { x: 600, y: 100 },
        { x: 600, y: 440 },
        { x: 760, y: 270 },
      ],
      rocks: [
        { x: 140, y: 180, w: 46, h: 180 },
        { x: 310, y: 0, w: 46, h: 130 },
        { x: 310, y: 410, w: 46, h: 130 },
        { x: 650, y: 180, w: 46, h: 180 },
      ],
      urchins: [
        { x: 480, y: 80, r: 19 },
        { x: 480, y: 460, r: 19 },
        { x: 245, y: 270, r: 18 },
        { x: 760, y: 130, r: 18 },
        { x: 760, y: 410, r: 18 },
      ],
      jellies: [
        { x1: 420, y1: 120, x2: 420, y2: 420, speed: 1.35, r: 18, phase: 0 },
        { x1: 550, y1: 120, x2: 550, y2: 420, speed: 1.35, r: 18, phase: Math.PI },
        { x1: 810, y1: 90, x2: 810, y2: 450, speed: 1.25, r: 18, phase: 1.2 },
      ],
      currents: [
        { x: 356, y: 215, w: 294, h: 110, fx: 215, fy: 0 },
        { x: 186, y: 40, w: 124, h: 120, fx: 0, fy: 160 },
        { x: 186, y: 380, w: 124, h: 120, fx: 0, fy: -160 },
      ],
    },
  ];
})(window);
