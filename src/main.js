// Application Entry Point for ASCENSION OF GODS

import { GameEngine } from './core/game.js';

window.addEventListener('DOMContentLoaded', () => {
  window.__AOG_GAME__ = new GameEngine();
});
