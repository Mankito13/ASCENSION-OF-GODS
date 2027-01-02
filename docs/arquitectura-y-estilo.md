# Arquitectura Técnica, Optimización 60 FPS, Arte Procedural y Audio (`v2.0.0`)

> **Fuentes en código**: `src/core/`, `src/entities/`, `src/world/`, `src/services/`, `src/ui/`, `src/audio/soundEngine.js`, `styles/olympus-ui.css`

---

## 1. Arquitectura General y Empaquetado Offline (`Vite 6` + `Capacitor 8`)

- **Build 100% offline**: compilado con **Vite 6 (`dist/`)** sin dependencias CDN externas; **Three.js `0.170.0`** empaquetado localmente y listo para Web, **Android (`Capacitor 8`)** y futuras ediciones de escritorio.
- **100% procedural**: geometrías 3D low-poly facetadas, skins esculpidas 3D, texturas canvas 2D, retratos 3D offscreen (`modelPreviewer.js`, `weaponThumbnails.js`), partículas, sombras, música y efectos de sonido Web Audio API se generan en código.

### Mapa completo de módulos (`src/`)

| Carpeta | Módulos clave | Responsabilidad |
|---|---|---|
| `core/` | `constants.js`, `game.js`, `geometry.js`, `input.js`, `math.js`, `pool.js`, `storage.js`, `textures.js` | Constantes globales (`GOD_UNLOCK_CONFIG`, `UPGRADE_COSTS`, `PRAYER_STATUE_CONFIG`), máquina de estados y bucle fijo (`60 Hz`), caché global de geometrías fusionadas (`cachedMergeParts`), controles PC/Móvil/Mando, *object pooling*, guardado **Schema v2** (`localStorage` + Capacitor Preferences) y texturas procedurales. |
| `data/` | `gods.js`, `weapons.js`, `skins.js`, `battlePass.js`, `enemies.js`, `blessings.js`, `pets.js`, `tutorialData.js` | Datos puros de los **11 dioses**, **90 armas** (`68` botín en `17` tipos + `22` de dioses), **7 Skins 3D + 7 Skins de Arma + Emblemas**, **Pase del Olimpo (30 niveles + misiones)**, **88 enemigos / 16 jefes y minijefes**, **22 bendiciones**, **5 mascotas** (incl. *Bichito*) y tutorial interactivo. |
| `entities/` | `models.js`, `skinModels.js`, `player.js`, `pet.js`, `combat.js`, `enemiesAI.js`, `bossAI.js`, `statusEffects.js` | Constructores 3D de modelos base (`models.js`) y **7 Skins Esculpidas + 7 Armas + Auras de recogida en suelo/pedestal (`skinModels.js`)**, entidad jugador (`Hold-to-Aim` de Seleneira/Petalia/Alchemion y arcos cargados con apuntado manual), `PetCompanion`, combate con *pooling*, IA de enemigos/clones (con herencia de skin en clones de Nyxario) y 4 Estados Elementales. |
| `world/` | `biomes.js`, `floorMap.js`, `dungeon.js`, `traps.js`, `lobby.js`, `sanctuary.js`, `ambrosiaCorridor.js` | **11 biomas** (`9` Pisos 1–3 + **2 Biomas Tier 4: Crisol y Flor Celestial**), grafo de salas, arenas con **skins y auras en armas del suelo/tienda**, **30 trampas**, **Lobby 3D de 3 Islas** (Gran Salón + Jardín de Mascotas + Galería de Tiro), diorama de título y **Cámara Secreta de Obsidiana y Ambrosía (`ambrosiaCorridor.js`)**. |
| `services/` | `platform.js`, `cloudSync.js`, `storeService.js`, `nativeBridge.js`, `adService.js` | Detección de plataforma, **Supabase Cloud Sync**, catálogo de **26 SKUs**, Google Play Billing / RevenueCat, Google AdMob + UMP, Google Play Games v2 y Buzón Web Shop. |
| `ui/` | `screens.js`, `battlePassUI.js`, `hud.js`, `modelPreviewer.js`, `weaponThumbnails.js`, `touchControls.js`, `gamepadNav.js`, `brandIntro.js` | Modales del Lobby/Tienda/Cuenta/Pausa/Buzón + **Registro de Compras**, UI completa del **Pase del Olimpo**, **Visor 3D interactivo 360°** y **Modal de Celebración de Compra/Recompensa (`#modal-reward-claim`)**, HUD móvil rediseñado con minimapa expandible, navegación por mando, controles táctiles y secuencia de estudio **DYLTEC Games (`2.2 s`)**. |
| `i18n/` | `i18n.js`, `locales/es.js`, `locales/en.js`, `locales/en_catalog.js` | Localización completa `ES / EN` en vivo para menús, HUD, carteles 3D, catálogo y tienda. |
| `audio/` | `soundEngine.js` | Síntesis Web Audio API (SFX de armas, skins T1, habilidades, trampas, forja/yunque y música adaptativa). |

