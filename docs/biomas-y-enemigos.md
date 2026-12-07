# Biomas, Generación de Mazmorras, Enemigos y Jefes

> **Fuentes en código**: `src/world/biomes.js`, `src/world/floorMap.js`, `src/world/dungeon.js`, `src/data/enemies.js`, `src/entities/enemiesAI.js`, `src/entities/bossAI.js`

---

## 1. Estructura de una Incursión y Rutas Dinámicas (`rollRunBiomes`)

Una incursión de campaña recorre **3 Estratos (Pisos 1, 2 y 3)**, cada uno dividido en **3 niveles** (`LEVELS_PER_BIOME = 3`, total **9 niveles**: `1-1` a `3-3`). El juego cuenta con **6 biomas completos (2 biomas alternos por cada estrato)**:

| Estrato / Piso | Bioma Opción A | Bioma Opción B *(Alterno)* |
|---|---|---|
| **Piso 1 (`1-1` a `1-3`)** | **Ruinas del Olimpo Solar** (`olympus`) | **Cumbres Glaciares de Bóreas** (`boreas_peaks`) |
| **Piso 2 (`2-1` a `2-3`)** | **Bosque de Esporas Élficas** (`sporewood`) | **Necrópolis de las Almas** (`soul_necropolis`) |
| **Piso 3 (`3-1` a `3-3`)** | **Forja de Obsidiana Abisal** (`obsidian_forge`) | **Nexo Cibernético** (`cyber_nexus`) |

- **Rutas cambiantes por incursión (`2 × 2 × 2 = 8` combinaciones)**: al comenzar cada nueva run (`GameEngine.startNewRun()`), `rollRunBiomes()` sortea al azar 1 de los 2 biomas para el Piso 1, 1 de los 2 para el Piso 2 y 1 de los 2 para el Piso 3. El portal de fin de estrato muestra el nombre del siguiente bioma sorteado (p. ej. `Portal a Necrópolis (2-1)` o `Portal a Nexo Cibernético (3-1)`).
- **Re-sorteo por ciclo en la Torre Infinita**: al Ascender al menos un dios, los 9 pisos rotan indefinidamente en la **Torre Infinita**; cada vez que completas un ciclo de 9 pisos y pasas al siguiente (`Piso 10`, `Piso 19`, `Piso 28`…), `rollRunBiomes()` vuelve a sortear los 3 biomas del nuevo ciclo (ver [`endgame-y-game-feel.md`](./endgame-y-game-feel.md)).
- **Niveles `X-1` y `X-2` (Exploración + Portal)**: grafo aleatorio de **8 a 10 salas** conectadas. El objetivo es explorar las secciones, despejar salas y encontrar la **Sala del Portal** en el extremo más lejano para avanzar al siguiente nivel. Los niveles **`1-2`**, **`2-2`** y **`3-2`** invocan además un **Altar de Bendiciones** junto al portal (`1-1`, `2-1` y `3-1` no generan altar de fin de nivel).
- **Nivel `X-3` (Exploración + Jefe Titán)**: grafo aleatorio de **7 a 9 salas** que culmina en la **Arena del Jefe** (`21×15` casillas) con el **Jefe Titán exclusivo del bioma activo**. La sala del tesoro de este piso incluye además una **Fuente Sagrada** (`+2 ♥`, escudo al máximo y `+80 ✦`), y derrotar al jefe invoca siempre un Cofre de Jefe y — en los niveles **`1-3`** y **`2-3`** — un **Altar de Bendiciones (Rara+ / Épica+)**, sumando **exactamente 5 Altares de Bendiciones de fin de nivel por incursión** (`1-2`, `1-3`, `2-2`, `2-3`, `3-2`).

---

## 2. Generación procedural de pisos y salas

