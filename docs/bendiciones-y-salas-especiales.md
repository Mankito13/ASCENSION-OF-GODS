# Bendiciones por Incursión y Salas Especiales

> **Fuentes en código**: `src/data/blessings.js`, `src/world/floorMap.js`, `src/world/dungeon.js`, `src/entities/models.js`, `src/entities/player.js`, `src/entities/combat.js`, `src/entities/enemiesAI.js`, `src/core/game.js`, `src/ui/screens.js`, `src/ui/hud.js`

Este sistema combina dos capas diseñadas para multiplicar la rejugabilidad y las decisiones tácticas dentro de cada incursión:

1. **Bendiciones Divinas por Incursión**: mejoras pasivas/activas exclusivas de la partida actual (se reinician al comenzar una nueva incursión) elegidas 1 entre 3.
2. **Salas Especiales**: dos nuevos tipos de sala generados proceduralmente en el grafo del piso — el **Mercader del Olimpo (`SHOP`)** y el **Altar de Riesgo (`ALTAR`)**.

---

## 1. Bendiciones Divinas por Incursión (`src/data/blessings.js`)

Las bendiciones se almacenan únicamente en el estado temporal del jugador (`player.blessings` y `player.blessingIds`), sin modificar el guardado permanente en `localStorage`.

### Cómo se obtienen
- **Altar de Bendiciones en Sala del Portal (`X-1`, `X-2`)**: aparece junto al portal al despejar todos los enemigos de la sala (cualquier rareza).
- **Altar de Bendiciones de Jefe (`X-3`)**: aparece junto al Cofre de Jefe al derrotar al titán del bioma (**rareza Rara o superior garantizada**).
- **Mercader del Olimpo (`SHOP`)**: pedestal de *Orbe de Bendición Divina* (`52 ◈`).
- **Altar de Riesgo (`ALTAR`)**: posible recompensa en *Pacto de Sangre* (`32%`, Rara+) y *Desafío de Sangre* (`35%`, Rara+).

### Reglas de selección e interfaz
- `rollBlessingChoices(ownedSet, count = 3, minRarity = null)` selecciona 3 bendiciones distintas que el jugador aún no posee, ponderadas por rareza (`common: 34`, `rare: 34`, `epic: 22`, `legendary: 10`).
- El modal `#modal-blessing` permite elegir haciendo clic en una tarjeta o pulsando las teclas **`[1]`**, **`[2]`** o **`[3]`**.
- Si el jugador llegara a reunir las 12 bendiciones en una misma incursión, el altar entrega una recompensa de respaldo (`+1 ♥`, escudo al máximo y `+40 ◈`).
- Las bendiciones activas se muestran en tiempo real en la tira compacta `#hud-blessings-strip` bajo las barras de vitalidad (con borde de color por rareza y descripción emergente al pasar el ratón).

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
- **Frecuencia**: se genera **1 sala de Mercader garantizada por piso** (manteniendo siempre `≥ 2` salas puras de combate).
- **Seguridad**: nunca contiene enemigos ni trampas; usa distribución abierta con 4 arbustos y 4 cajas en las esquinas.
- **Moneda**: utiliza la **Esencia de Incursión (`runEssence`)** ganada en la partida actual. Esto crea una decisión constante entre gastar ahora para fortalecer la build y vencer al jefe o conservar esencia para mejorar dioses en el Santuario.
- **Identificación visual**: icono `◈` dorado sobre fondo turquesa en el minimapa y etiqueta `★ Mercader` en el encabezado del HUD.

### Mercancías en los 3 pedestales (`roomNode.shopItems`)

| Pedestal | Artículo | Coste (`◈`) | Efecto al comprar |
|---|---|---:|---|
| Izquierdo | **Elíxir del Olimpo** | `28 ◈` | Cura `+2 ♥`, rellena el Escudo al máximo y otorga `+45 ✦` de maná. |
| Central | **Arma Divina escalada al bioma** | `42` (Común) / `58` (Rara) / `76` (Épica) / `95` (Legendaria) | Muestra su modelo 3D girando sobre el pedestal; al comprar abre el modal de comparación `#modal-chest` (si el jugador la deja, cae al suelo utilizable para no perder el gasto). |
| Derecho | **Orbe de Bendición Divina** | `52 ◈` | Abre inmediatamente el selector 1 de 3 bendiciones `#modal-blessing`. |

