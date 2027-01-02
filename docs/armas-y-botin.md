# Armas (90), Arcos Cargados, Aspectos de Arma, Economía y Botín (`v2.0.0`)

> **Fuentes en código**: `src/data/weapons.js`, `src/data/skins.js`, `src/entities/models.js`, `src/entities/skinModels.js`, `src/entities/combat.js`, `src/world/dungeon.js`, `src/world/lobby.js`, `src/core/game.js`, `src/ui/hud.js`

---

## 1. Sistema de Triple Moneda (Incursión vs. Panteón vs. Temporada)

El juego separa estrictamente la economía táctica dentro de cada partida de la progresión permanente y de los cosméticos de temporada:

| Moneda | Icono y Visibilidad | Cómo se obtiene | Uso y Persistencia |
|---|---|---|---|
| **Monedas de Incursión (`runGold`)** | `🪙` Oro cálido (`#ffd15c`) — **única moneda mostrada en el HUD durante la partida** | Drops de enemigos, jefes, cajas, cofres, **Estatua de Oro (`20–50 🪙`)** y Desafío de Sangre. | Compras dentro de la partida en el **Mercader del Olimpo (`SHOP`)**. **Temporal**: se reinicia siempre a `0` al terminar la incursión. |
| **Esencia Divina (`save.data.essence`)** | `◈` Menta-turquesa (`#63e6be`) — **visible en el Salón y en el resumen final** | **Calculada automáticamente al finalizar la incursión** según desempeño real (`calculateEssenceBreakdown`), además de Pase del Olimpo, Cofre Diario y Tienda. | Mejoras permanentes en el **Salón del Panteón** (desbloquear y subir los 11 dioses, Forja Nv. 5, Ascensión Suprema, 5 Mascotas, Estatua de la Plegaria y armas del Mercader del Lobby). **Permanente**. |
| **Fragmentos de Ambrosía (`ambrosiaFragments`)** | `✦` Violeta-oro (`#e8c4ff`) — **visible en Tienda, Pase y Pasaporte** | **Gratis en juego**: `30 ✦` en el Carril Gratis del Pase del Olimpo + **drop raro (`0.5%` en Tier 4 Difícil hasta `1.0%` en Tormento V)** dentro de la **Cámara Secreta de Ambrosía**. También en el Carril Pago (`+220 ✦`) y packs de Tienda. | Desbloquear el **Pase del Olimpo (`200 ✦`)** y **Aspectos Divinos de Tienda (`140–200 ✦`)**. **Permanente** y sincronizado en la nube. |

### Fórmula de Esencia Divina al finalizar la incursión (`calculateEssenceBreakdown` en `src/core/game.js`)

Al morir o lograr la victoria, el juego presenta el **desglose transparente** en `#modal-endgame`:

| Concepto de desempeño | Valor base en Esencia (`◈`) |
|---|---:|
| **Enemigos derrotados** (`enemiesSlain`) | **`× 2 ◈`** por enemigo |
| **Salas de Combate / Portal despejadas** (`combatRoomsCleared`) | **`× 12 ◈`** por sala |
| **Salas de Desafío de Sangre superadas** (`challengeRoomsCleared`) | **`× 28 ◈`** por desafío |
| **Cámaras de Élites superadas** (`eliteRoomsCleared`) | **`× 24 ◈`** por cámara |
| **Jefes Titanes y Minijefes vencidos** (`bossesDefeated`) | **`× 75 ◈`** por jefe/minijefe |
| **Bono de Victoria (Campaña)** / **Torre Infinita** | **`+120 ◈`** (Victoria) / **`Piso × 15 ◈`** (Torre) |
| **⚗️🌸 Bono Bioma Tier 4 (*Crisol Fracturado* o *Flor Celestial*)** | **`+250 ◈`** adicionales al vencer `4-3` |

El subtotal base se multiplica por el producto acumulado de modificadores activos:
`Total ◈ = round(Subtotal × Dificultad (×1.0 / ×1.5) × Tormento (×1.0–3.5) × Torre (1 + (piso - 1) × 0.12) × Sifón de Almas (×1.25))`

### 🗿 Estatua de la Plegaria en el Salón (`PRAYER_STATUE_CONFIG` + `rollPrayerWeapon`)

Ubicada en el ala sur-oeste del **Gran Salón del Panteón**, la Estatua de la Plegaria se desbloquea y mejora con **Esencia Divina (`◈`)** (1 desbloqueo + 5 niveles de mejora, con evolución visual 3D desde piedra agrietada hasta un halo solar dorado en Nv. 5).

- **Regla de uso**: concede **1 plegaria gratuita antes de cada incursión** (más opción de **Plegaria Extra** `2×/día` vía anuncio recompensado o instantánea con Pase Sin Anuncios).
- **Efecto**: al rezar cae un **rayo celestial** sobre el pedestal y aparece en el suelo **1 arma aleatoria de entre las 68 armas de botín** (o armas de dioses ya desbloqueados) con su ficha comparativa inferior (`▲`/`▼`). Si el arma tiene un **Aspecto de Arma equipado**, aparece directamente en el suelo con su **modelo 3D de skin, aura temática y cresta del dios**.

