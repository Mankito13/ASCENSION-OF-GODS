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
- **Caída al suelo hacia el jugador (`dropWeaponOnFloor`)**: cualquier arma obtenida de Cofres (normales o de Jefe), compras del Mercader o Altar de Riesgo **cae siempre primero al suelo en dirección al jugador** (sin importar desde qué lado abras el cofre) para nunca reemplazar tus armas sin tu consentimiento.
- **Tarjeta resumida inferior no intrusiva (`#hud-weapon-preview`)**: al acercarte a un arma en el suelo (o al pedestal de arma del Mercader del Olimpo), aparece una ficha compacta justo sobre el aviso `[E]` mostrando **nombre, rareza, etiqueta de Tipo de arma (`WEAPON_TYPE_INFO`), 4 estadísticas clave (`Daño`, `Cadencia`, `Maná`, `Crít%`) con flechas `▲`/`▼` comparadas con tu arma en mano y una línea de efecto especial**, sin pausar ni tapar la pantalla.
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
| **Nyxario** | *Fragmentos del Velo* (`13×3` dmg, `2.15/s`, `16%` crít, `12.5m`) | *Grimorio del Eclipse +★* (`15×5` dmg, `2.35/s`, `24%` crít, `pierce: 1`) | `spread` | Abanico de 5 esquirlas perforantes que aplican **Marca Umbría** (`+20%` daño de los clones durante `4.5s`). |

---

## 4. Catálogo Completo de 32 Armas Divinas (`CHEST_WEAPONS` — 8 Tipos × 4 Rarezas)

El arsenal de cofres, Mercader del Olimpo, Altar de Riesgo, Desafío de Sangre y Cámara de Élites cuenta con **32 armas** organizadas en **8 tipos de arma** (`WEAPON_TYPE_INFO`) con **1 arma por cada rareza (`Común`, `Rara`, `Épica`, `Legendaria`)** y silueta 3D propia en `createWeaponMesh`:

### 4.1 🪓 Pesada (`melee_cone`)
| Arma | Rareza | Daño | Cadencia | Maná | Crít. | Alcance | Efecto especial |
|---|---|---:|---:|---:|---:|---:|---|
| **Maza de Bronce** | Común | 42 | 1.50/s | 3 ✦ | 16% | 3.9m | Golpe pesado en arco amplio con fuerte empuje frontal. |
| **Alabarda de Tormenta** | Rara | 54 | 1.45/s | 5 ✦ | 24% | 4.5m | Gran barrido eléctrico con onda frontal perforante. |
| **Hacha del Titán** | Épica | 68 | 1.40/s | 7 ✦ | 28% | 4.8m | Corte colosal con onda sísmica que aturde `0.65s`. |
| **Quebrantador del Olimpo** | Legendaria | 88 | 1.50/s | 9 ✦ | 34% | 5.2m | Martillo divino de arco `155°` con onda sísmica y aturdimiento `0.95s`. |

### 4.2 🗡 Hoja Rápida (`melee_fan`)
| Arma | Rareza | Daño | Cadencia | Maná | Crít. | Alcance | Efecto especial |
|---|---|---:|---:|---:|---:|---:|---|
| **Hojas de Céfiro** | Común | 24 | 3.20/s | 2 ✦ | 22% | 3.5m | Tajos veloces que lanzan 1 cuchilla de viento frontal. |
| **Espadas Gemelas de Jade** | Rara | 33 | 3.00/s | 4 ✦ | 28% | 3.9m | Ráfaga cortante que proyecta 2 cuchillas de jade a distancia. |
| **Guadaña del Eclipse** | Épica | 44 | 2.80/s | 6 ✦ | 35% | 4.4m | Cortes abisales ultrarrápidos que proyectan 3 cuchillas de vacío. |
| **Katana de Cronos** | Legendaria | 56 | 3.30/s | 8 ✦ | 40% | 4.8m | Tajos temporales fulminantes con 3 cuchillas perforantes que ralentizan `1.2s`. |

### 4.3 🏹 Precisión (`projectile`)
| Arma | Rareza | Daño | Cadencia | Maná | Crít. | Alcance | Efecto especial |
|---|---|---:|---:|---:|---:|---:|---|
| **Lanza del Sol Naciente** | Común | 34 | 2.20/s | 3 ✦ | 18% | 16.5m | Jabalina solar veloz que perfora 1 objetivo. |
| **Arco del Glaciar** | Rara | 46 | 2.15/s | 4 ✦ | 24% | 18.0m | Flecha glacial perforante (`pierce: 1`) que ralentiza `1.6s`. |
| **Jabalina Carmesí** | Épica | 62 | 2.25/s | 6 ✦ | 30% | 19.0m | Lanza ardiente que perfora hasta 3 enemigos y deja llamas. |
| **Arco Solar de Apolo** | Legendaria | 78 | 2.45/s | 8 ✦ | 36% | 21.0m | Saeta solar perforante (`pierce: 3`) + 2 esquirlas estelares laterales. |

