# Sistema de Trampas (Generales y por Bioma)

> **Fuentes en código**: `src/world/traps.js`, `src/world/dungeon.js`, `src/entities/combat.js`, `src/entities/player.js`, `src/audio/soundEngine.js`

---

## 1. Principios de diseño del sistema

1. **Táctica bidireccional (Jugador + Enemigos)**: las 9 trampas afectan y dañan tanto al jugador como a los enemigos (los jefes reciben el `50%` del daño de trampa con enfriamientos por impacto para mantener el equilibrio).
2. **Persistencia selectiva tras despejar la sala**:
   - Las **trampas mecánicas, explosivas o ambientales** permanecen activas incluso después de limpiar la sala (`persistsAfterClear: true`), obligando a moverse con cuidado.
   - Las **trampas energéticas o de maquinaria pesada** se apagan automáticamente al abrirse las puertas (`persistsAfterClear: false`).
3. **Trampas destructibles**: 4 tipos de trampas reciben daño de proyectiles, golpes cuerpo a cuerpo, haces astrales y explosiones. Al recibir daño muestran una mini barra de vida flotante, se destruyen al llegar a `0 HP` (soltando orbes de maná o detonando a distancia) y su estado destruido/detonado se guarda en `roomNode.trapsData` si sales y regresas a la sala.
4. **Invulnerabilidad respetada**: el *Salto de Impacto* de Kronar y la *Embestida de Viento* de Zephyrion cruzan trampas de forma segura.
5. **Zonas seguras garantizadas**: nunca aparecen trampas en salas `START` ni `TREASURE`, nunca a menos de `3.3 m` de una puerta activa, nunca en el centro (`2.55 m` para no solapar cofres ni portales) y nunca sobre muros, pozos o cajas.

---

## 2. Tabla comparativa de las 9 Trampas

| ID | Nombre | Alcance | Daña Enemigos | Tras Limpiar Sala | ¿Destructible? | HP Base | Colisión Sólida |
|---|---|---|---|---|---|---:|---|
| `spikes` | **Baldosas de Pinchos** | General | ✅ Daño + empuje | **Sigue activa** | ❌ No | — | No |
| `dart_totem` | **Tótem Lanzadardos** | General | ✅ Dardos (`hitsEnemies`) | Se desactiva | ✅ **Sí** (+1 orbe maná) | `78` | Sí |
| `explosive_rune` | **Runa Explosiva** | General | ✅ Explosión (`hitsAll`) | **Sigue armada** | ✅ **Sí** (detona al disparo) | `22` | No |
| `solar_obelisk` | **Obelisco Solar** | Olimpo Solar | ✅ Rayo continuo | Se desactiva | ✅ **Sí** (+2 orbes maná) | `96` | Sí |
| `celestial_bolt` | **Sello de Rayo Celestial** | Olimpo Solar | ✅ Impacto + aturd. `0.75s` | Se desactiva | ❌ No | — | No |
| `spore_pod` | **Vaina de Esporas** | Bosque Élfico | ✅ Nube ralentiza + daño | **Sigue activa** | ✅ **Sí** (+1 orbe maná) | `58` | Sí |
| `thorn_roots` | **Raíces Espinosas** | Bosque Élfico | ✅ Ralentiza + daño | **Sigue activa** | ❌ No | — | No |
| `magma_geyser` | **Géiser de Magma** | Forja Abisal | ✅ Daño + quemadura | **Sigue activa** | ❌ No | — | No |
| `obsidian_saw` | **Sierra de Obsidiana** | Forja Abisal | ✅ Corte + empuje | Se desactiva (frena) | ❌ No | — | No |

> El HP de las trampas destructibles escala por bioma con la fórmula `baseHp × (1 + biomeIndex × 0.25)`.

---

## 3. Especificación detallada por trampa

### Trampas Generales (pueden aparecer en cualquier bioma)

#### 1) Baldosas de Pinchos Retráctiles (`spikes`)
- **Constitución 3D**: placa metálica biselada (`1.72×1.72 m`) con 4 ranuras oscuras y 4 púas piramidales plateadas con puntas coral-acero retráctiles + borde de alerta ámbar.
- **Estados**: `idle` → al pisarla jugador o enemigo entra en `warning` (`0.62s`, vibración + brillo ámbar) → `active` (`1.05s`, púas arriba: 1 hit al jugador / `28 + 9×bioma` daño + empuje a enemigos) → `cooldown` (`1.4s`, retracción suave).

