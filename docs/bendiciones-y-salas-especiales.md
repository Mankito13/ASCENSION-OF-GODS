# Bendiciones por Incursión y Salas Especiales

> **Fuentes en código**: `src/data/blessings.js`, `src/world/floorMap.js`, `src/world/dungeon.js`, `src/entities/models.js`, `src/entities/player.js`, `src/entities/combat.js`, `src/entities/enemiesAI.js`, `src/core/game.js`, `src/ui/screens.js`, `src/ui/hud.js`

Este sistema combina las **Bendiciones Divinas por Incursión** con seis **Salas Especiales probabilísticas** generadas en el grafo de cada piso: el **Mercader del Olimpo (`SHOP`)**, el **Altar de Riesgo (`ALTAR`)**, la **Sala del Desafío de Sangre (`CHALLENGE`)**, la **Cámara de Élites (`ELITE_TRAP`)**, la **Cámara de Maná (`MANA_ROOM`)** y la **Cámara de Oro (`GOLD_ROOM`)**.

---

## 1. Bendiciones Divinas por Incursión (`src/data/blessings.js`)

Las bendiciones se almacenan únicamente en el estado temporal del jugador (`player.blessings` y `player.blessingIds`), sin modificar el guardado permanente en `localStorage`.

### Cómo se obtienen
- **Altares de Bendiciones de fin de nivel**: controlados por `shouldSpawnEndOfLevelBlessingAltar()` en `src/core/game.js`, aparecen **únicamente al completar** los niveles **`1-2`**, **`1-3`**, **`2-2`**, **`2-3`**, **`3-2`** y los pisos de Minijefe de Tier 4 **`4-1`** y **`4-2`** (los pisos `1-1`, `2-1`, `3-1`, `3-3` y la entrada de `4-1` **no** generan altar):
  - **Sala del Portal (`1-2`, `2-2`, `3-2`)**: aparece junto al portal al despejar todas las oleadas (selector 1 de 3 con las tasas exactas de rareza).
  - **Arena de Jefe (`1-3`, `2-3`)**: aparece junto al Cofre de Jefe al derrotar al titán del bioma (**Rara+**, o **Épica+** en Tormento V / Ciclo 2+ de Torre Infinita).
  - **Altar del Crisol tras Minijefes Tier 4 (`4-1` y `4-2`)**: aparece **únicamente al derrotar** a *Ignis-Glacies* (`4-1`, **Rara+**) y a *Veno-Volt* (`4-2`, **Épica+**) — nunca al entrar al nivel — con **`preferImmunity = true`**, garantizando que **1 de las 3 opciones** sea una **Bendición de Inmunidad Elemental** que aún no poseas (respetando los pesos exactos de rareza entre inmunidades disponibles).
- **Mercader del Olimpo (`SHOP`)**: con un **52% de probabilidad** aparece **una única bendición al azar** (de las 22 disponibles, usando las mismas tasas exactas `57% / 30% / 10% / 3%`) exhibida directamente por su icono en el pedestal derecho (se compra con Monedas de Incursión `🪙` sin abrir lista de elección; *Favor de Midas* aplica `-20%` de descuento).
- **Altar de Riesgo (`ALTAR`)**: posible recompensa en *Pacto de Sangre* (`32%`, selector 1 de 3 Rara+).
- **Sala del Desafío de Sangre (`CHALLENGE`)**: posible recompensa tras superar las `2–4` oleadas élite (`36%`, invoca un Altar de Bendiciones Rara+ en el centro).

### Reglas de selección, tasas exactas de rareza e interfaz
- `rollBlessingChoices(ownedSet, count = 3, minRarity = null, opts = {})` utiliza una **selección en dos pasos por nivel de rareza (`pickTierWeightedBlessing`)**: primero sortea la rareza con las tasas exactas de `BLESSING_RARITY_RATES` y después elige uniformemente entre las bendiciones no repetidas de ese nivel. Todas las **22 bendiciones** están disponibles en **cualquier modo de juego** (Campaña, Bioma Tier 4 y Torre Infinita) y en **cualquier bioma**:

