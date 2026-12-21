// Procedural Multi-Room Dungeon Floor Generator (Connected Graph + Fog of War + Room Persistence)
// Each Biome has 3 Levels: X-1, X-2 (5-6 random rooms + Portal), and X-3 (4-5 random rooms + Boss Arena).

import { ROOM_TYPES, LEVELS_PER_BIOME, TIER4_BIOME_INDEX } from '../core/constants.js';
import { randInt, pickRandom } from '../core/math.js';
import { getWeaponById } from '../data/weapons.js';

const DIR_DELTAS = [
  { dir: 'N', opp: 'S', dx: 0, dy: -1 },
  { dir: 'S', opp: 'N', dx: 0, dy: 1 },
  { dir: 'E', opp: 'W', dx: 1, dy: 0 },
  { dir: 'W', opp: 'E', dx: -1, dy: 0 },
];

export class FloorMap {
  constructor() {
    this.biomeIndex = 0;
    this.levelIndex = 0; // 0, 1, 2 (0 & 1 = portal floors, 2 = boss floor; Tier 4 has minibosses on 0 & 1 + boss on 2)
    this.isBossLevel = false;
    this.rooms = new Map(); // key "gx,gy" -> roomNode
    this.startKey = '0,0';
    this.currentKey = '0,0';
  }

  keyOf(gx, gy) {
    return `${gx},${gy}`;
  }