### Grafo de secciones (`FloorMap` en `src/world/floorMap.js`)
1. Parte siempre de la sala inicial `START` en `(0, 0)` (segura, despejada y visitada).
2. Expande un árbol aleatorio dentro de una cuadrícula acotada de `[-2..2] × [-2..2]` conectando puertas cardinales (`N`, `S`, `E`, `W`), con un 14% de probabilidad de añadir un pasillo extra en bucle entre salas de combate adyacentes.
3. Asigna los tipos de sala (`ROOM_TYPES`) en orden mezclado y probabilístico, preservando siempre **`≥ 2` salas puras de combate**:
   - `START`: punto de entrada seguro (sin enemigos ni trampas).
   - `PORTAL` / `BOSS`: siempre en el nodo a mayor distancia del inicio.
   - `TREASURE`: sala lateral segura (`82%` en pisos `X-1`/`X-2`, `100%` en pisos de jefe `X-3` con Fuente Sagrada).
   - `SHOP` (**Mercader del Olimpo**): **58% de probabilidad** por piso; sala lateral segura con 3 pedestales comprables con Monedas de Incursión `🪙` (ver [`bendiciones-y-salas-especiales.md`](./bendiciones-y-salas-especiales.md)).
   - `ALTAR` (**Altar de Riesgo**): **48% de probabilidad** por piso; sala lateral dedicada al *Pacto de Sangre Permanente* (`-1 ♥` Vida Máxima irrecuperable).
   - `CHALLENGE` (**Sala del Desafío de Sangre**): **54% de probabilidad** por piso; arena de `2–4` oleadas élite que se sella automáticamente al entrar (ver [`bendiciones-y-salas-especiales.md`](./bendiciones-y-salas-especiales.md)).
   - `ELITE_TRAP` (**Cámara de Élites**): **44% de probabilidad** por piso; sala especial de alta intensidad que se sella al entrar, con **`1–2` oleadas de 100% enemigos Élite** y **mayor densidad de trampas (`6–7` base)**; al superarla rueda entre **Vida, Arma, Monedas, Maná o Nada** (ver [`bendiciones-y-salas-especiales.md`](./bendiciones-y-salas-especiales.md)).
   - `MANA_ROOM` (**Cámara de Maná**): **42% de probabilidad** por piso; sala segura sin enemigos ni trampas con una **Estructura de Maná** (`110 HP`) que al destruirse suelta **`80–180 ✦`**.
   - `GOLD_ROOM` (**Cámara de Oro**): **42% de probabilidad** por piso; sala segura sin enemigos ni trampas con una **Estatua de Oro** (`120 HP`) que al destruirse suelta **`20–50 🪙`**.
   - `COMBAT`: salas de enfrentamiento con `1–4` oleadas de enemigos del bioma, trampas y 55% de probabilidad de cofre bloqueado hasta limpiar la sala.
4. **Niebla de guerra y minimapa**: las salas conectadas a una sala visitada se revelan como `?` en el minimapa (`hud.js`); las visitadas muestran su estado e icono (`★` tesoro, `$` mercader, `♦` altar, `⚔` desafío de sangre, `♛` cámara de élites, `✦` cámara de maná, `◉` cámara de oro, `◎` portal o `☠` jefe).

### Constitución física de cada sala (`DungeonRoom` en `src/world/dungeon.js`)
- **Dimensiones**: `17×13` casillas (`34×26 m`) en salas estándar y `21×15` (`42×30 m`) en salas de jefe (`TILE_SIZE = 2.0 m`).
- **Tablero flotante**: losa gruesa biselada (`cliffSlab`) situada bajo el suelo (`y = -0.22`) con textura procedural de cuadrícula romboidal (`getFloorTexture`, cacheada por `biome.id`).
- **Fusión de bloques (`mergeGridRectangles`)**: muros y pozos contiguos se combinan en rectángulos biselados continuos con contornos oscuros uniformes (1 sola malla por bloque para máximo rendimiento).
- **Tipos de casilla (`TILE_TYPES`)**:
  - `FLOOR (0)`: suelo transitable.
  - `WALL (1)`: bloque biselado sólido (detiene movimiento y proyectiles).
  - `WATER (2)`: pozo empotrado temático (*Agua Sagrada*, *Lago Glacial*, *Abismo de Esporas*, *Niebla Espectral*, *Río de Magma* o *Reactor de Plasma*); bloquea el paso, pero los proyectiles vuelan por encima.
  - `BUSH (3)`: coberturas de conos facetados en sierra adaptadas al bioma (hojas, pinos helados, matorrales de cripta o prismas holográficos neón); otorga velocidad extra a Zephyrion y activa detección táctica de Seleneira.