| Rareza | Tasa exacta (pool completo) | Cantidad de bendiciones | Notas cuando hay `minRarity` (`Rara+` / `Épica+`) |
|---|---:|---:|---|
| **Común (`common`)** | **`57%`** | `5` | Excluida en altares `Rara+` y `Épica+`. |
| **Rara (`rare`)** | **`30%`** | `7` | En `Rara+` se normaliza proporcionalmente (`30 : 10 : 3` ≈ `69.8% / 23.3% / 7.0%`). |
| **Épica (`epic`)** | **`10%`** | `6` | En `Épica+` se normaliza proporcionalmente (`10 : 3` ≈ `76.9% / 23.1%`). |
| **Legendaria (`legendary`)** | **`3%`** | `4` | Mantiene su peso relativo exacto (`3`) en todos los filtros. |

- Cuando se abre el modal `#modal-blessing` (1 de 3), permite elegir haciendo clic o pulsando las teclas **`[1]`**, **`[2]`** o **`[3]`**.
- Si el jugador llegara a reunir las **22 bendiciones** en una misma incursión, el altar entrega una recompensa de respaldo (`+1 ♥`, escudo al máximo y `+25 🪙`).
- Las bendiciones activas se muestran en tiempo real en la tira compacta `#hud-blessings-strip` bajo el contador de `🪙 ORO DE INCURSIÓN` del HUD (si *Velo del Fénix* ya consumió su resurrección, su ficha queda atenuada con estado `(Usado)`).

### Catálogo completo de las 22 Bendiciones (`BLESSINGS_DATA`)

