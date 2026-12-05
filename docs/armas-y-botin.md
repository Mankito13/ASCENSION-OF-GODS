# Armas, Economía de Doble Moneda, Cofres y Botín

> **Fuentes en código**: `src/data/weapons.js`, `src/entities/models.js`, `src/entities/combat.js`, `src/core/game.js`, `src/ui/screens.js`

---

## 1. Sistema de Doble Moneda (Incursión vs. Santuario)

El juego separa estrictamente la economía táctica dentro de cada partida de la progresión permanente del Santuario:

| Moneda | Icono y Visibilidad | Cómo se obtiene | Uso y Persistencia |
|---|---|---|---|
| **Monedas de Incursión (`runGold`)** | `🪙` Oro cálido (`#ffd15c`) — **única moneda mostrada en el HUD durante la partida** | Drops de enemigos, jefes, cajas, cofres, **Estatua de Oro (`20–50 🪙`)** y Desafío de Sangre. | Compras dentro de la partida en el **Mercader del Olimpo (`SHOP`)**. **Temporal**: se reinicia siempre a `0` al morir, ganar o iniciar una nueva incursión. |
| **Esencia Divina (`save.data.essence`)** | `◈` Menta-turquesa (`#63e6be`) — **visible en el Santuario y en el desglose final (`#modal-endgame`)** | **Nunca cae como botín durante la partida** (ni de enemigos, ni de cofres, ni de jefes). Se **calcula automáticamente al finalizar la incursión** según tu desempeño real (`calculateEssenceBreakdown`). | Mejoras permanentes en el **Santuario** (Niveles 1–5, Forja de Arma Nv. 5 y Ascensión Suprema). **Permanente** en `localStorage`. |

### Fórmula de Esencia Divina al finalizar la incursión (`calculateEssenceBreakdown` en `src/core/game.js`)

Al morir o lograr la victoria, el juego presenta el **desglose transparente** en `#modal-endgame`:

| Concepto de desempeño | Valor base en Esencia (`◈`) |
|---|---:|
| **Enemigos derrotados** (`enemiesSlain`) | **`× 2 ◈`** por enemigo |
| **Salas de Combate / Portal despejadas** (`combatRoomsCleared`) | **`× 12 ◈`** por sala |
| **Salas de Desafío de Sangre superadas** (`challengeRoomsCleared`) | **`× 28 ◈`** por desafío |
| **Cámaras de Élites superadas** (`eliteRoomsCleared`) | **`× 24 ◈`** por cámara |
| **Jefes Titanes vencidos** (`bossesDefeated`) | **`× 75 ◈`** por jefe |
| **Bono de Victoria (Campaña)** / **Torre Infinita** | **`+120 ◈`** (Victoria) / **`Piso × 15 ◈`** (Torre) |

El subtotal base se multiplica por el producto acumulado de modificadores activos:
`Total ◈ = round(Subtotal × Dificultad (×1.0 / ×1.5) × Tormento (×1.0–3.5) × Torre (1 + (piso - 1) × 0.12) × Sifón de Almas (×1.25))`

---

## 2. Sistema de 2 Ranuras, Ficha Resumida Inferior y Toma Directa

