# Ascension of Gods · Workspace Rule: Diseño 3D de Skins, Dioses, Armas, VFX y SFX

Esta regla aplica a **todo diseño, creación, rediseño o pulido** de Dioses, Skins (Pase de Batalla, Prestigio y Tienda), Skins de Armas, VFX y SFX en **ASCENSION-OF-GODS**. También está respaldada por la skill permanente `aog-3d-character-design`.

## 1. Principios Innegociables
- **Intocabilidad de Modelos Base/Clásicos:** Nunca modificar `src/entities/models.js` al crear o rediseñar skins de pago/Pase, salvo orden explícita. Todo el código de skins va en `src/entities/skinModels.js`, `src/data/skins.js`, `src/core/textures.js`, `src/entities/combat.js`, `src/entities/player.js` y `src/audio/soundEngine.js`.
- **Propuestas Visuales Primero (para skins/dioses nuevos):** Presentar siempre **3 propuestas visuales** antes de programar, usando el formato de hoja completa (Forma Base frente/espalda, Forma Ascendida showcase/espalda/mandala/alas/halo, Arma Base/Nv.5 + proyectil y estudio interactivo VFX/SFX) y esperar aprobación del usuario.
- **Fidelidad 1-a-1 al Concepto Aprobado:** Usar todos los recursos necesarios en geometría procedural, texturas Canvas, partículas y WebAudio para que el modelo 3D en motor sea lo más fiel y pulido posible a la imagen aprobada y supere visualmente a las formas base. Jamás entregar recoloreados simples.
- **Ambas Fases Completas y Seleccionables:** Tanto **Fase Base** como **Fase Ascendida** deben estar detalladas por delante y por detrás y poder elegirse libremente en el visor 3D.

## 2. Estándar de Esculpido Orgánico Chibi (Cero Cuerpos Cuadrados)
Tomar como ADN de referencia a **Aurelius A3** (`buildAureliusTwilightHeraldModel`), **Aurelius P1 v3** (`buildAureliusPorcelainRubyModel`) y **Seleneira S1** (`buildSeleneiraBlackMoonModel`):
- **Cascos y Capuchas:** Domos redondeados con `PRIM.ico1()` y coronas cónicas `PRIM.cyl(8)`. Nunca bloques cúbicos planos `PRIM.box()`. Visor oscuro hundido detrás de carrilleras contorneadas.
- **Torso, Cintura y Extremidades:** Coraza y cintura cónicas esculpidas (`PRIM.cyl(8)`), hombreras curvas (`PRIM.ico1()`), brazos/piernas estilizados (`PRIM.cyl(8)`), puños/punteras redondeadas (`PRIM.ico1()`) y tabardos puntiagudos biselados (`getPointedTabardGeo()`).
- **Gemas y Joyas Ascendidas:** Octaedros con contorno comic ink (`addOutline(..., 0.017, INK_HEX)`) + núcleo especular luminoso (`userData.noFlash = true`).

## 3. Física de Capas Fluidas, Halos y Alas Flotantes
Todas las animaciones deben ejecutarse en `animateGodHaloAndExtras` (`src/entities/skinModels.js`) recibiendo `isMoving`, `walkCycle`, `dualActive`, `excitedWings` y `attackBoost`:
- **Capas y Mantos Fluidos:** Prohibido fusionar capas estáticas dentro de `torsoParts`. Usar siempre pivotes articulados devueltos en el modelo:
  - `capePivot` (anclaje de hombros con `userData.baseRotX`)
  - `capeLowerPivot` (faldón inferior desfasado `-0.95 rad` para onda real de tela)
  - `capeWingL` / `capeWingR` (pliegues laterales o manto asimétrico articulado)
- **Halos Sin Rotaciones Extrañas:**
  - Halos superiores: `userData.orbitY = true` (órbita horizontal recta en Y).
  - Halos traseros con espira principal: `userData.fixedSpireBackHalo = true` (espira a las 12 en punto siempre vertical + `innerSpinRing` giratorio).
- **Alas de Cuchillas / Cristales Flotantes:** Separar cada fragmento con aire visible entre piezas y núcleo luminoso visible por delante y por detrás; usar `isFloatingShards: true` + `floatingShards` con fases escalonadas y respuesta a `dualActive`.
- **Mandalas de Suelo:** Textura Canvas procedural propia en `src/core/textures.js` montada en `footFlameCrown` (`userData.isMandala = true`).

## 4. Armas, Códice, Combate, Clones y SFX
- **Arma 3D (`wskin_*`):** Malla 3D propia Base + Evolucionada Nv.5 en `createSkinWeaponMesh`, preservando `baseScale` en núcleos/anillos animados, visible automáticamente tanto en la **cuadrícula** como en el **visor 3D** del Códice de Armas.
- **Proyectiles 3D en Pool (0 GC):** Geometrías 3D compartidas dentro de `projectilePool` en `src/entities/combat.js`, propagadas también a proyectiles extra de Nv. 5.
- **VFX y SFX Propios:** Habilidad personalizada acorde a la paleta/lore de la skin + síntesis WebAudio dedicada en `src/audio/soundEngine.js`.
- **Paridad en Clones/Invocaciones:** Los clones (ej. Nyxario) deben heredar skin, fase, arma y VFX activos.

## 5. Compuerta Obligatoria de QA Visual 3D Antes de Entregar
1. Actualizar versión `?v=...` en `index.html`.
2. Ejecutar `npm run build && npm run release:check` (`0 FAIL`).
3. Ejecutar prueba headless Playwright con WebGL (`0 console errors`, `0 page errors`), validando delta de movimiento de capa, conteo de fragmentos flotantes y VFX en combate, y capturando frente/espalda Base y Ascendida, Lobby, Códice de Armas y combate en vivo.
4. **Inspeccionar visualmente cada PNG con `view_file`** comparando contra el arte conceptual aprobado y corregir cualquier detalle antes de mostrarlo.
5. Crear artefacto de revisión visual (`*_review.md`), hacer commit limpio y `git push origin main`.