| ID | Nombre | Icono | Rareza | Efecto exacto | Aplicación en código |
|---|---|---:|---|---|---|
| `astral_conduit` | **Conducto Astral** | ✦ | Común | `+45` Maná máximo y `+35%` de energía en todos los orbes de maná recogidos. | `player.js` (`addBlessing`), `combat.js` (`_updatePickups`) |
| `wind_strider` | **Zancada de Céfiro** | 🌪 | Común | `+18%` velocidad de movimiento y `+20%` cadencia de ataque en todas las armas. | `player.js` (`getMoveSpeed`, `getFireRateMult`) |
| `mana_surge` | **Marea Arcana** | 🌊 | Común | Cada enemigo eliminado otorga `+14 ✦` de maná al instante y reduce `0.5 s` la recarga restante de la Habilidad Divina. | `game.js` (`onEnemyKilled`) |
| `executioner_mark` | **Ojo del Verdugo** | 🎯 | Común | `+6%` prob. crítica y **`+35%` de daño adicional** contra enemigos y jefes por debajo del `35%` de vida. | `player.js` (`getCritBonus`), `combat.js` (`damageTarget`) |
| `midas_favor` | **Favor de Midas** | 🪙 | Común | **`+45%` de Monedas de Incursión (`🪙`)** de todas las fuentes y **`20%` de descuento** en el Mercader del Olimpo. | `game.js` (`addRunGold`, `getEffectiveShopCost`, `_purchaseShopItem`) |
| `aegis_plate` | **Égida del Panteón** | 🛡 | Rara | `+2` Escudo máximo, lo rellena al instante y acelera un `+25%` la regeneración de escudo. | `player.js` (`addBlessing`, `update`) |
| `titan_heart` | **Corazón de Titán** | ♥ | Rara | `+2` Vida máxima y restaura `+2 ♥` inmediatamente. | `player.js` (`addBlessing`) |
| `quick_prayer` | **Plegaria Veloz** | ⌛ | Rara | `-22%` de enfriamiento de la Habilidad Divina durante toda la incursión. | `player.js` (`addBlessing`, `initForRun`) |
| `trap_walker` | **Paso Imperturbable** | 🥾 | Rara | Inmunidad total a ralentizaciones (esporas y raíces) y `50%` de probabilidad de anular cualquier daño proveniente de trampas (incluidos dardos de tótem y runas). | `player.js` (`applySlow`, `takeHit`), `traps.js`, `combat.js` |
| `fire_ward` | **Corazón de Salamandra** *(Inmunidad)* | 🔥 | Rara | **Inmune a Quemadura (`🔥`)** y al daño de charcos de fuego y géiseres de magma (`magma_geyser`); tus golpes críticos aplican Quemadura (`3.5 s`). | `player.js` (`hasFireImmunity`, `applyBurn`), `traps.js`, `combat.js` (`damageTarget`) |
| `frost_ward` | **Sangre de Bóreas** *(Inmunidad)* | 🧊 | Rara | **Inmune a Escarcha (`❄️`) y Congelación (`🧊`)**; al romperse tu escudo liberas una nova glacial (`4.2 m`) que aplica `+2 ❄️` Escarcha a enemigos cercanos. | `player.js` (`hasFrostImmunity`, `applyFrost`, `_triggerFrostWardNova`) |
| `poison_ward` | **Antídoto del Bosque** *(Inmunidad)* | ☠️ | Rara | **Inmune a Envenenamiento (`☠️`) y Fuego Amigo**; tus impactos de arma tienen `25%` de probabilidad de aplicar Veneno (`4.5 s`). | `player.js` (`hasPoisonImmunity`, `applyPoison`), `combat.js` (`damageTarget`) |
| `thunder_crits` | **Críticos Fulminantes** | ⚡ | Épica | `+8%` probabilidad crítica; cada golpe crítico dispara un rayo encadenado al enemigo más cercano (`≤ 7.2 m`) por el `60%` del daño crítico. | `player.js` (`getCritBonus`), `combat.js` (`damageTarget`, `_triggerChainLightning`) |
| `pyro_demise` | **Eco de Brasas** | 💥 | Épica | Los enemigos derrotados detonan en una explosión de fuego (`2.6 m` de radio, `38` daño base escalado) que daña a enemigos cercanos. | `game.js` (`onEnemyKilled`) |
| `ricochet_bless` | **Rebote Celestial** | ❖ | Épica | `+1` rebote adicional en todos los proyectiles del jugador y `+15%` de daño global. | `player.js` (`getDamageMult`), `combat.js` (`firePlayerWeapon`, `_performMeleeSwing`) |
| `shock_ward` | **Pararrayos del Olimpo** *(Inmunidad)* | 🌩 | Épica | **Inmune a Electrocución (`⚡`) y Rooteo**; cada carga eléctrica bloqueada te otorga **`+18 ✦` Maná** y **`+20%` velocidad de movimiento** por `2.5 s`. | `player.js` (`hasShockImmunity`, `applyShock`, `getMoveSpeed`) |
| `blast_mastery` | **Pólvora Divina** | 💣 | Épica | **`+25%` de radio y daño** en todas tus explosiones y ataques de área (cohetes, morteros, habilidades) y **`+20%` de empuje explosivo**. | `combat.js` (`launchParabolicBomb`, `explodeArea`) |
| `elemental_resonance` | **Resonancia Elemental** | 🔮 | Épica | Infliges **`+18%` de daño** a enemigos con 1 estado elemental activo (`🔥/❄️/☠️/⚡`), y **`+32%`** si tienen `2` o más simultáneamente. | `combat.js` (`damageTarget`) |
| `soul_siphon` | **Sifón de Almas** | 💎 | Legendaria | Cada `6` enemigos eliminados restaura `+1 ♥` (o `+1 🛡` si la vida está al máximo) y aplica **`×1.25` (+25%)** al cálculo final de Esencia Divina de la incursión. | `game.js` (`onEnemyKilled`, `calculateEssenceBreakdown`) |
| `solar_fury` | **Furia del Sol** | ☀ | Legendaria | `+28%` de daño global en armas, proyectiles y Habilidad Divina. | `player.js` (`getDamageMult`), `combat.js` |
| `phoenix_aegis` | **Velo del Fénix** | 🩸 | Legendaria | **Segunda Oportunidad (`1×/incursión`)**: ante un golpe letal sobrevives con **`3 ♥`**, Escudo lleno, **`2.0 s` invulnerable** y una onda solar (`5.5 m`) que empuja y aturde `1.4 s`. | `player.js` (`_tryPhoenixRevive`, `takeHit`, `takeStatusHit`), `hud.js` |
| `prismatic_bastion` | **Égida Prismática** *(Inmunidad)* | 👑 | Legendaria | **Inmunidad total simultánea a los 4 Estados Elementales** (`🔥/🧊/☠️/⚡`), además de **`+1 ♥` Vida máxima** y **`+1` Escudo máximo**. | `player.js` (`addBlessing`, `has*Immunity`) |

---

## 2. Mercader del Olimpo (`ROOM_TYPES.SHOP`)

