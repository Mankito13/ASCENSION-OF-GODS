# Sistema de Trampas (30 Trampas: Generales y por Bioma — `v2.0.0`)

> **Fuentes en código**: `src/world/traps.js`, `src/world/biomes.js`, `src/world/dungeon.js`, `src/entities/combat.js`, `src/entities/player.js`, `src/audio/soundEngine.js`

---

## 1. Principios de diseño del sistema

1. **Táctica bidireccional (Jugador + Enemigos + Clones)**: las **30 trampas** afectan y dañan tanto al jugador (y los clones de Nyxario) como a los enemigos (los jefes reciben el `50%` del daño de trampa con enfriamientos por impacto para mantener el equilibrio), integradas con los **4 Estados Elementales unificados** (*Quemadura*, *Escarcha/Congelación*, *Envenenamiento + Fuego Amigo* y *Electrocución/Rooteo*).
2. **Persistencia selectiva tras despejar la sala**:
   - Las **trampas mecánicas, explosivas, Runas Inestables o ambientales** permanecen activas incluso después de limpiar la sala (`persistsAfterClear: true`), obligando a moverse con cuidado.
   - Las **trampas energéticas, espectrales, catalizadoras o de maquinaria pesada** se apagan automáticamente al abrirse las puertas (`persistsAfterClear: false`).
3. **Trampas destructibles y Runas Inestables activadas solo por daño**: **18 tipos de trampas** reciben daño de proyectiles, golpes cuerpo a cuerpo, haces astrales y explosiones. Al recibir daño muestran una mini barra de vida flotante, se destruyen al llegar a `0 HP` (soltando 1–2 orbes de maná o detonando a distancia) y su estado destruido/detonado se guarda en `roomNode.trapsData` si sales y regresas a la sala. En particular, las **4 Runas Inestables** (*Fuego*, *Hielo*, *Veneno* y *Trueno*) **NUNCA se activan por proximidad ni al caminar encima**: solo estallan cuando reciben daño hasta `0 HP`.
4. **Invulnerabilidad respetada**: el *Salto de Impacto* de Kronar y la *Embestida de Viento* de Zephyrion cruzan trampas de forma segura.
5. **Zonas seguras garantizadas**: nunca aparecen trampas en salas `START`, `TREASURE`, `SHOP`, `ALTAR`, `MANA_ROOM` ni `GOLD_ROOM`, nunca a menos de `3.3 m` de una puerta activa, nunca en el centro (`2.55 m` para no solapar cofres ni portales) y nunca sobre muros, pozos o cajas.

---

## 2. Tabla comparativa de las 30 Trampas

