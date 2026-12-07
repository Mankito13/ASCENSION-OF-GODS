# Arquitectura Técnica, Arte Procedural y Audio

> **Fuentes en código**: `src/core/`, `src/entities/models.js`, `src/world/sanctuary.js`, `src/audio/soundEngine.js`, `src/ui/`

---

## 1. Arquitectura general y dependencias

- **Cero herramientas de build**: módulos ES nativos ejecutados directamente en el navegador (`index.html` → `src/main.js`).
- **Única dependencia externa**: **Three.js `0.170.0`** cargada mediante `<script type="importmap">`.
- **100% procedural**: geometrías 3D, texturas canvas 2D, partículas, sombras, música y efectos de sonido se generan en tiempo de ejecución desde código.

### Mapa de módulos (`src/`)

| Carpeta | Módulos | Responsabilidad |
|---|---|---|
| `core/` | `constants.js`, `game.js`, `geometry.js`, `input.js`, `math.js`, `pool.js`, `storage.js`, `textures.js` | Configuración global, máquina de estados y bucle fijo (`60 Hz`), fusión de geometrías low-poly, controles ratón/teclado/táctil, utilidades matemáticas, *object pooling*, guardado `localStorage` y texturas procedurales. |
| `data/` | `gods.js`, `weapons.js`, `enemies.js`, `blessings.js` | Definiciones de datos puros: curvas de los **8 dioses** (7 iniciales + **Alchemion** desbloqueable en Tier 4) y Ascensión Suprema, catálogo de armas (8 iniciales + 64 de cofre), **56 enemigos / 9 jefes y minijefes** y **22 bendiciones** (tasas exactas `57% / 30% / 10% / 3%`). |
| `entities/` | `models.js`, `player.js`, `combat.js`, `enemiesAI.js`, `bossAI.js`, `statusEffects.js` | Constructores de modelos 3D low-poly (incluyendo clones de sombra de Nyxario, Runas Forjadas de Alchemion y doble portal `victory`/`tier4`), entidad jugador (movimiento, doble apuntado, habilidades, pasivas), combate con *pooling*, IA de enemigos/clones, jefes/minijefes multifase y sistema unificado de 4 Estados Elementales. |
| `world/` | `biomes.js`, `floorMap.js`, `dungeon.js`, `traps.js`, `sanctuary.js` | Paletas de los **7 biomas** (6 en Pisos 1–3 + Bioma Secreto Tier 4 *El Crisol Fracturado*), grafo de salas conectadas, construcción de arenas y persistencia de salas, sistema de **21 trampas** (7 generales incluyendo las 4 Runas Inestables + 2 exclusivas por bioma) y diorama 3D del Santuario del Olimpo. |
| `ui/` | `screens.js`, `hud.js`, `touchControls.js` | Pantallas de título/Santuario, modales de cofres/pausa/victoria, HUD en partida con minimapa con niebla de guerra y controles táctiles virtuales. |
| `audio/` | `soundEngine.js` | Síntesis Web Audio API (SFX de armas, impactos, habilidades, trampas y secuenciador musical dinámico por estado). |

---

## 2. Bucle de juego y rendimiento a 60 FPS

### Simulación de paso fijo (`src/core/game.js`)
- `FIXED_DT = 1 / 60` con límite `MAX_FRAME_DT = 0.05` para evitar saltos de colisión ante caídas de pestaña.
- Soporta cámara lenta dramática (`slowMoTimer`, escala `×0.28`) al derrotar jefes.
- **Máquina de estados (`GAME_STATES`)**: `TITLE`, `SANCTUARY`, `PLAYING`, `CHEST_MODAL`, `BLESSING_MODAL`, `ALTAR_MODAL`, `PAUSED`, `VICTORY`, `DEFEAT`.
- **Cámara cenital** (`CAMERA_CONFIG`): `FOV 42°`, altura `19.5 m`, desplazamiento en Z `13.5 m` (~55° de elevación), seguimiento suavizado con adelanto al apuntar (`AIM_LEAD`), sacudida (`shakeIntensity`) y *zoom punch* en críticos/habilidades.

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
- **Regla de liberación segura (`isSharedResource`)**: toda rutina de limpieza (`dungeon.js`, `combat.js`, `traps.js`, `sanctuary.js`) omite `userData.isOutline` y `isSharedResource(geo/mat)` para jamás liberar materiales de contorno ni geometrías cacheadas compartidas.