Sala lateral segura dedicada al intercambio táctico durante la incursión.

### Reglas de generación y economía
- **Aparición probabilística**: el Mercader **no aparece en todos los pisos** — tiene un **58% de probabilidad** por piso (`floorMap.js`), garantizando siempre al menos `≥ 2` salas puras de combate.
- **Seguridad**: nunca contiene enemigos ni trampas; usa distribución abierta con 4 arbustos y 4 cajas en las esquinas.
- **Moneda exclusiva de partida (`🪙 ORO`)**: todos los artículos se compran con **Monedas de Incursión (`runGold`)**, completamente separadas de la **Esencia Divina (`◈`)** calculada al final de la partida. Al morir o terminar la incursión, las monedas `🪙` se reinician a `0`.
- **Inflación dinámica por profundidad de piso y descuento**: todos los precios escalan mediante `priceScale = 1 + floorDepth × 0.22` (donde `floorDepth = biomeIndex × 3 + levelIndex` en Incursión o `towerFloor - 1` en Torre Infinita), y se reducen un **`20%`** si el jugador posee la bendición *Favor de Midas* (`getEffectiveShopCost`).
- **Identificación visual**: icono `$` dorado sobre fondo turquesa en el minimapa y etiqueta `★ Mercader` en el encabezado del HUD.

### Mercancías en los 3 pedestales (`roomNode.shopItems`)

| Pedestal | Artículo | Coste base (`× priceScale`) | Comportamiento al comprar |
|---|---|---:|---|
| Izquierdo | **Elíxir del Olimpo** | `15 🪙` | Cura `+2 ♥`, rellena el Escudo al máximo y otorga `+40 ✦` de maná. |
| Central | **Arma Divina escalada al bioma** | `24` (Común) / `32` (Rara) / `40` (Épica) / `48` (Legendaria) `🪙` | Muestra su modelo 3D girando sobre el pedestal y su **ficha resumida comparativa (`▲`/`▼`)** en la parte inferior al acercarte; al comprarla cae al suelo frente al pedestal para tomarla o cambiarla con `E`. |
| Derecho *(52% prob.)* | **1 Bendición Divina única al azar** | `26` (Común) / `32` (Rara) / `38` (Épica) / `46` (Legendaria) `🪙` | **No aparece en todas las tiendas.** Cuando sale, muestra el **icono exacto de esa única bendición** flotando sobre el pedestal (`createBlessingIconPlaqueMesh`); comprarla la otorga directamente al instante (**sin lista de 3 opciones**). |
| Derecho *(48% alternativo)* | **Frasco de Maná Supremo (`55%`)** o **Cofre Misterioso (`45%`)** | `14 🪙` (Maná) / `20 🪙` (Cofre) | El Frasco otorga `+95 ✦` instantáneos; el Cofre Misterioso rueda entre un arma del bioma que cae al suelo (`36%`), pociones dobles de vida + maná (`32%`) o una bolsa de `18 + 6 × bioma 🪙` + `+55 ✦` (`32%`). |

El estado `sold` de cada pedestal persiste en `roomNode.shopItems` al salir y regresar a la sala.

---

## 3. Altar de Riesgo (`ROOM_TYPES.ALTAR`)

Sala especial de sacrificio irreversible presidida por un altar de obsidiana y rubí en el centro (`(0, 0)`).

### Reglas de generación
- **Aparición probabilística**: el Altar de Riesgo **no aparece en todos los pisos** — tiene un **48% de probabilidad** por piso (`floorMap.js`).
- Sin trampas iniciales; icono `♦` carmesí-violeta en el minimapa y etiqueta `♦ Altar` en el HUD.
- Al interactuar (`[E]`) se abre el modal **`#modal-altar` (*Pacto con el Abismo*)**, dedicado exclusivamente al **Pacto de Sangre Permanente** (ya que el *Desafío de Sangre* es una sala independiente).

### Pacto de Sangre (`-1 ♥` Vida MÁXIMA permanente)
- Reduce **`-1 ♥` tu Vida Máxima de forma permanente durante toda la incursión** (`player.maxHp -= 1`, `player.hp = max(1, min(player.maxHp, player.hp - 1))`). Ese corazón perdido **no se puede volver a recuperar** ni con orbes de corazón, ni con pociones de vida, ni con fuentes sagradas (por ejemplo: `6/6 → 5/5 → 4/4...`).
- El botón se deshabilita automáticamente cuando `player.maxHp <= 1` para impedir suicidios.
- Marca el altar como usado (`roomNode.altarData.used = true`) y tira el resultado:

