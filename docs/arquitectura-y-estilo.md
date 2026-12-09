# Arquitectura Técnica, Arte Procedural y Audio

> **Fuentes en código**: `src/core/`, `src/entities/models.js`, `src/world/lobby.js`, `src/world/sanctuary.js`, `src/audio/soundEngine.js`, `src/ui/`

---

## 1. Arquitectura general y dependencias

- **Cero herramientas de build**: módulos ES nativos ejecutados directamente en el navegador (`index.html` → `src/main.js`).
- **Única dependencia externa**: **Three.js `0.170.0`** cargada mediante `<script type="importmap">`.
- **100% procedural**: geometrías 3D, texturas canvas 2D, partículas, sombras, música y efectos de sonido se generan en tiempo de ejecución desde código.

### Mapa de módulos (`src/`)

| Carpeta | Módulos | Responsabilidad |
|---|---|---|
| `core/` | `constants.js`, `game.js`, `geometry.js`, `input.js`, `math.js`, `pool.js`, `storage.js`, `textures.js` | Configuración global (incluyendo `PRAYER_STATUE_CONFIG`), máquina de estados y bucle fijo (`60 Hz`), fusión de geometrías low-poly, controles ratón/teclado/táctil, utilidades matemáticas, *object pooling*, guardado `localStorage` y texturas procedurales. |
| `data/` | `gods.js`, `weapons.js`, `enemies.js`, `blessings.js`, `pets.js` | Definiciones de datos puros: curvas de los **8 dioses** (7 iniciales + **Alchemion** desbloqueable en Tier 4) y Ascensión Suprema, catálogo de armas (8 iniciales + 64 de cofre/mercader/plegaria con `rollPrayerWeapon`), **56 enemigos / 9 jefes y minijefes**, **22 bendiciones** (`57% / 30% / 10% / 3%`) y **4 mascotas míticas compañeras** (`1000 ◈` desbloqueo, 5 niveles, formas de descanso y Despertar del Árbol Nv. 5). |
| `entities/` | `models.js`, `player.js`, `pet.js`, `combat.js`, `enemiesAI.js`, `bossAI.js`, `statusEffects.js` | Constructores de modelos 3D low-poly (incluyendo los monumentos del Lobby, las 4 mascotas con formas de descanso, sus estatuas de piedra y el Árbol Sagrado), entidad jugador (`rebuildForProgress`), **compañero mascota (`PetCompanion` con vida táctica `3–5 ♥` y habilidades de descanso)**, combate con *pooling* compatible con `DungeonRoom` y `PantheonLobby` (`_getArena()`), IA de enemigos/clones, jefes/minijefes multifase y 4 Estados Elementales. |
| `world/` | `biomes.js`, `floorMap.js`, `dungeon.js`, `traps.js`, `lobby.js`, `sanctuary.js` | Paletas de los **7 biomas** (6 en Pisos 1–3 + Bioma Secreto Tier 4 *El Crisol Fracturado*), grafo de salas conectadas, construcción de arenas y persistencia de salas, sistema de **21 trampas** (7 generales incluyendo las 4 Runas Inestables + 2 exclusivas por bioma), **Lobby 3D jugable (*El Gran Salón del Panteón* + puente oeste abierto hacia la isla flotante del *🌿 Jardín de Mascotas* + `LobbyTrainingDummy`)** y diorama 3D de la pantalla de título (*Santuario del Olimpo*). |
| `ui/` | `screens.js`, `hud.js`, `touchControls.js` | Pantalla de título, interfaz del **Lobby 3D** (ficha de inspección de Dioses, modales del Forjador Supremo, Estatua de la Plegaria, **Santuario de Mascotas**, **Árbol Sagrado del Despertar**, Pedestal de Dificultad/Tormento, Tablón de Crónicas y Mercader), modales de cofres/pausa/victoria, HUD compartido en partida y modo Lobby (`.hud-overlay.lobby-mode`) con ficha de estado de mascota (`#hud-pet-chip`), minimapa y controles táctiles virtuales. |
| `audio/` | `soundEngine.js` | Síntesis Web Audio API (SFX de armas, impactos, habilidades, trampas, **yunque y rayo divino del Forjador/Estatuas** y secuenciador musical dinámico por estado). |

---

## 2. Bucle de juego y rendimiento a 60 FPS