| Nivel de Estatua | Coste (`◈`) | Común | Rara | Épica | Legendaria |
|---|---:|---:|---:|---:|---:|
| **Base (Desbloqueo Nv. 0)** | `100 ◈` | `100%` | `0%` | `0%` | `0%` |
| **Nivel 1** | `140 ◈` | `80%` | `20%` | `0%` | `0%` |
| **Nivel 2** | `200 ◈` | `62%` | `33%` | `5%` | `0%` |
| **Nivel 3** | `280 ◈` | `48%` | `40%` | `12%` | `0%` |
| **Nivel 4** | `380 ◈` | `36%` | `44%` | `20%` | `0%` |
| **Nivel 5 (Máximo ★)** | `500 ◈` | `28%` | `44%` | `26%` | **`2%`** |

---

## 2. Sistema de 2 Ranuras, Aspectos de Arma en Suelo y Pedestales, y Arcos Cargados (`v2.0.0`)

- Cada dios inicia la incursión con su **Arma Inicial en la Ranura 1** (gratuita en Nv. 1–4; **`2–4 ✦`** si tiene activa la **Forja Nv. 5**) y la **Ranura 2 vacía**.
- **Enfriamiento independiente por ranura y retroceso táctico**: cambiar de arma con `Q`/`Tab`/`1-2` no reinicia el enfriamiento; el HUD muestra el barrido vertical y cuenta atrás en segundos (`⏳ X.Xs`).
- **Golpe cuerpo a cuerpo de emergencia a `0` Maná**: disparar sin maná ejecuta automáticamente un golpe corto gratuito (`0 ✦`, `16` daño base, alcance `2.45m`, empuje `4.2`).
- **🎨 Aspectos de Arma 3D visibles en el suelo y pedestales (`v2.0.0`)**:
  - Cuando equipas una **Skin de Arma** (desde el prompt al equipar un aspecto de Dios o desde el **📖 Códice de Armas**), esa arma se renderiza **siempre con su modelo 3D de skin** tanto en tu mano como al caer en el suelo de la mazmorra, en la Estatua de la Plegaria y en los pedestales del Mercader (Lobby y Mazmorra).
  - Las armas con skin en el suelo o pedestal despliegan un **Aura de Aspecto y Cresta del Dios** (`createWeaponPickupSkinAura` en `src/entities/skinModels.js`): mandala rúnica con la paleta de la skin, pilar luminoso vertical, 3 esquirlas cristalinas orbitales y etiqueta flotante **`✦ NOMBRE DEL DIOS`**, además de mostrar el nombre del aspecto y el dios en la tarjeta HUD (`#hud-weapon-preview`).
- **🏹 Arcos Cargados (`type: 'bow'`) con Apuntado Manual Preciso (`v2.0.0`)**:
  - Mantener pulsado el ataque tensa el arco (hasta carga completa con mayor daño, velocidad y perforación).
  - En `v2.0.0`, al mantener y apuntar manualmente en **PC, Móvil o Mando**, **soltar la flecha respeta estrictamente el ángulo apuntado** (`bowManualAimed` / `bowLastManualAngle`), sin volver a engancharse al enemigo cercano cuando disparas en otra dirección.

---

## 3. Armas Iniciales de los 11 Dioses (Base `0 ✦` y Forjadas Nv. 5 `2–4 ✦`)

Las **Armas Base (Nv. 1–4)** cuestan **`0 ✦`**. Al forjarlas en Nivel 5 (`4,000 ◈` en el Forjador Supremo), pasan a rareza `legendary`, ganan su **modelo 3D evolucionado (`starter_*_lv5`)** y consumen **`2–4 ✦`** de maná por disparo. En el Códice suman **`22` armas de dioses** (`11` base + `11` forjadas).

