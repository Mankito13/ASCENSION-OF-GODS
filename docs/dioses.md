# Dioses Jugables (11), Progresión, Mascotas y Aspectos 3D (`v2.0.0`)

> **Fuentes en código**: `src/data/gods.js`, `src/data/pets.js`, `src/data/skins.js`, `src/entities/models.js`, `src/entities/skinModels.js`, `src/entities/player.js`, `src/core/storage.js`, `src/core/constants.js`

---

## 1. Sistema de progresión y desbloqueo de los 11 Dioses

Cada uno de los **11 dioses jugables** guarda su progreso individual en `SaveManager` (`localStorage` + Capacitor Preferences + Supabase) bajo `{ level: 1..5, weaponUpgraded: boolean, ascended: boolean }`, junto con su aspecto equipado (`equippedSkins[godId]`) y la fase visual seleccionada (`equippedSkinPhases[godId]: 'base' | 'ascended'`).

### Requisitos de desbloqueo (`GOD_UNLOCK_CONFIG`)

| Dios | Rol | Coste (`◈`) | Requisito previo (Hazaña) | Compra directa (Tienda) |
|---|---|---:|---|---|
| **☀️ Aurelius** | *Heraldo del Alba* | **Gratis (`0 ◈`)** | Desbloqueado desde el inicio | — |
| **🪨 Kronar** | *Vanguardia de Piedra* | `1,000 ◈` | Desbloqueo directo con Esencia | \$1.99 USD *(o Paquete Iniciado)* |
| **🌙 Seleneira** | *Tiradora Astral* | `1,200 ◈` | Desbloqueo directo con Esencia | \$1.99 USD |
| **🌿 Sylvana** | *Guardiana del Bosque* | `1,500 ◈` | Desbloqueo directo con Esencia | \$1.99 USD |
| **🌪 Zephyrion** | *Cuchilla Veloz* | `1,800 ◈` | Derrotar 3 Jefes de bioma en total | \$2.49 USD |
| **🔥 Vulkanox** | *Artillero de Brasas* | `2,200 ◈` | Eliminar 150 enemigos en total | \$2.49 USD |
| **⚡ Aetherion** | *Señor del Trueno* | `2,600 ◈` | Completar 1 Incursión en modo Normal (`3-3`) | \$2.49 USD |
| **⚙️ Hefaestion** | *Arquitecto de la Forja* | `3,000 ◈` | Descubrir 8 armas distintas en el Códice | \$2.99 USD |
| **🌑 Nyxario** | *Tejedor de Sombras* | `3,500 ◈` | Completar 1 Incursión en modo Difícil (`3-3`) | \$2.99 USD |
| **⚗️ Alchemion** | *Alquimista Rúnico* | `4,000 ◈` | Superar Tier 4A — *El Crisol Fracturado* (`4-3`) | \$2.99 USD |
| **🌸 Petalia** *(Oculta en Jardín)* | *Arquera de los Pétalos* | `4,000 ◈` | Superar Tier 4B — *Islas de la Flor Celestial* (`4-3`) | \$2.99 USD |

### Costes de Mejora en Esencia Divina (`UPGRADE_COSTS`)

| Hito | Coste | Requisito previo | Lugar y Efecto principal |
|---|---:|---|---|
| Nivel 1 → **Nivel 2** | `500 ◈` | Ninguno | **Ficha del Dios en el Salón**: aumento de Vida, Escudo, Maná, Velocidad, Crítico y Habilidad. |
| Nivel 2 → **Nivel 3** | `1,000 ◈` | Nivel 2 | **Ficha del Dios en el Salón**: aumento general de estadísticas y recarga más rápida. |
| Nivel 3 → **Nivel 4** | `1,500 ◈` | Nivel 3 | **Ficha del Dios en el Salón**: **Mejora de Habilidad Divina** (mayor daño/radio/duración, menor enfriamiento y efecto extra). |
| Nivel 4 → **Nivel 5** | `2,000 ◈` | Nivel 4 | **Ficha del Dios en el Salón**: estadísticas máximas base y habilita el aviso `"🔨 Visita al Forjador Supremo en el Salón"`. |
| **Forja de Arma Nv. 5** | `4,000 ◈` | Nivel 5 | **Estación del Forjador Supremo (`🔨`)**: cinemática 3D de golpe en el yunque + rayo celestial; evoluciona el arma inicial (nuevo modelo 3D exclusivo, estadísticas legendarias, mecánica adicional y coste equilibrado de **`2–4 ✦`**; las armas base Nv. 1–4 permanecen a `0 ✦`). |
| **Ascensión Suprema** | `4,500 ◈` | **Arma Nv. 5 forjada** (`weaponUpgraded === true`) | **Estación del Forjador Supremo (`🔨`)**: cinemática 3D de yunque + rayo dorado supremo; desbloquea la **Forma Divina** (armadura/corona/halo giratorio en tiempo real, bonificaciones de estadísticas, VFX mejorados y la fase **Ascendida** de sus Skins). |

> **Selector libre de fase Base / Ascendida (`v2.0.0`)**: al tener un Dios ascendido con una Skin equipada, el jugador puede elegir libremente en la pestaña **🎨 Aspectos** si desea jugar con su **Forma Base** o su **Forma Ascendida** en cualquier momento.

---

## 2. Constitución visual 3D de los Dioses (`createGodModel` y `skinModels.js`)

Todos los dioses comparten una silueta *chibi* low-poly facetada con contornos oscuros uniformes (`#1b2633`) construida mediante `mergeParts` (`src/core/geometry.js`):

