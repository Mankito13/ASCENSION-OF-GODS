// Master Game Engine: Multi-Room Procedural Dungeon Floors (3 Biomes x 3 Levels),
// Door-Locked Combat Sections, Random Normal Chests (Mana/Potions/Weapons), Guaranteed Boss Weapon Chests,
// Fixed-Timestep Loop, Slow-Mo Boss Kill Cam, and Clean Zero-Leak Resets.

import * as THREE from 'three';
import {
  GAME_STATES,
  FIXED_DT,
  MAX_FRAME_DT,
  CAMERA_CONFIG,
  DIFFICULTY_SETTINGS,
  PLAYER_CONFIG,
  LEVELS_PER_BIOME,
  TOTAL_BIOMES,
  ROOM_TYPES,
  OPPOSITE_DIR,
} from './constants.js';
import { damp, dist2D } from './math.js';
import { SaveManager } from './storage.js';
import { InputManager } from './input.js';
import { SoundEngine } from '../audio/soundEngine.js';
import { getSanctuaryBackdropTexture } from './textures.js';
import { getBiome } from '../world/biomes.js';
import { SanctuaryScene } from '../world/sanctuary.js';
import { FloorMap } from '../world/floorMap.js';
import { DungeonRoom } from '../world/dungeon.js';
import { rollChestWeapon } from '../data/weapons.js';
import { Player } from '../entities/player.js';
import { CombatSystem } from '../entities/combat.js';
import { EnemyManager } from '../entities/enemiesAI.js';
import { BossController } from '../entities/bossAI.js';
import { HUDManager } from '../ui/hud.js';
import { ScreenManager } from '../ui/screens.js';
import { TouchControls } from '../ui/touchControls.js';

export class GameEngine {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.save = new SaveManager();
    this.sound = new SoundEngine(this.save.data.settings);

    this.state = GAME_STATES.TITLE;
    this.biomeIndex = 0;
    this.levelIndex = 0; // 0 = X-1, 1 = X-2, 2 = X-3 (Boss level)

    // Run Telemetry
    this.runTime = 0;
    this.runEssence = 0;
    this.roomsCleared = 0;
    this.enemiesSlain = 0;
    this.bossesDefeated = 0;

    // Camera Juice & Slow-Mo
    this.camPos = new THREE.Vector3(0, CAMERA_CONFIG.HEIGHT, CAMERA_CONFIG.DEPTH_OFFSET);
    this.camLook = new THREE.Vector3(0, 0, 0);
    this.shakeIntensity = 0;
    this.zoomOffset = 0;
    this.slowMoTimer = 0;
    this.pendingEndgameTimer = 0;
    this.pendingVictory = false;
    this.doorCooldown = 0;

    this.elapsedTime = 0;
    this.accumulator = 0;
    this.lastFrameTime = performance.now();

    this._initThree();

    this.input = new InputManager(this.canvas, this.camera);
    this.sanctuary = new SanctuaryScene();
    this.scene.add(this.sanctuary.group);

    this.floorMap = new FloorMap();
    this.dungeon = new DungeonRoom();
    this.scene.add(this.dungeon.group);

    this.player = new Player(this.scene);
    this.combat = new CombatSystem(this.scene, this);
    this.enemyManager = new EnemyManager(this.scene);
    this.bossController = new BossController(this.scene);

    this.hud = new HUDManager(this);
    this.screens = new ScreenManager(this);
    this.touchControls = new TouchControls(this, this.input);

    // Sync initial UI state & Sanctuary showcase
    this.screens.syncMuteUI(this.sound.muted);
    this.screens.syncDifficultyUI(this.save.data.difficulty);
    this.enterTitle();