| Dios | Arma Base (`0 ✦`) | Arma Forjada Nv. 5 (`+★`, con Maná) | Tipo | Mejora de Forja Nv. 5 |
|---|---|---|---|---|
| **Aurelius** | *Espada-Bláster del Alba* (`21` dmg, `0 ✦`) | *Hoja Solar +★* (`25` dmg, **`3 ✦`**) | `projectile` | Ráfaga solar equilibrada de alto brillo que potencia *Furia Dual* en ambas manos. *(Compatible con sus 3 Skins de Arma T1).* |
| **Kronar** | *Mazo de Basalto* (`32` dmg, `1.30/s`, `0 ✦`) | *Mazo de Basalto +★* (`44` dmg, `1.15/s`, **`3 ✦`**) | `melee_cone` | Libera onda sísmica frontal perforante (`pierce: 4`) y aturde `0.6s`. |
| **Seleneira** | *Arco de Luz Astral* (`24` dmg, `2.05/s`, `0 ✦`) | *Arco de Luz Astral +★* (`32` dmg, `1.85/s`, **`2 ✦`**) | `projectile` | Flecha perforante (`pierce: 2`) + 2 esquirlas estelares laterales. *(Skin: Arco de la Luna Negra).* |
| **Vulkanox** | *Lanzabrasas en Parábola* (`34` dmg, `1.05/s`, `0 ✦`) | *Lanzabrasas en Parábola +★* (`46` dmg, `0.90/s`, **`4 ✦`**) | `parabolic_bomb` | Explosión ampliada (`radio 3.3m`) + fragmentación en 3 minibombas ardientes. *(Skin: Cañón Corona Solar).* |
| **Zephyrion** | *Dagas de Viento* (`18` dmg, `3.10/s`, `0 ✦`) | *Dagas de Viento +★* (`25` dmg, `2.85/s`, **`2 ✦`**) | `melee_fan` | Alto crítico (`34%`) + abanico de 3 cuchillas ciclónicas a distancia. |
| **Sylvana** | *Vara de Esporas* (`21` dmg, `1.95/s`, `0 ✦`) | *Vara de Esporas +★* (`29` dmg, `1.85/s`, **`2 ✦`**) | `spore_bounce` | Rebota hasta 3 veces y regenera `+1` Escudo cada 5 impactos. |
| **Aetherion** | *Orbe del Trueno* (`30` dmg, `1.30/s`, `0 ✦`, `+1 ⚡`) | *Orbe del Trueno +★* (`42` dmg, `1.10/s`, **`3 ✦`**, `+1 ⚡`) | `lightning_strike` | Rayo vertical (`radio 3.15m`) con **+1 carga ⚡** y arcos a 2 enemigos cercanos (`6.4m`). |
| **Nyxario** | *Fragmentos del Velo* (`13×3` dmg, `1.90/s`, `0 ✦`) | *Grimorio del Eclipse +★* (`15×5` dmg, `1.65/s`, **`3 ✦`**) | `spread` | Abanico de 5 esquirlas perforantes con **Marca Umbría** (`+20%` daño de clones; VFX Eclipse con skin). |
| **Alchemion** | *Vial Destilador* (`21` dmg, `2.30/s`, `0 ✦`) | *Crisol Filosofal +★* (`18×2` dmg, `2.05/s`, **`3 ✦`**, `pierce: 1`) | `projectile` | Disparo doble paralelo de ambos hombros + **Chispa de Transmutación** (`+45%` daño y `-0.4s` CD). |
| **Hefaestion** | *Llave de Engranajes* (`14` dmg, `0 ✦`) | *Forjadora Automática +★* (`17` dmg, **`3 ✦`**) | `projectile` | Ráfaga mecánica de alta cadencia que repara y potencia sus **Torretas Celestiales**. |
| **Petalia** | *Arco de Pétalos* (`20` dmg, carga manual, `0 ✦`) | *Arco Flor Celestial +★* (`28` dmg, **`3 ✦`**) | `bow` | Arco cargado de alta precisión con flechas florales perforantes. *(Skin: Arco Estelar del Eclipse).* |

---

## 4. Catálogo Completo de 68 Armas de Botín (`CHEST_WEAPONS` — 17 Tipos × 4 Rarezas = 90 Armas en Códice)

El arsenal de cofres, Mercader del Olimpo, Estatua de la Plegaria, Altar de Riesgo, Desafío de Sangre y Cámara de Élites cuenta con **68 armas de botín** repartidas en **17 tipos de arma** (`WEAPON_TYPE_INFO`): **9 tipos míticos (36 armas, incluyendo los 4 Arcos Cargados `bow`)** + **8 tipos de Armas de Fuego modernas/tácticas (32 armas)**, sumando **`90` armas totales en el Códice**:

### 4.0 🏹 Arco Cargado (`bow` — Carga progresiva y apuntado manual preciso)
| Arma | Rareza | Daño base (Carga máx.) | Maná | Efecto especial |
|---|---|---:|---:|---|
| **Arco de Ciprés** | Común | `22` *(escala al tensar)* | `1 ✦` | Arco ligero de carga veloz con flecha veloz de largo alcance. |
| **Arco Recurvo de Espinas** | Rara | `28` *(escala al tensar)* | `2 ✦` | Flecha perforante de espinas que aplica ralentización/sangrado floral. |
| **Arco Tormenta de Pétalos** | Épica | `30` *(escala al tensar)* | `3 ✦` | Dispara saeta cargada acompañada de ráfaga de pétalos cortantes. |
| **Arco de la Flor Suprema** | Legendaria | `40` *(escala al tensar)* | `4 ✦` | Saeta celestial perforante de carga suprema que estalla en pétalos luminosos. |

### 4.1 🪓 Pesada (`melee_cone`)
| Arma | Rareza | Daño | Cadencia (Intervalo) | Maná | Crít. | Alcance | Efecto especial |
|---|---|---:|---:|---:|---:|---:|---|
| **Maza de Bronce** | Común | 42 | 1.15/s (`0.87s`) | 3 ✦ | 16% | 3.9m | Golpe pesado en arco amplio con fuerte empuje frontal. |
| **Alabarda de Tormenta** | Rara | 54 | 1.05/s (`0.95s`) | 5 ✦ | 24% | 4.5m | Gran barrido eléctrico con onda frontal perforante que aplica **`+1 ⚡` Carga**. |
| **Hacha del Titán** | Épica | 68 | 0.90/s (`1.11s`) | 7 ✦ | 28% | 4.8m | Corte colosal con onda sísmica que aturde `0.65s`. |
| **Quebrantador del Olimpo** | Legendaria | 88 | 0.80/s (`1.25s`) | 10 ✦ | 34% | 5.2m | Martillo divino de arco `155°` con onda sísmica y aturdimiento `0.95s`. |