- **Bloqueo de combate y persistencia**: al entrar en una sala sin despejar (`COMBAT`, `PORTAL`, `BOSS`, `CHALLENGE` o `ELITE_TRAP`), las barreras de puerta coral-rojo se cierran (`setDoorsLocked(true)`) hasta derrotar a todas las oleadas de la sala. Al salir y regresar a una sala ya visitada, `saveStateToNode()` preserva cajas rotas, cofres abiertos, pociones, armas dejadas en el suelo, trampas destruidas/detonadas (incluidas las aparecidas durante oleadas), artículos comprados al Mercader, el estado de altares/desafíos/cámaras de élites y estructuras de Maná/Oro destruidas (`structureData`).

---

## 2b. Sistema de Oleadas en Salas de Enemigos (`rollRoomWaveCount` y `EnemyManager`)

Al entrar en cualquier sala de **Combate (`COMBAT`)**, **Portal (`PORTAL`)**, **Desafío de Sangre (`CHALLENGE`)** o **Cámara de Élites (`ELITE_TRAP`)**, el motor determina progresivamente entre **1 y 4 rondas (oleadas)** dentro de la misma sala:

| Tipo de sala | Piso 1 *(Olimpo / Bóreas)* | Piso 2 *(Bosque / Necrópolis)* | Piso 3 *(Forja / Nexo)* / Torre Ciclo 2+ |
|---|---:|---:|---:|
| **Combate (`COMBAT`) y Portal (`PORTAL`)** | **`1 – 2`** oleadas | **`1 – 3`** oleadas | **`2 – 4`** oleadas |
| **Desafío de Sangre (`CHALLENGE`)** | **`2 – 3`** oleadas élite | **`2 – 4`** oleadas élite | **`3 – 4`** oleadas élite |
| **Cámara de Élites (`ELITE_TRAP`)** | **`1 – 2`** oleadas *(100% Élites)* | **`1 – 2`** oleadas *(100% Élites)* | **`1 – 2`** oleadas *(100% Élites)* |

### Mecánicas por transición de oleada (`_queueNextRoomWave` y `_spawnQueuedRoomWave`)
- **Puntos y cantidades distintas por ronda**: al liquidar a todos los enemigos de una oleada, `selectWaveSpawnPoints()` selecciona puntos frescos evitando repetir los de la oleada anterior (`prevWaveSpawnKeys`) y manteniéndose a distancia segura del jugador (`≥ 4.6 m`), mientras `computeRoomWaveCount()` / `computeChallengeWaveCount()` / `computeEliteChamberWaveCount()` varían activamente la cantidad de enemigos entre rondas consecutivas e incrementan ligeramente la presencia de Élites (`+18%` peso por oleada en salas normales).
- **Aviso breve con telegraph en el suelo (`0.95 s`)**: antes de materializar la nueva oleada, suenan alertas, el HUD mantiene el contador (`🔒 ⚔ Ol.X/Y`, `Desafío X/Y` o `♛ Élites X/Y`) y aparecen anillos dorados/carmesí/ámbar exactamente sobre los puntos donde surgirán los refuerzos.
- **Trampas destructibles aleatorias al inicio de cada nueva oleada**: al comenzar la Oleada 2, 3 o 4 existe un **65% de probabilidad** de desplegar **`1–2` trampas destructibles al azar** del bioma activo (ver [`trampas.md`](./trampas.md)).
- **Recompensa por desempeño**: al limpiar más oleadas aumentan el conteo de enemigos derrotados (`×2 ◈` al final de la run) y los drops de `🪙`/`✦`; `CHALLENGE` aporta `+28 ◈` base y `ELITE_TRAP` aporta `+24 ◈` base en el desglose final.

---

## 3. Definición de los 6 Biomas (`ALL_BIOMES` / `BIOME_TIERS`)

