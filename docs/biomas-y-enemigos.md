# Biomas (11), Generación de Mazmorras, 88 Enemigos y 16 Jefes (`v2.0.0`)

> **Fuentes en código**: `src/world/biomes.js`, `src/world/floorMap.js`, `src/world/dungeon.js`, `src/data/enemies.js`, `src/entities/enemiesAI.js`, `src/entities/bossAI.js`

---

## 1. Estructura de una Incursión y Rutas Dinámicas (`rollRunBiomes`)

Una incursión de campaña recorre **3 Estratos estándar (Pisos 1, 2 y 3)**, cada uno dividido en **3 niveles** (`LEVELS_PER_BIOME = 3`, total **9 niveles**: `1-1` a `3-3`), más un **Bioma Secreto Tier 4** opcional de **3 niveles adicionales (`4-1` a `4-3`)** tras vencer `3-3`. El juego cuenta con **11 biomas completos** (9 biomas alternos en los Pisos 1–3 + **2 Biomas Secretos Tier 4 sorteados aleatoriamente `50%/50%`**):

| Estrato / Piso | Bioma Opción A | Bioma Opción B *(Alterno)* | Bioma Opción C *(Alterno)* |
|---|---|---|---|
| **Piso 1 (`1-1` a `1-3`)** | **Ruinas del Olimpo Solar** (`olympus`) | **Cumbres Glaciares de Bóreas** (`boreas_peaks`) | **🏜️ Dunas y Pirámides de Anubis** (`anubis_dunes`) |
| **Piso 2 (`2-1` a `2-3`)** | **Bosque de Esporas Élficas** (`sporewood`) | **Necrópolis de las Almas** (`soul_necropolis`) | **🔱 Abismo de Atlántida** (`atlantis_depths`) |
| **Piso 3 (`3-1` a `3-3`)** | **Forja de Obsidiana Abisal** (`obsidian_forge`) | **Nexo Cibernético** (`cyber_nexus`) | **⛩️ Santuario de la Luna Carmesí** (`crimson_shrine`, *2 jefes aleatorios*) |
| **Piso 4 Secreto — Tier 4 (`4-1` a `4-3`)** | **⚗️ El Crisol Fracturado** (`unstable_crucible` · `50%`) | **🌸 Islas de la Flor Celestial** (`celestial_bloom` · `50%`) | *(Desbloqueados tras completar Campaña en Normal y Difícil; ambos pueden abrir la Cámara de Ambrosía en Difícil/Tormento)* |

- **Rutas cambiantes por incursión (`3 × 3 × 3 = 27` combinaciones + 2 reinos Tier 4)**: al comenzar cada nueva run (`GameEngine.startNewRun()`), `rollRunBiomes()` sortea al azar 1 de los 3 biomas para el Piso 1, 1 de los 3 para el Piso 2 y 1 de los 3 para el Piso 3.
- **Doble Jefe Final Aleatorio en Japón (`crimson_shrine`, `50% / 50%`)**: sortea entre **🦁 KOMAINU-JADE** y **🐉 RYŪJIN-KAZE**.
- **Doble Portal tras vencer `3-3` y Sorteo Aleatorio de Tier 4 (`v2.0.0`)**: una vez superada la campaña tanto en **Normal** como en **Difícil**, derrotar al Titán de `3-3` abre el **✨ Portal de Ascensión** (victoria segura) y el **Portal Tier 4** (que sortea **`50%/50%`** entre **El Crisol Fracturado** → desbloquea hazaña de **Alchemion**, e **Islas de la Flor Celestial** → desbloquea hazaña de **Petalia**). Al completar `4-3` en **Difícil** o **Tormento I–V** aplica además la probabilidad (`0.5%` → `1.0%`) de abrir la **Cámara Secreta de Ambrosía (`+1 ✦`)**.
- **Rotación en Torre Infinita (`9` → `12` pisos por ciclo)**: con Tier 4 desbloqueado, los Pisos `10–12`, `22–24`, etc. sortean aleatoriamente entre **El Crisol Fracturado** e **Islas de la Flor Celestial**.
- **Niveles `X-1`, `X-2` y `X-3`**: en Pisos 1–3, `X-1`/`X-2` culminan en Sala del Portal y `X-3` en Jefe Titán; en Tier 4 (`4-1`, `4-2`, `4-3`), los tres niveles culminan en Arena de Minijefe/Jefe con Altares de Bendiciones con Inmunidad garantizada tras `4-1` y `4-2`.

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
  - `WATER (2)`: pozo empotrado temático (*Agua Sagrada*, *Lago Glacial*, *Arenas Movedizas*, *Abismo de Esporas*, *Niebla Espectral*, *Fosa Abisal*, *Río de Magma*, *Reactor de Plasma*, *Estanque Koi Espiritual* o *Éter Inestable*); bloquea el paso, pero los proyectiles vuelan por encima.
  - `BUSH (3)`: coberturas de conos facetados en sierra adaptadas al bioma (hojas, pinos helados, palmas/agaves de oasis, corales bioluminiscentes, zarzas de cripta, cerezos Sakura y bambú, prismas holográficos neón); otorga velocidad extra a Zephyrion y activa detección táctica de Seleneira.