### 4.2 🗡 Hoja Rápida (`melee_fan`)
| Arma | Rareza | Daño | Cadencia (Intervalo) | Maná | Crít. | Alcance | Efecto especial |
|---|---|---:|---:|---:|---:|---:|---|
| **Hojas de Céfiro** | Común | 24 | 2.65/s (`0.38s`) | 2 ✦ | 22% | 3.5m | Tajos veloces que lanzan 1 cuchilla de viento frontal. |
| **Espadas Gemelas de Jade** | Rara | 33 | 2.40/s (`0.42s`) | 4 ✦ | 28% | 3.9m | Ráfaga cortante que proyecta 2 cuchillas de jade a distancia. |
| **Guadaña del Eclipse** | Épica | 44 | 2.05/s (`0.49s`) | 6 ✦ | 35% | 4.4m | Cortes abisales veloces que proyectan 3 cuchillas de vacío. |
| **Katana de Cronos** | Legendaria | 56 | 2.15/s (`0.47s`) | 8 ✦ | 40% | 4.8m | Tajos temporales fulminantes con 3 cuchillas perforantes que ralentizan `1.2s`. |

### 4.3 🏹 Precisión (`projectile`)
| Arma | Rareza | Daño | Cadencia (Intervalo) | Maná | Crít. | Alcance | Efecto especial |
|---|---|---:|---:|---:|---:|---:|---|
| **Lanza del Sol Naciente** | Común | 34 | 1.85/s (`0.54s`) | 3 ✦ | 18% | 16.5m | Jabalina solar veloz que perfora 1 objetivo. |
| **Arco del Glaciar** | Rara | 46 | 1.65/s (`0.61s`) | 4 ✦ | 24% | 18.0m | Flecha glacial perforante (`pierce: 1`) que aplica **`+1 ❄️` Escarcha** (3 = Congela). |
| **Jabalina Carmesí** | Épica | 62 | 1.45/s (`0.69s`) | 6 ✦ | 30% | 19.0m | Lanza ardiente que perfora hasta 3 enemigos y aplica **🔥 Quemadura**. |
| **Arco Solar de Apolo** | Legendaria | 78 | 1.35/s (`0.74s`) | 8 ✦ | 36% | 21.0m | Saeta solar perforante (`pierce: 3`) + 2 esquirlas estelares laterales. |

### 4.4 ✦ Abanico (`spread`)
| Arma | Rareza | Daño | Cadencia (Intervalo) | Maná | Crít. | Alcance | Efecto especial |
|---|---|---:|---:|---:|---:|---:|---|
| **Abanico de Escarcha** | Común | 14×4 | 1.45/s (`0.69s`) | 4 ✦ | 16% | 11.5m | 4 fragmentos glaciales que aplican **`+1 ❄️` Escarcha** por impacto (3 = Congela). |
| **Ballesta Constelación** | Rara | 19×3 | 2.05/s (`0.49s`) | 4 ✦ | 26% | 16.0m | Ráfaga veloz de 3 saetas estelares de alta precisión. |
| **Cetro del Fénix Solar** | Épica | 25×5 | 1.35/s (`0.74s`) | 6 ✦ | 22% | 14.0m | Abanico de 5 llamas fénix que aplican **🔥 Quemadura**. |
| **Báculo de la Hidra Astral** | Legendaria | 28×6 | 1.15/s (`0.87s`) | 9 ✦ | 30% | 15.5m | Lluvia de 6 cometas astrales perforantes (`pierce: 1`) que aplican **`+1 ❄️` Escarcha**. |

### 4.5 ◎ Rebote (`spore_bounce`)
| Arma | Rareza | Daño | Cadencia (Intervalo) | Maná | Crít. | Alcance | Efecto especial |
|---|---|---:|---:|---:|---:|---:|---|
| **Orbe de Ámbar** | Común | 26 | 1.80/s (`0.56s`) | 3 ✦ | 16% | 13.5m | Esfera cristalina que rebota hasta 2 veces. |
| **Chakram de Jade** | Rara | 34 | 1.65/s (`0.61s`) | 4 ✦ | 25% | 15.0m | Disco afilado que rebota entre hasta 3 enemigos cercanos. |
| **Disco de Esporas Abisales** | Épica | 48 | 1.45/s (`0.69s`) | 6 ✦ | 28% | 16.5m | Disco tóxico de 4 rebotes que aplica **☠️ Envenenamiento (`6.0s` + Fuego Amigo)** a cada objetivo. |
| **Anillo del Panteón** | Legendaria | 62 | 1.30/s (`0.77s`) | 8 ✦ | 34% | 18.0m | Aro celestial de 5 rebotes acompañado por 2 discos satélites. |

### 4.6 💣 Mortero (`parabolic_bomb`)
| Arma | Rareza | Daño | Cadencia (Intervalo) | Maná | Crít. | Alcance | Efecto especial |
|---|---|---:|---:|---:|---:|---:|---|
| **Mortero de Pedernal** | Común | 44 | 0.95/s (`1.05s`) | 4 ✦ | 14% | 12.5m | Proyectil parabólico (`radio 2.6m`, **empuje `2.6m`**) que supera muros y explota. |
| **Cañón de Escoria** | Rara | 58 | 0.82/s (`1.22s`) | 6 ✦ | 18% | 13.5m | Bomba volcánica (`radio 3.1m`, **empuje `3.2m`**) que deja brasas ardientes (**🔥 Quemadura**). |
| **Catapulta del Abismo** | Épica | 72 | 0.72/s (`1.39s`) | 8 ✦ | 24% | 14.5m | Bomba abisal (`radio 3.5m`, **empuje `3.8m`**) + 2 explosiones secundarias (`1.7m`). |
| **Orbe de la Supernova** | Legendaria | 86 | 0.62/s (`1.61s`) | 11 ✦ | 30% | 15.0m | Estrella colapsada (`radio 3.9m`, **empuje `4.8m`**) + 4 supernovas (`2.0m`) y brasas (**🔥**). |