| Probabilidad | Resultado | Detalle |
|---:|---|---|
| **32%** | **Bendición Divina (Rara+)** | Abre `#modal-blessing` con 3 bendiciones Raras o superiores. |
| **28%** | **Arma Épica o Legendaria** | Rueda un arma de nivel alto (`biomeTier = 2`) y la deja caer al suelo frente al altar con su ficha resumida inferior para decidir con `E`. |
| **18%** | **Bolsa del Olimpo (`+35 🪙` y Maná)** | Concede `+35 🪙` monedas de incursión inmediatas y una lluvia de 5 orbes de maná (`10 ✦` c/u). |
| **22%** | **No recibir nada** | El altar devora tu corazón en silencio entre humo violeta y se apaga sin conceder recompensa. |

- El jugador siempre puede elegir **Retirarse sin arriesgar (`[Esc]`)** sin penalización y conservar el altar intacto.

---

## 4. Sala del Desafío de Sangre (`ROOM_TYPES.CHALLENGE`)

Sala especial de combate extremo separada del Altar de Riesgo, diseñada como una arena de supervivencia de alta intensidad.

### Reglas de generación y activación
- **Aparición probabilística**: **54% de probabilidad** por piso (`floorMap.js`), nunca reemplaza las `≥ 2` salas mínimas de combate y comienza sin trampas iniciales.
- **Identificación visual**: icono `⚔` dorado sobre fondo carmesí oscuro en el minimapa, sello rúnico rojo giratorio en el centro del suelo y 4 braseros rituales de obsidiana con llamas en las diagonales (`createBloodChallengeSealMesh`).
- **Activación automática al entrar**: en cuanto el jugador cruza la puerta de una sala `CHALLENGE` sin completar, las puertas se sellan automáticamente (`doorsLocked = true`) y comienza la **Oleada 1 / N**.

### Estructura de las 2 a 4 Oleadas Élite (`spawnBloodChallengeWave` en `src/entities/enemiesAI.js`)
- **Cantidad progresiva de oleadas**: **2–3** en Bioma 1, **2–4** en Bioma 2 y **3–4** en Bioma 3 o Torre Infinita Ciclo 2+.
- **Puntos y cantidades variables por oleada**: cada oleada genera un número distinto de enemigos (`4 + waveNum + biomeIndex × 2` a `+3`, más modificadores de dificultad/Tormento) en posiciones frescas alejadas del jugador y de la oleada anterior, con **Élites garantizados crecientes** (`1 + floor(waveNum / 2) + (biomeIndex >= 2 ? 1 : 0)`).
- **Telegraph (`0.95 s`) y trampas destructibles**: antes de cada nueva oleada aparecen anillos carmesí en el suelo sobre los puntos de aparición y existe un **65% de probabilidad** de que surjan `1–2` trampas destructibles del bioma al azar.

### Juicio de la Arena al sobrevivir (`_resolveBloodChallengeVictory`)
Al derrotar la oleada final, las puertas se abren, las llamas de los braseros se extinguen (`dimChallengeSeal`), se registra **`+1` Desafío de Sangre superado** (que aporta **`+28 ◈`** base en el cálculo de Esencia Divina al finalizar la incursión), se otorgan monedas inmediatas (`10–18 + (totalWaves - 2) × 5 🪙`) y se tira el premio principal:

| Probabilidad | Resultado | Detalle |
|---:|---|---|
| **42%** | **Arma Épica o Legendaria** | Deja caer en el centro `(0, 0)` un arma de nivel alto (`dropWeaponOnFloor`) para inspeccionarla en la ficha inferior y decidir con `E`. |
| **36%** | **Altar de Bendiciones (Rara+)** | Invoca un Altar de Bendiciones Rara+ en el centro `(0, 0)` de la arena. |
| **22%** | **No recibir nada** | La arena se apaga tras la victoria sin conceder arma ni bendición adicional. |

---

## 5. Cámara de Élites (`ROOM_TYPES.ELITE_TRAP`)