- **Bloqueo de combate y persistencia**: al entrar en una sala sin despejar (`COMBAT`, `PORTAL`, `BOSS`, `CHALLENGE` o `ELITE_TRAP`), las barreras de puerta coral-rojo se cierran (`setDoorsLocked(true)`) hasta derrotar a todas las oleadas de la sala. Al salir y regresar a una sala ya visitada, `saveStateToNode()` preserva cajas rotas, cofres abiertos, pociones, armas dejadas en el suelo, trampas destruidas/detonadas (incluidas las aparecidas durante oleadas), artículos comprados al Mercader, el estado de altares/desafíos/cámaras de élites y estructuras de Maná/Oro destruidas (`structureData`).

---

## 2b. Sistema de Oleadas en Salas de Enemigos (`rollRoomWaveCount` y `EnemyManager`)

Al entrar en cualquier sala de **Combate (`COMBAT`)**, **Portal (`PORTAL`)**, **Desafío de Sangre (`CHALLENGE`)** o **Cámara de Élites (`ELITE_TRAP`)**, el motor determina progresivamente entre **1 y 4 rondas (oleadas)** dentro de la misma sala:

| Tipo de sala | Piso 1 *(Olimpo / Bóreas / Anubis)* | Piso 2 *(Bosque / Necrópolis / Atlántida)* | Piso 3 *(Forja / Nexo / Carmesí)* / Torre Ciclo 2+ |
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

## 3. Definición de los 10 Biomas (`ALL_BIOMES` / `BIOME_TIERS` / `TIER4_BIOMES`)

> **Arquetipos por bioma (`8` por bioma — `80` enemigos totales)**: cada bioma despliega **4 enemigos normales** (*Melee*, *Arquero*, **Lanzador / Thrower parabólico** que dispara por encima de muros y cajas con telegraph en el suelo, y **Saltador / Leaper de saltos largos** que brinca en arco 3D por encima de cajas, pozos y muros interiores con círculo de aterrizaje) + **4 Élites** (*Élite Melee*, *Élite Arquero/Caster*, **Élite Thrower** con **salva simultánea de 3 bombas parabólicas**, y **Élite Saltador** que libera un **anillo radial de 6–8 proyectiles elementales al aterrizar**). Además, los Saltadores elementales (normales y Élites de *Cumbres Glaciares*, *Bosque de Esporas*, *Forja Abisal*, *Nexo Cibernético*, los campeones élites de *Dunas de Anubis*, *Atlántida* y *Santuario Carmesí*, y los **Portarrunas Prismáticos** de **El Crisol Fracturado**) llevan una **Runa Inestable incrustada**: al morir parpadean `0.55s` y detonan (`hitsAll`); las versiones Élites portan una **Runa Inestable Sobrecargada** (doble anillo dorado giratorio) cuya detonación suprema dispara **8 pinchos de hielo (`45°`)**, o genera zonas más amplias y duraderas (`3.6m / 7.0s` fuego, `4.2m / 6.5s` nube tóxica, `5.4m / 5.0s` tormenta de rayos más rápida).
>
> **Drops y Esencia**: durante el combate ningún enemigo ni jefe suelta Esencia (`◈`). Todos los enemigos normales sueltan `0–4 🪙` y `0–4 ✦` (independientes); los Élites sueltan `0–7 🪙` y `0–7 ✦`; y los **13 Jefes y Minijefes** garantizan **`80–120 ✦`** y **`25–45 🪙`**. La **Esencia Divina (`◈`)** se calcula al finalizar la partida (`Enemigos × 2 + Combate/Portal × 12 + Desafío × 28 + Cámaras de Élites × 24 + Jefes × 75 + Bono + Bono Tier 4 (+250)`; ver [`armas-y-botin.md`](./armas-y-botin.md)). Para el trasfondo narrativo de cada reino y sus habitantes, consulta [`lore.md`](./lore.md).

