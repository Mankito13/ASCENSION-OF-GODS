# Biomas, Generación de Mazmorras, Enemigos y Jefes

> **Fuentes en código**: `src/world/biomes.js`, `src/world/floorMap.js`, `src/world/dungeon.js`, `src/data/enemies.js`, `src/entities/enemiesAI.js`, `src/entities/bossAI.js`

---

## 1. Estructura de una Incursión (Campaña vs. Torre Infinita)

Una incursión de campaña consta de **3 biomas consecutivos**, cada uno dividido en **3 niveles** (`LEVELS_PER_BIOME = 3`). Al Ascender al menos un dios, estos mismos 9 pisos rotan indefinidamente en la **Torre Infinita** (ver [`endgame-y-game-feel.md`](./endgame-y-game-feel.md)):

- **Niveles `X-1` y `X-2` (Exploración + Portal)**: grafo aleatorio de **7 a 9 salas** conectadas. El objetivo es explorar las secciones, despejar salas y encontrar la **Sala del Portal** en el extremo más lejano (que invoca un **Altar de Bendiciones** al despejarse) para avanzar al siguiente nivel.
- **Nivel `X-3` (Exploración + Jefe Titán)**: grafo aleatorio de **7 a 8 salas** que culmina en la **Arena del Jefe** (`21×15` casillas). La sala del tesoro de este piso incluye además una **Fuente Sagrada** (`+2 ♥`, escudo al máximo y `+80 ✦`), y derrotar al jefe invoca un Cofre de Jefe y un **Altar de Bendiciones (Rara+ / Épica+)**.

---

## 2. Generación procedural de pisos y salas

### Grafo de secciones (`FloorMap` en `src/world/floorMap.js`)
1. Parte siempre de la sala inicial `START` en `(0, 0)` (segura, despejada y visitada).
2. Expande un árbol aleatorio dentro de una cuadrícula acotada de `[-2..2] × [-2..2]` conectando puertas cardinales (`N`, `S`, `E`, `W`), con un 14% de probabilidad de añadir un pasillo extra en bucle entre salas de combate adyacentes.
3. Asigna los tipos de sala (`ROOM_TYPES`) de forma probabilística, preservando siempre **`≥ 2` salas puras de combate**:
   - `START`: punto de entrada seguro (sin enemigos ni trampas).
   - `PORTAL` / `BOSS`: siempre en el nodo a mayor distancia del inicio.
   - `TREASURE`: sala lateral segura (`82%` en pisos `X-1`/`X-2`, `100%` en pisos de jefe `X-3` con Fuente Sagrada).
   - `SHOP` (**Mercader del Olimpo**): **58% de probabilidad** por piso; sala lateral segura con 3 pedestales comprables con Monedas de Incursión `🪙` (ver [`bendiciones-y-salas-especiales.md`](./bendiciones-y-salas-especiales.md)).
   - `ALTAR` (**Altar de Riesgo**): **48% de probabilidad** por piso; sala lateral dedicada al *Pacto de Sangre Permanente* (`-1 ♥` Vida Máxima irrecuperable).
   - `CHALLENGE` (**Sala del Desafío de Sangre**): **54% de probabilidad** por piso; arena de 2 oleadas intensas con élites que se sella automáticamente al entrar (ver [`bendiciones-y-salas-especiales.md`](./bendiciones-y-salas-especiales.md)).
   - `COMBAT`: salas de enfrentamiento con enemigos aleatorios del bioma, trampas y 55% de probabilidad de cofre bloqueado hasta limpiar la sala.
4. **Niebla de guerra y minimapa**: las salas conectadas a una sala visitada se revelan como `?` en el minimapa (`hud.js`); las visitadas muestran su estado e icono (`★` tesoro, `$` mercader, `♦` altar, `⚔` desafío de sangre, `◎` portal o `☠` jefe).