| ID | Nombre | Bioma / Alcance | Daña Enemigos / Estado | Tras Limpiar Sala | ¿Destructible? | HP Base | Colisión Sólida |
|---|---|---|---|---|---|---:|---|
| `spikes` | **Baldosas de Pinchos** | General | ✅ Daño + empuje | **Sigue activa** | ❌ No | — | No |
| `dart_totem` | **Tótem Lanzadardos** | General *(11 paletas)* | ✅ Dardos (`hitsEnemies`) | Se desactiva | ✅ **Sí** (+1 orbe maná) | `78` | Sí |
| `explosive_rune` | **Runa Explosiva** | General | ✅ Explosión (`hitsAll`) | **Sigue armada** | ✅ **Sí** (detona al disparo) | `22` | No |
| `unstable_fire_rune` | **Runa Inestable de Fuego** | General *(todos los biomas)* | ✅ Empuje + 🔥 Quemadura + Charco `6.0s` | **Sigue armada** | ✅ **Solo por daño** | `26` | No |
| `unstable_ice_rune` | **Runa Inestable de Hielo** | General *(todos los biomas)* | ✅ 🧊 Congela cerca + 6 pinchos ❄️ (`60°`) | **Sigue armada** | ✅ **Solo por daño** | `26` | No |
| `unstable_poison_rune` | **Runa Inestable de Veneno** | General *(todos los biomas)* | ✅ Nube `5.5s` → ☠️ Veneno `6.0s` + Fuego Amigo | **Sigue armada** | ✅ **Solo por daño** | `26` | No |
| `unstable_thunder_rune` | **Runa Inestable de Trueno** | General *(todos los biomas)* | ✅ Tormenta `4.2s` → rayos ⚡ (4 cargas = Rooteo) | **Sigue armada** | ✅ **Solo por daño** | `26` | No |
| `solar_obelisk` | **Obelisco Solar** | Olimpo Solar (1A) | ✅ Rayo continuo | Se desactiva | ✅ **Sí** (+2 orbes maná) | `96` | Sí |
| `celestial_bolt` | **Sello de Rayo Celestial** | Olimpo Solar (1A) | ✅ Impacto + aturd. `0.75s` + **+1 ⚡ Carga** | Se desactiva | ❌ No | — | No |
| `blizzard_crystal` | **Cristal de Ventisca** | Cumbres Glaciares (1B) | ✅ Pulso radial + **+1 ❄️ Escarcha** | Se desactiva | ✅ **Sí** (+2 orbes maná) | `88` | Sí |
| `icicle_seal` | **Sello de Estalagmita** | Cumbres Glaciares (1B) | ✅ Pinchos hielo + **+1 ❄️ Escarcha** | **Sigue activa** | ❌ No | — | No |
| `scarab_obelisk` | **Obelisco Escarabajo** | **Dunas de Anubis (1C)** | ✅ Cruz solar 4 vías + **🔥 Quemadura** | Se desactiva | ✅ **Sí** (+2 orbes maná) | `88` | Sí |
| `quicksand_vortex` | **Vórtice de Arena Movediza** | **Dunas de Anubis (1C)** | ✅ Atrae + ralentiza + estallido arena | **Sigue activa** | ❌ No | — | No |
| `spore_pod` | **Vaina de Esporas** | Bosque Élfico (2A) | ✅ Nube tóxica + **☠️ Veneno** | **Sigue activa** | ✅ **Sí** (+1 orbe maná) | `58` | Sí |
| `thorn_roots` | **Raíces Espinosas** | Bosque Élfico (2A) | ✅ Ralentiza + daño | **Sigue activa** | ❌ No | — | No |
| `cursed_tombstone` | **Lápida Maldita** | Necrópolis (2B) | ✅ Cruz espectral 4 vías | Se desactiva | ✅ **Sí** (+2 orbes maná) | `84` | Sí |
| `grave_hands` | **Manos de la Tumba** | Necrópolis (2B) | ✅ Ralentiza fuerte + daño | **Sigue activa** | ❌ No | — | No |
| `abyssal_pearl_turret` | **Torreta de Perla Abisal** | **Abismo de Atlántida (2C)** | ✅ Abanico dirigido de 3 perlas + **+1 ❄️** | Se desactiva | ✅ **Sí** (+2 orbes maná) | `94` | Sí |
| `tidal_geyser` | **Géiser Abisal** | **Abismo de Atlántida (2C)** | ✅ Columna de agua + **empuje fuerte + +2 ❄️** | **Sigue activa** | ❌ No | — | No |
| `magma_geyser` | **Géiser de Magma** | Forja Abisal (3A) | ✅ Daño + **🔥 Quemadura** | **Sigue activa** | ❌ No | — | No |
| `obsidian_saw` | **Sierra de Obsidiana** | Forja Abisal (3A) | ✅ Corte + empuje | Se desactiva (frena) | ❌ No | — | No |
| `dual_laser_turret` | **Emisor Láser Dual** | Nexo Cibernético (3B) | ✅ 2 haces opuestos | Se desactiva | ✅ **Sí** (+2 orbes maná) | `102` | Sí |
| `emp_mine` | **Mina de Pulso EMP** | Nexo Cibernético (3B) | ✅ Explosión + aturd. `1.25s` + **+2 ⚡ Cargas** | **Sigue armada** | ✅ **Sí** (detona al disparo) | `24` | No |
| `kitsune_lantern` | **Linterna Kitsune** | **Santuario Carmesí (3C)** | ✅ 2–3 fuegos fatuos guiados (**🔥**) + **explota al morir** | Se desactiva | ✅ **Sí** (+2 orbes maná) | `96` | Sí |
| `shuriken_seal` | **Sello de Shurikens** | **Santuario Carmesí (3C)** | ✅ Ráfagas giratorias 4 vías `+`/`×` | **Sigue activa** | ❌ No | — | No |
| `rune_catalyst_pillar` | **Pilar Catalizador de Runas** | **El Crisol Fracturado (Tier 4A)** | ✅ **Detona todas las Runas Inestables en `5.5m`** + pulso cercano `2.15m` | Se desactiva | ✅ **Sí** (+2 orbes maná) | `110` | Sí |
| `elemental_flux_rift` | **Fisura de Flujo Elemental** | **El Crisol Fracturado (Tier 4A)** | ✅ Rota 🔥 → ❄️ → ☠️ → ⚡ (`2.55m`, aplica estado activo) | **Sigue activa** | ❌ No | — | No |
| `poison_mud_pool` | **Pozo Fangoso Venenoso** | **Islas de la Flor Celestial (Tier 4B)** | ✅ Ralentiza + **☠️ Envenenamiento** continuo al pisar | **Sigue activa** | ❌ No | — | No |
| `electric_discharge_tower` | **Torre de Descarga Dirigida** | **Islas de la Flor Celestial (Tier 4B)** | ✅ Dispara descargas eléctricas telegrafiadas (**`+1 ⚡` Carga**) | Se desactiva | ✅ **Sí** (+2 orbes maná) | `108` | Sí |
| `electric_field_tower` | **Torre de Campo Eléctrico** | **Islas de la Flor Celestial (Tier 4B)** | ✅ Pulso radial de campo eléctrico (**`+1 ⚡` Carga**) | Se desactiva | ✅ **Sí** (+2 orbes maná) | `108` | Sí |