### 4.7 🔦 Haz Láser (`beam`)
| Arma | Rareza | Daño | Cadencia (Intervalo) | Maná | Crít. | Alcance | Efecto especial |
|---|---|---:|---:|---:|---:|---:|---|
| **Prisma de Cuarzo** | Común | 42 | 1.05/s (`0.95s`) | 5 ✦ | 18% | 15.5m | Haz de luz concentrada (`ancho 0.65m`) que atraviesa enemigos en línea. |
| **Lanza de Cobalto** | Rara | 58 | 0.90/s (`1.11s`) | 7 ✦ | 25% | 17.5m | Rayo arcano instantáneo (`ancho 0.80m`) que aplica **`+1 ❄️` Escarcha**. |
| **Arco Sísmico del Titán** | Épica | 78 | 0.75/s (`1.33s`) | 9 ✦ | 32% | 19.0m | Rayo instantáneo perforante (`ancho 0.90m`) a través de toda la sala. |
| **Cañón Solar de Helios** | Legendaria | 102 | 0.65/s (`1.54s`) | 12 ✦ | 38% | 21.5m | Superhaz solar colosal (`ancho 1.25m`) que perfora la sala y aturde `0.45s`. |

### 4.8 ⚡ Rayo Celestial (`lightning_strike`)
| Arma | Rareza | Daño | Cadencia (Intervalo) | Maná | Crít. | Alcance | Efecto especial |
|---|---|---:|---:|---:|---:|---:|---|
| **Incensario de Chispas** | Común | 36 | 1.15/s (`0.87s`) | 4 ✦ | 16% | 14.0m | Rayo vertical desde el cielo (`radio 2.15m`, empuje sutil `0.4m`) ignorando muros con **`+1 ⚡` Carga**. |
| **Cáliz de la Tormenta** | Rara | 48 | 1.00/s (`1.00s`) | 6 ✦ | 22% | 15.5m | Rayo celestial (`radio 2.55m`, empuje sutil `0.5m`, **`+1 ⚡`**) con 1 arco al enemigo cercano (`5.5m`). |
| **Cetro de la Tempestad** | Épica | 64 | 0.85/s (`1.18s`) | 8 ✦ | 28% | 16.5m | Impacto eléctrico (`radio 2.95m`, empuje sutil `0.6m`, **`+1 ⚡`**) que encadena 2 enemigos (`6.4m`). |
| **Égida del Trueno Supremo** | Legendaria | 82 | 0.72/s (`1.39s`) | 11 ✦ | 34% | 18.0m | Relámpago masivo (`radio 3.45m`, empuje sutil `0.75m`, **`+1 ⚡`**) que encadena 3 objetivos (`7.4m`). |

### 4.9 🔫 Pistola (`pistol` — Arma de Fuego)
| Arma | Rareza | Daño | Cadencia (Intervalo) | Maná | Crít. | Alcance | Efecto especial |
|---|---|---:|---:|---:|---:|---:|---|
| **Pistola Táctica 9mm** | Común | 25 | 2.40/s (`0.42s`) | 1 ✦ | 18% | 15.5m | Arma corta semiautomática rápida, precisa y de mínimo consumo de maná. |
| **Revólver Magnum .357** | Rara | 44 | 1.55/s (`0.65s`) | 2 ✦ | 28% | 16.5m | Tambor de gran calibre: bala perforante (`pierce: 1`) con alto crítico y fuerte empuje. |
| **Desert Eagle .50** | Épica | 64 | 1.25/s (`0.80s`) | 4 ✦ | 34% | 18.0m | Cañón de mano calibre .50 que perfora 2 enemigos, empuja y aturde `0.35s`. |
| **Pistolas Gemelas Águila Dorada** | Legendaria | 34×2 | 1.85/s (`0.54s`) | 5 ✦ | 38% | 18.5m | Doble disparo simultáneo perforante (`pierce: 1`) que rebota 1 vez con altísimo crítico. |

### 4.10 🔫 SMG / Ametralladora (`smg` — Arma de Fuego)
| Arma | Rareza | Daño | Cadencia (Intervalo) | Maná | Crít. | Alcance | Efecto especial |
|---|---|---:|---:|---:|---:|---:|---|
| **Subfusil Compacto UZI** | Común | 13 | 5.20/s (`0.19s`) | 1 ✦ | 12% | 13.5m | Fuego automático veloz con ligera dispersión (`±9°`) y consumo mínimo. |
| **Subfusil Táctico MP5** | Rara | 18 | 4.80/s (`0.21s`) | 1 ✦ | 18% | 15.0m | Ráfagas automáticas estabilizadas (`±6.5°`) y gran movilidad. |
| **Subfusil P90 Perforante** | Épica | 23 | 5.00/s (`0.20s`) | 2 ✦ | 24% | 16.0m | Munición rápida (`±5.5°`) que atraviesa 1 enemigo en cada ráfaga. |
| **Ametralladora Rotativa Vulcan** | Legendaria | 26 | 6.00/s (`0.17s`) | 2 ✦ | 26% | 17.5m | Cañón rotativo de fuego continuo (`±8.5°`) con proyectiles trazadores perforantes e incendiarios (**🔥 Quemadura**). |