> **Arquetipos por bioma (`8` por bioma — `48` enemigos totales)**: cada bioma despliega **4 enemigos normales** (*Melee*, *Arquero*, **Lanzador / Thrower parabólico** que dispara por encima de muros y cajas con telegraph en el suelo, y **Saltador / Leaper de saltos largos** que brinca en arco 3D por encima de cajas, pozos y muros interiores con círculo de aterrizaje) + **4 Élites** (*Élite Melee*, *Élite Arquero/Caster*, **Élite Thrower** con **salva simultánea de 3 bombas parabólicas**, y **Élite Saltador** que libera un **anillo radial de 6–8 proyectiles elementales al aterrizar**). Además, los Saltadores (normales y Élites) de los 4 biomas elementales (*Cumbres Glaciares*, *Bosque de Esporas*, *Forja Abisal* y *Nexo Cibernético*) llevan una **Runa Inestable incrustada**: al morir parpadean `0.55s` y detonan (`hitsAll`); los **4 Saltadores Élites Portarrunas** portan una **Runa Inestable Sobrecargada** (doble anillo dorado giratorio) cuya detonación suprema dispara **8 pinchos de hielo (`45°`)**, o genera zonas más amplias y duraderas (`3.6m / 7.0s` fuego, `4.2m / 6.5s` nube tóxica, `5.4m / 5.0s` tormenta de rayos más rápida).
>
> **Drops y Esencia**: durante el combate ningún enemigo ni jefe suelta Esencia (`◈`). Todos los enemigos normales sueltan `0–4 🪙` y `0–4 ✦` (independientes); los Élites sueltan `0–7 🪙` y `0–7 ✦`; y los 6 Jefes Titanes garantizan **`80–120 ✦`** y **`25–45 🪙`**. La **Esencia Divina (`◈`)** se calcula al finalizar la partida (`Enemigos × 2 + Combate/Portal × 12 + Desafío × 28 + Cámaras de Élites × 24 + Jefes × 75 + Bono`; ver [`armas-y-botin.md`](./armas-y-botin.md)). Para el trasfondo narrativo de cada reino y sus habitantes, consulta [`lore.md`](./lore.md).

---

### Piso 1A — Ruinas del Olimpo Solar (`olympus`, `tierIndex: 0`)
- **Paleta**: suelo de arena dorada cálida (`#f0be74`), bloques de arenisca/terracota (`#e8a566` / `#b67241`), pozo de **Agua Sagrada** turquesa (`#43b3b8`), arbustos verde bosque (`#4ea04b`).
- **Cantidad base de enemigos por oleada**: **`5–7`** (+2 en Difícil, +Tormento/Torre).
- **Trampas exclusivas**: *Obelisco Solar Giratorio* y *Sello de Rayo Celestial*.

| Enemigo | Categoría | HP base | Velocidad | Comportamiento | Drops (`🪙` / `✦`) |
|---|---|---:|---:|---|---:|
| **Hoplita Solar** | Melee | 66 | 4.3 | Persecución y embestida corta (`lunge`) | `0–4` / `0–4` |
| **Arquero del Olimpo** | Arquero | 52 | 3.6 | Mantiene distancia y apunta con láser rojo | `0–4` / `0–4` |
| **Lanzador de Ánforas Solares** | Thrower | 58 | 3.45 | Lanza ánforas ígneas en parábola sobre muros (`1.85m`, 🔥 Quemadura `2.8s`) | `0–4` / `0–4` |
| **Sátiro Acróbata del Olimpo** | Saltador | 72 | 4.5 | Saltos largos sobre obstáculos (`8.2m`) + onda de impacto con empuje *(sin runa)* | `0–4` / `0–4` |
| **Guardián de Mármol** | Élite Melee | 148 | 3.7 | Embestida pesada con onda de choque | `0–7` / `0–7` |
| **Tirador Helios** | Élite Arquero | 112 | 3.85 | Abanico de 3 proyectiles solares (`26°`) | `0–7` / `0–7` |
| **Catapulta Solar Suprema** | Élite Thrower | 122 | 3.45 | **Salva de 3 ánforas parabólicas** (`2.05m`, deja brasas ardientes + 🔥 `3.4s`) | `0–7` / `0–7` |
| **Campeón Sátiro Alado** | Élite Saltador | 150 | 4.55 | Salto largo (`9.0m`) + fuerte empuje (`2.4`) + **anillo radial de 6 lanzas solares** *(sin runa)* | `0–7` / `0–7` |

- **Jefe — HELIOS-REX, Coloso del Sol** (`boss_helios`): `940 HP` base, drops garantizados `80–120 ✦` + `25–45 🪙` *(+75 ◈ al cierre de run)*. Patrones: `solar_spiral`, `sunburst_ring`, `solar_dash`, `sweeping_fan`; invoca Hoplitas Solares.

---