#### 2) Tótem Lanzadardos (`dart_totem`)
- **Constitución 3D**: pilar hexagonal/octogonal con paleta adaptada al bioma, boquilla oscura orientada hacia el centro de la arena (`N`/`S`/`E`/`W`), gema superior pulsante y línea láser roja de aviso.
- **Estados**: `idle` (`2.3s` a `1.65s` según bioma) → `windup` (`0.62s`, línea roja parpadeante y gema expandiéndose) → dispara dardo de `projectilePool` (`fromPlayer: false`, `hitsEnemies: true`, daño `24 + 8×bioma`).

#### 3) Runa Explosiva (`explosive_rune`)
- **Constitución 3D**: medallón octagonal oscuro empotrado en el suelo con cristal octaédrico carmesí giratorio, anillo de peligro y previsualización circular de explosión (`radio 2.75 m`). Al detonar deja una marca permanente de quemadura (`scorch`).
- **Estados**: `idle` (armada) → al acercarse jugador o enemigo (`≤ 1.15 m`) entra en `primed` (`0.92s` de parpadeo rápido) → explota (`hitsAll: true`, `65 + 22×bioma` daño a enemigos, 1 hit al jugador, rompe cajas y trampas destructibles cercanas). Dispararle con un arma reduce la mecha a `0.25s` o la detona de inmediato al llegar a `0 HP`.

---

### Trampas Exclusivas del Bioma 1 — Olimpo Solar

#### 4) Obelisco Solar Giratorio (`solar_obelisk`)
- **Constitución 3D**: pedestal de mármol marfil y oro con cristal solar octaédrico levitante y haz láser solar bicapa (banda ámbar + núcleo blanco-oro) recortado dinámicamente contra muros por *raymarch* (`hasta 6.4 m`).
- **Mecánica**: gira a `0.78 rad/s` infligiendo 1 hit al jugador o `19` de daño cada `0.42s` a enemigos que crucen el haz. Romperlo suelta 2 orbes de maná.

#### 5) Sello de Rayo Celestial (`celestial_bolt`)
- **Constitución 3D**: círculo rúnico dorado en el suelo (`radio 1.62 m`) con anillo de carga progresivo y columna vertical de relámpago dorado-cian de `9 m`.
- **Estados**: `idle` (`2.6s`) → `windup` (`1.15s`, relleno progresivo + chispas) → `strike` (`0.36s`, impacto vertical: 1 hit al jugador / `42` daño + `0.75s` aturdimiento a enemigos).

---

### Trampas Exclusivas del Bioma 2 — Bosque de Esporas Élficas

#### 6) Vaina de Esporas Tóxicas (`spore_pod`)
- **Constitución 3D**: hongo bioluminiscente morado-amatista con manchas menta/sakura y nube circular lavanda-menta (`radio 2.4 m`).
- **Estados**: `idle` → proximidad (`≤ 2.05 m`) pasa a `swelling` (`0.72s`, inflado vibrante) → `cloud` (`3.2s`, ralentiza al jugador a `54%` velocidad y daña si permanece `≥ 0.75s` dentro; ralentiza enemigos `1.2s` y hace `15` daño cada `0.55s`) → `recharging` (`4.2s`, rebrote). Destruirla con armas la elimina definitivamente.

#### 7) Trampa de Raíces Espinosas (`thorn_roots`)
- **Constitución 3D**: parche circular de musgo y enredaderas oscuras del que brotan 7 espinas facetadas esmeralda y violeta.
- **Estados**: `idle` → al pisarla entra en `warning` (`0.44s`) → `active` (`1.75s`, aplica ralentización fuerte `1.55s` + 1 hit al jugador si queda atrapado; `1.8s` ralentización + `24` daño a enemigos) → `cooldown` (`2.0s`).

---

### Trampas Exclusivas del Bioma 3 — Forja de Obsidiana Abisal