> El HP de las trampas destructibles escala por estrato con la fórmula `baseHp × (1 + biomeIndex × 0.25)`.

---

## 3. Especificación detallada por trampa

### Trampas Generales (pueden aparecer en cualquier bioma)

#### 1) Baldosas de Pinchos Retráctiles (`spikes`)
- **Constitución 3D**: placa metálica biselada (`1.72×1.72 m`) con 4 ranuras oscuras y 4 púas piramidales plateadas con puntas coral-acero retráctiles + borde de alerta ámbar.
- **Estados**: `idle` → al pisarla jugador o enemigo entra en `warning` (`0.62s`, vibración + brillo ámbar) → `active` (`1.05s`, púas arriba: 1 hit al jugador / `28 + 9×estrato` daño + empuje a enemigos) → `cooldown` (`1.4s`, retracción suave).

#### 2) Tótem Lanzadardos (`dart_totem`)
- **Constitución 3D**: pilar hexagonal/octogonal con paleta adaptada dinámicamente al bioma activo (`biome.totemPalette`, cacheado por `biome.id`), boquilla oscura orientada hacia el centro de la arena (`N`/`S`/`E`/`W`), gema superior pulsante y línea láser roja de aviso.
- **Estados**: `idle` (`2.3s` a `1.65s` según estrato) → `windup` (`0.62s`, línea roja parpadeante y gema expandiéndose) → dispara dardo de `projectilePool` (`fromPlayer: false`, `hitsEnemies: true`, daño `24 + 8×estrato`).

#### 3) Runa Explosiva (`explosive_rune`)
- **Constitución 3D**: medallón octagonal oscuro empotrado en el suelo con cristal octaédrico carmesí giratorio, anillo de peligro y previsualización circular de explosión (`radio 2.75 m`). Al detonar deja una marca permanente de quemadura (`scorch`).
- **Estados**: `idle` (armada) → al acercarse jugador o enemigo (`≤ 1.15 m`) entra en `primed` (`0.92s` de parpadeo rápido) → explota (`hitsAll: true`, `65 + 22×estrato` daño a enemigos, 1 hit al jugador, rompe cajas y trampas destructibles cercanas). Dispararle con un arma reduce la mecha a `0.25s` o la detona de inmediato al llegar a `0 HP`.