### Piso 1B — Cumbres Glaciares de Bóreas (`boreas_peaks`, `tierIndex: 0`)
- **Paleta**: losas de mármol nevado alabastro (`#cfe7f5` / `#c2def0`), muros de hielo zafiro (`#8ec4e8` / `#4e82ad`), pozo de **Lago Glacial** (`#1e7fb8` / `#36a8e0`), pinos boreales escarchados (`#2e6d82` / `#4b99ad` / `#a8e0f0`).
- **Cantidad base de enemigos por oleada**: **`5–7`** (+2 en Difícil, +Tormento/Torre).
- **Trampas exclusivas**: *Cristal de Ventisca* (`blizzard_crystal`) y *Sello de Estalagmita* (`icicle_seal`).

| Enemigo | Categoría | HP base | Velocidad | Comportamiento | Drops (`🪙` / `✦`) |
|---|---|---:|---:|---|---:|
| **Guerrero Glacial** | Melee *(Frost)* | 68 | 4.25 | Armadura helada con hombreras de hielo y embestida cortante | `0–4` / `0–4` |
| **Cazador de Escarcha** | Arquero *(Frost)* | 54 | 3.65 | Rastreador con capa nevada y báculo de cristales de hielo | `0–4` / `0–4` |
| **Artillero de Granizo** | Thrower *(Frost)* | 60 | 3.4 | Lanza bloques de hielo en arco sobre muros (`1.9m`, **`+1 ❄️` Escarcha**) | `0–4` / `0–4` |
| **Yeti Cristalino Portarruna** | Saltador *(❄️ Runa)* | 78 | 4.1 | Saltos largos (`8.0m`, `+1 ❄️` al caer) + **detona ❄️ Runa de Hielo tras `0.55s` al morir** | `0–4` / `0–4` |
| **Coloso de Hielo** | Élite Melee *(Frost)* | 152 | 3.65 | Embestida pesada con onda de choque glacial cian | `0–7` / `0–7` |
| **Criomante Boreal** | Élite Arquero *(Frost)* | 114 | 3.8 | Abanico de 3 agujas de escarcha (`26°`) | `0–7` / `0–7` |
| **Bombardero de Alud Boreal** | Élite Thrower *(Frost)* | 126 | 3.4 | **Salva de 3 bloques de granizo** (`2.1m`, **`+1 ❄️`** cada impacto) | `0–7` / `0–7` |
| **Titán Yeti Portarruna** | Élite Saltador *(❄️ Sobrecargada)* | 158 | 4.15 | Salto (`8.8m`, **`+2 ❄️`** + **anillo de 6 agujas**) + **❄️ Runa Suprema (`3.4m` + 8 pinchos en `45°`)** | `0–7` / `0–7` |

- **Jefe — BÓREAS-KRON, Titán del Invierno** (`boss_boreas`): `960 HP` base, corona glaciar de 5 agujas y 4 prismas de hielo orbitantes; drops `80–120 ✦` + `25–45 🪙` *(+75 ◈ al cierre)*. Patrones: `frost_spiral`, `blizzard_ring`, `glacial_dash` *(con telegraph en suelo)* y `summon_minions` (Guerreros Glaciales).

---

### Piso 2A — Bosque de Esporas Élficas (`sporewood`, `tierIndex: 1`)
- **Paleta**: baldosas musgo-salvia (`#95cb96`), ruinas jade-caliza (`#73a885` / `#49785d`), pozo de **Abismo de Esporas** lavanda-amatista (`#7a5cd6`), follaje menta-esmeralda (`#3da873`).
- **Cantidad base de enemigos por oleada**: **`6–8`** (+2 en Difícil, +Tormento/Torre).
- **Trampas exclusivas**: *Vaina de Esporas Tóxicas* y *Raíces Espinosas*.