#### 8) Géiser de Magma (`magma_geyser`)
- **Constitución 3D**: rejilla volcánica octagonal de basalto y bronce con núcleo de magma incandescente y cono eruptivo bicapa naranja-oro (`3.6 m`).
- **Estados**: `idle` (`2.65s`) → `warning` (`1.0s`, brillo creciente + chispas ascendentes) → `erupting` (`1.15s`, columna de fuego giratoria: 1 hit al jugador / `36` daño + quemadura `2.8s` a enemigos).

#### 9) Sierra de Obsidiana en Riel (`obsidian_saw`)
- **Constitución 3D**: riel lineal empotrado con topes de bronce y disco dentado de acero/obsidiana de 8 dientes con núcleo naranja giratorio (`13.5 rad/s`).
- **Mecánica**: se desliza ida y vuelta a `4.7 m/s` a lo largo de un corredor despejado (`3` casillas libres) con pausa de `0.22s` en cada tope. Daña al jugador (1 hit) y corta a enemigos (`34` daño + empuje cada `0.55s`).

---

## 4. Distribución inicial por tipo de sala (`_generateSpecs`)

- **Salas `START`, `TREASURE`, `SHOP`, `ALTAR`, `CHALLENGE`, `MANA_ROOM` y `GOLD_ROOM`**: `0` trampas iniciales al entrar (en `CHALLENGE`, pueden aparecer trampas destructibles durante las oleadas 2–4).
- **Salas `COMBAT` y `PORTAL`**: `4` a `5` trampas (+ trampas extra en Tormento/Ciclo 2+) combinando las **2 trampas signature del bioma actual** + **2–3 trampas generales/del bioma**, respetando separación mínima de `2.8 m` entre trampas.
- **Cámara de Élites (`ELITE_TRAP`)**: **alta densidad** con **`6` a `7` trampas iniciales** (+ `extraTraps` de Tormento/Ciclo 2+) combinando las 2 trampas exclusivas del bioma y las 3 trampas generales con espaciado compacto (`2.35 m`).
- **Salas `BOSS`**: `2` trampas temáticas del bioma (+ hasta `2` extra en Tormento) colocadas en los flancos exteriores (nunca en el centro del jefe ni en las puertas).

---

## 5. Aparición aleatoria de trampas destructibles entre oleadas (`spawnWaveDestructibleTraps`)

Al comenzar cada nueva oleada (**Oleada 2, 3 o 4**) dentro de una sala de **Combate (`COMBAT`)**, **Portal (`PORTAL`)**, **Desafío de Sangre (`CHALLENGE`)** o **Cámara de Élites (`ELITE_TRAP`)**, el motor puede desplegar nuevas trampas **exclusivamente destructibles**:

- **Probabilidad y cantidad**: **65% de probabilidad** por oleada nueva de generar **`1` o `2` trampas destructibles al azar** (hasta un tope máximo de `6` trampas destructibles vivas en salas estándar, o **`8`** dentro de una **Cámara de Élites**).
- **Catálogo elegible por bioma**:
  - **Bioma 1 (Olimpo Solar)**: *Tótem Lanzadardos* (`dart_totem`), *Runa Explosiva* (`explosive_rune`) y *Obelisco Solar* (`solar_obelisk`).
  - **Bioma 2 (Bosque de Esporas)**: *Tótem Lanzadardos* (`dart_totem`), *Runa Explosiva* (`explosive_rune`) y *Vaina de Esporas* (`spore_pod`).
  - **Bioma 3 (Forja de Obsidiana)**: *Tótem Lanzadardos* (`dart_totem`) y *Runa Explosiva* (`explosive_rune`).
- **Seguridad y materialización justa**:
  - Siempre se colocan a **`≥ 3.4 m` del jugador**, `≥ 2.4 m` de otras trampas vivas y fuera de puertas, centro y cajas.
  - Al aparecer ejecutan una animación de materialización (`spawnWarmup = 0.78 s`) con onda de choque, partículas y aviso flotante `¡TRAMPA!`, durante la cual no infligen daño (los *Obeliscos Solares* inician su rayo apuntando en dirección opuesta al jugador).
  - Se registran en `roomNode.trapsData` para conservar su estado (destruida, detonada o persistente) al salir y volver a la sala.