- Cada dios inicia la incursión con su **Arma Inicial en la Ranura 1** (siempre coste `0` de maná) y la **Ranura 2 vacía**.
- Puedes alternar libremente entre ambas ranuras con `Q`, `Tab`, rueda del ratón, teclas `1`/`2` o haciendo clic en los huecos del HUD.
- **Caída al suelo primero (`dropWeaponOnFloor`)**: cualquier arma obtenida de Cofres (normales o de Jefe), compras del Mercader, Altar de Riesgo, Desafío de Sangre o Cámara de Élites **cae siempre primero al suelo** para nunca reemplazar tus armas sin tu consentimiento.
- **Tarjeta resumida inferior no intrusiva (`#hud-weapon-preview`)**: al acercarte a un arma en el suelo (o al pedestal de arma del Mercader del Olimpo), aparece una ficha compacta justo sobre el aviso `[E]` mostrando **nombre, rareza, 4 estadísticas clave (`Daño`, `Cadencia`, `Maná`, `Crít%`) con flechas `▲`/`▼` comparadas con tu arma en mano y una línea de efecto especial**, sin pausar ni tapar la pantalla.
- **Toma e intercambio directo con `[E]` (`equipWeaponDirect` / `acquireWeaponDirect`)**:
  - **Si alguna mano está libre**: el arma entra **automáticamente en la mano vacía** y pasa a ser tu arma activa.
  - **Si ambas manos están ocupadas**: se **intercambia directamente con el arma que empuñas en ese instante** (`activeSlot`), dejando el arma reemplazada flotando en el suelo utilizable en cualquier momento (persiste al salir y regresar a la sala).

---

## 3. Armas Iniciales (Base y Forjadas Nv. 5)

Todas cuestan **0 Maná** (garantizando combate continuo incluso cuando escasea el maná). Al forjarlas en Nivel 5 (`360 ◈`), pasan a rareza `legendary`, ganan un **modelo 3D evolucionado propio** (`starter_*_lv5` en `src/entities/models.js`) y desbloquean nuevas mecánicas. Además, si el dios tiene activa su **Ascensión Suprema**, los disparos y efectos de su arma inicial adquieren estética dorada suprema.

| Dios | Arma Base (`0 ✦`) | Arma Forjada Nv. 5 (`+★`, `0 ✦`) | Tipo | Mejora de Forja Nv. 5 |
|---|---|---|---|---|
| **Kronar** | *Mazo de Basalto* (`32` dmg, `1.55/s`, `14%` crít, `3.6m`) | *Mazo de Basalto +★* (`44` dmg, `1.75/s`, `22%` crít, `4.2m`) | `melee_cone` | Libera onda sísmica frontal perforante (`pierce: 4`) y aturde `0.6s`. |
| **Seleneira** | *Arco de Luz Astral* (`24` dmg, `2.35/s`, `24%` crít, `18m`) | *Arco de Luz Astral +★* (`32` dmg, `2.6/s`, `34%` crít, `20m`) | `projectile` | Flecha perforante (`pierce: 2`) + 2 esquirlas estelares laterales. |
| **Vulkanox** | *Lanzabrasas en Parábola* (`34` dmg, `1.35/s`, `14%` crít, radio `2.55m`) | *Lanzabrasas en Parábola +★* (`46` dmg, `1.55/s`, `22%` crít, radio `3.3m`) | `parabolic_bomb` | Explosión ampliada + fragmentación en 3 minibombas ardientes. |
| **Zephyrion** | *Dagas de Viento* (`18` dmg, `3.5/s`, `22%` crít, `3.2m`) | *Dagas de Viento +★* (`25` dmg, `4.2/s`, `34%` crít, `3.7m`) | `melee_fan` | Mayor cadencia/crítico + abanico de 3 cuchillas ciclónicas a distancia. |
| **Sylvana** | *Vara de Esporas* (`21` dmg, `2.15/s`, `14%` crít, `1` rebote) | *Vara de Esporas +★* (`29` dmg, `2.45/s`, `22%` crít, `3` rebotes) | `spore_bounce` | Rebota hasta 3 veces y regenera `+1` Escudo cada 5 impactos. |
| **Aetherion** | *Orbe del Trueno* (`30` dmg, `1.65/s`, `18%` crít, radio `2.15m`) | *Orbe del Trueno +★* (`42` dmg, `1.85/s`, `28%` crít, radio `3.15m`) | `lightning_strike` | Rayo vertical desde el cielo de mayor área que dispersa arcos eléctricos hacia hasta 2 enemigos cercanos (`6.4m`). |

---