| Enemigo | Categoría | HP base | Velocidad | Comportamiento | Drops (`🪙` / `✦`) |
|---|---|---:|---:|---|---:|
| **Acechador de Esporas** | Melee | 76 | 4.85 | Embestida rápida de corto aviso | `0–4` / `0–4` |
| **Ballestero Silvano** | Arquero | 62 | 3.9 | Disparos veloces de esporas verdes | `0–4` / `0–4` |
| **Mortero Fúngico** | Thrower | 68 | 3.6 | Lanza bulbos tóxicos en parábola (`1.95m`, **☠️ Envenenamiento `5.0s`**) | `0–4` / `0–4` |
| **Sapo de Esporas Inestable** | Saltador *(☠️ Runa)* | 84 | 4.35 | Enormes saltos largos (`9.0m`, salpica veneno) + **detona ☠️ Runa de Veneno tras `0.55s` al morir** | `0–4` / `0–4` |
| **Coloso Fúngico** | Élite Melee | 170 | 3.9 | Embestida pesada con onda de choque | `0–7` / `0–7` |
| **Tejedor de Esporas** | Élite Arquero | 132 | 4.0 | Abanico de 3 esporas arcanas (`28°`) | `0–7` / `0–7` |
| **Cañón Micelial Supremo** | Élite Thrower | 142 | 3.6 | **Salva de 3 bulbos tóxicos** (`2.15m`, **☠️ Veneno `6.0s`** + Fuego Amigo) | `0–7` / `0–7` |
| **Rey Sapo Micelial** | Élite Saltador *(☠️ Sobrecargada)* | 174 | 4.4 | Salto altísimo (`9.6m`, ☠️ `6.0s` + **anillo de 6 esporas**) + **☠️ Runa Suprema (nube `4.2m / 6.5s`)** | `0–7` / `0–7` |

- **Jefe — MYCELIA, Reina de las Esporas** (`boss_mycelia`): `1220 HP` base, drops garantizados `80–120 ✦` + `25–45 🪙` *(+75 ◈ al cierre de run)*. Patrones: `petal_waves`, `double_spiral`, `toxic_ring`, `summon_sprouts`; invoca Acechadores de Esporas.

---

### Piso 2B — Necrópolis de las Almas (`soul_necropolis`, `tierIndex: 1`)
- **Paleta**: losas de pizarra lunar (`#8d99ae` / `#828ea3`), murallas de cripta con filo verdigris (`#6b778f` / `#434d63`), fosas de **Niebla Espectral** turquesa-jade (`#248a78` / `#3ed4b0`), zarzas crepusculares violeta-turquesa (`#3c3457` / `#5d4f82` / `#59b8a0`).
- **Cantidad base de enemigos por oleada**: **`6–8`** (+2 en Difícil, +Tormento/Torre).
- **Trampas exclusivas**: *Lápida Maldita* (`cursed_tombstone`) y *Manos de la Tumba* (`grave_hands`).

| Enemigo | Categoría | HP base | Velocidad | Comportamiento | Drops (`🪙` / `✦`) |
|---|---|---:|---:|---|---:|
| **Esqueleto Segador** | Melee *(Undead)* | 74 | 4.9 | Caja torácica ósea y guadaña espectral veloz | `0–4` / `0–4` |
| **Espectro de Linterna** | Arquero *(Undead)* | 60 | 3.95 | Túnica encapuchada con linterna de fuego fatuo | `0–4` / `0–4` |
| **Lanzador de Cráneos Malditos** | Thrower *(Undead)* | 66 | 3.65 | Lanza cráneos en arco (`1.85m`) que liberan **4 chispas espectrales en cruz `+`** | `0–4` / `0–4` |
| **Sabueso Espectral de Cripta** | Saltador *(Undead)* | 76 | 4.95 | Bestia cuadrúpeda de saltos rápidos (`8.8m`) + zarpazo ralentizador *(sin runa)* | `0–4` / `0–4` |
| **Caballero de Cripta** | Élite Melee *(Undead)* | 174 | 3.85 | Paladín sepulcral con embestida y onda turquesa | `0–7` / `0–7` |
| **Nigromante de Hueso** | Élite Arquero *(Undead)* | 134 | 3.95 | Abanico triple de maldiciones espectrales (`28°`) | `0–7` / `0–7` |
| **Osario Viviente de la Cripta** | Élite Thrower *(Undead)* | 140 | 3.65 | **Salva de 3 cráneos malditos** (`2.0m`, cada uno dispara **4 chispas `+` = 12 proyectiles**) | `0–7` / `0–7` |
| **Alfa Espectral de la Cripta** | Élite Saltador *(Undead)* | 168 | 5.05 | Saltos feroces (`9.4m`) + ralentización `2.0s` + **anillo radial de 8 chispas espectrales** *(sin runa)* | `0–7` / `0–7` |