### Simulación de paso fijo (`src/core/game.js`)
- `FIXED_DT = 1 / 60` con límite `MAX_FRAME_DT = 0.05` para evitar saltos de colisión ante caídas de pestaña.
- Soporta cámara lenta dramática (`slowMoTimer`, escala `×0.28`) al derrotar jefes.
- **Máquina de estados (`GAME_STATES`)**: `TITLE`, `LOBBY`, `LOBBY_MODAL`, `SANCTUARY`, `PLAYING`, `CHEST_MODAL`, `BLESSING_MODAL`, `ALTAR_MODAL`, `PAUSED`, `VICTORY`, `DEFEAT`.
- **Cámara cenital** (`CAMERA_CONFIG`): `FOV 42°`, altura `19.5 m`, desplazamiento en Z `13.5 m` (~55° de elevación), seguimiento suavizado con adelanto al apuntar (`AIM_LEAD`), sacudida (`shakeIntensity`) y *zoom punch* en críticos/habilidades. En el Lobby alterna suavemente entre plano panorámico (`overview`), enfoque de inspección al dios seleccionado, seguimiento jugable a través del Salón y el Jardín de Mascotas (`roaming`, `x ∈ [-30.8, 9.2]`) y plano dramático del yunque (`cinematic`).

### Object Pooling (`src/core/pool.js` y `src/entities/combat.js`)
Para evitar pausas de recolección de basura en combate *bullet hell*, `CombatSystem` preasigna 4 pools reutilizables:
- `projectilePool` (`180` unidades, incluyendo aro dorado `ascRing` y halo hostil `enemyHalo`).
- `particlePool` (`180` cubos con gravedad y escala decreciente).
- `shockwavePool` (`28` anillos expansivos).
- `pickupPool` (`84` orbes de maná, corazones de vida y monedas de oro de incursión).

---

## 3. Pipeline de Arte Low-Poly Facetado y Contornos

### Geometrías facetadas y caché (`src/core/geometry.js`)
- **`PRIM`**: primitivas low-poly cacheadas (`box()`, `ico0()`, `ico1()`, `octa()`, `cyl()`, `cone()`, `torus()`, `bevelBox()`) marcadas con `userData.shared = true`.
- **`mergeParts(parts)`**: fusiona múltiples primitivas con transformaciones y colores por vértice en un único `BufferGeometry` no indexado con normales planas (1 sola *draw call* por personaje, arma o prop).
- **`ensureOutlineNormals(geo)`**: calcula normales promediadas por posición (`outlineNormal`) para que los contornos de casco invertido nunca se agrieten en aristas duras.

### Contornos oscuros uniformes y materiales (`src/entities/models.js`)
- **`addOutline(mesh, thickness, color)`**: añade una malla hija (`userData.isOutline = true`) con `ShaderMaterial` `BackSide` extruida sobre `outlineNormal` en azul marino oscuro (`INK_HEX = 0x1b2633`).
- **`createToonMat` / `createVertexToonMat`**: sombreado plano estilizado con iluminación suave de hemisferio + sol cálido.
- **Regla de liberación segura (`isSharedResource`)**: toda rutina de limpieza (`dungeon.js`, `lobby.js`, `pet.js`, `combat.js`, `traps.js`, `sanctuary.js`) omite `userData.isOutline` y `isSharedResource(geo/mat)` para jamás liberar materiales de contorno ni geometrías cacheadas compartidas.

### Texturas procedurales (`src/core/textures.js`)
Generadas sobre `<canvas>` en memoria y cacheadas por clave:
- Baldosas romboidales de suelo por bioma (`getFloorTexture`).
- Superficies animadas de Agua Sagrada, Lago Glacial, Esporas, Niebla Espectral, Magma y Reactor de Plasma (`getHazardTexture`).
- Anillos rúnicos de habilidades y aros de pies (`getRuneRingTexture`, `getFootRingTexture`).