### Texturas procedurales (`src/core/textures.js`)
Generadas sobre `<canvas>` en memoria y cacheadas por clave:
- Baldosas romboidales de suelo por bioma (`getFloorTexture`).
- Superficies animadas de Agua Sagrada, Lago Glacial, Esporas, Niebla Espectral, Magma y Reactor de Plasma (`getHazardTexture`).
- Anillos rúnicos de habilidades y aros de pies (`getRuneRingTexture`, `getFootRingTexture`).

### Diorama del Santuario del Olimpo (`src/world/sanctuary.js`)
Escenario 3D abierto en tiempo real detrás de la interfaz de selección:
- Isla flotante de mármol y arena dorada con pedestal elevado, columnas jónicas/dóricas estriadas con arquitrabe, columna rota, braseros sagrados con llamas animadas, urna con laurel, cristales flotantes y nubes low-poly.
- Permite **arrastrar con el ratón/dedo** para rotar al dios 360° e inspeccionar instantáneamente sus cambios de Arma Nv. 5 y Forma Suprema.

---

## 4. Controles y Doble Sistema de Apuntado (`src/core/input.js`, `src/entities/player.js`)

- **Toque rápido (Clic Izq `< 0.16s`)**: activa autoapuntado hacia el enemigo visible más cercano (resaltado con retícula giratoria `lockReticle`).
- **Mantener pulsado (Clic Izq `≥ 0.16s`)**: cambia a apuntado manual con previsualización en el suelo adaptada al arma (`line`, `cone` o `circle` para morteros parabólicos y rayos celestiales).
- **Soporte táctil (`src/ui/touchControls.js`)**: detecta dispositivos táctiles y muestra joystick de movimiento, apuntado y botones de habilidad/cambio/interacción.

---

## 5. Audio Procedural (`src/audio/soundEngine.js`)

Motor 100% sintético con **Web Audio API** (osciladores + buffer de ruido filtrado):
- **SFX**: ataques cuerpo a cuerpo, arco, esporas, lanzamiento y explosión de bombas, haz astral, rayos celestiales, críticos, golpes a escudo/vida, curación, cofres, mejoras, victoria/derrota y sonidos dedicados de trampas (`playTrapWarning`, `playSpikeSnap`, `playZap`, `playSawHit`).
- **Música adaptativa**: secuenciador a 136 BPM con 3 modos dinámicos (`sanctuary`, `combat`, `boss`) controlables desde los botones de silencio y los deslizadores del menú de pausa.

---

## 6. Esquema de Persistencia (`localStorage` en `src/core/storage.js`)

Clave: `ascension_of_gods_save_v1`

```json
{
  "essence": 160,
  "selectedGod": "kronar",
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
  "progression": { "normalCleared": false, "hardCleared": false, "tier4Cleared": false, "alchemionUnlocked": false },
  "stats": { "runsPlayed": 0, "victories": 0, "bossesDefeated": 0, "enemiesSlain": 0, "bestTowerFloor": 0, "highestTormentVictory": 0 }
}
```

La hidratación en `SaveManager.load()` valida de forma segura partidas antiguas aplicando los invariantes `level ∈ [1..5]`, `weaponUpgraded ⇒ level >= 5`, `ascended ⇒ weaponUpgraded`, y vuelve automáticamente a `selectedGod = "kronar"` si `alchemion` aún está bloqueado (`!progression.alchemionUnlocked`).