Sala especial de alto riesgo que combina un **escuadrón 100% compuesto por enemigos Élite** con una **densidad de trampas superior** al resto de la mazmorra.

### Reglas de generación y combate
- **Aparición probabilística**: **44% de probabilidad** por piso (`floorMap.js`), preservando siempre al menos `≥ 2` salas puras de combate.
- **Identificación visual**: icono `♛` dorado sobre casilla ámbar-bronce (`#8c4710`) en el minimapa, sello octagonal ámbar giratorio (`#ffaa2b`) en el suelo y 4 balizas de bronce-oro con llamas en las diagonales (`createEliteChamberSealMesh`), más etiqueta `🔒 ♛ Élites` en el HUD.
- **Solo enemigos Élite (`spawnEliteChamberWave`)**: al entrar se sellan las puertas y se generan **1–2 oleadas** formadas exclusivamente por los enemigos Élite del bioma actual (`3–5` Élites por oleada, alternando variantes melee y a distancia/caster).
- **Mayor cantidad de trampas (`traps.js`)**: inicia con **`6–7` trampas base** (+ `extraTraps` de Tormento/Torre), mezclando las 3 trampas generales y las 2 trampas exclusivas del bioma con espaciado compacto (`2.35 m`), y permite hasta `8` trampas destructibles activas si se despliega una segunda oleada.

### Recompensas al despejarla (`_resolveEliteChamberVictory`)
Al derrotar a todos los Élites, las puertas se desbloquean, las balizas se apagan, se suma **`+1` Cámara de Élites superada** (**`+24 ◈`** base en el cálculo de Esencia al finalizar la incursión) y se tira **1 de 5 recompensas posibles**:

| Probabilidad | Recompensa | Detalle |
|---:|---|---|
| **20%** | **Vida (`♥`)** | Genera 1 Poción de Vida en el suelo (`+2 ♥`) + 2 orbes de corazón (`+1 ♥` c/u). |
| **24%** | **Arma Divina** | Deja caer en el suelo un arma de nivel superior (`biomeIndex + 1`) con su ficha resumida inferior para tomarla o cambiarla con `E`. |
| **20%** | **Monedas (`🪙`)** | Estallido de **`22–42 🪙`** monedas de incursión repartidas en 6 paquetes. |
| **20%** | **Maná (`✦`)** | Estallido de **`70–130 ✦`** puntos de maná repartidos en 6 orbes violeta. |
| **16%** | **Nada** | La cámara se apaga entre humo violeta sin conceder premio adicional. |

---

## 6. Cámara de Maná (`ROOM_TYPES.MANA_ROOM`) y Cámara de Oro (`ROOM_TYPES.GOLD_ROOM`)

Dos salas especiales **seguras y probabilísticas** (sin enemigos ni trampas) enfocadas en reabastecer recursos críticos de la incursión destruyendo monumentos centrales:

| Sala | Probabilidad / Piso | Estructura Central | Vida (`HP`) | Recompensa al destruirla | HUD y Minimapa |
|---|---:|---|---:|---|---|
| **Cámara de Maná (`MANA_ROOM`)** | **42%** | **Cristal / Estructura de Maná** (`(0, 0)`) | `110 HP` | **`80 – 180` puntos de maná (`✦`)** repartidos en **8 orbes** alrededor del pedestal. | Etiqueta `✦ Maná`; casilla violeta `#583296` con icono `✦`. |
| **Cámara de Oro (`GOLD_ROOM`)** | **42%** | **Estatua de Oro** (`(0, 0)`) | `120 HP` | **`20 – 50` piezas de oro (`🪙`)** repartidas en **7 monedas** alrededor del estrado. | Etiqueta `🪙 Oro`; casilla dorada `#8a5e14` con icono `◉`. |

