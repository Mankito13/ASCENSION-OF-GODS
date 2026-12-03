// Master Game Engine: Three.js Scene/Camera (~55° elevation, smooth follow, aim lead, dynamic zoom, shake),
// Fixed-Timestep Loop, Slow-Motion Boss Kill Cam, Clean State Transitions & Zero-Leak Resets.

import * as THREE from 'three';
import {
  GAME_STATES,
  FIXED_DT,
  MAX_FRAME_DT,
  CAMERA_CONFIG,
  DIFFICULTY_SETTINGS,
  PLAYER_CONFIG,
  ROOMS_PER_BIOME,
  TOTAL_BIOMES,
} from './constants.js';
import { damp, dist2D } from './math.js';
import { SaveManager } from './storage.js';
import { InputManager } from './input.js';
import { SoundEngine } from '../audio/soundEngine.js';
import { getBiome } from '../world/biomes.js';
import { SanctuaryScene } from '../world/sanctuary.js';
import { DungeonRoom } from '../world/dungeon.js';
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
    this.roomIndex = 0;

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

    this.elapsedTime = 0;
    this.accumulator = 0;
    this.lastFrameTime = performance.now();

    this._initThree();

    this.input = new InputManager(this.canvas, this.camera);
    this.sanctuary = new SanctuaryScene();
    this.scene.add(this.sanctuary.group);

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
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x11172b);
    this.scene.fog = new THREE.FogExp2(0x11172b, 0.015);

    this.camera = new THREE.PerspectiveCamera(
      CAMERA_CONFIG.BASE_FOV,
      window.innerWidth / window.innerHeight,
      0.5,
      120
    );
    this.camera.position.copy(this.camPos);

    this.ambientLight = new THREE.HemisphereLight(0xcce6ff, 0x262040, 1.15);
    this.scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4d6, 1.55);
    this.sunLight.position.set(14, 28, 12);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 70;
    const d = 22;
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

  enterTitle() {
    this._cleanupActiveRunWorld();
    const sel = this.save.data.selectedGod;
    const prog = this.save.getGodProgress(sel);
    this.sanctuary.setGod(sel, prog.weaponUpgraded);
    this.sanctuary.group.visible = true;
    this.scene.background.setHex(0x10162d);
    this.scene.fog.color.setHex(0x10162d);
    this.sound.setMusicMode('sanctuary');
    this.setState(GAME_STATES.TITLE);
  }

  enterSanctuary() {
    this._cleanupActiveRunWorld();
    const sel = this.save.data.selectedGod;
    const prog = this.save.getGodProgress(sel);
    this.sanctuary.setGod(sel, prog.weaponUpgraded);
    this.sanctuary.group.visible = true;
    this.scene.background.setHex(0x131b38);
    this.scene.fog.color.setHex(0x131b38);
    this.sound.setMusicMode('sanctuary');
    this.setState(GAME_STATES.SANCTUARY);
  }

  _cleanupActiveRunWorld() {
    this.combat.clearAll();
    this.enemyManager.clearAll();
    this.bossController.clear();
    this.dungeon.clearScene();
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
    this.roomIndex = 0;
    this.runTime = 0;
    this.runEssence = 0;
    this.roomsCleared = 0;
    this.enemiesSlain = 0;
    this.bossesDefeated = 0;
    this.pendingEndgameTimer = 0;
    this.pendingVictory = false;

    const godId = this.save.data.selectedGod;
    const prog = this.save.getGodProgress(godId);

    this._loadRoom(0, 0, true, godId, prog.level, prog.weaponUpgraded);
    this.setState(GAME_STATES.PLAYING);
  }

  _loadRoom(biomeIdx, roomIdx, isFirstRoom = false, godId = null, level = 1, weaponUpgraded = false) {
    this.biomeIndex = biomeIdx;
    this.roomIndex = roomIdx;

    this.combat.clearAll();
    this.enemyManager.clearAll();
    this.bossController.clear();

    const biome = getBiome(biomeIdx);
    this.scene.background.setHex(biome.skyHex);
    this.scene.fog.color.setHex(biome.fogHex);
    this.ambientLight.color.setHex(biome.ambientHex);
    this.sunLight.color.setHex(biome.sunHex);

    const equippedIds = isFirstRoom
      ? []
      : this.player.weapons.filter(Boolean).map((w) => w.id);

    this.dungeon.build(biomeIdx, roomIdx, equippedIds);

    if (isFirstRoom) {
      this.player.initForRun(godId, level, weaponUpgraded, this.dungeon.playerSpawn);
    } else {
      this.player.x = this.dungeon.playerSpawn.x;
      this.player.z = this.dungeon.playerSpawn.z;
      this.player.group.position.set(this.player.x, 0, this.player.z);
      // Small breathing refill between rooms: restore Shield + 20% Mana
      this.player.shield = this.player.maxShield;
      this.player.addMana(Math.round(this.player.maxMana * 0.2));
    }

    // Snap camera near player immediately
    this.camLook.set(this.player.x, 0, this.player.z);
    this.camPos.set(this.player.x, CAMERA_CONFIG.HEIGHT, this.player.z + CAMERA_CONFIG.DEPTH_OFFSET);

    const diff = this.getDifficultySettings();
    if (this.dungeon.isBossRoom) {
      const boss = this.bossController.spawnBoss(biomeIdx, this.dungeon, diff);
      this.sound.setMusicMode('boss');
      this.showAnnouncement(`⚠ ${boss.def.name}`, 2.6);
      this.addZoomPunch(-2.8);
    } else {
      this.enemyManager.spawnRoomEnemies(this.dungeon, biomeIdx, roomIdx, diff);
      this.sound.setMusicMode('combat');
      this.showAnnouncement(`${biome.shortName.toUpperCase()} · SALA ${roomIdx + 1}`, 1.8);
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

    // Clear enemy bullets so player can't die after winning!
    const active = this.combat.projectilePool.active;
    for (let i = active.length - 1; i >= 0; i--) {
      if (!active[i].fromPlayer) this.combat.projectilePool.releaseAt(i);
    }

    // Brief dramatic slow-motion + explosion burst!
    this.slowMoTimer = 1.25;
    this.addShake(0.95);
    this.addZoomPunch(-3.5);
    this.sound.playBossDefeat();
    this.combat.spawnShockwave(boss.x, boss.z, 8.5, boss.def.accentHex, 0.7);
    this.combat.spawnParticles(boss.x, 1.5, boss.z, boss.def.primaryHex, 34, 9.5, 1.6);

    // Drop generous loot & healing orb
    for (let i = 0; i < 6; i++) this.combat.spawnPickup(boss.x, boss.z, 'mana', 16);
    this.combat.spawnPickup(boss.x, boss.z, 'hp', 2);

    // Kill leftover boss minions cleanly
    this.enemyManager.clearAll();
    this.dungeon.unlockClearRewards();

    if (this.biomeIndex >= TOTAL_BIOMES - 1) {
      this.showAnnouncement('¡TODOS LOS TITANES HAN CAÍDO!', 2.5);
      this.pendingVictory = true;
      this.pendingEndgameTimer = 2.1;
    } else {
      const equippedIds = this.player.weapons.filter(Boolean).map((w) => w.id);
      this.dungeon.spawnBonusChest(boss.x, boss.z + 1.5, this.biomeIndex + 1, equippedIds);
      this.showAnnouncement(`¡${boss.def.name} DERROTADO!`, 2.4);
      this.sound.setMusicMode('sanctuary');
    }
  }

  _finishRun(victory) {
    const biomeName = getBiome(this.biomeIndex).name;
    const bonusEssence = victory ? 120 : 0;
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

  // ==================== INTERACTABLES (CHESTS, GROUND WEAPONS, HEAL SHRINE, PORTAL) ====================
  _findNearestInteractable() {
    const p = this.player;
    const rad = PLAYER_CONFIG.INTERACT_RADIUS;

    // 1) Openable Weapon Chests
    for (const ch of this.dungeon.chests) {
      if (ch.unlocked && !ch.opened && dist2D(p.x, p.z, ch.x, ch.z) <= rad) {
        return { type: 'chest', target: ch, label: 'Abrir Cofre de Arma' };
      }
    }

    // 2) Dropped Ground Weapons (still usable!)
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

    // 3) Pre-boss Healing Fountain
    if (this.dungeon.healShrine && !this.dungeon.healShrine.used) {
      const hs = this.dungeon.healShrine;
      if (dist2D(p.x, p.z, hs.x, hs.z) <= rad) {
        return { type: 'shrine', target: hs, label: 'Fuente Sagrada (+2 Vida · +Maná)' };
      }
    }

    // 4) Advance Portal
    if (this.dungeon.portal && this.dungeon.portal.active) {
      const pt = this.dungeon.portal;
      if (dist2D(p.x, p.z, pt.x, pt.z) <= rad + 0.35) {
        const isNextBiome = this.roomIndex >= ROOMS_PER_BIOME - 1;
        return {
          type: 'portal',
          target: pt,
          label: isNextBiome ? 'Siguiente Bioma' : 'Siguiente Sala',
        };
      }
    }

    return null;
  }

  _handleInteract(interactable) {
    if (!interactable) return;
    if (interactable.type === 'chest') {
      this.sound.playChestOpen();
      this.screens.openChestModal(interactable.target);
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
      if (this.roomIndex < ROOMS_PER_BIOME - 1) {
        this._loadRoom(this.biomeIndex, this.roomIndex + 1, false);
      } else if (this.biomeIndex < TOTAL_BIOMES - 1) {
        this._loadRoom(this.biomeIndex + 1, 0, false);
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
      // Brief slow-motion upon boss defeat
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

      // Post-defeat or Victory delay timer (runs in real time)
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

    this.input.update(dt);

    const diff = this.getDifficultySettings();
    const enemies = this.enemyManager.enemies;
    const boss = this.bossController.boss;

    this.player.update(dt, this.input, this.dungeon, enemies, boss, this);
    this.enemyManager.update(dt, this.player, this.dungeon, diff, this);
    this.bossController.update(dt, this.player, this.dungeon, diff, this);
    this.combat.update(dt);
    this.dungeon.update(dt, this.elapsedTime);

    // Check room clear condition
    if (!this.dungeon.cleared) {
      const aliveCount = this.enemyManager.getAliveCount() + (boss && boss.alive ? 1 : 0);
      if (aliveCount === 0) {
        this.roomsCleared += 1;
        this.addRunEssence(15 + this.biomeIndex * 10);
        this.dungeon.unlockClearRewards();
        if (!this.dungeon.isBossRoom) {
          this.sound.playChestOpen();
          this.showAnnouncement('¡SALA DESPEJADA!', 1.6);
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
    const t = performance.now() * 0.0003;
    const isTitle = this.state === GAME_STATES.TITLE;
    // Slight X offset in Sanctuary centers the 3D God squarely between the left/right panels
    const targetX = isTitle ? Math.sin(t) * 2.0 : 0.25;
    const targetY = isTitle ? 4.4 : 3.4;
    const targetZ = isTitle ? 8.8 : 7.4;
    const lookX = isTitle ? 0 : 0.25;

    this.camera.position.x = damp(this.camera.position.x, targetX, 5, dt);
    this.camera.position.y = damp(this.camera.position.y, targetY, 5, dt);
    this.camera.position.z = damp(this.camera.position.z, targetZ, 5, dt);
    this.camera.lookAt(lookX, 1.55, 0);
  }

  _updateGameplayCamera(dt) {
    // Decay zoom punch & screen shake smoothly
    this.zoomOffset = damp(this.zoomOffset, 0, CAMERA_CONFIG.ZOOM_SMOOTH, dt);
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.4);

    // Subtle aim lead toward player's aim direction
    const leadX = Math.cos(this.player.aimAngle) * CAMERA_CONFIG.AIM_LEAD;
    const leadZ = Math.sin(this.player.aimAngle) * CAMERA_CONFIG.AIM_LEAD;

    const desiredLookX = this.player.x + leadX;
    const desiredLookZ = this.player.z + leadZ;

    this.camLook.x = damp(this.camLook.x, desiredLookX, CAMERA_CONFIG.FOLLOW_SMOOTH, dt);
    this.camLook.z = damp(this.camLook.z, desiredLookZ, CAMERA_CONFIG.FOLLOW_SMOOTH, dt);

    // Boss room pulls camera slightly back for bullet-hell readability
    const bossZoom = this.dungeon.isBossRoom ? 2.4 : 0;
    const targetHeight = CAMERA_CONFIG.HEIGHT + bossZoom + this.zoomOffset;
    const targetDepth = CAMERA_CONFIG.DEPTH_OFFSET + bossZoom * 0.72 + this.zoomOffset * 0.65;

    this.camPos.x = damp(this.camPos.x, this.camLook.x, CAMERA_CONFIG.FOLLOW_SMOOTH, dt);
    this.camPos.y = damp(this.camPos.y, targetHeight, CAMERA_CONFIG.ZOOM_SMOOTH, dt);
    this.camPos.z = damp(this.camPos.z, this.camLook.z + targetDepth, CAMERA_CONFIG.FOLLOW_SMOOTH, dt);

    const shakeX = (Math.random() - 0.5) * this.shakeIntensity * 0.9;
    const shakeZ = (Math.random() - 0.5) * this.shakeIntensity * 0.9;

    this.camera.position.set(this.camPos.x + shakeX, this.camPos.y, this.camPos.z + shakeZ);
    this.camera.lookAt(this.camLook.x, 0.4, this.camLook.z);
  }
}
