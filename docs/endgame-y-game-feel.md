# Modo Endgame (Torre Infinita y Tormento I–V) y Game Feel

> **Fuentes en código**: `src/core/constants.js`, `src/core/storage.js`, `src/core/game.js`, `src/entities/combat.js`, `src/entities/bossAI.js`, `src/entities/player.js`, `src/audio/soundEngine.js`, `src/ui/screens.js`, `src/ui/hud.js`, `styles/main.css`

Este documento especifica el contenido **Endgame** pensado para exprimir el poder de los **Dioses Ascendidos (Forma Suprema 👑)** y las mejoras de **Game Feel y legibilidad en combate** implementadas para combates de alta densidad *bullet hell*.

---

## 1. Requisitos de desbloqueo Endgame y Bioma Secreto Tier 4

### A) Torre Infinita y Tormento I–V
- Tanto el **Obelisco de la Torre Infinita (`RUN_MODES.TOWER`)** como el selector de **Niveles de Tormento (`TORMENT_LEVELS`, I–V)** en el **Pedestal de Dificultad** del **Gran Salón del Panteón** se desbloquean automáticamente en cuanto el jugador asciende **al menos 1 Dios** a su Forma Suprema en **El Forjador Supremo** (`save.hasAnyAscendedGod() === true`).
- Antes de ascender un dios, el Obelisco de la Torre Infinita se muestra bloqueado (`🔒 Torre Infinita`) con pista informativa y los niveles de Tormento permanecen sellados en el Pedestal de Dificultad.
- Una vez desbloqueado, cualquier dios desbloqueado del panteón puede entrar en la Torre Infinita desde su Obelisco o activar Tormento I–V (tiñendo en vivo las llamas de los braseros del Salón).

### B) Bioma Secreto Tier 4 (*El Crisol Fracturado*) y Desbloqueo de ALCHEMION
- **Desbloqueo del Bioma Tier 4 (`save.isTier4Unlocked()`)**: requiere haber completado la Campaña estándar (`3-3`) tanto en **Normal** (`progression.normalCleared`) como en **Difícil** (`progression.hardCleared`).
- **Doble Portal tras `3-3` en Campaña (Normal o Difícil)**: una vez desbloqueado Tier 4, vencer al Titán de `3-3` invoca dos portales simultáneos:
  - **✨ Portal de Ascensión (`victory_portal`, izquierda)**: termina la incursión de forma segura con Victoria Normal/Difícil.
  - **⚗️ Grieta del Crisol (`tier4_portal`, derecha)**: otorga un impulso de recuperación (`+2 ♥`, escudo al máximo y `+50%` maná) y te adentra en **El Crisol Fracturado (`4-1` → `4-2` → `4-3`)** con tu build actual.
- **Regla de alto riesgo y recompensa suprema**: entrar a Tier 4 **arriesga tu victoria** — morir dentro del Crisol cuenta como **Derrota** (conservas la Esencia acumulada, pero sin Bono de Victoria ni desbloqueo). Vencer a los 2 Minijefes (*Ignis-Glacies* en `4-1` y *Veno-Volt* en `4-2`) y derrotar al Jefe Final **PRISMA-ALCHEMOS (`4-3`)** otorga **👑 Victoria Suprema del Crisol**, **`+250 ◈`** de bono base de Esencia y **desbloquea permanentemente a ALCHEMION (`progression.alchemionUnlocked = true`)**.

---

## 2. Torre Infinita (`RUN_MODES.TOWER`)

Modo de escalada sin fin donde el objetivo es alcanzar el piso más alto posible (`save.data.stats.bestTowerFloor`) acumulando bendiciones, armas y grandes recompensas de Esencia.