---

### Piso 1A — Ruinas del Olimpo Solar (`olympus`, `tierIndex: 0`)
- **Paleta y Arquitectura**: suelo de **mármol marfil de Carrara** (`#f3ebd8`) con vetas cálidas y rombos de **oro olímpico** (`#e8a825`), muros de mármol blanco-crema (`#f7f1e3` / `#cabaa0`) con cornisas doradas, columnas dóricas acanaladas, braseros solares encendidos, nubes celestiales flotantes, pozo de **Agua Sagrada** celeste (`#2ca9c4` con borde dorado) y laureles mediterráneos con puntas doradas (`#459e5a` / `#e5c454`).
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

### Piso 1C — 🏜️ Dunas y Pirámides de Anubis (`anubis_dunes`, `tierIndex: 0`)
- **Paleta**: arenisca faraónica dorada (`#e8b366` / `#dea554`) con rombos de lapislázuli turquesa (`#2889b0`), murallas piramidales talladas con filo turquesa (`#d99b43` / `#3cc7e8`), fosas de **Arenas Movedizas** ámbar (`#c47c2e` / `#e3a552`), oasis de palmas y agaves dorados (`#297546` / `#42a862` / `#d6b858`).
- **Cantidad base de enemigos por oleada**: **`5–7`** (+2 en Difícil, +Tormento/Torre).
- **Trampas exclusivas**: *Obelisco Escarabajo* (`scarab_obelisk`) y *Vórtice de Arena Movediza* (`quicksand_vortex`).

| Enemigo | Categoría | HP base | Velocidad | Comportamiento | Drops (`🪙` / `✦`) |
|---|---|---:|---:|---|---:|
| **Guardián Chacal** | Melee *(Desert)* | 68 | 4.45 | Centinela de obsidiana con *khopesh* dorado y embestida ágil | `0–4` / `0–4` |
| **Arquero del Nilo** | Arquero *(Desert)* | 54 | 3.65 | Tocado *nemes* rayado y disparos solares desde la retaguardia | `0–4` / `0–4` |
| **Lanzador de Urnas** | Thrower *(Desert)* | 60 | 3.45 | Lanza urnas de aceite ardiente en arco (`1.88m`, deja brasas + 🔥 `3.0s`) | `0–4` / `0–4` |
| **Escarabajo Saltador** | Saltador *(Desert)* | 74 | 4.55 | Escarabajo dorado de saltos largos (`8.3m`) + golpe de impacto con empuje | `0–4` / `0–4` |
| **Coloso Esfinge** | Élite Melee *(Desert)* | 154 | 3.7 | Embestida masiva faraónica con onda de choque dorada | `0–7` / `0–7` |
| **Sacerdote de Ra** | Élite Arquero *(Desert)* | 116 | 3.8 | Abanico de 3 rayos solares (`26°`) que aplican **🔥 Quemadura** | `0–7` / `0–7` |
| **Catapulta de Arena** | Élite Thrower *(Desert)* | 126 | 3.45 | **Salva de 3 urnas incendiarias** (`2.08m`, deja brasas + 🔥 `3.5s`) | `0–7` / `0–7` |
| **Campeón Anubita** | Élite Saltador *(🔥 Sobrecargada)* | 156 | 4.5 | Salto largo (`9.0m`, 🔥 `3.4s` + **anillo de 6 llamas**) + **🔥 Runa Suprema al morir** | `0–7` / `0–7` |

- **Jefe — ANUBIS-KHEP, Faraón de las Dunas** (`boss_anubis`): `970 HP` base, faraón chacal de obsidiana y oro con tocado *nemes* lapislázuli, disco solar entre sus orejas y **4 mini-pirámides doradas orbitantes**; drops `80–120 ✦` + `25–45 🪙` *(+75 ◈ al cierre)*. Patrones: `sandstorm_spiral`, `pyramid_ring`, `jackal_dash` *(con telegraph y rastro ígneo en Fase 2+)* y `summon_minions` (Guardianes Chacal).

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