#### 4) Runa Inestable de Fuego (`unstable_fire_rune`) — *Solo activada por daño*
- **Constitución 3D**: pedestal rúnico oscuro en el suelo con cristal en llama levitante naranja-dorado, aro orbital giratorio y aura circular parpadeante. **Caminar sobre ella o acercarse no la activa**; solo detona al recibir daño hasta `0 HP` (`26 HP` base).
- **Mecánica al estallar**: explosión inmediata (`radio 3.1 m`, `46 + 14×estrato` daño a enemigos, 1 hit al jugador, rompe cajas y detona otras Runas Inestables en cadena) que **empuja (`knockback: 2.15`)** y aplica **🔥 Quemadura (`3.5s`)**. Además deja un **charco de fuego persistente (`radio 3.0 m`, duración `6.0s`)** que renueva continuamente los ticks de Quemadura mientras permanezcas encima y te deja ardiendo con los ticks restantes al salir.

#### 5) Runa Inestable de Hielo (`unstable_ice_rune`) — *Solo activada por daño*
- **Constitución 3D**: pedestal helado con estrella de cristales glaciales cian levitando y aro orbital helado (`26 HP` base). **Solo se activa al ser dañada hasta `0 HP`**.
- **Mecánica al estallar**: onda glacial cercana (`radio 2.85 m`, `28 + 10×estrato` daño) que **🧊 congela de inmediato (`forceFreeze: true`)** a cualquier objetivo cercano (enemigos, jugador, clones o jefe; el objetivo congelado sigue recibiendo daño) y dispara simultáneamente **6 pinchos de hielo en 6 direcciones equidistantes (`60°` cada uno, `hitsAll: true`, `26 + 8×estrato` daño)** que aplican **`+1` carga de ❄️ Escarcha** cada uno (3 cargas = congelación).

#### 6) Runa Inestable de Veneno (`unstable_poison_rune`) — *Solo activada por daño*
- **Constitución 3D**: pedestal musgoso oscuro con esfera tóxica verde-violeta burbujeante levitando y aro orbital (`26 HP` base). **Solo se activa al ser dañada hasta `0 HP`**.
- **Mecánica al estallar**: envenena inmediatamente a todos los objetivos en `3.6 m` durante **`6.0s`** y libera una **nube venenosa persistente (`radio 3.5 m`, duración `5.5s`)** que aplica/renueva **☠️ Envenenamiento (`6.0s`)** a cualquiera que entre o permanezca cerca, activando daño periódico y **Fuego Amigo / confusión de aliados** (enemigos atacan a sus propios aliados/jefe; el dios puede dañar a sus clones/invocaciones).

#### 7) Runa Inestable de Trueno (`unstable_thunder_rune`) — *Solo activada por daño*
- **Constitución 3D**: pedestal tormentoso con rayo cristalino cian-dorado levitando y anillo orbital eléctrico (`26 HP` base). **Solo se activa al ser dañada hasta `0 HP`**.
- **Mecánica al estallar**: desata un **campo de tormenta eléctrica (`radio 4.6 m`, duración `4.2s`)** que invoca repetidamente **rayos verticales desde el cielo** (con anillos de aviso de `0.42s`, `hitsAll: true`) dentro del área. Cada impacto suma **`+1` carga de ⚡ Electrocución**; alcanzar **4 cargas rootea** al objetivo durante un instante (impidiendo moverse o usar dash/salto, aunque puede seguir disparando desde su posición).

> **Sinergia con ALCHEMION (*Alquimista Rúnico*)**: las **Runas Forjadas** plantadas por la habilidad de Alchemion llevan un sello aliado esmeralda-oro y **no dañan ni aplican estados a Alchemion ni a sus aliados**, mientras que las **Runas Inestables salvajes de la mazmorra** (y las de los Saltadores Portarrunas) **sí lo afectan normalmente**. Sin embargo, su pasiva *Catalizador Rúnico* se activa al detonar **cualquier** Runa Inestable (propia, salvaje o de enemigo), otorgándole `+15 ✦` Maná y `+18%` velocidad (`2.5s`).

---

### Piso 1A — Olimpo Solar

#### 8) Obelisco Solar Giratorio (`solar_obelisk`)
- **Constitución 3D**: pedestal de mármol marfil y oro con cristal solar octaédrico levitante y haz láser solar bicapa recortado dinámicamente contra muros por *raymarch* (`hasta 6.4 m`).
- **Mecánica**: gira a `0.78 rad/s` infligiendo 1 hit al jugador o `19` de daño cada `0.42s` a enemigos que crucen el haz. Romperlo suelta 2 orbes de maná.