### Rotación cíclica y re-sorteo dinámico de biomas y jefes (`9` o `12` pisos por ciclo)
- **Antes de desbloquear Tier 4 (`9` pisos por ciclo = `3 estratos × 3`)**:
  - Pisos `1–3`: *Ruinas del Olimpo Solar* (**HELIOS-REX**) **o** *Cumbres Glaciares de Bóreas* (**BÓREAS-KRON**).
  - Pisos `4–6`: *Bosque de Esporas Élficas* (**MYCELIA**) **o** *Necrópolis de las Almas* (**THANATOS-REX**).
  - Pisos `7–9`: *Forja de Obsidiana Abisal* (**IGNIS-VORTEX**) **o** *Nexo Cibernético* (**OMEGA-PRIME**).
- **Con Bioma Tier 4 desbloqueado (`12` pisos por ciclo = `4 estratos × 3`)**:
  - **Pisos `10–12`** *(y `22–24`, `34–36`…)*: **⚗️ El Crisol Fracturado** con **IGNIS-GLACIES** (Piso 10), **VENO-VOLT** (Piso 11) y **PRISMA-ALCHEMOS** (Piso 12 — derrotarlo en la Torre también desbloquea a **ALCHEMION** si aún estaba bloqueado).
- Al iniciar cada nuevo ciclo (`nextCycle > towerCycle`), **`rollRunBiomes()` vuelve a sortear al azar los 3 primeros estratos**, garantizando rutas siempre frescas con escalado acumulado.
- Al derrotar a un Jefe en la Torre, el portal nunca termina la partida: cura **`+1 ♥`** como alivio táctico y abre paso al piso `towerFloor + 1`.
- Al finalizar la run (por derrota), el desglose de Esencia incluye el bono de progresión `towerFloor × 15 ◈` multiplicado por el multiplicador efectivo de dificultad/tormento/torre, y se guarda el récord personal (`NUEVO RÉCORD` en el resumen final y en el Tablón de Crónicas del Salón).

### Fórmulas de escalado por piso y ciclo (`getCombatSettings()` en `src/core/game.js`)
Siendo `floorOffset = max(0, towerFloor - 1)` y `cycle = towerCycle`:

| Parámetro | Fórmula en Torre Infinita / Bono Tier 4 |
|---|---|
| **HP de enemigos y jefes** | `× (1 + floorOffset × 0.065 + cycle × 0.15)` *(en Tier 4 los enemigos escalan además con `1 + biomeIndex × 0.34`)* |
| **Cadencia enemiga** | `× (1 + floor(floorOffset / 3) × 0.04)` *(+`×1.14` dentro de Tier 4; tope global `×2.25`)* |
| **Velocidad de proyectiles enemigos** | `× (1 + floor(floorOffset / 3) × 0.03)` *(+`×1.08` dentro de Tier 4; tope global `×1.72`)* |
| **Multiplicador de Esencia** | `× (1 + floorOffset × 0.12)` |
| **Enemigos extra por sala** | `+min(3, cycle)` |
| **Trampas extra por sala** | `+1` a partir del Ciclo 2 (`cycle >= 1`) |
| **Peso de aparición de Élites** | `+cycle × 0.35` *(+`0.45` adicional en Tier 4)* |
| **Rareza mínima de Bendición de Jefe** | `epic` (Épica+) a partir del Ciclo 2 (`cycle >= 1`), Tormento V o Minijefe `4-2` |

---

## 3. Niveles de Tormento I–V (`TORMENT_LEVELS`)

Modificadores acumulables aplicables tanto a **Incursión (Campaña)** como a **Torre Infinita**, seleccionados en el **Pedestal de Dificultad y Tormento** del **Gran Salón del Panteón** (`🔥 T-0` a `🔥 T-V`, cambiando el color del fuego de los braseros del Salón) y mostrados en tiempo real en el HUD (`#hud-torment-pill`).