### Piso 2C — 🔱 Abismo de Atlántida (`atlantis_depths`, `tierIndex: 1`)
- **Paleta**: mármol sumergido aguamarina (`#5bb4c4` / `#4ea6b8`) con rombos de oro atlante (`#f2c14e`), murallas jade-mar con espuma bioluminiscente (`#3b8ea5` / `#63f5d0`), **Fosa Abisal** luminosa (`#0d4e75` / `#1c86ba`), arrecifes de coral y anémonas brillantes (`#249ea0` / `#ff6b8b` / `#ffb76b`).
- **Cantidad base de enemigos por oleada**: **`6–8`** (+2 en Difícil, +Tormento/Torre).
- **Trampas exclusivas**: *Torreta de Perla Abisal* (`abyssal_pearl_turret`) y *Géiser Abisal* (`tidal_geyser`).

| Enemigo | Categoría | HP base | Velocidad | Comportamiento | Drops (`🪙` / `✦`) |
|---|---|---:|---:|---|---:|
| **Tritón Lancero** | Melee *(Atlantis)* | 76 | 4.85 | Guerrero submarino con tridente dorado y embestida veloz | `0–4` / `0–4` |
| **Sirena de Coral** | Arquero *(Atlantis)* | 62 | 3.9 | Dispara perlas gélidas que aplican **`+1 ❄️` Escarcha** | `0–4` / `0–4` |
| **Mago de Medusas** | Thrower *(Atlantis)* | 68 | 3.6 | Lanza medusas bioeléctricas en parábola (`1.95m`, **`+1 ⚡` Carga**) | `0–4` / `0–4` |
| **Cazador Mantarraya** | Saltador *(Atlantis)* | 82 | 4.8 | Mantarraya alada de saltos amplios (`8.9m`) + golpe gélido **`+1 ❄️`** | `0–4` / `0–4` |
| **Coloso de Coral** | Élite Melee *(Atlantis)* | 176 | 3.85 | Titán acorazado de arrecife con onda de choque marina | `0–7` / `0–7` |
| **Oráculo de Perlas** | Élite Arquero *(Atlantis)* | 136 | 3.95 | Abanico de 3 perlas abisales (`28°`) con **`+1 ❄️` Escarcha** | `0–7` / `0–7` |
| **Leviatán Mortero** | Élite Thrower *(Atlantis)* | 144 | 3.6 | **Salva de 3 medusas bioeléctricas** (`2.15m`, **`+1 ⚡`** cada impacto) | `0–7` / `0–7` |
| **Campeón Tritón Abisal** | Élite Saltador *(❄️ Sobrecargada)* | 174 | 4.65 | Salto (`9.5m`, **`+2 ❄️`** + **anillo de 6 orbes**) + **❄️ Runa Suprema al morir** | `0–7` / `0–7` |

- **Jefe — THALASSOS-KRAKEN, Señor de Atlántida** (`boss_thalassos`): `1260 HP` base, monarca submarino con 6 tentáculos bioluminiscentes, hombreras de coral, corona tridente dorada y **5 Perlas Abisales orbitantes**; drops `80–120 ✦` + `25–45 🪙` *(+75 ◈ al cierre)*. Patrones: `tidal_spiral`, `maelstrom_ring`, `abyssal_barrage` *(bombas parabólicas alternas de ❄️ y ⚡)*, `kraken_dash` *(rastro de Escarcha)* y `summon_minions` (Tritones Lanceros).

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