### Mecánicas comunes (`dungeon.js`, `combat.js`, `player.js`)
- **Distribución segura**: las puertas permanecen siempre abiertas (`cleared = true`), no aparecen enemigos ni trampas (`traps.js` excluye ambos tipos), y cuentan con 4 cajas y 4 arbustos decorativos en las esquinas.
- **Interacción de combate completa**: reciben daño de ataques cuerpo a cuerpo (`_performMeleeSwing`), proyectiles (`_updateProjectiles`), rayos astrales (`fireAstralBeam`), relámpagos verticales (`strikeSkyLightning`) y bombas/explosiones (`explodeArea`); cuentan con **autoapuntado de respaldo** en `Player._findNearestVisibleTarget` cuando no hay enemigos en la sala, destello de impacto blanco con sacudida, barra de vida flotante orientada a cámara y *hit-stop* + estallido de partículas al romperse.
- **Persistencia**: una vez destruida, `roomNode.structureData.alive = false` se conserva al salir y volver a entrar (mostrando únicamente el pedestal fracturado y el aviso de cámara agotada/saqueada).

---

## 7. Constitución 3D de los elementos especiales (`src/entities/models.js`)

Todos los modelos siguen el estilo **low-poly cartoon facetado** con colores por vértice (`buildPartMesh`) y contorno azul marino oscuro (`#1b2633`):

- **`createMerchantNpcMesh()`**: Mercader con túnica turquesa y banda dorada, mochila de mercancías a la espalda, capucha con visor oscuro y ojos crema, casco alado dorado estilo Hermes, báculo con linterna cristalina menta y alfombra carmesí con aro dorado.
- **`createShopPedestalMesh(accentColor)`**: columna baja de mármol biselado con remate dorado, aro en el suelo del color de la categoría y ancla rotatoria `itemAnchor`.
- **`createBlessingIconPlaqueMesh(blessingDef)`**: medallón adhesivo orientado siempre a cámara (`Sprite` con textura cacheada `getBlessingIconTexture`) mostrando el icono exacto de la bendición única del Mercader sobre un halo giratorio horizontal sin solapamientos.
- **`createBlessingAltarMesh()`**: pedestal escalonado de mármol y oro con cristal flotante menta, halo dorado giratorio y sello rúnico aditivo en el suelo (`spawnBlessingAltar` en `dungeon.js`).
- **`createRiskAltarMesh()`**: estrado de obsidiana violeta-oscuro, cáliz carmesí con borde dorado, dos cuernos rituales laterales, cristal rubí flotante y sello rúnico carmesí en el suelo.
- **`createBloodChallengeSealMesh()`**: círculo rúnico carmesí aditivo (`6.8 m`), octógono interno rotatorio y 4 braseros de obsidiana y oro con llamas animadas en las diagonales (`(±5.8, ±3.6)`), que se extinguen al superar el desafío.
- **`createEliteChamberSealMesh()`**: sello de advertencia octagonal ámbar-dorado (`#ffaa2b`, `7.0 m`) con núcleo rotatorio y 4 balizas rituales de bronce-oro en las diagonales exteriores (`(±6.8, ±4.4)`), que se atenúan al despejar la Cámara de Élites.
- **`createManaStructureMesh()`**: pedestal octagonal de mármol e índigo, cúmulo central de 6 cristales amatista luminosos con 3 esquirlas orbitales flotantes, anillo rúnico violeta en el suelo y barra de vida flotante (`y = 3.65`).
- **`createGoldStatueMesh()`**: estrado escalonado de mármol y bronce, ídolo dorado alado sosteniendo un orbe solar con corona radiante, halo dorado giratorio tras la cabeza, sello rúnico dorado en el suelo y barra de vida flotante (`y = 4.18`).

---

## 8. Cámara Secreta de Obsidiana y Ambrosía (`v2.0.0` — `src/world/ambrosiaCorridor.js`)

Sala ceremonial secreta fuera del grafo estándar que se abre exclusivamente al derrotar al Jefe Final (`4-3`) de cualquiera de los **dos biomas Tier 4** (*El Crisol Fracturado* o *Islas de la Flor Celestial*) en **Difícil** (`0.5%`, escalando `+0.1%` por nivel de Tormento hasta **`1.0%` en Tormento V**; nunca en modo Normal). Consiste en un pasillo largo de obsidiana rodeado de vacío estelar que conduce a un altar central custodiado por llamas violetas: al acercarse y tomar el **Fragmento de Ambrosía (`✦`)**, se ejecuta una cinemática 3D de recolección y la gema se acredita permanentemente en la cuenta antes de regresar al Lobby. *(Nota: los Altares de Bendiciones con Inmunidad garantizada en `4-1` y `4-2` aplican de forma idéntica en ambos biomas Tier 4A y 4B).*