El estado `sold` de cada pedestal persiste en `roomNode.shopItems` al salir y volver a entrar en la sala.

---

## 3. Altar de Riesgo (`ROOM_TYPES.ALTAR`)

Sala especial de alto riesgo / alta recompensa presidida por un altar de obsidiana y rubí en el centro (`(0, 0)`).

### Reglas de generación
- Se asigna en una rama libre del grafo del piso (pisos de `7–8` salas permiten que coexistan Tesoro, Mercader, Altar de Riesgo y `≥ 2` salas de combate).
- Sin trampas iniciales; icono `♦` carmesí-violeta en el minimapa y etiqueta `♦ Altar` en el HUD.
- Al interactuar (`[E]`) se abre el modal **`#modal-altar` (*Pacto con el Abismo*)**, donde el jugador elige una de tres opciones. El altar es caprichoso y **ambas apuestas incluyen explícitamente la posibilidad de no recibir nada**.

### Opciones y tablas de probabilidad

#### 1) Pacto de Sangre (`-1 ♥` Vida directa)
- Descuenta `1` punto de Vida directamente ignorando el Escudo (deshabilitado si `player.hp <= 1` para evitar suicidios accidentales).
- Marca el altar como usado inmediatamente (`roomNode.altarData.used = true`) y tira un resultado:

| Probabilidad | Resultado | Detalle |
|---:|---|---|
| **32%** | **Bendición Divina (Rara+)** | Abre `#modal-blessing` con 3 bendiciones Raras o superiores. |
| **28%** | **Arma Épica o Legendaria** | Rueda un arma de nivel alto (`biomeTier = 2`) y abre `#modal-chest`. |
| **18%** | **Tesoro de Esencia y Maná** | Concede `+75 ◈` inmediatos y una lluvia de 6 orbes de maná. |
| **22%** | **No recibir nada** | El altar devora la ofrenda en silencio entre humo violeta y se apaga sin conceder recompensa. |

#### 2) Desafío de Sangre (Emboscada del Altar)
- Sella todas las puertas de la sala (`doorsLocked = true`) e invoca una emboscada de **1 Élite + 2 Guardias del bioma** (`enemyManager.spawnAmbushWave`).
- Al derrotar a la oleada, se desbloquean las puertas, se entrega la esencia base de sala (`22 + biomeIndex × 10`), se apaga el altar y se tira el juicio final:

| Probabilidad | Resultado | Detalle |
|---:|---|---|
| **45%** | **Arma Épica o Legendaria** | Abre `#modal-chest` con un arma de nivel alto (si se declina, queda en el suelo). |
| **35%** | **Altar de Bendiciones (Rara+)** | Invoca un Altar de Bendiciones Rara+ frente al altar (`(0, 2.7)`). |
| **20%** | **No recibir nada** | El altar se extingue sin recompensa adicional tras superar la emboscada. |

#### 3) Retirarse sin arriesgar (`[Esc]`)
- Cierra el modal sin coste alguno y deja el altar intacto para volver a consultarlo más tarde en el mismo piso.

---

## 4. Constitución 3D de los nuevos elementos (`src/entities/models.js`)

Todos los modelos siguen el estilo **low-poly cartoon facetado** con colores por vértice (`buildPartMesh`) y contorno azul marino oscuro (`#1b2633`):

- **`createMerchantNpcMesh()`**: Mercader con túnica turquesa y banda dorada, mochila de mercancías a la espalda, capucha con visor oscuro y ojos crema, casco alado dorado estilo Hermes, báculo con linterna cristalina menta y alfombra carmesí con aro dorado.
- **`createShopPedestalMesh(accentColor)`**: columna baja de mármol biselado con remate dorado, aro en el suelo del color de la categoría y ancla rotatoria `itemAnchor`.
- **`createBlessingOrbMesh()`**: octaedro menta-esmeralda emisivo rodeado de un anillo dorado inclinado.
- **`createBlessingAltarMesh()`**: pedestal escalonado de mármol y oro con cristal flotante menta, halo dorado giratorio y sello rúnico aditivo en el suelo (`spawnBlessingAltar` en `dungeon.js`).
- **`createRiskAltarMesh()`**: estrado de obsidiana violeta-oscuro, cáliz carmesí con borde dorado, dos cuernos rituales laterales, cristal rubí flotante y sello rúnico carmesí en el suelo.
