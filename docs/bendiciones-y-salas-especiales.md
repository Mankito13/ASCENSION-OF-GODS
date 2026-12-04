# Bendiciones por Incursión y Salas Especiales

> **Fuentes en código**: `src/data/blessings.js`, `src/world/floorMap.js`, `src/world/dungeon.js`, `src/entities/models.js`, `src/entities/player.js`, `src/entities/combat.js`, `src/entities/enemiesAI.js`, `src/core/game.js`, `src/ui/screens.js`, `src/ui/hud.js`

Este sistema combina las **Bendiciones Divinas por Incursión** con tres **Salas Especiales probabilísticas** generadas en el grafo de cada piso: el **Mercader del Olimpo (`SHOP`)**, el **Altar de Riesgo (`ALTAR`)** y la **Sala del Desafío de Sangre (`CHALLENGE`)**.

---

## 1. Bendiciones Divinas por Incursión (`src/data/blessings.js`)

Las bendiciones se almacenan únicamente en el estado temporal del jugador (`player.blessings` y `player.blessingIds`), sin modificar el guardado permanente en `localStorage`.

### Cómo se obtienen
- **Altar de Bendiciones en Sala del Portal (`X-1`, `X-2`)**: aparece junto al portal al despejar todos los enemigos de la sala (selector 1 de 3 de cualquier rareza).
- **Altar de Bendiciones de Jefe (`X-3`)**: aparece junto al Cofre de Jefe al derrotar al titán del bioma (**Rara+**, o **Épica+** en Tormento V / Ciclo 2+ de Torre Infinita).
- **Mercader del Olimpo (`SHOP`)**: con un **52% de probabilidad** aparece **una única bendición al azar** exhibida directamente por su icono en el pedestal derecho (se compra con Monedas de Incursión `🪙` sin abrir lista de elección).
- **Altar de Riesgo (`ALTAR`)**: posible recompensa en *Pacto de Sangre* (`32%`, selector 1 de 3 Rara+).
- **Sala del Desafío de Sangre (`CHALLENGE`)**: posible recompensa tras superar las 2 oleadas (`36%`, invoca un Altar de Bendiciones Rara+ en el centro).

### Reglas de selección e interfaz
- `rollBlessingChoices(ownedSet, count = 3, minRarity = null)` selecciona bendiciones distintas que el jugador aún no posee, ponderadas por rareza (`common: 34`, `rare: 34`, `epic: 22`, `legendary: 10`).
- Cuando se abre el modal `#modal-blessing` (1 de 3), permite elegir haciendo clic o pulsando las teclas **`[1]`**, **`[2]`** o **`[3]`**.
- Si el jugador llegara a reunir las 12 bendiciones en una misma incursión, el altar entrega una recompensa de respaldo (`+1 ♥`, escudo al máximo y `+40 ◈`).
- Las bendiciones activas se muestran en tiempo real en la tira compacta `#hud-blessings-strip` bajo la fila de monedas del HUD.

### Catálogo completo de las 12 Bendiciones (`BLESSINGS_DATA`)