- **Cabeza y visor**: prisma estilizado con visor frontal oscuro (`#18202c`) y ojos cálidos (`#fff4cc`), rodeados por yelmos, coronas, capuchas o crestas propias de cada dios.
- **Torso y extremidades**: cuerpo compacto blindado/túnica, pivote de arma (`weaponPivot`) donde se acopla `createWeaponMesh(weapon.id, ..., weaponSkinId)` y piernas independientes (`leftLeg`, `rightLeg`).
- **Forma Suprema (`ascended = true`)**: añade armadura dorada y **`ascendedHalo`** dorsal giratorio; en las **7 Skins Esculpidas (`src/entities/skinModels.js`)**, cada aspecto cuenta con geometría esculpida propia (capas con física de ondeo, alas de fuego/cristal, aureolas, coronas y armas rediseñadas con VFX/SFX dedicados).

---

## 3. Definición detallada de los 11 Dioses

### 1) KRONAR — *Vanguardia de Piedra* (`kronar`)
- **Identidad visual**: armadura ámbar/ocre (`#eb9c3f`), acero pizarra (`#384657`) y detalles dorados (`#f7d778`), cresta espartana. En **Forma Suprema**, armadura sísmica dorada con púas en hombreras/cresta y halo tectónico dorado.
- **Arma inicial**: *Mazo de Basalto* (`0 ✦`, `1.30/s`; cuerpo a cuerpo en arco con empuje; en **Nv. 5 (`3 ✦`, `1.15/s`)** libera onda sísmica frontal perforante que aturde 0.6s).
- **Habilidad Divina — Salto de Impacto** (`35 ✦`): salta invulnerable hacia el objetivo, aplasta en área y aturde.
  - *Nv. 4*: gran radio sísmico (`4.8m`), `+30%` daño, `2.2s` de aturdimiento y `6.2s` de recarga.
  - *Ascendido*: onda de choque dorada al despegar, estela cometa dorada en el aire y doble impacto sísmico dorado.
- **Pasiva — Piel de Basalto**: por debajo del 50% de vida tiene 35% de probabilidad de mitigar impactos entrantes y su escudo regenera 30% más rápido.
- **Ascensión Suprema — Titán Sísmico ★**: `+2` Vida, `+2` Escudo, `+35` Maná, `+0.4 m/s` Velocidad, `+6%` Crítico, `×1.24` daño de habilidad, `+0.7m` radio, `-0.6s` recarga, `+0.4s` aturdimiento.

| Nivel | Vida | Escudo | Maná | Velocidad | Bono Crít. | Daño Hab. | Radio | Aturd. | Recarga |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 6 | 6 | 120 | 6.3 m/s | +4% | 65 | 3.4 m | 1.4 s | 8.0 s |
| Nv. 2 | 7 | 6 | 130 | 6.5 m/s | +6% | 75 | 3.6 m | 1.5 s | 7.7 s |
| Nv. 3 | 7 | 7 | 145 | 6.7 m/s | +8% | 86 | 3.8 m | 1.6 s | 7.3 s |
| Nv. 4 | 8 | 7 | 155 | 6.8 m/s | +9% | 112 | 4.8 m | 2.2 s | 6.2 s |
| Nv. 5 | 9 | 8 | 170 | 7.0 m/s | +11% | 124 | 5.0 m | 2.3 s | 6.0 s |
| **Nv. 5 Suprema** | **11** | **10** | **205** | **7.4 m/s** | **+17%** | **154** | **5.7 m** | **2.7 s** | **5.4 s** |

---

### 2) SELENEIRA — *Tiradora Astral* (`seleneira`)
- **Identidad visual**: capucha y túnica lavanda-amatista (`#b185f2`), acentos cian-aguamarina (`#6ae8cf`) y diadema lunar. En **Forma Suprema**, diadema imperial con cristales aguamarina y halo lunar dorado-cristalino. *(Skin T1: **Sacerdotisa de la Luna Negra**).*
- **Arma inicial**: *Arco de Luz Astral* (`0 ✦`, `2.05/s`; flecha rápida de largo alcance; en **Nv. 5 (`2 ✦`, `1.85/s`)** perfora hasta 2 enemigos y dispara 2 esquirlas estelares laterales).
- **Habilidad Divina — Haz Astral Perforante** (**`25 ✦` en `v2.0.0`**): rayo luminoso instantáneo que atraviesa todos los enemigos hasta chocar con muro.
  - **Apuntado Híbrido (*Hold-to-Aim* en `v2.0.0`)**: un **toque rápido** (`Espacio`, `Clic Der.`, `⚡` en móvil o `LT`/`Y` en mando) dispara automáticamente hacia el enemigo más cercano; **mantener pulsado o arrastrar** proyecta en el suelo el corredor exacto del haz (con su ancho real y color de skin) para apuntar libremente en 360° y disparar al soltar.
  - *Nv. 4*: haz más ancho (`1.75m`), `+35%` daño, crítico garantizado al primer objetivo y `5.8s` de recarga.
  - *Ascendida*: **Haz Astral triple** (banda violeta, haz dorado central y núcleo cian incandescente) + onda dorada de origen y chispas en el trayecto; flechas y esquirlas con aro dorado giratorio.
- **Pasiva — Ojo Estelar**: sus proyectiles ganan hasta `+45%` de daño según distancia recorrida y revela enemigos ocultos en arbustos o sin línea de visión directa mediante un anillo detector.
- **Ascensión Suprema — Emperatriz Astral ★**: `+1` Vida, `+2` Escudo, `+45` Maná, `+0.5 m/s` Velocidad, `+8%` Crítico, `×1.25` daño de habilidad, `+0.45m` ancho de haz, `-0.6s` recarga.