## 4. Catálogo de Armas Divinas de Cofre (`CHEST_WEAPONS`)

Las armas encontradas en cofres, Mercader, Altar, Desafío de Sangre o Cámara de Élites consumen maná por disparo y poseen efectos especiales únicos.

| Arma | Rareza | Tipo | Daño | Cadencia | Maná | Crít. | Alcance | Efecto especial |
|---|---|---|---:|---:|---:|---:|---:|---|
| **Lanza del Sol Naciente** | Común | `projectile` | 34 | 2.2/s | 3 ✦ | 18% | 16.5m | Jabalina solar veloz que perfora 1 objetivo. |
| **Abanico de Escarcha** | Común | `spread` (4) | 14×4 | 1.9/s | 4 ✦ | 16% | 11.5m | 4 fragmentos glaciales que ralentizan `1.3s`. |
| **Alabarda de Tormenta** | Rara | `melee_cone` | 54 | 1.45/s | 5 ✦ | 24% | 4.5m | Gran barrido eléctrico con onda frontal perforante. |
| **Cañón de Escoria** | Rara | `parabolic_bomb` | 58 | 1.15/s | 6 ✦ | 18% | 13.5m | Bomba volcánica (`radio 3.1m`) que deja brasas. |
| **Ballesta Constelación** | Rara | `spread` (3) | 19×3 | 2.9/s | 4 ✦ | 26% | 16.0m | Ráfaga veloz de 3 saetas estelares precisas. |
| **Chakram de Jade** | Rara | `spore_bounce` | 34 | 2.2/s | 4 ✦ | 25% | 15.0m | Disco afilado que rebota entre hasta 3 enemigos. |
| **Arco Sísmico del Titán** | Épica | `beam` | 78 | 1.2/s | 9 ✦ | 32% | 19.0m | Rayo instantáneo perforante (`ancho 0.9m`). |
| **Cetro del Fénix Solar** | Épica | `spread` (5) | 25×5 | 2.3/s | 6 ✦ | 22% | 14.0m | Abanico de 5 llamas que incendian enemigos. |
| **Guadaña del Eclipse** | Épica | `melee_fan` | 44 | 2.8/s | 6 ✦ | 35% | 4.4m | Cortes ultrarrápidos que proyectan 3 cuchillas de vacío. |
| **Orbe de la Supernova** | Legendaria | `parabolic_bomb` | 86 | 1.35/s | 10 ✦ | 30% | 15.0m | Estalla (`radio 3.9m`) y libera 4 supernovas secundarias. |

---

## 5. Sistema de Críticos Extensible (`applyCritEffectHook`)

Cada arma posee metadatos `critEffect` evaluados en `CombatSystem.damageTarget()` (`src/entities/combat.js`):
- La probabilidad crítica total es `weapon.critChance + godConfig.stats.critBonus + player.getCritBonus()`.
- Al impactar un crítico, se multiplica el daño por `weapon.critMult`, se dispara micro *hit-stop* (en críticos fuertes o jefes) + *zoom punch* de cámara y, si el tipo de enemigo coincide con `critEffect.targetType` (`melee`, `archer`, `elite`, `boss`), aplica bonificaciones extra (`bonusMult`, `bonusStun`, `bonusBurn` o `slowDuration`).

---

## 6. Tablas de Botín: Enemigos, Jefes, Estructuras, Cajas y Cofres

> **Nota**: Ningún enemigo, caja, cofre ni estructura suelta **Esencia Divina (`◈`)** en el suelo; todos los recogibles de combate son estrictamente **Maná (`✦`)**, **Monedas de Incursión (`🪙`)** y **Vida (`♥`)**.

### Drops de Enemigos y Jefes (`onEnemyKilled` y `onBossDefeated` en `src/core/game.js`)
Los drops de maná y monedas en enemigos normales y élites se tiran **de forma independiente** (pudiendo ser `0`), lo que hace más exigente la gestión de maná y oro en la incursión:

| Fuente | Monedas de Incursión (`🪙`) | Puntos de Maná (`✦`) | Otros drops |
|---|---:|---:|---|
| **Enemigo normal** | **`0 – 4 🪙`** *(puede ser 0)* | **`0 – 4 ✦`** *(puede ser 0)* | `14%` Corazón (`+1 ♥`) si estás herido. *(Aporta `+2 ◈` al final de la run).* |
| **Enemigo grande / Élite** | **`0 – 7 🪙`** *(puede ser 0)* | **`0 – 7 ✦`** *(puede ser 0)* | `14%` Corazón (`+1 ♥`) si estás herido. *(Aporta `+2 ◈` al final de la run).* |
| **Jefe Titán** | **`25 – 45 🪙`** *(garantizado en 5 monedas)* | **`80 – 120 ✦`** *(garantizado en 6 orbes)* | `+2 ♥`, Cofre de Jefe garantizado y Altar de Bendiciones Rara+/Épica+ en pisos `1-3` y `2-3`. *(Aporta `+75 ◈` al final de la run).* |

### Estructuras Destructibles de Salas Especiales (`damageStructure` en `src/entities/combat.js`)

| Estructura | Sala (Probabilidad) | Vida (`HP`) | Botín garantizado al destruirla |
|---|---|---:|---|
| **Cristal / Estructura de Maná** | Cámara de Maná (`MANA_ROOM`, `42%`) | `110 HP` | **`80 – 180 ✦`** puntos de maná repartidos en 8 orbes violeta. |
| **Estatua de Oro** | Cámara de Oro (`GOLD_ROOM`, `42%`) | `120 HP` | **`20 – 50 🪙`** piezas de oro repartidas en 7 monedas. |

### Cajas Destructibles (`damageCrate` en `src/entities/combat.js`)
Tienen `28 HP` y funcionan como cobertura temporal. **No siempre sueltan botín**:

| Probabilidad | Contenido |
|---:|---|
| **38%** | **Vacía** (solo astillas de madera, sin loot). |
| **26%** | **Orbe de Maná** con **`2 – 8 ✦`** puntos al azar. |
| **24%** | **Monedas de Incursión** con **`2 – 6 🪙`** al azar. |
| **8%** | **Orbe de Vida** (`+1 ♥`). |
| **4%** | **¡Cofre Oculto!** (genera un cofre normal con botín aleatorio). |

### Cofre Normal (`_openChest` en `src/core/game.js`)
Aparece en salas del tesoro (desbloqueado), en el 55% de salas de combate (se desbloquea al despejarla) y en el 4% de cajas rotas:

| Resultado | Probabilidad | Contenido |
|---|---:|---|
| **Arma Divina** | **30%** | Arma aleatoria escalada al bioma actual (cae primero al suelo con ficha resumida inferior para tomarla o cambiarla con `E`). |
| **Poción de Vida** | **26%** | Frasco rojo en el suelo (`E` para beber: `+2 ♥`). |
| **Poción de Maná** | **24%** | Frasco violeta en el suelo (`E` para beber: `+85 ✦`). |
| **Tesoro Arcano** | **20%** | 4 orbes de maná (`5–9 ✦` c/u) y 3 paquetes de monedas (`5–8 🪙` c/u). |

### Cofre de Jefe (`isBossChest === true`)
- Aparece siempre al derrotar a un Jefe Titán.
- **100% garantiza un Arma Divina** de nivel superior (`biomeIndex + 1`), que cae al suelo frente al cofre mostrando su ficha resumida inferior para decidir con `E`.

### Fuente Sagrada (Salas del Tesoro de pisos `X-3`)
- Un solo uso por piso (`E` para activar): restaura **`+2 ♥` de Vida** (sin superar la Vida Máxima actual), rellena el **Escudo al máximo** y otorga **`+80 ✦` de Maná**.