| ID | Nombre | Icono | Rareza | Efecto exacto | Aplicación en código |
|---|---|---:|---|---|---|
| `aegis_plate` | **Égida del Panteón** | 🛡 | Rara | `+2` Escudo máximo, lo rellena al instante y acelera un `+25%` la regeneración de escudo. | `player.js` (`addBlessing`, `update`) |
| `titan_heart` | **Corazón de Titán** | ♥ | Rara | `+2` Vida máxima y restaura `+2 ♥` inmediatamente. | `player.js` (`addBlessing`) |
| `astral_conduit` | **Conducto Astral** | ✦ | Común | `+45` Maná máximo y `+35%` de energía en todos los orbes de maná recogidos. | `player.js` (`addBlessing`), `combat.js` (`_updatePickups`) |
| `quick_prayer` | **Plegaria Veloz** | ⌛ | Rara | `-22%` de enfriamiento de la Habilidad Divina durante toda la incursión. | `player.js` (`addBlessing`, `initForRun`) |
| `thunder_crits` | **Críticos Fulminantes** | ⚡ | Épica | `+8%` probabilidad crítica; cada golpe crítico dispara un rayo encadenado al enemigo más cercano (`≤ 7.2 m`) por el `60%` del daño crítico. | `player.js` (`getCritBonus`), `combat.js` (`damageTarget`, `_triggerChainLightning`) |
| `pyro_demise` | **Eco de Brasas** | 💥 | Épica | Los enemigos derrotados detonan en una explosión de fuego (`2.6 m` de radio, `38` daño base escalado) que daña a enemigos cercanos. | `game.js` (`onEnemyKilled`) |
| `ricochet_bless` | **Rebote Celestial** | ❖ | Épica | `+1` rebote adicional en todos los proyectiles del jugador y `+15%` de daño global. | `player.js` (`getDamageMult`), `combat.js` (`firePlayerWeapon`, `_performMeleeSwing`) |
| `wind_strider` | **Zancada de Céfiro** | 🌪 | Común | `+18%` velocidad de movimiento y `+20%` cadencia de ataque en todas las armas. | `player.js` (`update`, `getFireRateMult`) |
| `trap_walker` | **Paso Imperturbable** | 🥾 | Rara | Inmunidad total a ralentizaciones (esporas y raíces) y `50%` de probabilidad de anular cualquier daño proveniente de trampas (incluidos dardos de tótem y runas). | `player.js` (`applySlow`, `takeHit`), `traps.js`, `combat.js` |
| `soul_siphon` | **Sifón de Almas** | 💎 | Legendaria | Cada `6` enemigos eliminados restaura `+1 ♥` (o `+1 🛡` si la vida está al máximo) y otorga `+25%` Esencia extra durante la incursión. | `game.js` (`onEnemyKilled`, `addRunEssence`) |
| `solar_fury` | **Furia del Sol** | ☀ | Legendaria | `+28%` de daño global en armas, proyectiles y Habilidad Divina. | `player.js` (`getDamageMult`), `combat.js` |
| `mana_surge` | **Marea Arcana** | 🌊 | Común | Cada enemigo eliminado otorga `+14 ✦` de maná al instante y reduce `0.5 s` la recarga restante de la Habilidad Divina. | `game.js` (`onEnemyKilled`) |

---

## 2. Mercader del Olimpo (`ROOM_TYPES.SHOP`)

Sala lateral segura dedicada al intercambio táctico durante la incursión.

### Reglas de generación y economía
- **Aparición probabilística**: el Mercader **no aparece en todos los pisos** — tiene un **58% de probabilidad** por piso (`floorMap.js`), garantizando siempre al menos `≥ 2` salas puras de combate.
- **Seguridad**: nunca contiene enemigos ni trampas; usa distribución abierta con 4 arbustos y 4 cajas en las esquinas.
- **Moneda exclusiva de partida (`🪙 ORO`)**: todos los artículos se compran con **Monedas de Incursión (`runGold`)**, completamente separadas de la **Esencia Divina (`◈`)** usada en el Santuario. Al morir o terminar la incursión, las monedas `🪙` se reinician a `0`.
- **Inflación dinámica por profundidad de piso**: todos los precios escalan mediante `priceScale = 1 + floorDepth × 0.22` (donde `floorDepth = biomeIndex × 3 + levelIndex` en Incursión o `towerFloor - 1` en Torre Infinita).
- **Identificación visual**: icono `$` dorado sobre fondo turquesa en el minimapa y etiqueta `★ Mercader` en el encabezado del HUD.

### Mercancías en los 3 pedestales (`roomNode.shopItems`)