| Nivel | Vida | Escudo | Maná | Velocidad | Bono Crít. | Daño Hab. | Ancho Haz | Recarga |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 4 | 4 | 150 | 7.5 m/s | +12% | 85 | 1.10 m | 7.5 s |
| Nv. 2 | 4 | 5 | 165 | 7.7 m/s | +15% | 96 | 1.15 m | 7.2 s |
| Nv. 3 | 5 | 5 | 180 | 7.9 m/s | +18% | 108 | 1.20 m | 6.8 s |
| Nv. 4 | 5 | 6 | 195 | 8.0 m/s | +20% | 145 | 1.75 m | 5.8 s |
| Nv. 5 | 6 | 6 | 215 | 8.2 m/s | +24% | 160 | 1.85 m | 5.5 s |
| **Nv. 5 Suprema** | **7** | **8** | **260** | **8.7 m/s** | **+32%** | **200** | **2.30 m** | **4.9 s** |

---

### 3) VULKANOX — *Artillero de Brasas* (`vulkanox`)
- **Identidad visual**: armadura volcánica rojo carmesí (`#e34539`), acero carbón (`#2f2833`) y detalles naranja-dorado (`#ffa630`) con cuernos y cresta de llama. En **Forma Suprema**, corona de magma y oro con aro solar flameante giratorio.
- **Arma inicial**: *Lanzabrasas en Parábola* (`0 ✦`, `1.05/s`; mortero explosivo que supera muros; en **Nv. 5 (`4 ✦`, `0.90/s`)** amplía explosión y libera 3 minibombas ardientes).
- **Habilidad Divina — Megabomba Ígnea** (`45 ✦`): enorme meteoro parabólico que destruye coberturas y arrasa en gran área.
  - *Nv. 4*: radio masivo (`5.8m`), caldera ardiente prolongada (`5.5s`) y `6.8s` de recarga.
  - *Ascendido*: bombas y megabomba coronadas con aro dorado giratorio, estela de chispas solares, doble onda explosiva y calderas de brasas con borde dorado más potentes (`6.5s`).
- **Pasiva — Suelo Ardiente**: todas sus explosiones dejan charcos de brasas incandescentes que queman continuamente a los enemigos.
- **Ascensión Suprema — Señor del Cataclismo ★**: `+2` Vida, `+2` Escudo, `+45` Maná, `+0.4 m/s` Velocidad, `+7%` Crítico, `×1.25` daño de habilidad, `+0.8m` radio, `-0.7s` recarga.

| Nivel | Vida | Escudo | Maná | Velocidad | Bono Crít. | Daño Hab. | Radio | Recarga |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 5 | 5 | 150 | 6.9 m/s | +6% | 95 | 4.2 m | 9.0 s |
| Nv. 2 | 6 | 5 | 165 | 7.0 m/s | +8% | 108 | 4.5 m | 8.6 s |
| Nv. 3 | 6 | 6 | 180 | 7.2 m/s | +10% | 122 | 4.8 m | 8.2 s |
| Nv. 4 | 6 | 7 | 195 | 7.3 m/s | +12% | 158 | 5.8 m | 6.8 s |
| Nv. 5 | 7 | 7 | 215 | 7.5 m/s | +15% | 175 | 6.1 m | 6.5 s |
| **Nv. 5 Suprema** | **9** | **9** | **260** | **7.9 m/s** | **+22%** | **219** | **6.9 m** | **5.8 s** |

---

### 4) ZEPHYRION — *Cuchilla Veloz* (`zephyrion`)
- **Identidad visual**: yelmo aerodinámico lima-esmeralda (`#a6e545`), coraza azul profundo (`#263547`) y filos menta (`#68f0c2`). En **Forma Suprema**, corona de tormenta dorada, aletas afiladas y halo ciclónico verde-menta.
- **Arma inicial**: *Dagas de Viento* (`0 ✦`, `3.10/s`; ráfagas cortantes muy rápidas; en **Nv. 5 (`2 ✦`, `2.85/s`)** lanza 3 cuchillas de viento a distancia).
- **Habilidad Divina — Embestida de Viento** (`30 ✦`): *dash* invulnerable que atraviesa enemigos cortándolos; eliminar objetivos devuelve parte de la recarga.
  - *Nv. 4*: alcance aumentado (`8.2m`), devuelve `75%` de recarga al matar y restaura `+1` Escudo.
  - *Ascendido*: tajos dobles ciclónicos dorado-menta, cuchillas doradas con aro giratorio y embestida eléctrica con ondas de choque al inicio, impacto y cierre.
- **Pasiva — Brisa Fugaz**: gana `+28%` de velocidad al cruzar arbustos o durante `2.2s` tras usar Embestida.
- **Ascensión Suprema — Avatar de la Tormenta ★**: `+1` Vida, `+2` Escudo, `+40` Maná, `+0.7 m/s` Velocidad, `+8%` Crítico, `×1.26` daño de habilidad, `+1.2m` distancia de dash, `-0.5s` recarga.

| Nivel | Vida | Escudo | Maná | Velocidad | Bono Crít. | Daño Hab. | Dist. Dash | Reemb. CD | Recarga |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 4 | 4 | 140 | 8.5 m/s | +11% | 58 | 6.4 m | 50% | 6.0 s |
| Nv. 2 | 4 | 5 | 155 | 8.7 m/s | +14% | 66 | 6.8 m | 55% | 5.7 s |
| Nv. 3 | 5 | 5 | 170 | 9.0 m/s | +17% | 75 | 7.2 m | 60% | 5.4 s |
| Nv. 4 | 5 | 6 | 185 | 9.2 m/s | +20% | 96 | 8.2 m | 75% | 4.5 s |
| Nv. 5 | 6 | 6 | 205 | 9.5 m/s | +23% | 108 | 8.6 m | 80% | 4.2 s |
| **Nv. 5 Suprema** | **7** | **8** | **245** | **10.2 m/s** | **+31%** | **136** | **9.8 m** | **80%** | **3.7 s** |