---

## 2. Optimización 60 FPS en Móviles y Bucle de Simulación (`v2.0.0`)

- **Paso fijo `FIXED_DT = 1 / 60`** (`MAX_FRAME_DT = 0.05`) para físicas, IA, disparos y colisiones fluidas en todos los dispositivos — la optimización gráfica **nunca recorta la fluidez de movimiento ni la cadencia de personajes o enemigos**.
- **Dynamic Resolution Scaling (DRS)** y perfiles de calidad (`Auto`, `Alto`, `Medio`, `⚡ Rend.`): ajustan dinámicamente `pixelRatio`, sombras de enemigos y techo de partículas/textos flotantes para sostener 60 FPS incluso en teléfonos gama media Android (ej. Redmi Note 13 Pro).
- **Caché compartida y *Object Pooling***: `cachedGeometry()` / `cachedMergeParts()`, materiales toon/outline compartidos, protección `material.userData.shared` en todas las rutinas `_disposeGroup()` de `dungeon.js` y `lobby.js`, y pools preasignados (`projectilePool`, `particlePool`, `shockwavePool`, `pickupPool`).
- **Auto-pausa segura**: al minimizar la app o perder foco en móvil, pausa automáticamente el combate, silencia audio y vacía entradas táctiles.

---

## 3. Pipeline de Arte, Temas de Interfaz y Controles

- **Estilo Low-Poly Facetado + Contorno Uniforme (`#1b2633`)**: `mergeParts` + normales promediadas `outlineNormal` (`BackSide` `ShaderMaterial`). Los modelos esculpidos de Skins viven aislados en [`src/entities/skinModels.js`](../src/entities/skinModels.js), manteniendo intactos los modelos clásicos en [`src/entities/models.js`](../src/entities/models.js).
- **3 Temas de Interfaz (`styles/olympus-ui.css`)**: **☀️ Día**, **🌗 Híbrido** y **🌙 Noche**, aplicados consistentemente a todos los modales (Códice de Armas, Tienda, Pase del Olimpo, Pausa, Bendiciones y Cuenta).
- **HUD Móvil Rediseñado (`v2.0.0`)**: proporciones adaptativas limpias en pantallas táctiles, botón de cambio de arma separado ergonómicamente del botón de disparo, mapa táctil expandible y barra superior libre de obstrucciones.
- **Apuntado Inteligente + *Hold-to-Aim***:
  - PC: clic rápido = autoapuntado; mantener clic = apuntado manual 360° (preservado al soltar en **Arcos Cargados**); mantener `Espacio` / `Clic Der.` con **Seleneira**, **Petalia** o **Alchemion** = apuntado manual con telégrafo 3D.
  - Móvil: orientación horizontal obligatoria, joystick izquierdo flotante, stick de ataque híbrido con zona muerta fina (`0.14` en arcos) y botón `⚡` con tap o arrastre para apuntar habilidad.
  - Mando / Gamepad: soporte completo en combate y menús (`gamepadNav.js`).

---

## 4. Esquema de Persistencia (`Schema v2` en `src/core/storage.js`)

Clave local: `ascension_of_gods_save_v1` (espejada en `@capacitor/preferences` y sincronizada con `player_saves` + `player_skins` en Supabase):

- **Economía**: `essence`, `ambrosiaFragments`, `trialRunes`.
- **Progresión**: `unlockedGods` (11 dioses), `gods[id]` (`level 1..5`, `weaponUpgraded`, `ascended`), `pets` (5 mascotas + `treeAwakened`), `prayerStatue` (`0..5`), `weaponCodex` (90 armas), `progression` (`normalCleared`, `hardCleared`, `tier4Cleared`, `bloomTier4Cleared`, `maxTormentUnlocked`, `tutorialCompleted`), `stats`.
- **Temporada I y Cosméticos**: `battlePass` (`seasonId`, `xp`, `premium`, `claimedFree`, `claimedPaid`, `missions`), `unlockedSkins`, `unlockedWeaponSkins`, `equippedSkins`, `equippedSkinPhases`, `equippedWeaponSkins`, `unlockedEmblems`, `equippedEmblem`.
- **Cuenta y Compras (`meta` & `entitlements`)**: `playerId` (`AOG-XXXX-XXXX`), `authMode`, `removeAds`, `starterPackClaimed`, `purchasedProducts`, `claimedReceipts`, `redeemedCodes`, **`purchaseHistory` (hasta 40 comprobantes verificados mostrados en `Buzón & Códigos`)**, `adLimits`, `inbox`.