### 4.4 ✦ Abanico (`spread`)
| Arma | Rareza | Daño | Cadencia | Maná | Crít. | Alcance | Efecto especial |
|---|---|---:|---:|---:|---:|---:|---|
| **Abanico de Escarcha** | Común | 14×4 | 1.90/s | 4 ✦ | 16% | 11.5m | 4 fragmentos glaciales que ralentizan `1.3s`. |
| **Ballesta Constelación** | Rara | 19×3 | 2.90/s | 4 ✦ | 26% | 16.0m | Ráfaga veloz de 3 saetas estelares de alta precisión. |
| **Cetro del Fénix Solar** | Épica | 25×5 | 2.30/s | 6 ✦ | 22% | 14.0m | Abanico de 5 llamas fénix que incendian a los enemigos. |
| **Báculo de la Hidra Astral** | Legendaria | 28×6 | 2.45/s | 9 ✦ | 30% | 15.5m | Lluvia de 6 cometas astrales perforantes (`pierce: 1`) que ralentizan `1.0s`. |

### 4.5 ◎ Rebote (`spore_bounce`)
| Arma | Rareza | Daño | Cadencia | Maná | Crít. | Alcance | Efecto especial |
|---|---|---:|---:|---:|---:|---:|---|
| **Orbe de Ámbar** | Común | 26 | 2.25/s | 3 ✦ | 16% | 13.5m | Esfera cristalina que rebota hasta 2 veces. |
| **Chakram de Jade** | Rara | 34 | 2.20/s | 4 ✦ | 25% | 15.0m | Disco afilado que rebota entre hasta 3 enemigos cercanos. |
| **Disco de Esporas Abisales** | Épica | 48 | 2.30/s | 6 ✦ | 28% | 16.5m | Disco tóxico de 4 rebotes que ralentiza `1.4s` a cada objetivo. |
| **Anillo del Panteón** | Legendaria | 62 | 2.50/s | 8 ✦ | 34% | 18.0m | Aro celestial de 5 rebotes acompañado por 2 discos satélites. |

### 4.6 💣 Mortero (`parabolic_bomb`)
| Arma | Rareza | Daño | Cadencia | Maná | Crít. | Alcance | Efecto especial |
|---|---|---:|---:|---:|---:|---:|---|
| **Mortero de Pedernal** | Común | 44 | 1.25/s | 4 ✦ | 14% | 12.5m | Proyectil parabólico (`radio 2.6m`) que supera muros y explota. |
| **Cañón de Escoria** | Rara | 58 | 1.15/s | 6 ✦ | 18% | 13.5m | Bomba volcánica (`radio 3.1m`) que deja brasas ardientes. |
| **Catapulta del Abismo** | Épica | 72 | 1.25/s | 8 ✦ | 24% | 14.5m | Bomba abisal (`radio 3.5m`) que libera 2 explosiones secundarias. |
| **Orbe de la Supernova** | Legendaria | 86 | 1.35/s | 10 ✦ | 30% | 15.0m | Estrella colapsada (`radio 3.9m`) que estalla en 4 supernovas + brasas. |

### 4.7 🔦 Haz Láser (`beam`)
| Arma | Rareza | Daño | Cadencia | Maná | Crít. | Alcance | Efecto especial |
|---|---|---:|---:|---:|---:|---:|---|
| **Prisma de Cuarzo** | Común | 42 | 1.45/s | 5 ✦ | 18% | 15.5m | Haz de luz concentrada (`ancho 0.65m`) que atraviesa enemigos en línea. |
| **Lanza de Cobalto** | Rara | 58 | 1.35/s | 7 ✦ | 25% | 17.5m | Rayo arcano instantáneo (`ancho 0.80m`) que ralentiza `1.2s`. |
| **Arco Sísmico del Titán** | Épica | 78 | 1.20/s | 9 ✦ | 32% | 19.0m | Rayo instantáneo perforante (`ancho 0.90m`) a través de toda la sala. |
| **Cañón Solar de Helios** | Legendaria | 102 | 1.30/s | 12 ✦ | 38% | 21.5m | Superhaz solar colosal (`ancho 1.25m`) que perfora la sala y aturde `0.45s`. |

### 4.8 ⚡ Rayo Celestial (`lightning_strike`)
| Arma | Rareza | Daño | Cadencia | Maná | Crít. | Alcance | Efecto especial |
|---|---|---:|---:|---:|---:|---:|---|
| **Incensario de Chispas** | Común | 36 | 1.60/s | 4 ✦ | 16% | 14.0m | Rayo vertical desde el cielo (`radio 2.15m`) en el punto elegido ignorando muros. |
| **Cáliz de la Tormenta** | Rara | 48 | 1.65/s | 6 ✦ | 22% | 15.5m | Rayo celestial (`radio 2.55m`) que dispersa 1 arco al enemigo más cercano (`5.5m`). |
| **Cetro de la Tempestad** | Épica | 64 | 1.70/s | 8 ✦ | 28% | 16.5m | Impacto eléctrico amplio (`radio 2.95m`) que encadena hasta 2 enemigos (`6.4m`). |
| **Égida del Trueno Supremo** | Legendaria | 82 | 1.80/s | 10 ✦ | 34% | 18.0m | Relámpago masivo (`radio 3.45m`) que cae en cualquier punto y encadena 3 objetivos (`7.4m`). |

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