---

### 5) SYLVANA — *Guardiana del Bosque* (`sylvana`)
- **Identidad visual**: corona floral rosa sakura (`#f08ab5`), túnica bosque (`#4ea864`) y brotes lima-dorados (`#bef29c`). En **Forma Suprema**, corona de loto dorada y halo floral dorado-esmeralda.
- **Arma inicial**: *Vara de Esporas* (`0 ✦`, `1.95/s`; orbe que rebota entre enemigos; en **Nv. 5 (`2 ✦`, `1.85/s`)** rebota hasta 3 veces y regenera `+1` Escudo cada 5 impactos).
- **Habilidad Divina — Árbol Sagrado** (`45 ✦`): invoca un árbol luminoso que cura Vida/Escudo en área, frena y daña enemigos dentro de su radio.
  - *Nv. 4*: dura `8.5s`, radio `5.5m`, pulso cada `1.15s` y dispara esporas guiadas contra enemigos.
  - *Ascendida*: invoca el **Árbol Eterno de flor dorada** (tronco marfil-oro, copa esmeralda/sakura/oro, halo orbital giratorio, doble pulso dorado-sakura y esporas de loto doradas más fuertes con 2 rebotes); sus disparos básicos brillan en rosa-oro con destello al rebotar.
- **Pasiva — Savia Vital**: cada `9s` emite un pulso curativo que restaura `+1` Escudo (y `+1` Vida cada 3 pulsos si está herida).
- **Ascensión Suprema — Diosa del Árbol Eterno ★**: `+2` Vida, `+2` Escudo, `+55` Maná, `+0.4 m/s` Velocidad, `+6%` Crítico, `+2.0s` duración del árbol, `+1.0m` radio, `-0.15s` intervalo de pulso, `-1.0s` recarga.

| Nivel | Vida | Escudo | Maná | Velocidad | Bono Crít. | Duración | Radio Árbol | Pulso | Recarga |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 5 | 4 | 190 | 7.1 m/s | +6% | 6.0 s | 4.0 m | 1.60 s | 11.0 s |
| Nv. 2 | 5 | 5 | 210 | 7.2 m/s | +8% | 6.5 s | 4.3 m | 1.50 s | 10.5 s |
| Nv. 3 | 6 | 5 | 230 | 7.4 m/s | +10% | 7.0 s | 4.6 m | 1.40 s | 10.0 s |
| Nv. 4 | 6 | 6 | 250 | 7.5 m/s | +12% | 8.5 s | 5.5 m | 1.15 s | 8.2 s |
| Nv. 5 | 7 | 6 | 280 | 7.7 m/s | +14% | 9.0 s | 5.8 m | 1.10 s | 7.8 s |
| **Nv. 5 Suprema** | **9** | **8** | **335** | **8.1 m/s** | **+20%** | **11.0 s** | **6.8 m** | **0.95 s** | **6.8 s** |

---

### 6) AETHERION — *Señor del Trueno* (`aetherion`)
- **Identidad visual**: inspirado en Zeus — túnica olímpica de mármol alabastro (`#f2f6fc`), coraza azul tormenta (`#203654`), banda dorada cruzada, barba estilizada plateada, hombreras celeste eléctrico (`#38c9ff`) y corona de laurel con cuernos de rayo. En **Forma Suprema**, viste armadura dorada olímpica con **alas de trueno dorado-celestes**, corona de triple pico con diamante eléctrico levitando y **halo giratorio de rayos dorados**.
- **Arma inicial**: *Orbe del Trueno* (`type: 'lightning_strike'`, `0 ✦`, `1.30/s`): marca un punto en el mapa (círculo de apuntado al mantener clic o autoapuntado al enemigo más cercano ignorando muros) e invoca tras `0.22s` un **rayo vertical desde el cielo** que impacta en área (`2.15m`).
  - *Forja Nv. 5 (*Orbe del Trueno +★*, **`3 ✦`**, `1.10/s`)*: área ampliada (`3.15m`), caída aún más rápida (`0.20s`), modelo 3D de doble giroscopio dorado con emisores de rayo, y **dispersa arcos eléctricos hacia hasta 2 enemigos cercanos** (`6.4m`, `65%` de daño y micro-aturdimiento `0.25s`, `+1` salto adicional con *Rebote Celestial*).
- **Habilidad Divina — Rayo Encadenado** (`38 ✦`): lanza un relámpago de alto voltaje que salta y se encadena entre múltiples enemigos cercanos aturdiéndolos (`+35%` descarga concentrada desde el cielo si solo hay un objetivo/jefe solitario).
  - *Nv. 4*: encadena hasta `7` enemigos, radio de salto `9.0m`, `1.3s` de aturdimiento y `5.7s` de recarga.
  - *Ascendido*: encadena hasta `10` enemigos con **dobles arcos dorados e invoca rayos celestiales dorados sobre cada objetivo encadenado**, y el *Orbe del Trueno +★* descarga relámpagos dobles en hélice oro-celeste.