| Nivel | Nombre | HP Enemigos | Cadencia | Vel. Balas | Enemigos Extra | Trampas Extra | Peso Élites | Retraso Escudo | Esencia (`◈`) | Extra |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| **T-0** | *Sin Tormento* | `×1.00` | `×1.00` | `×1.00` | `+0` | `+0` | `×1.00` | `+0.0 s` | `×1.00` | Reglas estándar |
| **T-I** | *Furia Titánica* | `×1.25` | `×1.10` | `×1.05` | `+1` | `+0` | `×1.25` | `+0.0 s` | **`+35%`** | — |
| **T-II** | *Lluvia Abisal* | `×1.50` | `×1.20` | `×1.12` | `+1` | `+1` | `×1.45` | `+0.4 s` | **`+75%`** | — |
| **T-III** | *Guardia de Élite* | `×1.80` | `×1.30` | `×1.18` | `+2` | `+1` | `×1.75` | `+0.7 s` | **`+120%`** | — |
| **T-IV** | *Sello de Sangre* | `×2.15` | `×1.40` | `×1.24` | `+2` | `+1` | `×1.95` | `+1.2 s` | **`+175%`** | — |
| **T-V** | *Juicio del Panteón* | `×2.55` | `×1.52` | `×1.30` | `+3` | `+2` | `×2.25` | `+1.8 s` | **`+250%`** | Bendición de Jefe **Épica+** garantizada |

> Todos los multiplicadores de **Dificultad (`Normal` / `Difícil`)**, **Tormento (`T-I`–`T-V`)** y **Torre Infinita** se combinan en un único objeto unificado en `GameEngine.getCombatSettings()`.

---

## 4. Pulido de Game Feel y Legibilidad en Combate

Conjunto de respuestas visuales, de cámara, HUD y audio diseñadas para que el combate se sienta contundente y legible incluso en salas abarrotadas:

1. **Silueta hostil de proyectiles (`enemyHalo` en `src/entities/combat.js`)**:
   - Todo proyectil enemigo, de jefe o de trampa renderiza un núcleo claro de alto contraste rodeado por un **halo pulsante en el plano del suelo** con el color hostil del ataque, separándolo instantáneamente de los disparos aliados.
2. **Telegraph de embestida de Jefes (`dashTelegraph` en `src/entities/bossAI.js`)**:
   - Antes de ejecutar cargas rápidas (`solar_dash`, `glacial_dash`, `shadow_dash`, `infernal_dash` o `plasma_dash`), se proyecta un **carril rectangular brillante de advertencia en el suelo** alineado exactamente con la trayectoria de carga para permitir esquivas limpias y justas.
3. **Marcadores de fase en la Barra de Jefe (`index.html`, `styles/main.css`)**:
   - Dos marcas verticales nítidas al **30%** y **60%** de la barra superior (`#hud-boss-bar`) señalan exactamente cuándo ocurrirán los cambios a **Fase II** y **Fase III (Furia Final)**.
4. **Micro *Hit-Stop* táctil (`triggerHitStop` en `src/core/game.js`)**:
   - Congela la simulación entre `0.024 s` y `0.036 s` (con enfriamiento de `0.14 s` para no entorpecer el flujo) en golpes críticos fuertes (`≥ 35` daño o sobre jefes), detonaciones de *Eco de Brasas*, impactos de habilidades divinas y rupturas de escudo.
5. **Destello de disparo (*Muzzle Flash* en `src/entities/combat.js`)**:
   - Cada disparo a distancia, bomba parabólica o rayo astral genera una micro-onda de choque y chispas direccionales en la boca del arma (`spawnMuzzleFlash`).
6. **Ruptura de Escudo y Pulso de Vida Crítica (`player.js`, `hud.js`, `soundEngine.js`)**:
   - Al agotarse el último segmento de escudo se reproduce el sonido cristalino `playShieldBreak()`, destella la viñeta azul hielo `#fx-shield-break`, saltan partículas celestes y aparece el aviso flotante **`¡ESCUDO ROTO!`**.
   - Cuando la vida cae a `1 ♥` (o `≤ 2 ♥` sin escudo), `#fx-low-hp` y la barra de vida pulsan en rojo carmesí como advertencia inmediata.
7. **Racha de bajas rápidas (*Kill Streak Combo*)**:
   - Eliminar enemigos en una ventana continua de `3.2 s` incrementa `comboCount`. A partir de **`×3`**, aparece la insignia **`🔥 ×N RACHA`** bajo el banner superior con animación elástica y timbre musical ascendente (`sound.playComboTick`).