| Pedestal | Artículo | Coste base (`× priceScale`) | Comportamiento al comprar |
|---|---|---:|---|
| Izquierdo | **Elíxir del Olimpo** | `15 🪙` | Cura `+2 ♥`, rellena el Escudo al máximo y otorga `+40 ✦` de maná. |
| Central | **Arma Divina escalada al bioma** | `24` (Común) / `32` (Rara) / `40` (Épica) / `48` (Legendaria) `🪙` | Muestra su modelo 3D girando sobre el pedestal; al comprar abre `#modal-chest` (si se declina, cae al suelo utilizable). |
| Derecho *(52% prob.)* | **1 Bendición Divina única al azar** | `26` (Común) / `32` (Rara) / `38` (Épica) / `46` (Legendaria) `🪙` | **No aparece en todas las tiendas.** Cuando sale, muestra el **icono exacto de esa única bendición** flotando sobre el pedestal (`createBlessingIconPlaqueMesh`); comprarla la otorga directamente al instante (**sin lista de 3 opciones**). |
| Derecho *(48% alternativo)* | **Frasco de Maná Supremo (`55%`)** o **Cofre Misterioso (`45%`)** | `14 🪙` (Maná) / `20 🪙` (Cofre) | El Frasco otorga `+95 ✦` instantáneos; el Cofre Misterioso rueda entre un arma del bioma (`36%`), pociones dobles de vida + maná (`32%`) o un estallido de Esencia y `+50 ✦` (`32%`). |

El estado `sold` de cada pedestal persiste en `roomNode.shopItems` al salir y regresar a la sala.

---

## 3. Altar de Riesgo (`ROOM_TYPES.ALTAR`)

Sala especial de sacrificio irreversible presidida por un altar de obsidiana y rubí en el centro (`(0, 0)`).

### Reglas de generación
- **Aparición probabilística**: el Altar de Riesgo **no aparece en todos los pisos** — tiene un **48% de probabilidad** por piso (`floorMap.js`).
- Sin trampas iniciales; icono `♦` carmesí-violeta en el minimapa y etiqueta `♦ Altar` en el HUD.
- Al interactuar (`[E]`) se abre el modal **`#modal-altar` (*Pacto con el Abismo*)**, dedicado exclusivamente al **Pacto de Sangre Permanente** (ya que el *Desafío de Sangre* es ahora una sala independiente).

### Pacto de Sangre (`-1 ♥` Vida MÁXIMA permanente)
- Reduce **`-1 ♥` tu Vida Máxima de forma permanente durante toda la incursión** (`player.maxHp -= 1`, `player.hp = max(1, min(player.maxHp, player.hp - 1))`). Ese corazón perdido **no se puede volver a recuperar** ni con orbes de corazón, ni con pociones de vida, ni con fuentes sagradas (por ejemplo: `6/6 → 5/5 → 4/4...`).
- El botón se deshabilita automáticamente cuando `player.maxHp <= 1` para impedir suicidios.
- Marca el altar como usado (`roomNode.altarData.used = true`) y tira el resultado:

| Probabilidad | Resultado | Detalle |
|---:|---|---|
| **32%** | **Bendición Divina (Rara+)** | Abre `#modal-blessing` con 3 bendiciones Raras o superiores. |
| **28%** | **Arma Épica o Legendaria** | Rueda un arma de nivel alto (`biomeTier = 2`) y abre `#modal-chest`. |
| **18%** | **Bolsa del Olimpo (`+35 🪙` y Maná)** | Concede `+35 🪙` monedas de incursión inmediatas y una lluvia de 5 orbes de maná (`10 ✦` c/u). |
| **22%** | **No recibir nada** | El altar devora tu corazón en silencio entre humo violeta y se apaga sin conceder recompensa. |

- El jugador siempre puede elegir **Retirarse sin arriesgar (`[Esc]`)** sin penalización y conservar el altar intacto.

---

## 4. Sala del Desafío de Sangre (`ROOM_TYPES.CHALLENGE`)

Nueva sala especial de combate extremo separada del Altar de Riesgo, diseñada como una arena de supervivencia de alta intensidad.