- **Pasiva — Carga Estática**: cada **4 impactos eléctricos** (del Orbe o de *Rayo Encadenado*) desata una **Sobrecarga Estática** en área (`2.9m`, `36` daño base escalado, aturdimiento `0.6s`) y otorga **`+15%` cadencia de ataque durante `3.5s`**.
- **Ascensión Suprema — Rey de la Tempestad ★**: `+2` Vida, `+2` Escudo, `+50` Maná, `+0.5 m/s` Velocidad, `+8%` Crítico, `×1.25` daño de habilidad, `+2` saltos encadenados, `+1.2m` alcance de salto, `+0.35s` aturdimiento y `-0.6s` recarga.

| Nivel | Vida | Escudo | Maná | Velocidad | Bono Crít. | Daño Hab. | Saltos | Alc. Salto | Aturd. | Recarga |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 5 | 5 | 165 | 7.2 m/s | +8% | 72 | 4 | 7.2 m | 0.70 s | 7.5 s |
| Nv. 2 | 5 | 6 | 180 | 7.4 m/s | +10% | 84 | 5 | 7.6 m | 0.80 s | 7.1 s |
| Nv. 3 | 6 | 6 | 195 | 7.6 m/s | +12% | 96 | 5 | 8.0 m | 0.90 s | 6.7 s |
| Nv. 4 | 6 | 7 | 215 | 7.8 m/s | +15% | 126 | 7 | 9.0 m | 1.30 s | 5.7 s |
| Nv. 5 | 7 | 7 | 235 | 8.0 m/s | +18% | 140 | 8 | 9.4 m | 1.40 s | 5.4 s |
| **Nv. 5 Suprema** | **9** | **9** | **285** | **8.5 m/s** | **+26%** | **175** | **10** | **10.6 m** | **1.75 s** | **4.8 s** |

---

### 7) NYXARIO — *Tejedor de Sombras* (`nyxario`)
- **Identidad visual**: invocador táctico encapuchado de túnica índigo-obsidiana (`#3b2d6b`), pizarra nocturna (`#1e2640`), doble bufanda de sombra y cresta creciente turquesa espectral (`#2ce8c2`). En **Forma Suprema**, viste manto real índigo-dorado con hombreras aladas, **Corona del Eclipse dorada** y **halo giratorio de espejos astrales**; sus clones adoptan una silueta translúcida **dorada-turquesa**.
- **Arma inicial**: *Fragmentos del Velo* (`type: 'spread'`, `0 ✦`, `1.90/s`): abanico rápido de **3 filos espectrales** (`13×3` daño, `16%` crít, `12.5m`).
  - *Forja Nv. 5 (*Grimorio del Eclipse +★*, **`3 ✦`**, `1.65/s`)*: tomo levitante abierto rodeado por **5 esquirlas perforantes** (`15×5` daño, `pierce: 1`, `24%` crít) que aplican **Marca Umbría (`4.5s`)**, haciendo que los clones inflijan **`+20%` de daño adicional** a los objetivos marcados.
- **Habilidad Divina — Reflejo Umbrío** (`42 ✦`): invoca un **clon de sombra autónomo** con vida reducida (`3 ♥`) que ataca automáticamente a los enemigos usando una copia del **arma activa** al **`50%` de daño** y **sin consumir Maná (`0 ✦`)**.
  - *Nv. 4*: invoca **2 clones simultáneos** (**Clon 1** copia el Arma 1 y **Clon 2** copia el Arma 2; si la ranura 2 está vacía, ambos copian el Arma 1), con **`4 ♥`** cada uno, **`13.0s`** de duración, **`75%` de daño (`0 ✦`)** y recarga de **`7.5s`**.
  - *IA, señuelo y persistencia entre salas*: los enemigos cercanos (`≤ 6.5m`) pueden fijar objetivo en los clones y dañarlos (también reciben daño de proyectiles, jefes y trampas); cada clon muestra barra flotante de vida y duración. Cuando no quedan enemigos vivos en la sala, los clones **se reagrupan y siguen a Nyxario**, **cruzan contigo a la siguiente sala del mismo piso** conservando vida y duración restante, y **desaparecen al avanzar de nivel, bioma o piso de Torre**.
- **Pasiva — Eco del Velo**: mientras haya al menos un clon vivo, Nyxario gana **`+12%` velocidad de movimiento** y **`+10%` cadencia de disparo**. Cuando un clon muere o expira, detona en un **pulso umbrío en área** (`2.6m`, ralentiza `1.5s`) y restaura **`+12 ✦` de Maná** a Nyxario.
- **Ascensión Suprema — Soberano del Eclipse ★**: `+1` Vida, `+2` Escudo, `+45` Maná, `+0.4 m/s` Velocidad, `+7%` Crítico, `+1 ♥` vida por clon (`5 ♥`), `+1.5s` duración (`15.0s`), `-0.7s` recarga (`6.4s`) y clones con estética dorada suprema (**daño de clones mantenido en `75%`** para conservar el equilibrio táctico).

| Nivel | Vida | Escudo | Maná | Velocidad | Bono Crít. | Clones | Vida Clon | Duración | Daño Clon | Recarga |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 4 | 4 | 175 | 7.4 m/s | +8% | 1 | 3 ♥ | 11.0 s | 50% (0 ✦) | 9.0 s |
| Nv. 2 | 4 | 4 | 190 | 7.5 m/s | +10% | 1 | 3 ♥ | 11.5 s | 50% (0 ✦) | 8.7 s |
| Nv. 3 | 5 | 4 | 205 | 7.7 m/s | +12% | 1 | 3 ♥ | 12.0 s | 50% (0 ✦) | 8.4 s |
| Nv. 4 | 5 | 5 | 225 | 7.8 m/s | +14% | 2 | 4 ♥ | 13.0 s | 75% (0 ✦) | 7.5 s |
| Nv. 5 | 6 | 5 | 245 | 8.0 m/s | +17% | 2 | 4 ♥ | 13.5 s | 75% (0 ✦) | 7.1 s |
| **Nv. 5 Suprema** | **7** | **7** | **290** | **8.4 m/s** | **+24%** | **2** | **5 ♥** | **15.0 s** | **75% (0 ✦)** | **6.4 s** |