### Constitución física de cada sala (`DungeonRoom` en `src/world/dungeon.js`)
- **Dimensiones**: `17×13` casillas (`34×26 m`) en salas estándar y `21×15` (`42×30 m`) en salas de jefe (`TILE_SIZE = 2.0 m`).
- **Tablero flotante**: losa gruesa biselada (`cliffSlab`) situada bajo el suelo (`y = -0.22`) con textura procedural de cuadrícula romboidal (`getFloorTexture`).
- **Fusión de bloques (`mergeGridRectangles`)**: muros y pozos contiguos se combinan en rectángulos biselados continuos con contornos oscuros uniformes (1 sola malla por bloque para máximo rendimiento).
- **Tipos de casilla (`TILE_TYPES`)**:
  - `FLOOR (0)`: suelo transitable.
  - `WALL (1)`: bloque biselado sólido (detiene movimiento y proyectiles).
  - `WATER (2)`: pozo empotrado temático (Agua Sagrada / Esporas / Magma); bloquea el paso, pero los proyectiles vuelan por encima.
  - `BUSH (3)`: arbustos de conos facetados en sierra; otorga velocidad extra a Zephyrion y activa detección táctica de Seleneira.
- **Bloqueo de combate y persistencia**: al entrar en una sala sin despejar (`COMBAT`, `PORTAL`, `BOSS` o `CHALLENGE`), las barreras de puerta coral-rojo se cierran (`setDoorsLocked(true)`) hasta derrotar a todas las oleadas de la sala. Al salir y regresar a una sala ya visitada, `saveStateToNode()` preserva cajas rotas, cofres abiertos, pociones, armas dejadas en el suelo, trampas destruidas/detonadas (incluidas las aparecidas durante oleadas), artículos comprados al Mercader y el estado de altares y desafíos.

---

## 2b. Sistema de Oleadas en Salas de Enemigos (`rollRoomWaveCount` y `EnemyManager`)

Al entrar en cualquier sala de **Combate (`COMBAT`)**, **Portal (`PORTAL`)** o **Desafío de Sangre (`CHALLENGE`)**, el motor determina progresivamente entre **1 y 4 rondas (oleadas)** dentro de la misma sala:

| Tipo de sala | Bioma 1 (Olimpo) | Bioma 2 (Bosque) | Bioma 3 (Forja) / Torre Ciclo 2+ |
|---|---:|---:|---:|
| **Combate (`COMBAT`) y Portal (`PORTAL`)** | **`1 – 2`** oleadas | **`1 – 3`** oleadas | **`2 – 4`** oleadas |
| **Desafío de Sangre (`CHALLENGE`)** | **`2 – 3`** oleadas élite | **`2 – 4`** oleadas élite | **`3 – 4`** oleadas élite |

### Mecánicas por transición de oleada (`_queueNextRoomWave` y `_spawnQueuedRoomWave`)
- **Puntos y cantidades distintas por ronda**: al liquidar a todos los enemigos de una oleada, `selectWaveSpawnPoints()` selecciona puntos frescos evitando repetir los de la oleada anterior (`prevWaveSpawnKeys`) y manteniéndose a distancia segura del jugador (`≥ 4.6 m`), mientras `computeRoomWaveCount()` / `computeChallengeWaveCount()` varían activamente la cantidad de enemigos entre rondas consecutivas e incrementan ligeramente la presencia de Élites (`+18%` peso por oleada).
- **Aviso breve con telegraph en el suelo (`0.95 s`)**: antes de materializar la nueva oleada, suenan alertas, el HUD mantiene el contador (`🔒 ⚔ Ol.X/Y` o `Desafío X/Y`) y aparecen anillos dorados/carmesí exactamente sobre los puntos donde surgirán los refuerzos.
- **Trampas destructibles aleatorias al inicio de cada nueva oleada**: al comenzar la Oleada 2, 3 o 4 existe un **65% de probabilidad** de desplegar **`1–2` trampas destructibles al azar** (ver [`trampas.md`](./trampas.md)).
- **Recompensa adicional**: despejar salas de múltiples oleadas concede `+6 ◈` extra por cada oleada adicional en `COMBAT`/`PORTAL`, y `+5 🪙` / `+8 ◈` por oleada adicional (por encima de 2) en `CHALLENGE`.