- **Jefe — THANATOS-REX, Señor de la Cripta** (`boss_thanatos`): `1240 HP` base, soberano flotante de manto fúnebre, costillar de marfil, cuernos óseos y 5 linternas de almas orbitantes; drops `80–120 ✦` + `25–45 🪙` *(+75 ◈ al cierre)*. Patrones: `double_spiral`, `spectral_ring`, `shadow_dash` *(con telegraph)* y `summon_minions` (Esqueletos Segadores).

---

### Piso 3A — Forja de Obsidiana Abisal (`obsidian_forge`, `tierIndex: 2`)
- **Paleta**: losas volcánicas arenisca-pizarra (`#a88378`), basalto y bronce bruñido (`#7c6270` / `#523f4d`), **Río de Magma** coral-ámbar (`#e8582a` / `#ff8a3d`), matorrales de cobre y brasa (`#c25b3e`).
- **Cantidad base de enemigos por oleada**: **`7–10`** (+2 en Difícil, +Tormento/Torre).
- **Trampas exclusivas**: *Géiser de Magma* y *Sierra de Obsidiana en Riel*.

| Enemigo | Categoría | HP base | Velocidad | Comportamiento | Drops (`🪙` / `✦`) |
|---|---|---:|---:|---|---:|
| **Forjado de Obsidiana** | Melee | 92 | 4.55 | Embestida volcánica agresiva | `0–4` / `0–4` |
| **Artillero de Ceniza** | Arquero | 74 | 3.85 | Proyectiles veloces de fuego | `0–4` / `0–4` |
| **Fundidor de Escoria** | Thrower | 82 | 3.65 | Lanza bolas de magma en parábola (`2.0m`) dejando **brasas ardientes (🔥 Quemadura)** | `0–4` / `0–4` |
| **Diablillo Volcánico Portarruna** | Saltador *(🔥 Runa)* | 94 | 4.55 | Saltos largos ígneos (`8.6m`, 🔥 al caer) + **detona 🔥 Runa de Fuego tras `0.55s` al morir** | `0–4` / `0–4` |
| **Verdugo de Basalto** | Élite Melee | 205 | 4.05 | Embestida masiva con onda de choque | `0–7` / `0–7` |
| **Acólito de Brasas** | Élite Caster | 158 | 3.6 | Explosión circular de 8 proyectiles (`ringBurstCount: 8`) | `0–7` / `0–7` |
| **Forjador de Cataclismos** | Élite Thrower | 168 | 3.65 | **Salva de 3 bombas de magma** (`2.2m`) dejando 3 charcos de brasas ardientes (🔥 `3.6s`) | `0–7` / `0–7` |
| **Señor Diablillo Abisal** | Élite Saltador *(🔥 Sobrecargada)* | 198 | 4.6 | Salto ígneo (`9.2m`, 🔥 `3.6s` + **anillo de 6 llamas**) + **🔥 Runa Suprema (`3.7m` + charco `3.6m / 7.0s`)** | `0–7` / `0–7` |

- **Jefe — IGNIS-VORTEX, Señor de la Forja** (`boss_ignis`): `1580 HP` base, drops garantizados `80–120 ✦` + `25–45 🪙` *(+75 ◈ al cierre de run)*. Patrones: `crossfire_curtain`, `meteor_barrage`, `infernal_dash` *(con telegraph en el suelo)*, `nova_spiral`; invoca Forjados de Obsidiana.

---

### Piso 3B — Nexo Cibernético (`cyber_nexus`, `tierIndex: 2`)
- **Paleta**: paneles de titanio-índigo con nodos de circuito cian (`#687494` / `#3d88a8` / `#4ceeff`), muros acorazados de titanio y neón magenta (`#4f5a7d` / `#323957`), fosas de **Reactor de Plasma** rosa-cian (`#c4289b` / `#ff52cc`), prismas holográficos emisivos (`#3c52a8` / `#3ec8e8` / `#e856c8`).
- **Cantidad base de enemigos por oleada**: **`7–10`** (+2 en Difícil, +Tormento/Torre).
- **Trampas exclusivas**: *Emisor Láser Dual* (`dual_laser_turret`) y *Mina de Pulso EMP* (`emp_mine`).