---

### 8) ALCHEMION — *Alquimista Rúnico* (`alchemion`) · 🔒 *Dios Secreto Desbloqueable*
- **Requisito exclusivo de desbloqueo**: **ALCHEMION comienza bloqueado (`🔒`)** en **El Gran Salón del Panteón**, representado como una **estatua de piedra alquímica sellada** (`createLockedAlchemionStatueMesh`) en su puesto (puede inspeccionarse junto a su lista de requisitos en vivo, pero no puede elegirse ni mejorarse hasta liberarlo). Para desbloquearlo permanentemente (`progression.alchemionUnlocked = true`) debes:
  1. Completar la Campaña en **Normal** (`3-3`).
  2. Completar la Campaña en **Difícil** (`3-3`) — esto desbloquea el **Bioma Secreto Tier 4 (*El Crisol Fracturado*)**.
  3. Cruzar la **⚗️ Grieta del Crisol** tras `3-3` (o llegar al Piso `12` de la Torre Infinita) y derrotar a **PRISMA-ALCHEMOS, Arquitecto del Crisol (`4-3`)**.
- **Identidad visual**: estratega elemental de abrigo alquímico verde-jade (`#26b394`) con ribetes de latón dorado (`#e8b648`), bandolera con tres viales luminosos en el pecho, alambique de vidrio turquesa a la espalda, sombrero ancho de erudito, gafas brillantes de latón y un **cristal elemental flotante en el hombro izquierdo (`runeOrbGroup`)** que cambia dinámicamente de color según el elemento aleatorio cargado (🔥 Naranja, ❄️ Cian, ☠️ Verde tóxico, ⚡ Amarillo-cian). Al alcanzar **Nivel 4+ (habilidad mejorada)**, aparece un **segundo cristal elemental flotante sobre el hombro derecho (`runeOrbGroup2`)** — visible tanto en combate como en el Santuario 3D — mostrando la combinación exacta de 2 elementos aleatorios e independientes cargada. En **Forma Suprema**, viste manto dorado de *Gran Arquimago del Crisol*, **Corona de Piedra Filosofal** con prisma levitante y un **halo dorsal giratorio con los 4 cristales elementales (🔥❄️☠️⚡)**.
- **Arma inicial**: *Vial Destilador* (`type: 'projectile'`, `0 ✦`, `2.30/s` · `0.43s`, `21` dmg, `14%` crít, `13.0m`): frascos alquímicos con mini-salpicadura (`1.25m`) teñidos con el elemento cargado en el hombro izquierdo que aplican el estado elemental ligero correspondiente (`🔥 Quemadura 2.4s`, `+1 ❄️ Escarcha`, `☠️ Veneno 3.5s` o `+1 ⚡ Electrocución`) y detonan tus Runas Forjadas.
  - *Forja Nv. 5 (*Crisol Filosofal +★*, **`3 ✦`**, `2.05/s` · `0.49s`, **`18×2`** dmg, `22%` crít, `14.5m`, `pierce: 1`)*: crisol dorado con prisma filosofal y 4 gemas elementales; cambia el disparo a un **disparo doble recto en paralelo** (dos frascos paralelos sin dispersión: el izquierdo lleva el elemento del hombro izquierdo y el derecho el del hombro derecho, con salpicadura `1.55m`) y, al golpear un objetivo con **dos estados elementales distintos**, detona una **Chispa de Transmutación** (`+45%` de daño extra en explosión elemental y **`-0.4s` de recarga** en la habilidad).
- **Habilidad Divina — Runa Forjada** (`38 ✦`, Opción A con lanzamiento parabólico estilo *Thrower* y ciclo aleatorio): **arroja por los aires en arco parabólico** (superando muros y obstáculos con anillo marcador aliado en el suelo) una **Runa Inestable Alquímica aliada** del **elemento aleatorio cargado** (🔥 Fuego, ❄️ Hielo, ☠️ Veneno o ⚡ Trueno), que **se planta limpiamente al aterrizar** (sin daño de impacto al caer) y sortea al instante el siguiente elemento aleatorio visible en el hombro y en el HUD (`Runa: Fuego/Hielo/Veneno/Trueno`). Una vez plantada, la runa **detona inmediatamente cuando recibe impacto** de cualquier ataque (disparos, melee, explosiones, láseres, rayos o proyectiles enemigos) o **estalla automáticamente** al expirar su temporizador (`5.5–6.2s`).
  - *Nv. 4*: desbloquea la **2ª runa aleatoria en el hombro derecho** (combinación independiente visible en ambos hombros y en el HUD como `Fuego + Hielo`, etc.) y **arroja ambas Runas simultáneamente** en arcos parabólicos gemelos (`±1.55m`); **detonar una runa con tus propios ataques amplifica `+35%` su daño y radio** (*¡CATALIZADA +35%!*), y la recarga desciende a **`6.5s`** (`6.2s` en Nv. 5).
  - *Ascendido*: arroja **2 Runas Supremas Sobrecargadas** con doble aro dorado (**8 pinchos de hielo** en `45°`, charco ígneo `3.6m / 7.0s`, nube tóxica `4.2m / 6.5s` o tormenta eléctrica `5.4m / 5.0s` más veloz), desencadena **Reacción en Cadena** detonando cualquier Runa Forjada o Runa Inestable salvaje en un radio de **`4.8m`**, y restaura **`+1` Escudo** al abatir un enemigo con la detonación de una runa (`1.5s` CD interno).