---

## 3. Definición de los 3 Biomas (`BIOMES`)

> **Drops por derrota**: todos los enemigos normales sueltan `0–4 🪙` y `0–4 ✦` (independientes); todos los Élites sueltan `0–7 🪙` y `0–7 ✦` (independientes); todos los Jefes Titanes garantizan **`80–120 ✦`** y **`25–45 🪙`** (ver [`armas-y-botin.md`](./armas-y-botin.md)).

### Bioma 1 — Ruinas del Olimpo Solar (`olympus`, índice `0`)
- **Paleta**: suelo de arena dorada cálida (`#f0be74`), bloques de arenisca/terracota (`#e8a566` / `#b67241`), pozo de **Agua Sagrada** turquesa (`#43b3b8`), arbustos verde bosque (`#4ea04b`).
- **Cantidad base de enemigos por sala**: **`5–7`** (+2 en Difícil, +Tormento/Torre).
- **Trampas exclusivas**: *Obelisco Solar Giratorio* y *Sello de Rayo Celestial*.

| Enemigo | Categoría | HP base | Velocidad | Comportamiento | Esencia (`◈`) | Drops (`🪙` / `✦`) |
|---|---|---:|---:|---|---:|---:|
| **Hoplita Solar** | Melee | 66 | 4.3 | Persecución y embestida corta (`lunge`) | 8 | `0–4` / `0–4` |
| **Arquero del Olimpo** | Arquero | 52 | 3.6 | Mantiene distancia y apunta con láser rojo | 9 | `0–4` / `0–4` |
| **Guardián de Mármol** | Élite Melee | 148 | 3.7 | Embestida pesada con onda de choque | 18 | `0–7` / `0–7` |
| **Tirador Helios** | Élite Arquero | 112 | 3.85 | Abanico de 3 proyectiles solares (`26°`) | 19 | `0–7` / `0–7` |

- **Jefe — HELIOS-REX, Coloso del Sol** (`boss_helios`): `940 HP` base, recompensa `90 ◈` + `80–120 ✦` + `25–45 🪙`. Patrones: `solar_spiral`, `sunburst_ring`, `solar_dash` *(con telegraph en el suelo)*, `sweeping_fan`; invoca Hoplitas Solares.

---

### Bioma 2 — Bosque de Esporas Élficas (`sporewood`, índice `1`)
- **Paleta**: baldosas musgo-salvia (`#95cb96`), ruinas jade-caliza (`#73a885` / `#49785d`), pozo de **Abismo de Esporas** lavanda-amatista (`#7a5cd6`), follaje menta-esmeralda (`#3da873`).
- **Cantidad base de enemigos por sala**: **`6–8`** (+2 en Difícil, +Tormento/Torre).
- **Trampas exclusivas**: *Vaina de Esporas Tóxicas* y *Raíces Espinosas*.

| Enemigo | Categoría | HP base | Velocidad | Comportamiento | Esencia (`◈`) | Drops (`🪙` / `✦`) |
|---|---|---:|---:|---|---:|---:|
| **Acechador de Esporas** | Melee | 76 | 4.85 | Embestida rápida de corto aviso | 10 | `0–4` / `0–4` |
| **Ballestero Silvano** | Arquero | 62 | 3.9 | Disparos veloces de esporas verdes | 11 | `0–4` / `0–4` |
| **Coloso Fúngico** | Élite Melee | 170 | 3.9 | Embestida pesada con onda de choque | 22 | `0–7` / `0–7` |
| **Tejedor de Esporas** | Élite Arquero | 132 | 4.0 | Abanico de 3 esporas arcanas (`28°`) | 23 | `0–7` / `0–7` |