### Diorama de Título (`src/world/sanctuary.js`) y Lobby 3D Jugable (`src/world/lobby.js`)
- **Pantalla de Título (`SanctuaryDiorama`)**: isla flotante de mármol marfil y arena dorada con pedestal elevado, columnas estriadas, braseros sagrados y cristales flotantes donde rota un **dios desbloqueado al azar** en cada visita al título.
- **El Gran Salón del Panteón (`PantheonLobby` en `src/world/lobby.js`)**: arena jugable 3D inspirada en los colores y formas del pedestal olímpico (`#f1e6cc` mármol marfil, `#e5bd72` patio de arena dorada, `#f2c14e`/`#e6b95c` molduras doradas, columnas con arquitrabe, urnas de laurel y cristales menta). Implementa la misma interfaz de arena que `DungeonRoom` (`_getArena()` en `combat.js`), permitiendo disparar armas, lanzar habilidades (con recarga/maná acelerados) y golpear al **Gólem de Pruebas de Mármol (`LobbyTrainingDummy`, autoapuntado limitado a `≤ 5.6 m`)**.
  - **Flujo Opción A (`lobbyPhase`)**: inicia en `overview` panorámico con los **8 Dioses** en sus puestos temáticos (`LOBBY_GOD_SPOTS`; *Alchemion* sellado como estatua de piedra `createLockedAlchemionStatueMesh` hasta vencer Tier 4). Hacer clic en un dios (raycast 3D o barra inferior) abre su ficha de inspección/mejoras `Nv. 1–5`; confirmar entra en `roaming` con control completo (`WASD` + `[E]`) y HUD compartido (`.hud-overlay.lobby-mode`). Al cambiar de dios se descarta siempre el arma inicial (base o forjada Nv. 5) del dios anterior.
  - **Cinemática de Forja Suprema (`lobbyPhase = 'cinematic'`)**: al forjar el Arma Nv. 5 (`360 ◈`) o la Armadura Suprema (`520 ◈`) en **El Forjador Supremo de los Dioses**, el Forjador eleva su martillo colosal (`setForgerHammerPose`), golpea el Yunque Rúnico (`playAnvilStrike()` + chispas + sacudida de cámara), y un **rayo celestial del color del arma/dios (`spawnSkyBolt` + `playDivineForgeBolt`)** cae sobre el jugador para reconstruir su modelo 3D en vivo (`player.rebuildForProgress()`).
  - **Isla del 🌿 Jardín de Mascotas (Ala Oeste abierta)**: conectada mediante un puente de mármol y oro a través del Arco Oeste abierto. Alberga el **🌳 Árbol Sagrado del Despertar (`createMysticalGardenTreeMesh`)**, estanque de loto, flora mágica, luciérnagas, el Atril de Mascotas (`🐾 MASCOTAS`) y las **4 mascotas míticas** (*Pirofénix*, *Aureobúho*, *Quelonio*, *Cerberito*) dispersas inicialmente como **estatuas de piedra (`1000 ◈` c/u)** que se transforman con un **rayo celestial** en su forma viva 3D, mejoran de `Nv. 1 → 5` y desbloquean su **Habilidad de Descanso** en el Árbol Sagrado al llegar a `Nv. 5` (`600 ◈`).
  - **Isla de la 🎯 Galería de Tiro y Armería (Ala Este abierta)**: conectada mediante un puente de mármol y oro a través del Arco Este abierto (`🎯 GALERÍA DE TIRO`). Reúne al **🎯 Gólem de Pruebas** (campo de tiro con dianas), al **🏪 Mercader del Olimpo** (consejos + **2 pedestales rotativos de armas al azar renovadas en cada entrada al Lobby**, comprables con Esencia por rareza `45 / 90 / 160 / 280 ◈`, equipadas en mano libre o dejadas al suelo y llevadas a la partida), el **📖 Códice de Armas** (`WeaponThumbnailCache` en `src/ui/weaponThumbnails.js` renderiza miniaturas 3D offscreen sin contextos WebGL extra; 80 armas ordenadas por categoría → rareza → alfabético, silueta negra `0/10` → revelación progresiva `1/3/6/10` contando máx. `+1` por run, borde por rareza al `10/10`, y desbloqueo instantáneo para armas de dioses desbloqueados/forjados que también entran al botín de cofres e incursiones) y la **🔨 Mesa de Forja de Armas · Próximamente**.
  - **Estaciones del Salón**: Portal de Campaña Norte (`⛩`), Pedestal de Dificultad y Tormento I–V (`🔥`, cambia el color del fuego de los braseros), Obelisco de la Torre Infinita (`🗼`), Estación del Forjador Supremo (`🔨`), **Estatua de la Plegaria evolutiva** (`🗿`, 6 fases visuales `Base` + `Nv.1–5`, 1 plegaria gratuita pre-incursión), Tablón de Crónicas (`📜`), **Puente Oeste abierto al 🌿 Jardín de Mascotas** y **Puente Este abierto a la 🎯 Galería de Tiro**.

---

## 4. Controles y Doble Sistema de Apuntado (`src/core/input.js`, `src/entities/player.js`)