  generate(biomeIndex, levelIndex) {
    this.biomeIndex = biomeIndex;
    this.levelIndex = levelIndex;
    this.isBossLevel = levelIndex === LEVELS_PER_BIOME - 1 || biomeIndex === TIER4_BIOME_INDEX;
    this.rooms.clear();

    const targetRoomCount = this.isBossLevel ? randInt(7, 9) : randInt(8, 10);

    // Random spanning tree expansion from (0, 0) within a compact 5x5 coordinate bound [-2..2]
    const nodes = new Map();
    const createNode = (gx, gy, dist) => ({
      key: this.keyOf(gx, gy),
      gx,
      gy,
      distFromStart: dist,
      type: ROOM_TYPES.COMBAT,
      doors: { N: null, S: null, E: null, W: null },
      visited: false,
      revealed: false,
      cleared: false,
      layoutVariant: randInt(0, 3),
      // Persistent room contents saved when player leaves and re-enters
      initializedContents: false,
      cratesState: null,      // Array of booleans (alive)
      trapsData: null,        // Persistent room traps state (destroyed/detonated preserved!)
      chestsData: [],         // [{ x, z, isBossChest, opened, unlocked }]
      groundWeaponsData: [],  // [{ x, z, weapon }]
      groundPotionsData: [],  // [{ x, z, kind }]
      shopItems: null,        // Merchant pedestals state for SHOP rooms
      altarData: null,        // Risk Altar state { used } for ALTAR rooms
      challengeData: null,    // Blood Challenge multi-wave state { wave, totalWaves, resolved } for CHALLENGE rooms
      eliteTrapData: null,    // Elite + Dense Traps room state { wave, totalWaves, resolved } for ELITE_TRAP rooms
      structureData: null,    // Destructible Mana Crystal / Gold Statue state { kind, alive }
      totalWaves: null,       // Rolled wave count (1–4 COMBAT/PORTAL, 2–4 CHALLENGE, 1–2 ELITE_TRAP)
      blessingAltarData: null,// Blessing Altar state { x, z, used, minRarity }
      healShrineUsed: false,
      hasHealShrine: false,
    });

    const startNode = createNode(0, 0, 0);
    startNode.type = ROOM_TYPES.START;
    startNode.cleared = true;
    startNode.visited = true;
    startNode.revealed = true;
    nodes.set(startNode.key, startNode);

    const frontier = [startNode];
    let guard = 0;

    while (nodes.size < targetRoomCount && guard < 150) {
      guard++;
      // Prefer branching moderately so maps feel explorative like Soul Knight
      const base = Math.random() < 0.62 ? frontier[frontier.length - 1] : pickRandom(frontier);
      const shuffled = [...DIR_DELTAS].sort(() => Math.random() - 0.5);

      for (const d of shuffled) {
        const nx = base.gx + d.dx;
        const ny = base.gy + d.dy;
        if (Math.abs(nx) > 2 || Math.abs(ny) > 2) continue;
        const nKey = this.keyOf(nx, ny);
        if (nodes.has(nKey)) continue;

        const nextNode = createNode(nx, ny, base.distFromStart + 1);
        base.doors[d.dir] = nKey;
        nextNode.doors[d.opp] = base.key;
        nodes.set(nKey, nextNode);
        frontier.push(nextNode);
        break;
      }
    }

    // Add 1 occasional loop corridor between adjacent combat rooms for non-linear exploration
    const allList = [...nodes.values()];
    for (const node of allList) {
      if (node.type === ROOM_TYPES.START) continue;
      for (const d of DIR_DELTAS) {
        if (node.doors[d.dir]) continue;
        const nKey = this.keyOf(node.gx + d.dx, node.gy + d.dy);
        const neighbor = nodes.get(nKey);
        if (neighbor && neighbor.type !== ROOM_TYPES.START && Math.random() < 0.14) {
          node.doors[d.dir] = nKey;
          neighbor.doors[d.opp] = node.key;
        }
      }
    }

    // Pick the farthest room from Start as the Portal Room (X-1 / X-2) or Boss Arena (X-3)
    const nonStart = allList.filter((n) => n.key !== startNode.key);
    nonStart.sort((a, b) => b.distFromStart - a.distFromStart);

    const endNode = nonStart[0];
    endNode.type = this.isBossLevel ? ROOM_TYPES.BOSS : ROOM_TYPES.PORTAL;

    // Assign Special Side-Rooms probabilistically while ALWAYS keeping at least 2 pure COMBAT rooms!
    const pickSpecialCandidate = (excludedSet) => {
      const cands = nonStart.filter((n) => !excludedSet.has(n.key));
      if (cands.length <= 2) return null; // Preserve at least 2 pure combat rooms
      const deadEnds = cands.filter((n) => Object.values(n.doors).filter(Boolean).length === 1);
      return deadEnds.length > 0 ? pickRandom(deadEnds) : pickRandom(cands);
    };

    const reserved = new Set([startNode.key, endNode.key]);

    // 1) Treasure Room (Always on Boss floors for Healing Fountain; 82% on normal floors)
    if (this.isBossLevel || Math.random() < 0.82) {
      const tNode = pickSpecialCandidate(reserved);
      if (tNode) {
        reserved.add(tNode.key);
        tNode.type = ROOM_TYPES.TREASURE;
        tNode.cleared = true;
        if (this.isBossLevel) {
          tNode.hasHealShrine = true;
        }
      }
    }

    // 2) Shuffle probabilistic special rooms so every type has fair independent odds while keeping >= 2 COMBAT rooms!
    const specialDefs = [
      { type: ROOM_TYPES.SHOP, chance: 0.58, cleared: true },
      { type: ROOM_TYPES.ALTAR, chance: 0.48, cleared: true },
      { type: ROOM_TYPES.CHALLENGE, chance: 0.54, cleared: false },
      { type: ROOM_TYPES.ELITE_TRAP, chance: 0.44, cleared: false },
      { type: ROOM_TYPES.MANA_ROOM, chance: 0.42, cleared: true },
      { type: ROOM_TYPES.GOLD_ROOM, chance: 0.42, cleared: true },
    ].sort(() => Math.random() - 0.5);

    for (const sd of specialDefs) {
      if (Math.random() >= sd.chance) continue;
      const node = pickSpecialCandidate(reserved);
      if (!node) break;
      reserved.add(node.key);
      node.type = sd.type;
      node.cleared = sd.cleared;
      if (sd.type === ROOM_TYPES.CHALLENGE) {
        node.challengeData = { wave: 0, totalWaves: null, resolved: false };
      } else if (sd.type === ROOM_TYPES.ELITE_TRAP) {
        node.eliteTrapData = { wave: 0, totalWaves: null, resolved: false };
      } else if (sd.type === ROOM_TYPES.MANA_ROOM) {
        node.structureData = { kind: 'mana', alive: true };
      } else if (sd.type === ROOM_TYPES.GOLD_ROOM) {
        node.structureData = { kind: 'gold', alive: true };
      }
    }

    // Reveal adjacent rooms connected to Start (Fog of War shows "?" on adjacent rooms)
    this.rooms = nodes;
    this.startKey = startNode.key;
    this.currentKey = startNode.key;
    this._revealNeighbors(startNode);
  }