### Piso 3C — ⛩️ Santuario de la Luna Carmesí — *Japón Mítico* (`crimson_shrine`, `tierIndex: 2`)
- **Primer Bioma con Doble Jefe Final Aleatorio (`50% / 50%`)**: al entrar en la Arena de Jefe (`3-3` en Campaña y en cada ciclo de **Torre Infinita**), el Santuario convoca aleatoriamente a **🦁 KOMAINU-JADE, León Guardián** o a **🐉 RYŪJIN-KAZE, Dragón Imperial**.
- **Paleta**: cielo crepuscular índigo-ciruela (`0x1f1429`), losas de templo pizarra-marfil legibles (`#b8ad9e` / `#aca091`) con rombos bermellón lacado (`#c83e4d`), murallas torii bermellón con filo de oro imperial (`#b83b4a` / `#f2c14e`), **Estanque Koi Espiritual** jade-turquesa con brillos sakura (`#1d6968` / `#2ea195`), cerezos Sakura y bambú jade (`#3da678` / `#f28db2` / `#ffc4db`).
- **Cantidad base de enemigos por oleada**: **`7–10`** (+2 en Difícil, +Tormento/Torre).
- **Trampas exclusivas**: *Linterna Kitsune* (`kitsune_lantern`) y *Sello de Shurikens* (`shuriken_seal`).

| Enemigo | Categoría | HP base | Velocidad | Comportamiento | Drops (`🪙` / `✦`) |
|---|---|---:|---:|---|---:|
| **Ronin Ashigaru** | Melee *(Japan)* | 92 | 4.75 | Armadura samurái *kabuto* con cuernos dorados y estocada rápida de *katana* | `0–4` / `0–4` |
| **Arquero Yumi** | Arquero *(Japan)* | 74 | 3.95 | Sombrero *kasa* de bambú y flechas de largo alcance veloces | `0–4` / `0–4` |
| **Tengu Bombardero** | Thrower *(Japan)* | 82 | 3.8 | Tengu alado que lanza bombas de pólvora negra (`2.0m`, brasas + 🔥 `3.2s`) | `0–4` / `0–4` |
| **Shinobi Sombra** | Saltador *(Japan)* | 94 | 5.05 | Saltos ágiles sobre obstáculos (`9.2m`) liberando **4 kunais en cruz** al caer | `0–4` / `0–4` |
| **Shōgun Carmesí** | Élite Melee *(Japan)* | 210 | 4.05 | Embestida imperial de *kabuto* dorado con onda de choque carmesí | `0–7` / `0–7` |
| **Onmyōji de Talismanes** | Élite Caster *(Japan)* | 164 | 3.7 | Ráfaga radial de 8 talismanes *ofuda* (`ringBurstCount: 8`) que aplican **`+1 ⚡`** | `0–7` / `0–7` |
| **Gran Tengu de Tormenta** | Élite Thrower *(Japan)* | 168 | 3.75 | **Salva de 3 bombas de fuego y trueno** (`2.2m`, brasas + 🔥 `3.4s` + **`+1 ⚡`**) | `0–7` / `0–7` |
| **Kunoichi Sakura** | Élite Saltador *(🔥 Sobrecargada)* | 200 | 4.95 | Saltos larguísimos (`9.8m`, 🔥 `3.4s` + **anillo de 6 pétalos-filo**) + **🔥 Runa Suprema al morir** | `0–7` / `0–7` |

- **Jefe Final Aleatorio A (`50%`) — 🦁 KOMAINU-JADE, León Guardián** (`boss_jade_lion`): `1640 HP` base, colosal león guardián de jade esmeralda con melena escultórica dorada de 10 puntas, collar bermellón de templo, zarpas de jade y **4 Sellos de Jade orbitantes**; drops `80–120 ✦` + `25–45 🪙` *(+75 ◈ al cierre)*. Patrones: `jade_guardian_leap` *(salto parabólico de jefe con anillo esmeralda en el suelo que aterriza en un impacto sísmico `3.45m` con empuje + anillo de 14–18 esquirlas de jade)*, `imperial_roar` *(rugido sónico cercano con empuje + abanico ancho)*, `sanctuary_dash` y `jade_spiral`.
- **Jefe Final Aleatorio B (`50%`) — 🐉 RYŪJIN-KAZE, Dragón Imperial** (`boss_imperial_dragon`): `1660 HP` base, dragón serpentino oriental flotante de laca carmesí y oro imperial con astas ramificadas, bigotes dorados, **6 segmentos corporales articulados en ondulación continua** con crestas turquesa y su **Perla del Dragón luminosa orbitante**; drops `80–120 ✦` + `25–45 🪙` *(+75 ◈ al cierre)*. Patrones: `dragon_pearl_breath` *(amplio abanico barriendo Fuego Celestial 🔥 y Relámpago ⚡)*, `typhoon_helix` *(doble hélice contrarrotatoria carmesí/turquesa)*, `cloud_lightning_judgment` *(invoca tormentas de rayos desde el cielo + ráfagas radiales de la Perla)* y `dragon_sweep_dash` *(embestida aérea con flancos de 🔥 y ⚡)*.