#### 9) Sello de Rayo Celestial (`celestial_bolt`)
- **Constitución 3D**: círculo rúnico dorado en el suelo (`radio 1.62 m`) con anillo de carga progresivo y columna vertical de relámpago dorado-cian de `9 m`.
- **Estados**: `idle` (`2.6s`) → `windup` (`1.15s`, relleno progresivo + chispas) → `strike` (`0.36s`, impacto vertical: 1 hit + **`+1` carga ⚡** al jugador / `42` daño + `0.75s` aturdimiento + **`+1` carga ⚡** a enemigos).

---

### Piso 1B — Cumbres Glaciares de Bóreas

#### 10) Cristal de Ventisca (`blizzard_crystal`)
- **Constitución 3D**: base octagonal de pizarra helada flanqueada por esquirlas glaciares, cristal octaédrico cian levitante y anillo de área radial (`radio 2.65 m`).
- **Estados**: `idle` (`2.35s`) → `windup` (`0.85s`, vibración + disco de carga helado creciente) → `pulse` (`0.42s`, explosión radial de ventisca que aplica **`+1` carga ❄️ Escarcha** y daña al jugador, o aplica **`+1` carga ❄️** e inflige `28 + 8×estrato` daño con empuje a enemigos). Destructible (`88 HP`, suelta 2 orbes de maná).

#### 11) Sello de Estalagmita (`icicle_seal`)
- **Constitución 3D**: placa hexagonal congelada con 5 estalagmitas cristalinas afiladas que emergen verticalmente + anillo hexagonal de aviso cian.
- **Estados**: `idle` → al pisarla entra en `warning` (`0.52s`) → `active` (`1.0s`, 1 hit + **`+1` carga ❄️ Escarcha** al jugador; `30 + 9×estrato` daño + **`+1` carga ❄️** a enemigos) → `cooldown` (`1.45s`). Permanece activa tras despejar la sala.

---

### Piso 1C — Dunas y Pirámides de Anubis

#### 12) Obelisco Escarabajo (`scarab_obelisk`)
- **Constitución 3D**: obelisco piramidal de arenisca con collarín de lapislázuli, piramidión áureo, gema solar levitante y cruceta luminosa `+`/`×` en el suelo.
- **Estados**: `idle` (`2.35s` a `1.85s`) → `windup` (`0.72s`, alterna `+` y `×`) → dispara **4 proyectiles solares en cruz** (`hitsEnemies: true`, daño `25 + 8×estrato`, **🔥 Quemadura `3.0s`**). Destructible (`88 HP`, suelta 2 orbes de maná).

#### 13) Vórtice de Arena Movediza (`quicksand_vortex`)
- **Constitución 3D**: embudo circular de arena dorada con espiral giratoria interior y anillo de succión (`radio 2.35 m`).
- **Mecánica**: atrae continuamente hacia el centro y ralentiza a jugadores y enemigos no-jefe dentro de `2.35 m`; cada `2.6s` carga un estallido interior (`1.52 m`) que inflige daño y ralentización prolongada. Permanece activa tras limpiar la sala.

---

### Piso 2A — Bosque de Esporas Élficas

#### 14) Vaina de Esporas Tóxicas (`spore_pod`)
- **Constitución 3D**: hongo bioluminiscente morado-amatista con manchas menta/sakura y nube circular lavanda-menta (`radio 2.4 m`).
- **Estados**: `idle` → proximidad (`≤ 2.05 m`) pasa a `swelling` (`0.72s`) → `cloud` (`3.2s`, aplica **☠️ Envenenamiento** y ralentización al jugador tras exposición, y envenena + ralentiza + hace `15` daño cada `0.55s` a enemigos) → `recharging` (`4.2s`). Destruirla con armas la elimina definitivamente.

#### 15) Trampa de Raíces Espinosas (`thorn_roots`)
- **Constitución 3D**: parche circular de musgo y enredaderas oscuras del que brotan 7 espinas facetadas esmeralda y violeta.
- **Estados**: `idle` → al pisarla entra en `warning` (`0.44s`) → `active` (`1.75s`, aplica ralentización fuerte `1.55s` + 1 hit al jugador; `1.8s` ralentización + `24` daño a enemigos) → `cooldown` (`2.0s`).