### Reglas de generación y activación
- **Aparición probabilística**: **54% de probabilidad** por piso (`floorMap.js`), nunca reemplaza las `≥ 2` salas mínimas de combate y comienza sin trampas iniciales.
- **Identificación visual**: icono `⚔` dorado sobre fondo carmesí oscuro en el minimapa, sello rúnico rojo giratorio en el centro del suelo y 4 braseros rituales de obsidiana con llamas en las diagonales (`createBloodChallengeSealMesh`).
- **Activación automática al entrar**: en cuanto el jugador cruza la puerta de una sala `CHALLENGE` sin completar, las puertas se sellan automáticamente (`doorsLocked = true`) y comienza la **Oleada 1 / N**.

### Estructura de las 2 a 4 Oleadas Élite (`spawnBloodChallengeWave` en `src/entities/enemiesAI.js`)
- **Cantidad progresiva de oleadas**: **2–3** en Bioma 1, **2–4** en Bioma 2 y **3–4** en Bioma 3 o Torre Infinita Ciclo 2+.
- **Puntos y cantidades variables por oleada**: cada oleada genera un número distinto de enemigos (`4 + waveNum + biomeIndex × 2` a `+3`, más modificadores de dificultad/Tormento) en posiciones frescas alejadas del jugador y de la oleada anterior, con **Élites garantizados crecientes** (`1 + floor(waveNum / 2) + (biomeIndex >= 2 ? 1 : 0)`).
- **Telegraph (`0.95 s`) y trampas destructibles**: antes de cada nueva oleada aparecen anillos carmesí en el suelo sobre los puntos de aparición y existe un **65% de probabilidad** de que surjan `1–2` trampas destructibles del bioma al azar.

### Juicio de la Arena al sobrevivir (`_resolveBloodChallengeVictory`)
Al derrotar la oleada final, las puertas se abren, las llamas de los braseros se extinguen (`dimChallengeSeal`), se entrega la recompensa base escalada por oleadas (`24 + biomeIndex × 10 + (totalWaves - 2) × 8 ◈` y `10–18 + (totalWaves - 2) × 5 🪙`) y se tira el premio principal:

| Probabilidad | Resultado | Detalle |
|---:|---|---|
| **42%** | **Arma Épica o Legendaria** | Abre `#modal-chest` con un arma de nivel alto (`sourceType: 'challenge'`). |
| **36%** | **Altar de Bendiciones (Rara+)** | Invoca un Altar de Bendiciones Rara+ en el centro `(0, 0)` de la arena. |
| **22%** | **No recibir nada** | La arena se apaga tras la victoria sin conceder arma ni bendición adicional. |

---

## 5. Constitución 3D de los elementos especiales (`src/entities/models.js`)

Todos los modelos siguen el estilo **low-poly cartoon facetado** con colores por vértice (`buildPartMesh`) y contorno azul marino oscuro (`#1b2633`):

- **`createMerchantNpcMesh()`**: Mercader con túnica turquesa y banda dorada, mochila de mercancías a la espalda, capucha con visor oscuro y ojos crema, casco alado dorado estilo Hermes, báculo con linterna cristalina menta y alfombra carmesí con aro dorado.
- **`createShopPedestalMesh(accentColor)`**: columna baja de mármol biselado con remate dorado, aro en el suelo del color de la categoría y ancla rotatoria `itemAnchor`.
- **`createBlessingIconPlaqueMesh(blessingDef)`**: medallón adhesivo orientado siempre a cámara (`Sprite` con textura cacheada `getBlessingIconTexture`) mostrando el icono exacto de la bendición única del Mercader sobre un halo giratorio horizontal sin solapamientos.
- **`createBlessingAltarMesh()`**: pedestal escalonado de mármol y oro con cristal flotante menta, halo dorado giratorio y sello rúnico aditivo en el suelo (`spawnBlessingAltar` en `dungeon.js`).
- **`createRiskAltarMesh()`**: estrado de obsidiana violeta-oscuro, cáliz carmesí con borde dorado, dos cuernos rituales laterales, cristal rubí flotante y sello rúnico carmesí en el suelo.
- **`createBloodChallengeSealMesh()`**: círculo rúnico carmesí aditivo (`6.8 m`), octógono interno rotatorio y 4 braseros de obsidiana y oro con llamas animadas en las diagonales (`(±5.8, ±3.6)`), que se extinguen al superar el desafío.