---

### Piso 4 Secreto (Tier 4) — ⚗️ El Crisol Fracturado (`unstable_crucible`, `tierIndex: 3`)
- **Requisito de desbloqueo**: haber completado la Campaña (`3-3`) tanto en **Normal** como en **Difícil**. Aparece como **2.º portal opcional (`⚗️ Grieta del Crisol`)** tras vencer `3-3` y entra en la rotación de la **Torre Infinita** (Pisos `10–12` de cada ciclo de 12 pisos).
- **Paleta**: losas de obsidiana-esmeralda pulida con filigranas de latón dorado (`#25233c` / `#3ef0be` / `#e8b648`), muros de obsidiana dorada, fosas de **Éter Inestable** turquesa-amatista y cúmulos de cristales prismáticos luminosos.
- **Cantidad base de enemigos por oleada**: **`8–11`** en **`3–4` oleadas** por sala (`2` oleadas garantizadas en *Cámara de Élites*), con escalado élite (`+34%` HP por estrato, `×1.14` cadencia, `×1.08` vel. balas y `+0.45` peso de Élites).
- **Trampas exclusivas + alta densidad de Runas**: *Pilar Catalizador de Runas* (`rune_catalyst_pillar`) y *Fisura de Flujo Elemental* (`elemental_flux_rift`), acompañadas de **`3–4` Runas Inestables por sala** (`2` en arenas de Minijefe/Jefe).

| Enemigo | Categoría | HP base | Velocidad | Comportamiento | Drops (`🪙` / `✦`) |
|---|---|---:|---:|---|---:|
| **Homúnculo de Crisol** | Melee *(Prismático)* | 142 | 4.55 | Embestida rápida que aplica un **estado elemental aleatorio** (🔥/❄️/☠️/⚡) al golpear | `0–4` / `0–4` |
| **Destilador Arcano** | Arquero *(Prismático)* | 118 | 3.7 | Dispara frascos arcanos con elemento aleatorio en cada disparo | `0–4` / `0–4` |
| **Mortero Rúnico** | Thrower *(Prismático)* | 126 | 3.45 | Lanza bombas parabólicas sobre muros (`2.05m`) rotando entre los 4 elementos | `0–4` / `0–4` |
| **Portarruna Prismático** | Saltador *(🌈 Runa Prismática)* | 148 | 4.5 | **Cambia de elemento en cada salto largo (`9.4m`)**, aplica su elemento al caer y **detona la Runa Inestable de su elemento activo tras `0.55s` al morir** | `0–4` / `0–4` |
| **Gólem de Crisol Dorado** | Élite Melee *(Prismático)* | 255 | 4.1 | Embestida pesada elemental + anillo radial de 6 proyectiles del elemento sorteado | `0–7` / `0–7` |
| **Alquimista Corrupto** | Élite Caster *(Prismático)* | 225 | 3.7 | Abanico triple (`28°`) con 3 proyectiles de elementos distintos en cada ráfaga | `0–7` / `0–7` |
| **Artillero del Crisol** | Élite Thrower *(Prismático)* | 230 | 3.65 | **Salva de 3 bombas parabólicas (`2.25m`) de elementos distintos** (con chispas `+` si toca Trueno) | `0–7` / `0–7` |
| **Soberano Prismático** | Élite Saltador *(🌈 Runa Sobrecargada)* | 270 | 4.65 | Cambia de elemento al saltar (`9.8m`), suelta **anillo de 8 proyectiles elementales** al aterrizar y **detona una Runa Inestable Suprema Sobrecargada** de su elemento activo al morir | `0–7` / `0–7` |