- **Jefe — MYCELIA, Reina de las Esporas** (`boss_mycelia`): `1220 HP` base, recompensa `125 ◈` + `80–120 ✦` + `25–45 🪙`. Patrones: `petal_waves`, `double_spiral`, `toxic_ring`, `summon_sprouts`; invoca Acechadores de Esporas.

---

### Bioma 3 — Forja de Obsidiana Abisal (`obsidian_forge`, índice `2`)
- **Paleta**: losas volcánicas arenisca-pizarra (`#a88378`), basalto y bronce bruñido (`#7c6270` / `#523f4d`), **Río de Magma** coral-ámbar (`#e8582a` / `#ff8a3d`), matorrales de cobre y brasa (`#c25b3e`).
- **Cantidad base de enemigos por sala**: **`7–10`** (+2 en Difícil, +Tormento/Torre).
- **Trampas exclusivas**: *Géiser de Magma* y *Sierra de Obsidiana en Riel*.

| Enemigo | Categoría | HP base | Velocidad | Comportamiento | Esencia (`◈`) | Drops (`🪙` / `✦`) |
|---|---|---:|---:|---|---:|---:|
| **Forjado de Obsidiana** | Melee | 92 | 4.55 | Embestida volcánica agresiva | 13 | `0–4` / `0–4` |
| **Artillero de Ceniza** | Arquero | 74 | 3.85 | Proyectiles veloces de fuego | 14 | `0–4` / `0–4` |
| **Verdugo de Basalto** | Élite Melee | 205 | 4.05 | Embestida masiva con onda de choque | 26 | `0–7` / `0–7` |
| **Acólito de Brasas** | Élite Caster | 158 | 3.6 | Explosión circular de 8 proyectiles (`ringBurstCount: 8`) | 28 | `0–7` / `0–7` |

- **Jefe — IGNIS-VORTEX, Señor de la Forja** (`boss_ignis`): `1580 HP` base, recompensa `175 ◈` + `80–120 ✦` + `25–45 🪙`. Patrones: `crossfire_curtain`, `meteor_barrage`, `infernal_dash` *(con telegraph en el suelo)*, `nova_spiral`; invoca Forjados de Obsidiana.

---

## 4. Escalado de dificultad y fases de Jefes

### Modificadores de Dificultad (`DIFFICULTY_SETTINGS`)

| Modo | HP Enemigos/Jefes | Cadencia Enemiga | Velocidad Balas | Enemigos Extra/Sala | Multiplicador Esencia |
|---|---:|---:|---:|---:|---:|
| **Normal** | `×1.00` | `×1.00` | `×1.00` | `+0` | `×1.00` |
| **Difícil** | `×1.38` | `×1.22` | `×1.15` | `+2` | **`×1.50` (+50% ◈)** |

Además, el HP de los enemigos normales escala por bioma mediante `1 + biomeIndex × 0.28`, y se acumula con los modificadores de **Tormento I–V** y **Torre Infinita** (ver [`endgame-y-game-feel.md`](./endgame-y-game-feel.md)).

### Fases de Jefes (`bossAI.js`)
Cada jefe atraviesa **3 fases** marcadas visualmente al **60%** y **30%** en la barra superior de vida del jefe, con explosión visual, cámara en *zoom punch* y aumento de intensidad *bullet hell*:
- **Fase I** (`100% – 61% HP`): cadencia estándar.
- **Fase II** (`≤ 60% HP`): anuncio `¡FASE II!`, mayor ritmo de patrones.
- **Fase III** (`≤ 30% HP`): anuncio `¡FURIA FINAL!`, ráfagas aceleradas y presión constante.
- **Resistencia a control**: los jefes reducen la duración de aturdimiento al `35%` y de ralentización al `50%` para evitar bloqueos permanentes. Al morir, limpian balas enemigas, activan cámara lenta dramática (`1.25s`), desbloquean el portal, liberan `80–120 ✦` de maná y `25–45 🪙` monedas, y siempre generan un **Cofre de Jefe con arma garantizada** y un **Altar de Bendiciones**.