---

### Piso 2B — Necrópolis de las Almas

#### 16) Lápida Maldita (`cursed_tombstone`)
- **Constitución 3D**: monolito funerario biselado con cruz rúnica turquesa brillante en ambas caras, orbe espectral levitante en la cúspide y cruceta de advertencia en el suelo.
- **Estados**: `idle` (`2.25s` a `1.75s`) → `windup` (`0.70s`, cruceta luminosa parpadeante que alterna entre orientación `+` y `×` en cada ciclo) → dispara **4 proyectiles espectrales** en cruz (`hitsEnemies: true`, daño `26 + 8×estrato`). Destructible (`84 HP`, suelta 2 orbes de maná).

#### 17) Manos de la Tumba (`grave_hands`)
- **Constitución 3D**: túmulo circular de tierra removida con huesos dispersos del que emergen 6 brazos esqueléticos con garras espectrales turquesa.
- **Estados**: `idle` → al pisarla entra en `warning` (`0.45s`) → `active` (`1.75s`, aplica ralentización fuerte `1.75s` con aviso `☠ ¡ATRAPADO!` + 1 hit al jugador; `2.0s` ralentización + `26 + 8×estrato` daño a enemigos) → `cooldown` (`2.0s`). Permanece activa tras despejar la sala.

---

### Piso 2C — Abismo de Atlántida

#### 18) Torreta de Perla Abisal (`abyssal_pearl_turret`)
- **Constitución 3D**: pedestal marino con concha gigante abierta, brotes de coral, Perla Abisal bioluminiscente giratoria y triple abanico de aviso aguamarina en el suelo.
- **Estados**: `idle` (`2.35s` a `1.85s`, apunta hacia el objetivo más cercano) → `windup` (`0.72s`, fija abanico triple) → dispara **3 orbes de marea** (`hitsEnemies: true`, daño `24 + 8×estrato`, **`+1 ❄️` Escarcha**). Destructible (`94 HP`, suelta 2 orbes de maná).

#### 19) Géiser Abisal (`tidal_geyser`)
- **Constitución 3D**: respiradero oceánico dorado con corales y columna vertical de agua espumosa de `4.2 m`.
- **Estados**: `idle` (`2.6s`) → `warning` (`0.95s`, burbujas ascendentes y anillo aguamarina) → `erupting` (`1.05s`, columna de agua giratoria que inflige daño, **fuerte empuje radial hacia afuera** y **`+2 ❄️` Escarcha**). Permanece activa tras despejar la sala.

---

### Piso 3A — Forja de Obsidiana Abisal

#### 20) Géiser de Magma (`magma_geyser`)
- **Constitución 3D**: rejilla volcánica octagonal de basalto y bronce con núcleo de magma incandescente y cono eruptivo bicapa naranja-oro (`3.6 m`).
- **Estados**: `idle` (`2.65s`) → `warning` (`1.0s`, brillo creciente + chispas ascendentes) → `erupting` (`1.15s`, columna de fuego giratoria: 1 hit + **🔥 Quemadura** al jugador / `36` daño + **🔥 Quemadura `3.5s`** a enemigos).

#### 21) Sierra de Obsidiana en Riel (`obsidian_saw`)
- **Constitución 3D**: riel lineal empotrado con topes de bronce y disco dentado de acero/obsidiana de 8 dientes con núcleo naranja giratorio (`13.5 rad/s`).
- **Mecánica**: se desliza ida y vuelta a `4.7 m/s` a lo largo de un corredor despejado (`3` casillas libres) con pausa de `0.22s` en cada tope. Daña al jugador (1 hit) y corta a enemigos (`34` daño + empuje cada `0.55s`).

---

### Piso 3B — Nexo Cibernético