- **Minijefe `4-1` — 🔥❄️ IGNIS-GLACIES, Gemelo Termo-Rúnico** (`miniboss_ignis_glacies`, `1560 HP` base, 2 fases `≤50%`): coloso escindido mitad magma volcánico y mitad cristal glaciar con 4 esquirlas alternas orbitantes. Patrones: `thermo_rune_toss` *(planta Runas Inestables vivas de 🔥 y ❄️ + abanicos alternos)*, `cryo_nova_ring` *(estrellas de escarcha `+1 ❄️`)*, `magma_hail_barrage` *(bombas parabólicas alternas de magma y granizo `+2 ❄️`)* y `thermo_dash` *(embestida con telegraph que dispara Fuego a la izquierda y Hielo a la derecha)*. Al caer otorga Cofre de Jefe + **Altar del Crisol (Rara+ · 1 inmunidad elemental garantizada)** y abre el portal a `4-2` *(nunca aparece al entrar a `4-1`)*.
- **Minijefe `4-2` — ☠️⚡ VENO-VOLT, Quimera Tormentosa** (`miniboss_veno_volt`, `1760 HP` base, 2 fases `≤50%`): quimera bio-eléctrica con cubas tóxicas y bobinas Tesla gemelas. Patrones: `toxic_storm_field` *(invoca simultáneamente una Nube Venenosa `3.4m` y una Tormenta Eléctrica `4.2m`)*, `venom_volt_spiral` *(doble espiral contrarrotatoria de ☠️ Veneno y ⚡ Trueno)*, `rune_cage_toss` *(planta Runas Inestables vivas de ☠️ y ⚡ rodeando al jugador)* y `summon_prismatic` *(invoca 2 Portarrunas Prismáticos + anillo de 12 rayos)*. Al caer otorga Cofre de Jefe + **Altar del Crisol (Épica+ · 1 inmunidad elemental garantizada)** y abre el portal a `4-3`.
- **Jefe Final `4-3` — ⚗️👑 PRISMA-ALCHEMOS, Arquitecto del Crisol** (`boss_prisma_alchemos`, `2480 HP` base, **3 fases** `≤65%` / `≤30%`): archiconstructo dorado de la Piedra Filosofal custodiado por **4 monolitos elementales gigantes orbitantes (🔥❄️☠️⚡)**. Derrotarlo otorga **👑 Victoria Suprema del Crisol**, **`+250 ◈`** de bono base y **desbloquea la hazaña de ALCHEMION**.

---

### Piso 4B Secreto (Tier 4B) — 🌸 Islas de la Flor Celestial (`celestial_bloom`, `tierIndex: 3`)
- **Acceso**: sorteado aleatoriamente (`50% / 50%`) junto a *El Crisol Fracturado* al abrir el portal de Tier 4 tras `3-3` (y en Pisos `10–12` de la Torre Infinita).
- **Paleta**: cielo rosado-amatista (`#3b2149`), losas pastel rosa-coral con incrustaciones doradas (`#f2a6c1` / `#f5c85b`), bordes de piedra violeta (`#8876b4`), abismo celestial magenta y vegetación esmeralda en flor.
- **Trampas exclusivas**: *Pozo Fangoso Venenoso* (`poison_mud_pool`), *Torre de Descarga Dirigida* (`electric_discharge_tower`) y *Torre de Campo Eléctrico* (`electric_field_tower`).

| Enemigo | Categoría | HP base | Velocidad | Comportamiento | Drops (`🪙` / `✦`) |
|---|---|---:|---:|---|---:|
| **Cristal Errante** | Arquero *(Floral)* | 96 | 4.20 | Proyectiles prismáticos precisos a distancia | `0–4` / `0–4` |
| **Honguito Venenoso** | Thrower *(Floral)* | 92 | 3.70 | Lanza esporas parabólicas tóxicas (**☠️ Veneno**) | `0–4` / `0–4` |
| **Gólem con Petalitos** | Saltador *(Floral)* | 148 | 3.60 | Salto sísmico floral con dispersión de pétalos | `0–4` / `0–4` |
| **Guardián Marchito** | Melee *(Floral)* | 122 | 4.85 | Estocada veloz de espinas | `0–4` / `0–4` |
| **Cristal Prisma Real** | Élite Arquero | 175 | 4.35 | Abanicos cristalinos rápidos | `0–7` / `0–7` |
| **Hongo Espora Real** | Élite Thrower | 182 | 3.70 | Bombardeo múltiple de esporas venenosas | `0–7` / `0–7` |
| **Gólem Floral Blindado** | Élite Saltador | 245 | 3.85 | Impactos pesados con anillos de pétalos y espinas | `0–7` / `0–7` |
| **Caballero Carmesí** | Élite Melee | 225 | 4.95 | Embestidas agresivas de alto daño cuerpo a cuerpo | `0–7` / `0–7` |