| Enemigo | Categoría | HP base | Velocidad | Comportamiento | Drops (`🪙` / `✦`) |
|---|---|---:|---:|---|---:|
| **Dron Cuchilla** | Melee *(Cyber)* | 90 | 4.7 | Unidad rápida con hoja de plasma cian y propulsores | `0–4` / `0–4` |
| **Centinela Láser** | Arquero *(Cyber)* | 72 | 3.95 | Tirador con anillo flotante y cañón láser magenta | `0–4` / `0–4` |
| **Dron Bombardero de Plasma** | Thrower *(Cyber)* | 80 | 3.8 | Lanza granadas EMP en parábola (`2.0m`, **`+1 ⚡` Carga Eléctrica**) | `0–4` / `0–4` |
| **Androide Saltador Volt** | Saltador *(⚡ Runa)* | 96 | 4.65 | Propulsores de salto largo (`9.2m`, `+1 ⚡` al caer) + **detona ⚡ Runa de Trueno tras `0.55s` al morir** | `0–4` / `0–4` |
| **Mecha Ejecutor** | Élite Melee *(Cyber)* | 208 | 4.0 | Exoesqueleto acorazado con onda de choque neón | `0–7` / `0–7` |
| **Núcleo Cibernético** | Élite Caster *(Cyber)* | 162 | 3.65 | Ráfaga radial de 8 proyectiles de plasma (`ringBurstCount: 8`) | `0–7` / `0–7` |
| **Artillería Orbital EMP** | Élite Thrower *(Cyber)* | 166 | 3.8 | **Salva de 3 granadas EMP parabólicas** (`2.2m`, **`+1 ⚡`** cada impacto) | `0–7` / `0–7` |
| **Exoesqueleto Saltador Volt-X** | Élite Saltador *(⚡ Sobrecargada)* | 202 | 4.7 | Salto propulsado (`9.8m`, **`+2 ⚡`** + **anillo de 6 arcos**) + **⚡ Runa Suprema (tormenta `5.4m / 5.0s`)** | `0–7` / `0–7` |

- **Jefe — OMEGA-PRIME, Arquitecto del Nexo** (`boss_omega`): `1620 HP` base, titán cibernético flotante con exo-alas de titanio, núcleo de plasma magenta y 4 drones holográficos orbitantes; drops `80–120 ✦` + `25–45 🪙` *(+75 ◈ al cierre)*. Patrones: `crossfire_curtain`, `plasma_barrage`, `plasma_dash` *(con telegraph)*, `nova_spiral` y `summon_minions` (Drones Cuchilla).

---

## 4. Escalado de dificultad y fases de Jefes

### Modificadores de Dificultad (`DIFFICULTY_SETTINGS`)

| Modo | HP Enemigos/Jefes | Cadencia Enemiga | Velocidad Balas | Enemigos Extra/Sala | Multiplicador Esencia |
|---|---:|---:|---:|---:|---:|
| **Normal** | `×1.00` | `×1.00` | `×1.00` | `+0` | `×1.00` |
| **Difícil** | `×1.38` | `×1.22` | `×1.15` | `+2` | **`×1.50` (+50% ◈)** |

Además, el HP de los enemigos normales escala por estrato mediante `1 + biomeIndex × 0.28`, y se acumula con los modificadores de **Tormento I–V** y **Torre Infinita** (ver [`endgame-y-game-feel.md`](./endgame-y-game-feel.md)).

### Fases de Jefes (`bossAI.js`)
Cada uno de los 6 jefes atraviesa **3 fases** marcadas visualmente al **60%** y **30%** en la barra superior de vida del jefe, con explosión visual, cámara en *zoom punch* y aumento de intensidad *bullet hell*:
- **Fase I** (`100% – 61% HP`): cadencia estándar.
- **Fase II** (`≤ 60% HP`): anuncio `¡FASE II!`, mayor ritmo de patrones.
- **Fase III** (`≤ 30% HP`): anuncio `¡FURIA FINAL!`, ráfagas aceleradas y presión constante.
- **Resistencia a control**: los jefes reducen la duración de aturdimiento al `35%` y de ralentización al `50%` para evitar bloqueos permanentes. Al morir, limpian balas enemigas, activan cámara lenta dramática (`1.25s`, reiniciada automáticamente al pasar al siguiente piso), desbloquean el portal, liberan `80–120 ✦` de maná y `25–45 🪙` monedas, generan siempre un **Cofre de Jefe con arma garantizada** y — en los pisos **`1-3`** y **`2-3`** — invocan un **Altar de Bendiciones (Rara+/Épica+)**.