    window.addEventListener('resize', () => this._onResize());
    requestAnimationFrame((t) => this._loop(t));
  }

  _initThree() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.04;

    this.scene = new THREE.Scene();
    this.scene.background = getSanctuaryBackdropTexture();
    this.scene.fog = null;

    this.camera = new THREE.PerspectiveCamera(
      CAMERA_CONFIG.BASE_FOV,
      window.innerWidth / window.innerHeight,
      0.5,
      140
    );
    this.camera.position.copy(this.camPos);

    this.ambientLight = new THREE.HemisphereLight(0xfffaf0, 0x62807a, 1.48);
    this.scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight(0xfff6e0, 1.32);
    this.sunLight.position.set(11, 24, 14);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 75;
    const d = 24;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
  }

  _onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  // ==================== STATE TRANSITIONS ====================
  setState(newState) {
    this.state = newState;
    this.screens.syncState(newState);
    if (newState !== GAME_STATES.PLAYING) {
      this.input.resetAll();
    }
  }

  _applySanctuaryAtmosphere() {
    this.scene.background = getSanctuaryBackdropTexture();
    this.scene.fog = null;
    this.ambientLight.color.setHex(0xfffaf2);
    this.ambientLight.groundColor.setHex(0x5b827d);
    this.ambientLight.intensity = 1.5;
    this.sunLight.color.setHex(0xfff7e6);
    this.sunLight.intensity = 1.3;
    this.sunLight.position.set(9, 18, 12);
  }

  enterTitle() {
    this._cleanupActiveRunWorld();
    const sel = this.save.data.selectedGod;
    const prog = this.save.getGodProgress(sel);
    this.sanctuary.setGod(sel, prog.weaponUpgraded, prog.ascended);
    this.sanctuary.group.visible = true;
    this._applySanctuaryAtmosphere();
    this.sound.setMusicMode('sanctuary');
    this.setState(GAME_STATES.TITLE);
  }

  enterSanctuary() {
    this._cleanupActiveRunWorld();
    const sel = this.save.data.selectedGod;
    const prog = this.save.getGodProgress(sel);
    this.sanctuary.setGod(sel, prog.weaponUpgraded, prog.ascended);
    this.sanctuary.group.visible = true;
    this._applySanctuaryAtmosphere();
    this.sound.setMusicMode('sanctuary');
    this.setState(GAME_STATES.SANCTUARY);
  }

  _cleanupActiveRunWorld() {
    this.combat.clearAll();
    this.enemyManager.clearAll();
    this.bossController.clear();
    this.dungeon.clearScene();
    this.dungeon.roomNode = null;
    this.player.group.visible = false;
    this.player.hidePreviews();
    this.hud.clearFloatingTexts();
    this.slowMoTimer = 0;
    this.pendingEndgameTimer = 0;
    this.shakeIntensity = 0;
    this.zoomOffset = 0;
  }

  startNewRun() {
    this._cleanupActiveRunWorld();
    this.sanctuary.group.visible = false;

    this.biomeIndex = 0;
    this.levelIndex = 0;
    this.runTime = 0;
    this.runEssence = 0;
    this.roomsCleared = 0;
    this.enemiesSlain = 0;
    this.bossesDefeated = 0;
    this.pendingEndgameTimer = 0;
    this.pendingVictory = false;

    const godId = this.save.data.selectedGod;
    const prog = this.save.getGodProgress(godId);

    this._startFloor(0, 0, true, godId, prog.level, prog.weaponUpgraded, prog.ascended);
    this.setState(GAME_STATES.PLAYING);
  }

  /**
   * Generates a brand-new random connected multi-room floor map (e.g. 1-1, 1-2, 1-3)
   * and places the player inside its safe START room.
   */
  _startFloor(biomeIdx, levelIdx, isRunStart = false, godId = null, level = 1, weaponUpgraded = false, ascended = false) {
    this.biomeIndex = biomeIdx;
    this.levelIndex = levelIdx;
    this.dungeon.roomNode = null; // New floor, don't save old floor's node

    this.floorMap.generate(biomeIdx, levelIdx);
    const startRoom = this.floorMap.getCurrentRoom();

    const biome = getBiome(biomeIdx);
    this.scene.background = new THREE.Color(biome.skyHex);
    this.scene.fog = null;
    this.ambientLight.color.setHex(biome.ambientHex);
    this.ambientLight.groundColor.setHex(biome.hemiGroundHex || 0x8f6b56);
    this.ambientLight.intensity = 1.48;
    this.sunLight.color.setHex(biome.sunHex);
    this.sunLight.intensity = 1.32;
    this.sunLight.position.set(12, 26, 14);

    this._enterRoomNode(startRoom, null, isRunStart, godId, level, weaponUpgraded, ascended);

    const floorTag = `${biomeIdx + 1}-${levelIdx + 1}`;
    const hint = this.floorMap.isBossLevel ? 'NIVEL DE JEFE' : 'ENCUENTRA EL PORTAL';
    this.showAnnouncement(`${biome.shortName.toUpperCase()} ${floorTag} · ${hint}`, 2.3);
  }

  /**
   * Transitions seamlessly between connected sections of the current FloorMap,
   * preserving visited room contents and locking doors upon entering uncleared combat/boss rooms.
   */
  _enterRoomNode(roomNode, enteredFromDir = null, isRunStart = false, godId = null, level = 1, weaponUpgraded = false, ascended = false) {
    // Persist current room's crates, chests, ground potions & dropped weapons before switching
    if (this.dungeon.roomNode) {
      this.dungeon.saveStateToNode();
    }

    this.combat.clearAll();
    this.enemyManager.clearAll();
    this.bossController.clear();

    this.dungeon.buildFromNode(this.biomeIndex, roomNode, enteredFromDir);

    if (isRunStart) {
      this.player.initForRun(godId, level, weaponUpgraded, this.dungeon.playerSpawn, ascended);
    } else {
      this.player.x = this.dungeon.playerSpawn.x;
      this.player.z = this.dungeon.playerSpawn.z;
      this.player.group.position.set(this.player.x, 0, this.player.z);
    }

    // Prevent immediate bounce-back through the doorway just entered
    this.doorCooldown = 0.55;

    // Snap camera cleanly onto new room
    this.camLook.set(this.player.x, 0, this.player.z);
    this.camPos.set(this.player.x, CAMERA_CONFIG.HEIGHT, this.player.z + CAMERA_CONFIG.DEPTH_OFFSET);

    const diff = this.getDifficultySettings();

    if (!roomNode.cleared) {
      // Lock all doors until the room is cleared!
      this.dungeon.setDoorsLocked(true);

      if (roomNode.type === ROOM_TYPES.BOSS) {
        const boss = this.bossController.spawnBoss(this.biomeIndex, this.dungeon, diff);
        this.sound.setMusicMode('boss');
        this.showAnnouncement(`⚠ ${boss.def.name}`, 2.5);
        this.addZoomPunch(-2.8);
      } else {
        this.enemyManager.spawnRoomEnemies(this.dungeon, this.biomeIndex, this.levelIndex, diff);
        this.sound.setMusicMode('combat');
        if (roomNode.type === ROOM_TYPES.PORTAL) {
          this.showAnnouncement('SALA DEL PORTAL · ¡DESPEJA EL PASO!', 1.8);
        }
      }
    } else {
      this.dungeon.setDoorsLocked(false);
      this.sound.setMusicMode('sanctuary');
      if (roomNode.type === ROOM_TYPES.TREASURE && enteredFromDir) {
        this.showAnnouncement('★ SALA DEL TESORO', 1.4);
      }
    }
  }

  // ==================== PUBLIC HOOKS & JUICE ====================
  getDifficultySettings() {
    return DIFFICULTY_SETTINGS[this.save.data.difficulty] || DIFFICULTY_SETTINGS.normal;
  }

  setDifficulty(diff) {
    this.save.setDifficulty(diff);
    this.screens.syncDifficultyUI(diff);
  }

  toggleMute() {
    const muted = this.sound.toggleMute();
    this.save.updateSettings({ muted });
    this.screens.syncMuteUI(muted);
  }

  togglePause() {
    if (this.state === GAME_STATES.PLAYING) {
      this.setState(GAME_STATES.PAUSED);
    } else if (this.state === GAME_STATES.PAUSED) {
      this.setState(GAME_STATES.PLAYING);
    }
  }

  addShake(amount) {
    this.shakeIntensity = Math.min(1.15, this.shakeIntensity + amount);
  }

  addZoomPunch(deltaHeight) {
    this.zoomOffset = Math.max(-4.2, Math.min(2.0, this.zoomOffset + deltaHeight));
  }

  triggerDamageVignette() {
    this.hud.triggerDamageVignette();
  }

  triggerAbilityFlash() {
    this.hud.triggerAbilityFlash();
  }

  showAnnouncement(text, duration = 2.0) {
    this.hud.showAnnouncement(text, duration);
  }

  spawnFloatingText(x, y, z, text, kind = 'dmg') {
    this.hud.spawnFloatingText(x, y, z, text, kind);
  }

  addRunEssence(amount) {
    const mult = this.getDifficultySettings().essenceMult;
    this.runEssence += Math.round(amount * mult);
  }

  onEnemyKilled(enemy) {
    this.enemiesSlain += 1;
    this.combat.spawnParticles(enemy.x, 0.9, enemy.z, enemy.def.color, 12, 6, 1.15);
    this.combat.spawnShockwave(enemy.x, enemy.z, 1.4, enemy.def.accent, 0.24);

    // Drop Mana Orbs & Essence Shards
    const drops = enemy.def.manaDrops || 2;
    for (let i = 0; i < drops; i++) {
      this.combat.spawnPickup(enemy.x, enemy.z, 'mana', 11);
    }
    this.combat.spawnPickup(enemy.x, enemy.z, 'essence', enemy.def.essenceValue || 8);

    // Occasional health orb drop if player is hurt
    if (this.player.hp < this.player.maxHp && Math.random() < 0.14) {
      this.combat.spawnPickup(enemy.x, enemy.z, 'hp', 1);
    }
  }

  onBossDefeated(boss) {
    this.bossesDefeated += 1;
    this.enemiesSlain += 1;
    this.addRunEssence(boss.def.essenceReward);

    // Clear enemy bullets so player can't die after winning
    const active = this.combat.projectilePool.active;
    for (let i = active.length - 1; i >= 0; i--) {
      if (!active[i].fromPlayer) this.combat.projectilePool.releaseAt(i);
    }

    // Brief dramatic slow-motion + explosion burst
    this.slowMoTimer = 1.25;
    this.addShake(0.95);
    this.addZoomPunch(-3.5);
    this.sound.playBossDefeat();
    this.combat.spawnShockwave(boss.x, boss.z, 8.5, boss.def.accentHex, 0.7);
    this.combat.spawnParticles(boss.x, 1.5, boss.z, boss.def.primaryHex, 34, 9.5, 1.6);

    for (let i = 0; i < 6; i++) this.combat.spawnPickup(boss.x, boss.z, 'mana', 16);
    this.combat.spawnPickup(boss.x, boss.z, 'hp', 2);

    this.enemyManager.clearAll();
    this.dungeon.unlockClearRewards();

    // ALWAYS spawn an Ornate Boss Chest guaranteeing a Weapon!
    this.dungeon.spawnChest(boss.x, boss.z + 1.8, true);

    if (this.biomeIndex >= TOTAL_BIOMES - 1) {
      this.showAnnouncement('¡TODOS LOS TITANES HAN CAÍDO!', 2.6);
      this.pendingVictory = true;
      this.pendingEndgameTimer = 2.4;
    } else {
      this.showAnnouncement(`¡${boss.def.name} DERROTADO! · COFRE DE JEFE`, 2.5);
      this.sound.setMusicMode('sanctuary');
    }
  }

  _finishRun(victory) {
    const biomeName = `${getBiome(this.biomeIndex).name} (${this.biomeIndex + 1}-${this.levelIndex + 1})`;
    const bonusEssence = victory ? 140 : 0;
    const totalEssence = this.runEssence + Math.round(bonusEssence * this.getDifficultySettings().essenceMult);

    this.save.recordRun({
      victory,
      bossesDefeated: this.bossesDefeated,
      enemiesSlain: this.enemiesSlain,
      essenceEarned: totalEssence,
    });

    if (victory) this.sound.playVictory();
    else this.sound.playDefeat();
    this.sound.setMusicMode('sanctuary');

    this.screens.showEndgame({
      victory,
      godName: this.player.godConfig.name,
      biomeReached: biomeName,
      roomsCleared: this.roomsCleared,
      enemiesSlain: this.enemiesSlain,
      bossesDefeated: this.bossesDefeated,
      durationSec: this.runTime,
      essenceEarned: totalEssence,
    });
  }

  // ==================== CHEST LOOT (RANDOM NORMAL CHESTS vs GUARANTEED BOSS WEAPON) ====================
  _openChest(chest) {
    chest.opened = true;
    if (chest.mesh.userData.lid) chest.mesh.userData.lid.rotation.x = -1.1;
    if (chest.mesh.userData.glow) chest.mesh.userData.glow.visible = false;

    this.sound.playChestOpen();
    this.combat.spawnShockwave(chest.x, chest.z, 2.2, chest.isBossChest ? 0xff9f1c : 0xffd15c, 0.35);
    this.combat.spawnParticles(chest.x, 1.0, chest.z, 0xffd15c, 14, 5.5, 1.1);

    const equippedIds = this.player.weapons.filter(Boolean).map((w) => w.id);

    // Boss Chest: 100% GUARANTEES a higher-tier weapon!
    if (chest.isBossChest) {
      const weapon = rollChestWeapon(Math.min(2, this.biomeIndex + 1), equippedIds);
      for (let i = 0; i < 4; i++) this.combat.spawnPickup(chest.x, chest.z, 'mana', 14);
      this.screens.openChestWeaponModal(chest, weapon);
      return;
    }

    // Normal Chest: random roll between Mana orbs, Health Potion, Mana Potion, or Weapon!
    const roll = Math.random();
    if (roll < 0.30) {
      // 30% Weapon
      const weapon = rollChestWeapon(this.biomeIndex, equippedIds);
      this.screens.openChestWeaponModal(chest, weapon);
    } else if (roll < 0.56) {
      // 26% Health Potion dropped on floor
      this.dungeon.spawnGroundPotion('hp', chest.x, chest.z + 1.15);
      this.spawnFloatingText(chest.x, 2.0, chest.z, '¡Poción de Vida!', 'heal');
    } else if (roll < 0.80) {
      // 24% Mana Potion dropped on floor
      this.dungeon.spawnGroundPotion('mana', chest.x, chest.z + 1.15);
      this.spawnFloatingText(chest.x, 2.0, chest.z, '¡Poción de Maná!', 'mana');
    } else {
      // 20% Mana & Essence orb fountain
      for (let i = 0; i < 7; i++) this.combat.spawnPickup(chest.x, chest.z, 'mana', 12);
      this.combat.spawnPickup(chest.x, chest.z, 'essence', 18 + this.biomeIndex * 8);
      this.spawnFloatingText(chest.x, 2.0, chest.z, '¡Lluvia de Maná!', 'mana');
    }
  }

  // ==================== INTERACTABLES (CHESTS, POTIONS, GROUND WEAPONS, SHRINE, PORTAL) ====================
  _findNearestInteractable() {
    const p = this.player;
    const rad = PLAYER_CONFIG.INTERACT_RADIUS;

    // 1) Openable Chests
    for (const ch of this.dungeon.chests) {
      if (ch.unlocked && !ch.opened && dist2D(p.x, p.z, ch.x, ch.z) <= rad) {
        return {
          type: 'chest',
          target: ch,
          label: ch.isBossChest ? 'Abrir Cofre de Jefe (Arma)' : 'Abrir Cofre',
        };
      }
    }

    // 2) Collectible Ground Potions
    let bestPotion = null;
    let bestPotionDist = rad;
    for (const gp of this.dungeon.groundPotions) {
      const d = dist2D(p.x, p.z, gp.x, gp.z);
      if (d <= bestPotionDist) {
        bestPotionDist = d;
        bestPotion = gp;
      }
    }
    if (bestPotion) {
      const label =
        bestPotion.kind === 'hp'
          ? 'Beber Poción de Vida (+2 ♥)'
          : 'Beber Poción de Maná (+85 ✦)';
      return { type: 'ground_potion', target: bestPotion, label };
    }

    // 3) Dropped Ground Weapons (still usable!)
    let bestGround = null;
    let bestGroundDist = rad;
    for (const gw of this.dungeon.groundWeapons) {
      const d = dist2D(p.x, p.z, gw.x, gw.z);
      if (d <= bestGroundDist) {
        bestGroundDist = d;
        bestGround = gw;
      }
    }
    if (bestGround) {
      return {
        type: 'ground_weapon',
        target: bestGround,
        label: `Inspeccionar: ${bestGround.weapon.name}`,
      };
    }

    // 4) Healing Fountain
    if (this.dungeon.healShrine && !this.dungeon.healShrine.used) {
      const hs = this.dungeon.healShrine;
      if (dist2D(p.x, p.z, hs.x, hs.z) <= rad) {
        return { type: 'shrine', target: hs, label: 'Fuente Sagrada (+2 ♥ · +80 ✦)' };
      }
    }

    // 5) Level Advance Portal
    if (this.dungeon.portal && this.dungeon.portal.active) {
      const pt = this.dungeon.portal;
      if (dist2D(p.x, p.z, pt.x, pt.z) <= rad + 0.35) {
        const isNextBiome = this.levelIndex >= LEVELS_PER_BIOME - 1;
        return {
          type: 'portal',
          target: pt,
          label: isNextBiome
            ? `Portal al Bioma ${this.biomeIndex + 2}`
            : `Portal al Nivel ${this.biomeIndex + 1}-${this.levelIndex + 2}`,
        };
      }
    }

    return null;
  }

  _handleInteract(interactable) {
    if (!interactable) return;
    if (interactable.type === 'chest') {
      this._openChest(interactable.target);
    } else if (interactable.type === 'ground_potion') {
      const gp = interactable.target;
      if (gp.kind === 'hp') {
        if (this.player.hp >= this.player.maxHp) {
          this.spawnFloatingText(this.player.x, 2.0, this.player.z, 'Vida al máximo', 'info');
          return;
        }
        const gained = this.player.healHp(2);
        this.dungeon.removeGroundPotion(gp);
        this.sound.playHeal();
        this.combat.spawnShockwave(this.player.x, this.player.z, 2.0, 0xff4d6d, 0.3);
        this.spawnFloatingText(this.player.x, 2.2, this.player.z, `+${gained} VIDA ♥`, 'heal');
      } else {
        if (this.player.mana >= this.player.maxMana) {
          this.spawnFloatingText(this.player.x, 2.0, this.player.z, 'Maná al máximo', 'info');
          return;
        }
        const before = this.player.mana;
        this.player.addMana(85);
        const gained = Math.round(this.player.mana - before);
        this.dungeon.removeGroundPotion(gp);
        this.sound.playHeal();
        this.combat.spawnShockwave(this.player.x, this.player.z, 2.0, 0x9d6bff, 0.3);
        this.spawnFloatingText(this.player.x, 2.2, this.player.z, `+${gained} MANÁ ✦`, 'mana');
      }
    } else if (interactable.type === 'ground_weapon') {
      this.sound.playUiClick();
      this.screens.openGroundWeaponModal(interactable.target);
    } else if (interactable.type === 'shrine') {
      const hs = interactable.target;
      hs.used = true;
      hs.orb.visible = false;
      this.player.healHp(2);
      this.player.shield = this.player.maxShield;
      this.player.addMana(80);
      this.sound.playHeal();
      this.combat.spawnShockwave(hs.x, hs.z, 3.2, 0x42f59b, 0.45);
      this.spawnFloatingText(this.player.x, 2.2, this.player.z, '+2 VIDA · +80 ✦', 'heal');
    } else if (interactable.type === 'portal') {
      this.sound.playAbilityCast();
      // Refill shield & some mana between levels
      this.player.shield = this.player.maxShield;
      this.player.addMana(Math.round(this.player.maxMana * 0.25));

      if (this.levelIndex < LEVELS_PER_BIOME - 1) {
        this._startFloor(this.biomeIndex, this.levelIndex + 1, false);
      } else if (this.biomeIndex < TOTAL_BIOMES - 1) {
        this._startFloor(this.biomeIndex + 1, 0, false);
      }
    }
  }

  // ==================== FIXED-TIMESTEP MAIN LOOP ====================
  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));

    const rawDt = Math.min(MAX_FRAME_DT, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;

    // Handle global Pause / Modal hotkeys
    if (this.input.pausePressed) {
      if (this.state === GAME_STATES.PLAYING || this.state === GAME_STATES.PAUSED) {
        this.togglePause();
      } else if (this.state === GAME_STATES.CHEST_MODAL) {
        this.screens.closeChestModal();
      }
      this.input.consumeFrameFlags();
    } else if (this.state === GAME_STATES.CHEST_MODAL && this.input.interactPressed) {
      this.screens._confirmWeaponEquip(false);
      this.input.consumeFrameFlags();
    }

    if (this.state === GAME_STATES.TITLE || this.state === GAME_STATES.SANCTUARY) {
      this.sanctuary.update(rawDt);
      this._updateMenuCamera(rawDt);
      this.renderer.render(this.scene, this.camera);
      this.input.consumeFrameFlags();
      return;
    }

    if (this.state === GAME_STATES.PLAYING) {
      let timeScale = 1.0;
      if (this.slowMoTimer > 0) {
        this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
        timeScale = 0.28;
      }

      this.accumulator += rawDt * timeScale;
      while (this.accumulator >= FIXED_DT) {
        this._fixedUpdate(FIXED_DT);
        this.accumulator -= FIXED_DT;
      }

      if (this.pendingEndgameTimer > 0) {
        this.pendingEndgameTimer -= rawDt;
        if (this.pendingEndgameTimer <= 0) {
          this._finishRun(this.pendingVictory);
        }
      }

      this._updateGameplayCamera(rawDt);
    }

    this.renderer.render(this.scene, this.camera);
  }

  _fixedUpdate(dt) {
    this.elapsedTime += dt;
    this.runTime += dt;
    if (this.doorCooldown > 0) this.doorCooldown -= dt;

    this.input.update(dt);

    const diff = this.getDifficultySettings();
    const enemies = this.enemyManager.enemies;
    const boss = this.bossController.boss;

    this.player.update(dt, this.input, this.dungeon, enemies, boss, this);
    this.enemyManager.update(dt, this.player, this.dungeon, diff, this);
    this.bossController.update(dt, this.player, this.dungeon, diff, this);
    this.dungeon.trapManager.update(dt, this.elapsedTime, this.player, enemies, boss, this.dungeon, this);
    this.combat.update(dt);
    this.dungeon.update(dt, this.elapsedTime);

    // Check room clear condition -> unlocks doors and rewards!
    if (!this.dungeon.cleared) {
      const aliveCount = this.enemyManager.getAliveCount() + (boss && boss.alive ? 1 : 0);
      if (aliveCount === 0) {
        this.roomsCleared += 1;
        this.addRunEssence(14 + this.biomeIndex * 8 + this.levelIndex * 4);
        this.dungeon.unlockClearRewards();
        if (!this.dungeon.isBossRoom) {
          this.sound.playChestOpen();
          this.showAnnouncement(
            this.dungeon.portal ? '¡PORTAL ACTIVADO!' : '¡SALA DESPEJADA!',
            1.6
          );
        }
      }
    }

    // Seamless doorway transition between rooms (ONLY when doors are unlocked!)
    if (this.doorCooldown <= 0 && !this.dungeon.doorsLocked && this.player.alive) {
      const doorHit = this.dungeon.checkDoorTransition(this.player);
      if (doorHit) {
        const nextRoom = this.floorMap.moveTo(doorHit.targetKey);
        if (nextRoom) {
          this._enterRoomNode(nextRoom, OPPOSITE_DIR[doorHit.dir], false);
          this.input.consumeFrameFlags();
          return;
        }
      }
    }

    // Check player defeat
    if (!this.player.alive && this.pendingEndgameTimer <= 0) {
      this.pendingVictory = false;
      this.pendingEndgameTimer = 1.25;
    }

    // Check interactables
    const near = this.player.alive ? this._findNearestInteractable() : null;
    if (near && this.input.interactPressed) {
      this._handleInteract(near);
    }

    this.hud.update(
      dt,
      this.player,
      this.dungeon,
      enemies,
      boss,
      near ? near.label : null,
      this.runEssence,
      diff.label
    );
    this.touchControls.syncVisibility(this.state, Boolean(near));

    this.input.consumeFrameFlags();
  }

  _updateMenuCamera(dt) {
    const t = performance.now() * 0.00032;
    const isTitle = this.state === GAME_STATES.TITLE;
    const narrow = window.innerWidth < 900;

    // Frame the floating Olympus diorama cleanly on the right with headroom below the top bar!
    const targetX = narrow ? 0.0 : isTitle ? -2.35 + Math.sin(t) * 0.42 : -2.52;
    const targetY = narrow ? 5.8 : isTitle ? 5.20 : 5.15;
    const targetZ = narrow ? 11.0 : isTitle ? 9.75 : 9.60;
    const lookX = narrow ? 0.0 : isTitle ? -2.25 : -2.42;
    const lookY = isTitle ? 1.35 : 1.36;

    this.camera.position.x = damp(this.camera.position.x, targetX, 6, dt);
    this.camera.position.y = damp(this.camera.position.y, targetY, 6, dt);
    this.camera.position.z = damp(this.camera.position.z, targetZ, 6, dt);
    this.camera.lookAt(lookX, lookY, 0.1);
  }

  _updateGameplayCamera(dt) {
    this.zoomOffset = damp(this.zoomOffset, 0, CAMERA_CONFIG.ZOOM_SMOOTH, dt);
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.4);

    const leadX = Math.cos(this.player.aimAngle) * CAMERA_CONFIG.AIM_LEAD;
    const leadZ = Math.sin(this.player.aimAngle) * CAMERA_CONFIG.AIM_LEAD;

    const desiredLookX = this.player.x + leadX;
    const desiredLookZ = this.player.z + leadZ;

    this.camLook.x = damp(this.camLook.x, desiredLookX, CAMERA_CONFIG.FOLLOW_SMOOTH, dt);
    this.camLook.z = damp(this.camLook.z, desiredLookZ, CAMERA_CONFIG.FOLLOW_SMOOTH, dt);

    const bossZoom = this.dungeon.isBossRoom ? 2.4 : 0;
    const targetHeight = CAMERA_CONFIG.HEIGHT + bossZoom + this.zoomOffset;
    const targetDepth = CAMERA_CONFIG.DEPTH_OFFSET + bossZoom * 0.72 + this.zoomOffset * 0.65;

    this.camPos.x = damp(this.camPos.x, this.camLook.x, CAMERA_CONFIG.FOLLOW_SMOOTH, dt);
    this.camPos.y = damp(this.camPos.y, targetHeight, CAMERA_CONFIG.ZOOM_SMOOTH, dt);
    this.camPos.z = damp(this.camPos.z, this.camLook.z + targetDepth, CAMERA_CONFIG.ZOOM_SMOOTH, dt);

    const shakeX = (Math.random() - 0.5) * this.shakeIntensity * 0.9;
    const shakeZ = (Math.random() - 0.5) * this.shakeIntensity * 0.9;

    this.camera.position.set(this.camPos.x + shakeX, this.camPos.y, this.camPos.z + shakeZ);
    this.camera.lookAt(this.camLook.x, 0.4, this.camLook.z);
  }
}