- **Toque rápido (Clic Izq `< 0.16s`)**: activa autoapuntado hacia el enemigo visible más cercano (resaltado con retícula giratoria `lockReticle`).
- **Mantener pulsado (Clic Izq `≥ 0.16s`)**: cambia a apuntado manual con previsualización en el suelo adaptada al arma (`line`, `cone` o `circle` para morteros parabólicos y rayos celestiales).
- **Adaptación móvil nativa (`src/core/input.js`, `src/ui/touchControls.js`, `src/entities/player.js`)**: detección automática móvil (`pointer: coarse` / UA / primer toque) con selector `Auto / Táctil / PC` en Pausa, guarda obligatoria de **orientación horizontal** con auto-pausa segura en vertical (`#mobile-rotate-overlay`), mirada inteligente por dirección de movimiento sin depender de `mouseWorld`, joystick izquierdo flotante, stick derecho híbrido (Auto-Aim al tocar / apuntado manual 360° con control de distancia en `parabolic_bomb` y `lightning_strike` y disparo al soltar en armas de precisión), habilidad divina (`⚡`) con tap inteligente o arrastrar para apuntar con telégrafo 3D (y cancelación al volver al centro), cámara adaptativa con *pixelRatio* optimizado (`≤ 1.5`) y botón contextual de interacción.

---

## 5. Audio Procedural (`src/audio/soundEngine.js`)

Motor 100% sintético con **Web Audio API** (osciladores + buffer de ruido filtrado):
- **SFX**: ataques cuerpo a cuerpo, arco, esporas, lanzamiento y explosión de bombas, haz astral, rayos celestiales, críticos, golpes a escudo/vida, curación, cofres, mejoras, victoria/derrota, sonidos dedicados de trampas (`playTrapWarning`, `playSpikeSnap`, `playZap`, `playSawHit`) y efectos de la **Forja Suprema, Plegaria y Despertar de Mascotas** (`playAnvilStrike` metálico resonante y `playDivineForgeBolt(isAscension)` trueno + acorde dorado).
- **Música adaptativa**: secuenciador a 136 BPM con 3 modos dinámicos (`sanctuary`, `combat`, `boss`) controlables desde los botones de silencio y los deslizadores del menú de pausa.

---

## 6. Esquema de Persistencia (`localStorage` en `src/core/storage.js`)

Clave: `ascension_of_gods_save_v1`

```json
{
  "essence": 160,
  "selectedGod": "kronar",
  "selectedPet": null,
  "difficulty": "normal",
  "runMode": "campaign",
  "tormentLevel": 0,
  "settings": { "sfxVolume": 0.8, "musicVolume": 0.45, "muted": false },
  "gods": {
    "kronar":    { "level": 1, "weaponUpgraded": false, "ascended": false },
    "seleneira": { "level": 1, "weaponUpgraded": false, "ascended": false },
    "vulkanox":  { "level": 1, "weaponUpgraded": false, "ascended": false },
    "zephyrion": { "level": 1, "weaponUpgraded": false, "ascended": false },
    "sylvana":   { "level": 1, "weaponUpgraded": false, "ascended": false },
    "aetherion": { "level": 1, "weaponUpgraded": false, "ascended": false },
    "nyxario":   { "level": 1, "weaponUpgraded": false, "ascended": false },
    "alchemion": { "level": 1, "weaponUpgraded": false, "ascended": false }
  },
  "pets": {
    "pyrophoenix": { "unlocked": false, "level": 1, "treeAwakened": false },
    "aureowl":     { "unlocked": false, "level": 1, "treeAwakened": false },
    "chelonio":    { "unlocked": false, "level": 1, "treeAwakened": false },
    "cerberito":   { "unlocked": false, "level": 1, "treeAwakened": false }
  },
  "prayerStatue": { "unlocked": false, "level": 0 },
  "weaponCodex": {},
  "progression": { "normalCleared": false, "hardCleared": false, "tier4Cleared": false, "alchemionUnlocked": false },
  "stats": { "runsPlayed": 0, "victories": 0, "bossesDefeated": 0, "enemiesSlain": 0, "bestTowerFloor": 0, "highestTormentVictory": 0 }
}
```

La hidratación en `SaveManager.load()` valida de forma segura partidas antiguas aplicando los invariantes `level ∈ [1..5]`, `weaponUpgraded ⇒ level >= 5`, `ascended ⇒ weaponUpgraded`, `pets[id].level ∈ [1..5]` (`treeAwakened ⇒ unlocked && level >= 5`), `prayerStatue.level ∈ [0..5]`, conteos enteros positivos en `weaponCodex`, y vuelve automáticamente a `selectedGod = "kronar"` si `alchemion` aún está bloqueado (`!progression.alchemionUnlocked`).
