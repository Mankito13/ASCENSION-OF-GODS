# Biomas, Generación de Mazmorras, Enemigos y Jefes

> **Fuentes en código**: `src/world/biomes.js`, `src/world/floorMap.js`, `src/world/dungeon.js`, `src/data/enemies.js`, `src/entities/enemiesAI.js`, `src/entities/bossAI.js`

---

## 1. Estructura de una Incursión (Modo Incursión Divina)

Una incursión consta de **3 biomas consecutivos**, cada uno dividido en **3 niveles** (`LEVELS_PER_BIOME = 3`):

- **Niveles `X-1` y `X-2` (Exploración + Portal)**: grafo aleatorio de **7 a 8 salas** conectadas. El objetivo es explorar las secciones, despejar salas y encontrar la **Sala del Portal** en el extremo más lejano (que además invoca un **Altar de Bendiciones** al despejarse) para avanzar al siguiente nivel.
- **Nivel `X-3` (Exploración + Jefe Titán)**: grafo aleatorio de **7 salas** que culmina en la **Arena del Jefe** (`21×15` casillas). La sala del tesoro de este piso incluye además una **Fuente Sagrada** (`+2 ♥`, escudo al máximo y `+80 ✦`), y derrotar al jefe invoca un Cofre de Jefe y un **Altar de Bendiciones (Rara+)**.

---

## 2. Generación procedural de pisos y salas

### Grafo de secciones (`FloorMap` en `src/world/floorMap.js`)
1. Parte siempre de la sala inicial `START` en `(0, 0)` (segura, despejada y visitada).
2. Expande un árbol aleatorio dentro de una cuadrícula acotada de `[-2..2] × [-2..2]` conectando puertas cardinales (`N`, `S`, `E`, `W`), con un 14% de probabilidad de añadir un pasillo extra en bucle entre salas de combate adyacentes.
3. Asigna los tipos de sala (`ROOM_TYPES`) preservando siempre `≥ 2` salas puras de combate:
   - `START`: punto de entrada seguro (sin enemigos ni trampas).
   - `PORTAL` / `BOSS`: siempre en el nodo a mayor distancia del inicio.
   - `TREASURE`: sala lateral segura (sin enemigos ni trampas; contiene cofre desbloqueado y, en pisos `X-3`, Fuente Sagrada).
   - `SHOP` (**Mercader del Olimpo**): sala lateral segura garantizada por piso con 3 pedestales de compra con Esencia de Incursión (ver [`bendiciones-y-salas-especiales.md`](./bendiciones-y-salas-especiales.md)).
   - `ALTAR` (**Altar de Riesgo**): sala lateral con altar de pactos de sangre y desafíos de emboscada (ver [`bendiciones-y-salas-especiales.md`](./bendiciones-y-salas-especiales.md)).
   - `COMBAT`: salas de enfrentamiento con enemigos aleatorios del bioma, trampas y 55% de probabilidad de cofre bloqueado hasta limpiar la sala.
4. **Niebla de guerra y minimapa**: las salas conectadas a una sala visitada se revelan como `?` en el minimapa (`hud.js`); las visitadas muestran su estado e icono (`★` tesoro, `◈` mercader, `♦` altar, `◎` portal o `☠` jefe).

### Constitución física de cada sala (`DungeonRoom` en `src/world/dungeon.js`)
- **Dimensiones**: `17×13` casillas (`34×26 m`) en salas estándar y `21×15` (`42×30 m`) en salas de jefe (`TILE_SIZE = 2.0 m`).
- **Tablero flotante**: losa gruesa biselada (`cliffSlab`) situada bajo el suelo (`y = -0.22`) con textura procedural de cuadrícula romboidal (`getFloorTexture`).
- **Fusión de bloques (`mergeGridRectangles`)**: muros y pozos contiguos se combinan en rectángulos biselados continuos con contornos oscuros uniformes (1 sola malla por bloque para máximo rendimiento).
- **Tipos de casilla (`TILE_TYPES`)**:
  - `FLOOR (0)`: suelo transitable.
  - `WALL (1)`: bloque biselado sólido (detiene movimiento y proyectiles).
  - `WATER (2)`: pozo empotrado temático (Agua Sagrada / Esporas / Magma); bloquea el paso, pero los proyectiles vuelan por encima.
  - `BUSH (3)`: arbustos de conos facetados en sierra; otorga velocidad extra a Zephyrion y activa detección táctica de Seleneira.
- **Bloqueo de combate y persistencia**: al entrar en una sala sin despejar (o al iniciar una emboscada del Altar de Riesgo), las barreras de puerta coral-rojo se cierran (`setDoorsLocked(true)`) hasta derrotar a todos los enemigos. Al salir y regresar a una sala ya visitada, `saveStateToNode()` preserva cajas rotas, cofres abiertos, pociones, armas dejadas en el suelo, trampas destruidas/detonadas, artículos comprados al Mercader y el estado usado de los altares.

---

## 3. Definición de los 3 Biomas (`BIOMES`)

### Bioma 1 — Ruinas del Olimpo Solar (`olympus`, índice `0`)
- **Paleta**: suelo de arena dorada cálida (`#f0be74`), bloques de arenisca/terracota (`#e8a566` / `#b67241`), pozo de **Agua Sagrada** turquesa (`#43b3b8`), arbustos verde bosque (`#4ea04b`).
- **Cantidad base de enemigos por sala**: `3–5` (+2 en Difícil).
- **Trampas exclusivas**: *Obelisco Solar Giratorio* y *Sello de Rayo Celestial*.