### 4.11 🔫 Rifle (`rifle` — Arma de Fuego)
| Arma | Rareza | Daño | Cadencia (Intervalo) | Maná | Crít. | Alcance | Efecto especial |
|---|---|---:|---:|---:|---:|---:|---|
| **Carabina Táctica M4** | Común | 28 | 2.35/s (`0.43s`) | 2 ✦ | 18% | 17.5m | Rifle de asalto equilibrado con excelente alcance y control de retroceso. |
| **Rifle de Asalto AK-47** | Rara | 40 | 1.90/s (`0.53s`) | 3 ✦ | 22% | 18.0m | Alto poder de parada calibre 7.62mm que perfora 1 objetivo y empuja. |
| **Rifle de Combate SCAR-H** | Épica | 30×2 | 1.75/s (`0.57s`) | 4 ✦ | 28% | 19.5m | Disparo doble de precisión táctica que atraviesa hasta 2 enemigos. |
| **Rifle Táctico MK-V Supremo** | Legendaria | 34×3 | 1.65/s (`0.61s`) | 6 ✦ | 34% | 20.5m | Ráfaga cerrada de 3 balas perforantes (`pierce: 2`) incendiarias (**🔥 Quemadura**) con gran precisión. |

### 4.12 🎯 Rifle de Francotirador (`sniper` — Arma de Fuego)
| Arma | Rareza | Daño | Cadencia (Intervalo) | Maná | Crít. | Alcance | Efecto especial |
|---|---|---:|---:|---:|---:|---:|---|
| **Rifle de Cerrojo M24** | Común | 62 | 0.85/s (`1.18s`) | 4 ✦ | 32% | 22.0m | Disparo hipersónico de largo alcance que perfora 2 enemigos (`×2.25` crít). |
| **Francotirador AWP Glacial** | Rara | 84 | 0.78/s (`1.28s`) | 6 ✦ | 38% | 23.5m | Munición criogénica que perfora 3 enemigos y aplica **`+1 ❄️` Escarcha** (3 = Congela). |
| **Francotirador Calibre .50** | Épica | 112 | 0.70/s (`1.43s`) | 8 ✦ | 42% | 25.0m | Rifle antimaterial .50 que atraviesa 4 enemigos y aturde `0.55s`. |
| **Francotirador Élite .50 Oro** | Legendaria | 142 | 0.62/s (`1.61s`) | 11 ✦ | 50% | 27.0m | `50%` prob. crítica (`×2.6`), perfora 5 objetivos, incendia (**🔥**) y aturde `0.8s`. |

### 4.13 💥 Escopeta (`shotgun` — Arma de Fuego)
| Arma | Rareza | Daño | Cadencia (Intervalo) | Maná | Crít. | Alcance | Efecto especial |
|---|---|---:|---:|---:|---:|---:|---|
| **Escopeta de Corredera M870** | Común | 13×5 | 1.05/s (`0.95s`) | 3 ✦ | 16% | 9.5m | Cartucho de 5 perdigones letal a corta distancia con fuerte empuje frontal. |
| **Escopeta de Combate SPAS-12** | Rara | 16×6 | 1.00/s (`1.00s`) | 5 ✦ | 22% | 10.5m | Dispara 6 perdigones tácticos de alto impacto que rechazan a los enemigos. |
| **Escopeta Automática AA-12** | Épica | 19×7 | 1.10/s (`0.91s`) | 7 ✦ | 26% | 11.0m | 7 perdigones perforantes (`pierce: 1`) en abanico con cadencia contundente. |
| **Escopeta Aliento de Dragón** | Legendaria | 22×8 | 0.90/s (`1.11s`) | 9 ✦ | 30% | 12.0m | Descarga masiva de 8 perdigones incendiarios (**🔥**) perforantes con gran retroceso. |

### 4.14 🚀 Lanzacohetes / Explosivos (`rocket_launcher` — Arma de Fuego)
| Arma | Rareza | Daño | Cadencia (Intervalo) | Maná | Crít. | Alcance | Efecto especial |
|---|---|---:|---:|---:|---:|---:|---|
| **Lanzacohetes RPG-7** | Común | 54 | 0.82/s (`1.22s`) | 5 ✦ | 14% | 16.5m | Cohete recto (`radio 2.75m`, **empuje `3.6m`**) que detona al chocar con enemigos, cajas o muros. |
| **Bazuca Antitanque M20** | Rara | 72 | 0.75/s (`1.33s`) | 7 ✦ | 18% | 18.0m | Cohete antitanque (`radio 3.25m`, **empuje `4.4m`**) que lanza lejos a enemigos y deja fuego (**🔥**). |
| **Lanzacohetes Doble Salva** | Épica | 48×2 | 0.68/s (`1.47s`) | 9 ✦ | 24% | 18.5m | 2 cohetes simultáneos (`radio 2.95m`, **empuje `3.9m ×2`**) que encadenan empuje y aturden `0.45s`. |
| **Lanzamisiles Táctico Hellfire** | Legendaria | 108 | 0.58/s (`1.72s`) | 12 ✦ | 30% | 20.5m | Misil pesado (`radio 4.1m`, **empuje extremo `5.5m`**) + 3 submuniciones (`2.3m`), fuego (**🔥**) y aturde `0.65s`. |