#### 22) Emisor Láser Dual (`dual_laser_turret`)
- **Constitución 3D**: pedestal acorazado de titanio con anillo cian, cabeza emisora giratoria con doble boquilla y **2 haces opuestos de plasma magenta-cian** recortados independientemente contra muros por *raymarch* (`hasta 5.8 m` por lado).
- **Mecánica**: gira a `0.72 rad/s` barriendo la sala en ambos sentidos (`angle` y `angle + π`), infligiendo 1 hit al jugador o `22` de daño cada `0.42s` a enemigos. Destructible (`102 HP`, suelta 2 orbes de maná).

#### 23) Mina de Pulso EMP (`emp_mine`)
- **Constitución 3D**: disco hexagonal de titanio bordeado por un anillo neón magenta, núcleo cian giratorio y previsualización de onda EMP (`radio 2.9 m`). Al detonar deja una marca permanente en el suelo (`scorch`).
- **Estados**: `idle` (armada) → proximidad (`≤ 1.2 m`) pasa a `primed` (`0.85s`, parpadeo cian) → detona en explosión EMP (`hitsAll: true`, `60 + 22×estrato` daño, **aturde enemigos `1.25s` y aplica `+2` cargas ⚡ Electrocución**, 1 hit + `+2` cargas ⚡ al jugador, rompe cajas y trampas destructibles). Dispararle reduce la mecha a `0.25s` o la detona inmediatamente.

---

### Piso 3C — Santuario de la Luna Carmesí (Japón Mítico)

#### 24) Linterna Kitsune (`kitsune_lantern`)
- **Constitución 3D**: farol japonés *Tōrō* de laca bermellón, tejado pagoda oscuro, remate de loto dorado y llama espiritual de zorro levitante en su interior.
- **Mecánica**: cada `2.85s` libera **2–3 esferas de fuego fatuo guiadas suavemente** (`homingTurnRate: 1.65`, `hitsEnemies: true`, **🔥 Quemadura `3.2s`**). Destructible (`96 HP`, suelta 2 orbes de maná) y **estalla en una explosión de fuego espiritual (`2.55 m`, brasas + 🔥)** al ser destruida.

#### 25) Sello de Shurikens (`shuriken_seal`)
- **Constitución 3D**: placa circular grabada bermellón-oro con rotor metálico de 4 cuchillas shuriken giratorio y cruceta carmesí de advertencia `+`/`×`.
- **Estados**: `idle` (`1.95s`) → `windup` (`0.68s`, aceleración del rotor y cruceta alterna `+`/`×`) → lanza **4 shurikens veloces** (`hitsEnemies: true`, daño `30 + 8×estrato`). Permanece activa tras despejar la sala.

---

### Piso 4 Secreto (Tier 4) — El Crisol Fracturado

#### 26) Pilar Catalizador de Runas (`rune_catalyst_pillar`)
- **Constitución 3D**: monolito octagonal de obsidiana y latón dorado con 4 aletas resonadoras, prisma esmeralda levitante dentro de un halo dorado y doble anillo en el suelo (disco interior `2.1 m` y **anillo exterior de alcance catalizador `5.5 m`**).
- **Estados**: `idle` (`2.65s`) → `windup` (`0.85s`, giro acelerado y expansión del disco interior) → `pulse`: emite una onda prismática de **`5.5 m`** que **detona automáticamente todas las Runas Inestables vivas dentro de su alcance** (desencadenando reacciones en cadena elementales por toda la sala!) y golpea/empuja a cualquier entidad pegada al pilar (`2.15 m`, `26` daño a enemigos / 1 hit al jugador). Destructible (`110 HP` base, suelta 2 orbes de maná) y se apaga al despejar la sala.

#### 27) Fisura de Flujo Elemental (`elemental_flux_rift`)
- **Constitución 3D**: grieta octagonal de obsidiana con 4 muescas cardinales de latón, cristal central levitante y anillo de erupción (`2.55 m`) cuyo color cambia dinámicamente al elemento activo.
- **Estados**: `idle` (`2.15s`) → `windup` (`0.95s`, disco de carga teñido del elemento activo) → `burst` (`2.55 m`, 1 hit al jugador / `34` daño a enemigos) aplicando el estado completo del elemento cargado (**🔥 Quemadura `3.2s`**, **`+2 ❄️` Escarcha**, **☠️ Envenenamiento `6.0s` + Fuego Amigo** o **`+2 ⚡` Electrocución**) y rotando de inmediato al siguiente elemento en el ciclo `Fuego → Hielo → Veneno → Trueno`. Permanece activa tras despejar la sala.