- **Pasiva — Catalizador Rúnico**:
  - **Inmunidad selectiva**: Alchemion (y sus aliados/clones) es **100% inmune a sus propias Runas Forjadas** (explosiones, pinchos, charcos de fuego, nubes venenosas y rayos de sus propias runas nunca lo dañan ni le aplican estados). Las **Runas Inestables salvajes de la mazmorra y los Saltadores Portarrunas SÍ lo afectan con normalidad**.
  - **Sobrecarga Alquímica**: los enemigos que sufran **`2 o más` estados elementales activos** simultáneamente reciben **`+25%` de daño adicional** de Alchemion.
  - **Resonancia Rúnica**: cada vez que detona **cualquier** Runa Inestable en la sala (propia, trampa salvaje de mazmorra o Saltador Portarrunas), Alchemion recupera **`+15 ✦` de Maná** y gana **`+18%` de velocidad de movimiento durante `2.5s`**.
- **Ascensión Suprema — Gran Arquimago del Crisol ★**: `+1` Vida, `+2` Escudo, `+50` Maná, `+0.4 m/s` Velocidad, `+7%` Crítico, `×1.20` multiplicador adicional de daño rúnico (`×1.70` total), `-0.6s` recarga (`5.6s`), Runas Supremas Sobrecargadas, Reacción en Cadena (`4.8m`) y `+1` Escudo al matar con una runa.

| Nivel | Vida | Escudo | Maná | Velocidad | Bono Crít. | Runas | Duración | Mult. Runa | Catalizador | Recarga |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 5 | 4 | 170 | 7.3 m/s | +7% | 1 | 5.5 s | ×1.00 | ×1.00 | 8.2 s |
| Nv. 2 | 5 | 5 | 185 | 7.5 m/s | +9% | 1 | 5.5 s | ×1.12 | ×1.00 | 7.9 s |
| Nv. 3 | 6 | 5 | 200 | 7.7 m/s | +11% | 1 | 5.8 s | ×1.24 | ×1.00 | 7.5 s |
| Nv. 4 | 6 | 6 | 220 | 7.8 m/s | +13% | 2 | 6.0 s | ×1.32 | **+35%** | 6.5 s |
| Nv. 5 | 7 | 6 | 240 | 8.0 m/s | +15% | 2 | 6.2 s | ×1.42 | **+35%** | 6.2 s |
| **Nv. 5 Suprema** | **8** | **8** | **290** | **8.4 m/s** | **+22%** | **2 Supremas** | **6.2 s** | **×1.70** | **+35% + Cadena** | **5.6 s** |

---

### 9) AURELIUS — *Heraldo del Alba* (`aurelius`) · ☀️ *Dios Inicial Gratuito*
- **Identidad visual**: campeón solar olímpico en armadura de marfil y oro radiante con cresta solar y **Espada-Bláster del Alba**. Protagonista de la **Temporada I: *Eclipse del Olimpo*** con **3 Skins 3D** (*Heraldo del Crepúsculo*, *Soberano de Porcelana y Rubí* y *Emperador del Eclipse Imperial*).
- **Arma inicial**: *Espada-Bláster del Alba* (`0 ✦`, `21` dmg; en **Nv. 5 (`3 ✦`)** *Hoja Solar +★*, `25` dmg).
- **Habilidad Divina — Furia Dual** (`30 ✦`): invoca una **segunda arma en su mano izquierda** durante `4.5–6.2 s` (más en Ascendido) para disparar en paralelo desde ambas manos con gran cadencia y espectáculo visual acorde a su skin equipada.
- **Estadísticas**: Nv. 1 (`6 ♥ / 5 🛡 / 160 ✦ / 7.4 m/s / +6% Crít / 8.5s CD`) → Nv. 5 (`8 ♥ / 7 🛡 / 230 ✦ / 8.0 m/s / +15% Crít / 6.3s CD`) + Ascensión Suprema.

---

### 10) HEFAESTION — *Arquitecto de la Forja* (`hefaestion`) · ⚙️ *Desbloqueable (8 armas en Códice + `3,000 ◈`)*
- **Identidad visual**: ingeniero olímpico de bronce, latón y visor de forja; despliega autómatas mecánicos de combate.
- **Arma inicial**: *Llave de Engranajes* (`0 ✦`, `14` dmg; en **Nv. 5 (`3 ✦`)** *Forjadora Automática +★*, `17` dmg).
- **Habilidad Divina — Torreta Celestial** (`35 ✦`): despliega una **Torreta Celestial autónoma** (`5–9 ♥` de vida, tarjeteable por enemigos como señuelo táctico) que dispara ráfagas automáticas (`18–32` dmg) y, a partir de **Nv. 4–5**, lanza además **cohetes perforantes explosivos (`48` dmg)**.
- **Estadísticas**: Nv. 1 (`5 ♥ / 5 🛡 / 170 ✦ / 7.2 m/s / 9.0s CD`) → Nv. 5 (`7 ♥ / 7 🛡 / 240 ✦ / 7.9 m/s / 6.8s CD`) + Ascensión Suprema.

---