| Enemigo | Categoría | HP base | Velocidad | Comportamiento | Esencia | Maná (orbes) |
|---|---|---:|---:|---|---:|---:|
| **Hoplita Solar** | Melee | 66 | 4.3 | Persecución y embestida corta (`lunge`) | 8 | 2 |
| **Arquero del Olimpo** | Arquero | 52 | 3.6 | Mantiene distancia y apunta con láser rojo | 9 | 2 |
| **Guardián de Mármol** | Élite Melee | 148 | 3.7 | Embestida pesada con onda de choque | 18 | 4 |
| **Tirador Helios** | Élite Arquero | 112 | 3.85 | Abanico de 3 proyectiles solares (`26°`) | 19 | 4 |

- **Jefe — HELIOS-REX, Coloso del Sol** (`boss_helios`): `940 HP` base, recompensa `90 ◈`. Patrones: `solar_spiral`, `sunburst_ring`, `solar_dash`, `sweeping_fan`; invoca Hoplitas Solares.

---

### Bioma 2 — Bosque de Esporas Élficas (`sporewood`, índice `1`)
- **Paleta**: baldosas musgo-salvia (`#95cb96`), ruinas jade-caliza (`#73a885` / `#49785d`), pozo de **Abismo de Esporas** lavanda-amatista (`#7a5cd6`), follaje menta-esmeralda (`#3da873`).
- **Cantidad base de enemigos por sala**: `4–6` (+2 en Difícil).
- **Trampas exclusivas**: *Vaina de Esporas Tóxicas* y *Raíces Espinosas*.

| Enemigo | Categoría | HP base | Velocidad | Comportamiento | Esencia | Maná (orbes) |
|---|---|---:|---:|---|---:|---:|
| **Acechador de Esporas** | Melee | 76 | 4.85 | Embestida rápida de corto aviso | 10 | 2 |
| **Ballestero Silvano** | Arquero | 62 | 3.9 | Disparos veloces de esporas verdes | 11 | 2 |
| **Coloso Fúngico** | Élite Melee | 170 | 3.9 | Embestida pesada con onda de choque | 22 | 4 |
| **Tejedor de Esporas** | Élite Arquero | 132 | 4.0 | Abanico de 3 esporas arcanas (`28°`) | 23 | 4 |

- **Jefe — MYCELIA, Reina de las Esporas** (`boss_mycelia`): `1220 HP` base, recompensa `125 ◈`. Patrones: `petal_waves`, `double_spiral`, `toxic_ring`, `summon_sprouts`; invoca Acechadores de Esporas.

---

### Bioma 3 — Forja de Obsidiana Abisal (`obsidian_forge`, índice `2`)
- **Paleta**: losas volcánicas arenisca-pizarra (`#a88378`), basalto y bronce bruñido (`#7c6270` / `#523f4d`), **Río de Magma** coral-ámbar (`#e8582a` / `#ff8a3d`), matorrales de cobre y brasa (`#c25b3e`).
- **Cantidad base de enemigos por sala**: `5–7` (+2 en Difícil).
- **Trampas exclusivas**: *Géiser de Magma* y *Sierra de Obsidiana en Riel*.

| Enemigo | Categoría | HP base | Velocidad | Comportamiento | Esencia | Maná (orbes) |
|---|---|---:|---:|---|---:|---:|
| **Forjado de Obsidiana** | Melee | 92 | 4.55 | Embestida volcánica agresiva | 13 | 3 |
| **Artillero de Ceniza** | Arquero | 74 | 3.85 | Proyectiles veloces de fuego | 14 | 3 |
| **Verdugo de Basalto** | Élite Melee | 205 | 4.05 | Embestida masiva con onda de choque | 26 | 5 |
| **Acólito de Brasas** | Élite Caster | 158 | 3.6 | Explosión circular de 8 proyectiles (`ringBurstCount: 8`) | 28 | 5 |

- **Jefe — IGNIS-VORTEX, Señor de la Forja** (`boss_ignis`): `1580 HP` base, recompensa `175 ◈`. Patrones: `crossfire_curtain`, `meteor_barrage`, `infernal_dash`, `nova_spiral`; invoca Forjados de Obsidiana.

---

## 4. Escalado de dificultad y fases de Jefes

### Modificadores de Dificultad (`DIFFICULTY_SETTINGS`)

| Modo | HP Enemigos/Jefes | Cadencia Enemiga | Velocidad Balas | Enemigos Extra/Sala | Multiplicador Esencia |
|---|---:|---:|---:|---:|---:|
| **Normal** | `×1.00` | `×1.00` | `×1.00` | `+0` | `×1.00` |
| **Difícil** | `×1.38` | `×1.22` | `×1.15` | `+2` | **`×1.50` (+50% ◈)** |

Además, el HP de los enemigos normales escala por bioma mediante `1 + biomeIndex × 0.28`.

### Fases de Jefes (`bossAI.js`)
Cada jefe atraviesa **3 fases** con explosión visual, cámara en *zoom punch* y aumento de intensidad *bullet hell*:
- **Fase I** (`100% – 61% HP`): cadencia estándar.
- **Fase II** (`≤ 60% HP`): anuncio `¡FASE II!`, mayor ritmo de patrones.
- **Fase III** (`≤ 30% HP`): anuncio `¡FURIA FINAL!`, ráfagas aceleradas y presión constante.
- **Resistencia a control**: los jefes reducen la duración de aturdimiento al `35%` y de ralentización al `50%` para evitar bloqueos permanentes. Al morir, limpian balas enemigas, activan cámara lenta dramática (`1.25s`), desbloquean el portal y siempre generan un **Cofre de Jefe con arma garantizada**.