---

## 4. Distribución inicial por tipo de sala (`_generateSpecs`)

- **Salas `START`, `TREASURE`, `SHOP`, `ALTAR`, `CHALLENGE`, `MANA_ROOM` y `GOLD_ROOM`**: `0` trampas iniciales al entrar (en `CHALLENGE`, pueden aparecer trampas destructibles y Runas Inestables durante las oleadas 2–4).
- **Salas `COMBAT` y `PORTAL`**: `4` a `5` trampas en Pisos 1–3 (`1` Runa Inestable garantizada + ambas trampas del bioma). En **Tier 4 (*El Crisol Fracturado*)** se despliegan ambas trampas signature (`rune_catalyst_pillar` + `elemental_flux_rift`) junto a **`3–4` Runas Inestables elementales** con espaciado compacto (`2.45 m`).
- **Cámara de Élites (`ELITE_TRAP`)**: **alta densidad** con **`6` a `7` trampas iniciales** (`8` en Tier 4, con **`4` Runas Inestables** garantizadas) + `extraTraps` de Tormento/Ciclo 2+.
- **Salas `BOSS`**: `2` trampas temáticas del bioma activo + **`1` Runa Inestable táctica** (**`2`** en Arenas de Minijefe/Jefe Tier 4, además de las Runas Inestables vivas que plantan *Ignis-Glacies*, *Veno-Volt* y *Prisma-Alchemos* durante el combate).

---

## 5. Aparición aleatoria de trampas destructibles entre oleadas (`spawnWaveDestructibleTraps`)

Al comenzar cada nueva oleada (**Oleada 2, 3 o 4**) dentro de una sala de **Combate (`COMBAT`)**, **Portal (`PORTAL`)**, **Desafío de Sangre (`CHALLENGE`)** o **Cámara de Élites (`ELITE_TRAP`)**, el motor puede desplegar nuevas trampas **exclusivamente destructibles** combinando `biome.waveDestructibleTraps` y las **4 Runas Inestables**:

- **Probabilidad y cantidad**: **65% de probabilidad** por oleada nueva de generar **`1` o `2` trampas destructibles al azar** (hasta un tope máximo de `6` trampas destructibles vivas en salas estándar, o **`8`** dentro de una **Cámara de Élites**).
- **Catálogo elegible por bioma**:
  - **En los 10 biomas (Runas Inestables generales)**: `unstable_fire_rune`, `unstable_ice_rune`, `unstable_poison_rune`, `unstable_thunder_rune`, además de `dart_totem` y `explosive_rune`.
  - **Olimpo Solar (1A)**: + `solar_obelisk`.
  - **Cumbres Glaciares (1B)**: + `blizzard_crystal`.
  - **Dunas de Anubis (1C)**: + `scarab_obelisk`.
  - **Bosque Élfico (2A)**: + `spore_pod`.
  - **Necrópolis (2B)**: + `cursed_tombstone`.
  - **Abismo de Atlántida (2C)**: + `abyssal_pearl_turret`.
  - **Forja Abisal (3A)**: pool general + las 4 Runas Inestables.
  - **Nexo Cibernético (3B)**: + `dual_laser_turret`, `emp_mine`.
  - **Santuario Carmesí (3C)**: + `kitsune_lantern`.
  - **El Crisol Fracturado (Tier 4)**: + `rune_catalyst_pillar` y todas las Runas Inestables.
- **Seguridad y materialización justa**:
  - Siempre se colocan a **`≥ 3.4 m` del jugador**, `≥ 2.4 m` de otras trampas vivas y fuera de puertas, centro y cajas.
  - Al aparecer ejecutan una animación de materialización (`spawnWarmup = 0.78 s`) con onda de choque, partículas y aviso flotante `¡TRAMPA!`, durante la cual no infligen daño (tanto `solar_obelisk` como `dual_laser_turret` inician sus haces apuntando fuera de la posición del jugador).
  - Se registran en `roomNode.trapsData` para conservar su estado (destruida, detonada o persistente) al salir y volver a la sala.