### 11) PETALIA — *Arquera de los Pétalos* (`petalia`) · 🌸 *Dios Secreto Tier 4B (Oculta en el Jardín de Mascotas)*
- **Requisito de desbloqueo**: superar el Bioma Secreto **Tier 4B — *Islas de la Flor Celestial*** (`4-3`, derrotando al *Caballero de la Flor Marchita*) + `4,000 ◈` (o acceso directo en Tienda). Su estatua/puesto descansa en el **🌿 Jardín de Mascotas**.
- **Identidad visual**: arquera floral de vestido magenta-marfil, corona de pétalos dorados y alas cristalinas de hada. *(Skin T1: **Hada Estelar del Eclipse**).*
- **Arma inicial**: *Arco de Pétalos* (`type: 'bow'`, `0 ✦`, `20` dmg base escalado por carga; en **Nv. 5 (`3 ✦`)** *Arco Flor Celestial +★*, `28` dmg base con perforación).
- **Habilidad Divina — Flecha de Floración** (`34 ✦`, con **apuntado mantenido *Hold-to-Aim***): dispara una saeta floral guiada (`54–94` dmg) que al impactar libera `2–3` **pétalos perseguidores (`30–56` dmg)** y siembra un **jardín luminoso en el suelo (`2.6–3.5 m`, `4.0–5.6 s`)** que daña y ralentiza continuamente a los enemigos.
- **Estadísticas**: Nv. 1 (`5 ♥ / 5 🛡 / 175 ✦ / 7.5 m/s / 8.2s CD`) → Nv. 5 (`7 ♥ / 7 🛡 / 245 ✦ / 8.3 m/s / 6.0s CD`) + Ascensión Suprema.

---

## 4. Las 5 Mascotas Míticas Compañeras (`src/data/pets.js`)

Ubicadas en el **🌿 Jardín de Mascotas** (Ala Oeste del Gran Salón). Cada mascota se despierta con `1,000 ◈`, sube de `Nv. 1 → 5` (`120 / 220 / 360 / 520 ◈`), posee vida táctica (`3–6 ♥`), adopta su **forma única de descanso** al caer hasta la siguiente sala y desbloquea su **Habilidad de Descanso (`600 ◈`)** en el **🌳 Árbol Sagrado** al alcanzar **Nv. 5**:

| Mascota | Rol y Ataque | Forma de Descanso | Habilidad del Árbol (Nv. 5) | Requisito especial |
|---|---|---|---|---|
| **🔥 Pirofénix** | Bomba de brasas en área (🔥 Quemadura) | 🥚 Huevo de Brasas | *Eclosión Fénix* | Ninguno (`1,000 ◈`) |
| **🦉 Aureobúho** | Recolección magnética + descarga arcana | 🪶 Nido de Plumas Rúnicas | *Lluvia de Sabiduría* | Ninguno (`1,000 ◈`) |
| **🐢 Quelonio** | Bloqueo periódico de proyectiles + ola helada | 🛡️ Caparazón Sellado | *Égida Glacial* | Ninguno (`1,000 ◈`) |
| **🐺 Cerberito** | Mordida triple sombría con empuje | 💤 Siesta Tricéfala | *Aullido del Inframundo* | Ninguno (`1,000 ◈`) |
| **🪲 Bichito** *(Nuevo)* | *Salto de Polen* (daño, ralentización, ☠️ Veneno Nv.4+ y regeneración de Escudo/Maná) | 💎 Capullo Prismático | *Floración Iridiscente* (`4.8m` onda + `+1 ♥` y `+2 🛡`) | Requiere despertar a **🌸 Petalia** (`1,000 ◈`) |

---

## 5. Catálogo de Aspectos Divinos 3D — Temporada I: *Eclipse del Olimpo* (`src/data/skins.js`)

Todos los aspectos esculpidos incluyen **Forma Base + Forma Ascendida** seleccionables libremente, **Aspecto de Arma 3D** (equipable en el Códice y visible con aura en el suelo/pedestales), **VFX de habilidades y disparos propios** y **SFX dedicados**:

| Skin ID | Dios | Nombre | Fuente / Coste | Aspecto de Arma incluido |
|---|---|---|---|---|
| `aurelius_eclipse_solar` | **Aurelius** | **Heraldo del Crepúsculo** | 👑 Pase del Olimpo · **Niv. 1** | *Espada-Bláster Crepuscular* |
| `aurelius_eclipse_astral` | **Aurelius** | **Soberano de Porcelana y Rubí** | 👑 Pase del Olimpo · **Niv. 30 (Prestigio)** | *Espada-Bláster Corona Carmesí* |
| `aurelius_eclipse_imperial` | **Aurelius** | **Emperador del Eclipse Imperial** | 🛒 Tienda Épica (`140 ✦` / `\$2.99`) | *Espada-Bláster Eclipse Imperial* |
| `seleneira_eclipse` | **Seleneira** | **Sacerdotisa de la Luna Negra** | 🛒 Tienda T1 (`200 ✦` / `\$4.99`) | *Arco de la Luna Negra* |
| `nyxario_eclipse` | **Nyxario** | **Asesino de la Corona Umbría** | 🛒 Tienda T1 (`200 ✦` / `\$4.99`) | *Dagas / Grimorio Corona Umbría* *(clones heredan skin)* |
| `vulkanox_eclipse` | **Vulkanox** | **Titán de la Corona Solar** | 🛒 Tienda T1 (`200 ✦` / `\$4.99`) | *Cañón de la Corona Solar* |
| `petalia_eclipse` | **Petalia** | **Hada Estelar del Eclipse** | 🛒 Tienda T1 (`200 ✦` / `\$4.99`) | *Arco Estelar del Eclipse* |

