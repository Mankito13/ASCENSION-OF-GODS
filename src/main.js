// Application Entry Point for ASCENSION OF GODS

import { GameEngine } from './core/game.js';

window.addEventListener('DOMContentLoaded', () => {
  const game = new GameEngine();
  if (typeof import.meta !== 'undefined' && import.meta.env?.DEV) {
    window.__AOG_GAME__ = game;
  }
});