  /**
   * Generates a handcrafted, predetermined 8-room Playable Tutorial Dungeon showcasing EVERY core mechanic:
   *  1) (0,0)   START        — Movement, Shooting, Divine Ability & Breakable Crates
   *  2) (0,-1)  TREASURE     — Chests, Weapon Swapping (ground weapon) & HP/Mana Potions
   *  3) (1,-1)  GOLD_ROOM    — Destructible Gold Statue (drops real coins for Merchant!)
   *  4) (1,-2)  MANA_ROOM    — Destructible Mana Crystal
   *  5) (0,-2)  SHOP         — Dungeon Merchant (buy items with real run gold!)
   *  6) (-1,-2) ALTAR        — Blood Risk Altar (left) + Divine Relics/Blessings Altar (right)
   *  7) (-1,-1) TRAPS        — Spikes, Destructible Dart Totem & Shootable Unstable Fire Rune
   *  8) (-2,-1) COMBAT/END   — Real 4-enemy Combat Trial + Tutorial Graduation Portal!
   */
  generateTutorial() {
    this.biomeIndex = 0;
    this.levelIndex = 0;
    this.isBossLevel = false;
    this.rooms.clear();

    const nodes = new Map();
    const makeNode = (gx, gy, dist, type, extra = {}) => ({
      key: this.keyOf(gx, gy),
      gx,
      gy,
      distFromStart: dist,
      type,
      doors: { N: null, S: null, E: null, W: null },
      visited: false,
      revealed: true, // Reveal full tutorial path cleanly on minimap!
      cleared: true,
      layoutVariant: 0,
      initializedContents: true,
      cratesState: null,
      trapsData: null,
      chestsData: [],
      groundWeaponsData: [],
      groundPotionsData: [],
      shopItems: null,
      altarData: null,
      challengeData: null,
      eliteTrapData: null,
      structureData: null,
      totalWaves: 1,
      blessingAltarData: null,
      healShrineUsed: false,
      hasHealShrine: false,
      isTutorialRoom: true,
      tutorialSigns: [],
      tutorialNextDir: null,
      ...extra,
    });

    const link = (a, dir, opp, b) => {
      a.doors[dir] = b.key;
      b.doors[opp] = a.key;
    };

    const practiceWeapon = getWeaponById('w_solar_spear') || getWeaponById('w_glacier_longbow');

    // Room 1: Movement, Shooting & Divine Ability
    const r1 = makeNode(0, 0, 0, ROOM_TYPES.START, {
      visited: true,
      tutorialNextDir: 'N',
      tutorialSigns: [{ id: 'welcome_move', x: 0.0, z: -2.4 }],
    });

    // Room 2: Chests, Weapon Swapping & HP/Mana Potions
    const r2 = makeNode(0, -1, 1, ROOM_TYPES.TREASURE, {
      tutorialNextDir: 'E',
      chestsData: [{ x: -5.2, z: -0.2, isBossChest: false, opened: false, unlocked: true }],
      groundWeaponsData: practiceWeapon ? [{ x: 0.0, z: 0.4, weapon: { ...practiceWeapon } }] : [],
      groundPotionsData: [
        { x: 5.0, z: -0.7, kind: 'hp' },
        { x: 5.0, z: 1.5, kind: 'mana' },
      ],
      tutorialSigns: [
        { id: 'chests', x: -5.2, z: -3.0 },
        { id: 'weapon_swap', x: 0.0, z: -2.8 },
        { id: 'potions', x: 5.0, z: -3.0 },
      ],
    });

    // Room 3: Destructible Gold Statue
    const r3 = makeNode(1, -1, 2, ROOM_TYPES.GOLD_ROOM, {
      tutorialNextDir: 'N',
      structureData: { kind: 'gold', alive: true },
      tutorialSigns: [{ id: 'gold_statue', x: -4.2, z: -2.6 }],
    });

    // Room 4: Destructible Mana Crystal
    const r4 = makeNode(1, -2, 3, ROOM_TYPES.MANA_ROOM, {
      tutorialNextDir: 'W',
      structureData: { kind: 'mana', alive: true },
      tutorialSigns: [{ id: 'mana_crystal', x: 4.2, z: -2.6 }],
    });

    // Room 5: Dungeon Merchant
    const r5 = makeNode(0, -2, 4, ROOM_TYPES.SHOP, {
      tutorialNextDir: 'W',
      tutorialSigns: [{ id: 'merchant', x: 0.0, z: 3.4 }],
    });

    // Room 6: Blood Altar (left) + Divine Relics/Blessings Altar (right)
    const r6 = makeNode(-1, -2, 5, ROOM_TYPES.ALTAR, {
      tutorialNextDir: 'S',
      tutorialRiskAltarX: -4.0,
      altarData: { used: false },
      blessingAltarData: { x: 4.0, z: 0.0, minRarity: 'rare', used: false, preferImmunity: false },
      tutorialSigns: [
        { id: 'blood_altar', x: -4.0, z: -3.0 },
        { id: 'relics_blessings', x: 4.0, z: -3.0 },
      ],
    });

    // Room 7: Traps & Shootable Elemental Runes (doors stay open while traps remain live!)
    const r7 = makeNode(-1, -1, 6, ROOM_TYPES.COMBAT, {
      cleared: true,
      tutorialNextDir: 'W',
      tutorialTrapsRoom: true,
      tutorialKeepTrapsActive: true,
      trapsData: [
        { type: 'spikes', x: 0.0, z: -1.8, alive: true, phase: 0.2 },
        { type: 'unstable_fire_rune', x: -4.0, z: 1.5, alive: true, phase: 0.0 },
        { type: 'dart_totem', x: 3.8, z: 1.5, dir: 'W', alive: true, phase: 0.5 },
      ],
      tutorialSigns: [{ id: 'traps', x: 0.0, z: 3.6 }],
    });

    // Room 8: Final Combat Trial (4 enemies) + Graduation Portal
    const r8 = makeNode(-2, -1, 7, ROOM_TYPES.PORTAL, {
      cleared: false,
      tutorialCombatRoom: true,
      tutorialPortalFinish: true,
      trapsData: [], // Clean open combat arena for final practice
      tutorialSigns: [{ id: 'combat_trial', x: 4.6, z: -3.0 }],
    });

    link(r1, 'N', 'S', r2);
    link(r2, 'E', 'W', r3);
    link(r3, 'N', 'S', r4);
    link(r4, 'W', 'E', r5);
    link(r5, 'W', 'E', r6);
    link(r6, 'S', 'N', r7);
    link(r7, 'W', 'E', r8);

    for (const r of [r1, r2, r3, r4, r5, r6, r7, r8]) {
      nodes.set(r.key, r);
    }

    this.rooms = nodes;
    this.startKey = r1.key;
    this.currentKey = r1.key;
  }

  getCurrentRoom() {
    return this.rooms.get(this.currentKey);
  }

  moveTo(roomKey) {
    const room = this.rooms.get(roomKey);
    if (!room) return null;
    this.currentKey = roomKey;
    room.visited = true;
    room.revealed = true;
    this._revealNeighbors(room);
    return room;
  }

  _revealNeighbors(room) {
    for (const neighborKey of Object.values(room.doors)) {
      if (!neighborKey) continue;
      const nb = this.rooms.get(neighborKey);
      if (nb) nb.revealed = true;
    }
  }

  getAllRooms() {
    return [...this.rooms.values()];
  }
}