### 4.15 🔴 Rifle Láser (`laser_gun` — Arma de Fuego)
| Arma | Rareza | Daño | Cadencia (Intervalo) | Maná | Crít. | Alcance | Efecto especial |
|---|---|---:|---:|---:|---:|---:|---|
| **Carabina Láser Táctica** | Común | 32 | 1.50/s (`0.67s`) | 3 ✦ | 18% | 16.0m | Haz láser fino instantáneo que **rebota 1 vez en muros** perforando enemigos. |
| **Rifle Láser de Pulso** | Rara | 44 | 1.35/s (`0.74s`) | 5 ✦ | 24% | 18.0m | Rayo láser cian con **2 rebotes en paredes** que aplica **`+1 ❄️` Escarcha**. |
| **Rifle Láser Prismático** | Épica | 58 | 1.20/s (`0.83s`) | 6 ✦ | 30% | 20.0m | Haz de alta energía con **3 rebotes en muros** que aplica **🔥 Quemadura**. |
| **Rifle Láser Hiperión MK-IV** | Legendaria | 74 | 1.15/s (`0.87s`) | 8 ✦ | 36% | 22.0m | Haz láser táctico de **3 rebotes en muros** que incendia (**🔥**) y aturde `0.35s`. |

### 4.16 ⚡ Cañón de Riel (`railgun` — Arma de Fuego)
| Arma | Rareza | Daño | Cadencia (Intervalo) | Maná | Crít. | Alcance | Efecto especial |
|---|---|---:|---:|---:|---:|---:|---|
| **Cañón de Riel MK-I** | Común | 66 | 0.78/s (`1.28s`) | 6 ✦ | 24% | 20.0m | Disparo electromagnético instantáneo (empuje sutil `0.45m`) que perfora la fila y aplica **`+1 ⚡` Carga**. |
| **Cañón de Riel MK-II Volt** | Rara | 88 | 0.70/s (`1.43s`) | 8 ✦ | 30% | 22.0m | Descarga de alto voltaje (empuje sutil `0.55m`), aplica **`+1 ⚡` Carga** y aturde `0.55s`. |
| **Cañón de Riel MK-III Gauss** | Épica | 114 | 0.62/s (`1.61s`) | 10 ✦ | 36% | 24.0m | Proyectil Gauss (**`+1 ⚡`**) con detonación eléctrica (`2.4m`, empuje sutil `0.65m`). |
| **Cañón de Riel MK-IV Égida** | Legendaria | 146 | 0.55/s (`1.82s`) | 13 ✦ | 42% | 26.0m | Artillería de riel definitiva (**`+1 ⚡`**, aturde `1.0s`) + explosión (`3.2m`, empuje sutil `0.8m`). |

---

## 5. Sistema de Críticos Extensible y 4 Estados Elementales Unificados

### 5.1 Críticos (`applyCritEffectHook`)

Cada arma posee metadatos `critEffect` evaluados en `CombatSystem.damageTarget()` (`src/entities/combat.js`):
- La probabilidad crítica total es `weapon.critChance + godConfig.stats.critBonus + player.getCritBonus()`.
- Al impactar un crítico, se multiplica el daño por `weapon.critMult`, se dispara micro *hit-stop* (en críticos fuertes o jefes) + *zoom punch* de cámara y, si el tipo de enemigo coincide con `critEffect.targetType` (`melee`, `archer`, `elite`, `boss`), aplica bonificaciones extra (`bonusMult`, `bonusStun`, `bonusBurn` o `slowDuration`).

### 5.2 Sistema Unificado de 4 Estados Elementales (`src/entities/statusEffects.js`)

Armas elementales, bendiciones (*Trueno en Críticos*, *Muerte Ígnea*), trampas de bioma, ataques de enemigos/jefes y las **4 Runas Inestables** comparten el mismo sistema de 4 estados con **efectos 3D animados sobre cada entidad** (Jugador, Enemigos, Jefes y Clones de Nyxario) y **fichas activas en el HUD (`#hud-status-strip`)**:

| Estado | Efecto sobre Enemigos y Jefes | Efecto sobre el Jugador y Clones | Visual 3D y HUD |
|---|---|---|---|
| **🔥 Quemadura (`burn`)** | Ticks de daño periódicos: **`9` daño / `0.60s`** a enemigos (`10` / `0.60s` a jefes). | **Moderado**: **`-1` impacto cada `1.5s`** (consume Escudo primero y luego Vida). En charcos de fuego los ticks se renuevan mientras estás dentro y continúan al salir. | Llamas facetadas orbitando al personaje + chip `🔥 Quemado` en HUD. |
| **❄️ Escarcha → 🧊 Congelación (`frost` → `freeze`)** | 1–2 cargas ralentizan. A la **3ª carga** (o detonación cercana de Runa de Hielo) queda **CONGELADO** (`2.2s` enemigos, `0.95s` jefes): inmóvil y sin atacar, **siguiendo vulnerable a todo daño**. | 1–2 cargas ralentizan. A la **3ª carga** queda **CONGELADO `1.35s`** (inmóvil y sin disparar, **sigue recibiendo daño**), con breve inmunidad tras descongelarse. | Esquirlas giratorias (1–2 cargas) y **prisma de hielo translúcido** que envuelve al objetivo + chip `❄️ Escarcha N/3` / `🧊 CONGELADO`. |
| **☠️ Envenenamiento (`poison`)** | Ticks de daño (`8` / `0.65s` enemigos, `9` / `0.65s` jefes durante `6.0s`) + **Confusión de Aliados**: ven a sus propios aliados/jefe como enemigos y pueden dispararles y dañarlos (`hitsEnemies: true`). | **Moderado (`6.0s`)**: **`-1` Escudo cada `1.8s`** (*nunca vacía directamente tu Vida*) + **Fuego Amigo**: todos tus disparos, melee, haces, explosiones y rayos dañan también a tus propios aliados (**clones de Nyxario**). | Burbujas tóxicas ascendentes + halo giratorio de confusión sobre la cabeza + chip `☠️ Veneno · Fuego Amigo`. |
| **⚡ Electrocución → Rooteo (`shock` → `root`)** | 1–3 cargas electrifican. A la **4ª carga** queda **ROOTEADO** (`1.65s` enemigos, `0.85s` jefes): inmovilizado en el sitio, pero enemigos a distancia y jefes **pueden seguir disparando**. | 1–3 cargas electrifican. A la **4ª carga** queda **ROOTEADO `1.15s`**: **bloquea movimiento, Salto de Kronar y Dash de Zephyrion**, pero **puedes seguir apuntando y disparando** desde tu sitio. | Chispas eléctricas orbitales (1–3 cargas) y **jaula de rayos anclada al suelo** al rootear + chip `⚡ Carga N/4` / `⚡ ROOTEADO`. |

### 5.3 Sistema Físico de Empuje / Knockback de Cohetes y Morteros (`applyKnockback`)

Los **Lanzacohetes (`rocket_launcher`)**, **Morteros (`parabolic_bomb`)** y las habilidades/bendición explosivas aplican un **empuje físico deslizante (`kbVx`/`kbVz`)** con **salto aéreo de lanzamiento (`≥ 1.35m`)**, inclinación corporal, rastro de polvo al deslizarse, chispas de choque contra muros/pilares (con colisión segura por sub-pasos) e **interrupción de *windups* enemigos** cuando el empuje efectivo alcanza `≥ 2.2m`. Las demás armas de área (*Rayo Celestial*, *Cañón de Riel* y *Salpicadura de Alchemion*) conservan únicamente un **empuje muy sutil (`0.3m–0.8m`)** sin lanzar enemigos por los aires:
- **Caída radial por distancia**: el empuje es máximo en el epicentro (`100%`) y decae suavemente hasta `58%` en el borde exterior de la explosión; en impactos directos de cohete al centro del enemigo, el empuje se alinea con la dirección de vuelo del cohete.
- **Resistencias por peso y estado**: Enemigos normales reciben **`100%`**, Élites reciben **`72%`**, enemigos Rooteados reciben **`35%`**, clones de Nyxario aplican **`65%`** y Jefes/Minijefes solo sufren un ligero retroceso de choque (`14%`, máx. `0.65m`) ante explosiones pesadas (`≥ 2.0m`).

| Tipo de Arma / Habilidad de Área | Rango de Empuje (`blastKnockback` en epicentro) | Comportamiento destacado |
|---|---|---|
| **🚀 Lanzacohetes (`rocket_launcher`)** | **`3.6m` (RPG-7) · `4.4m` (M20) · `3.9m ×2` (Doble Salva) · `5.5m` (Hellfire + `2.3m` submuniciones)** | **Empuje fuerte**: máximo knockback del juego + anillo de onda cinética en detonación (`≥ 3.5m`). |
| **💣 Morteros (`parabolic_bomb`)** | **`2.4–3.2m` (Vulkanox) · `2.6m` (Pedernal) · `3.2m` (Escoria) · `3.8m` (Abismo) · `4.8m` (Supernova)** | **Empuje fuerte**: dispersión radial sobre muros; las bombas de racimo añaden `1.5–2.0m` extra. |
| **👑 Habilidades & Bendición de Área** | **Kronar Salto `3.4m / 4.4m` (Asc.) · Vulkanox Meteoro `4.0m / 5.2m` (Asc.) · *Eco de Brasas* `2.2m`** | **Empuje fuerte**: onda de impacto masiva coherente con lanzacohetes y morteros. |
| **⚡ Cañón de Riel (`railgun`)** | **Sutil: lineal `0.45–0.75m` + explosión terminal `0.65m` (Gauss) / `0.80m` (Égida)** | Empuje electromagnético discreto (sin lanzamiento aéreo ni mover jefes). |
| **⚡ Rayo Celestial (`lightning_strike`)** | **Sutil: `0.35–0.50m` (Aetherion) · `0.40m` (Chispas) · `0.50m` (Tormenta) · `0.60m` (Tempestad) · `0.75m` (Égida)** | Micro-retroceso de trueno discreto (sin lanzamiento aéreo). |
| **⚗️ Salpicadura Alquímica (`alchemion`)** | **Sutil: `0.30m` (Vial Destilador) · `0.40m` (Crisol Filosofal +★)** | Toque ligero casi imperceptible al salpicar. |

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