- **Minijefe `4-1` — 🌸 COLOSO DE PÉTALOS, Baluarte Floral** (`miniboss_petal_colossus`, `3950 HP` base): guardián de mármol y pétalos (`petal_colossus_slam`, `thorn_volley_fan`, `bloom_spiral`, `petal_charge`). Al caer otorga Cofre de Jefe + **Altar de Bendiciones (Rara+ · Inmunidad garantizada)**.
- **Minijefe `4-2` — 🍄 SOBERANO MICELIO, Hongo Titánico** (`miniboss_mycelium_titan`, `4450 HP` base): reina de esporas tóxicas (`mycelium_spore_rain`, `toxic_petal_ring`, `exploding_bloom_flowers`, `spore_barrage_spiral`). Al caer otorga Cofre de Jefe + **Altar de Bendiciones (Épica+ · Inmunidad garantizada)**.
- **Jefe Final `4-3` — 🥀👑 CABALLERO DE LA FLOR MARCHITA, Soberano de las Espinas** (`boss_withered_knight`, `7000 HP` base, **3 fases**): maestro de espinas y raíces (`withered_thorn_rain`, `withered_root_eruption`, `exploding_bloom_flowers`, `withered_seismic_slam`, `withered_blade_dash`). Derrotarlo otorga **`+250 ◈`** de bono base, **desbloquea la hazaña de 🌸 PETALIA** (y habilita a **🪲 Bichito**), y en Difícil / Tormento aplica la probabilidad (`0.5%–1.0%`) de abrir la **Cámara Secreta de Ambrosía (`+1 ✦`)**.

---

## 4. Escalado de dificultad y fases de Jefes

### Modificadores de Dificultad (`DIFFICULTY_SETTINGS`)

| Modo | HP Enemigos/Jefes | Cadencia Enemiga | Velocidad Balas | Enemigos Extra/Sala | Multiplicador Esencia |
|---|---:|---:|---:|---:|---:|
| **Normal** | `×1.00` | `×1.00` | `×1.00` | `+0` | `×1.00` |
| **Difícil** | `×1.38` | `×1.22` | `×1.15` | `+2` | **`×1.50` (+50% ◈)** |

Además, el HP de los enemigos normales escala por estrato mediante `1 + biomeIndex × 0.28` (`1 + biomeIndex × 0.34` en Tier 4), y se acumula con los modificadores de **Tormento I–V**, **Bono Tier 4** y **Torre Infinita** (ver [`endgame-y-game-feel.md`](./endgame-y-game-feel.md)).

### Fases de Jefes y Minijefes (`bossAI.js`)
Los **10 Jefes Titanes** de los Pisos 1–3 y los **2 Jefes Finales de Tier 4 (`PRISMA-ALCHEMOS` y `CABALLERO DE LA FLOR MARCHITA`)** atraviesan **3 fases**, mientras que los **4 Minijefes Tier 4 (`4-1` y `4-2` en 4A y 4B)** atraviesan **2 fases intensas (`≤50%`)**, sumando **16 Jefes y Minijefes** en total.
- **Fase I**: cadencia estándar.
- **Fase II**: anuncio `¡FASE II!` / `¡SOBRECARGA RÚNICA!` / `¡RESONANCIA PRISMÁTICA!`, mayor ritmo de patrones.
- **Fase III** *(Jefes principales)*: anuncio `¡FURIA FINAL!` / `¡CATACLISMO DEL CRISOL!` (Prisma-Alchemos planta además 2 Runas Inestables vivas al instante).
- **Resistencia a control**: los jefes y minijefes reducen la duración de aturdimiento al `35%` y de ralentización al `55%` para evitar bloqueos permanentes. Al morir, limpian balas enemigas, activan cámara lenta dramática (`1.25s`), desbloquean el portal (o los **dos portales** tras `3-3` cuando Tier 4 está desbloqueado), liberan `80–120 ✦` de maná y `25–45 🪙` monedas, generan siempre un **Cofre de Jefe con arma garantizada** y — en `1-3`, `2-3`, `4-1` y `4-2` — invocan un **Altar de Bendiciones (Rara+/Épica+)**.


