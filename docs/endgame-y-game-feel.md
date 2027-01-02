# Modo Endgame (Tier 4A/4B, Cámara de Ambrosía, Torre Infinita, Tormento I–V) y Game Feel (`v2.0.0`)

> **Fuentes en código**: `src/core/constants.js`, `src/data/battlePass.js`, `src/world/ambrosiaCorridor.js`, `src/core/storage.js`, `src/core/game.js`, `src/entities/combat.js`, `src/entities/bossAI.js`, `src/entities/player.js`, `src/audio/soundEngine.js`

---

## 1. Biomas Secretos Tier 4 (`4A` y `4B`) y Drop de Ambrosía (`✦`)

### A) Requisitos de Desbloqueo
- **Torre Infinita y Tormento I–V**: se desbloquean al ascender **al menos 1 Dios** a su Forma Suprema en **El Forjador Supremo** (`save.hasAnyAscendedGod() === true`).
- **Biomas Secretos Tier 4 (`save.isTier4Unlocked()`)**: requieren haber completado la Campaña (`3-3`) tanto en **Normal** como en **Difícil**.

### B) Doble Bioma Tier 4 Aleatorio (`50% / 50%` en `v2.0.0`)
Al vencer al Jefe Titán de `3-3` con Tier 4 desbloqueado, se abren dos portales simultáneos:
1. **✨ Portal de Ascensión (izquierda)**: concluye con Victoria estándar segura.
2. **Portal Secreto Tier 4 (derecha)**: otorga recuperación (`+2 ♥`, escudo lleno, `+50%` maná) y sortea aleatoriamente (`50% / 50%`) uno de los **dos reinos secretos de Tier 4**:
   - **⚗️ Tier 4A — *El Crisol Fracturado*** (`unstable_crucible`): *Ignis-Glacies* (`4-1`), *Veno-Volt* (`4-2`) y **PRISMA-ALCHEMOS (`4-3`)** → desbloquea la hazaña de **ALCHEMION**.
   - **🌸 Tier 4B — *Islas de la Flor Celestial*** (`celestial_bloom`): *Coloso de Pétalos* (`4-1`), *Soberano Micelio* (`4-2`) y **CABALLERO DE LA FLOR MARCHITA (`4-3`)** → desbloquea la hazaña de **PETALIA** (y habilita a la mascota **🪲 Bichito** en el Jardín).
- Ambos biomas Tier 4 otorgan **`+250 ◈`** de bono base de Esencia al completarse (`4-3`), manteniendo la regla de alto riesgo (morir dentro cuenta como Derrota sin bono de Victoria).

### C) Drop Gratuito de Fragmentos de Ambrosía (`✦`) y Cámara Secreta de Obsidiana (`v2.0.0`)
Al conquistar **cualquiera de los dos Biomas Tier 4 (`4-3`) en modo Difícil** (en **Normal** no aplica, `0%`), existe una probabilidad rara (`getTier4AmbrosiaDropChance`) de activar una recompensa especial al cruzar el portal final:

| Dificultad al completar Tier 4 (`4-3`) | Probabilidad de drop (`+1 ✦`) |
|---|---:|
| **Normal** | `0%` *(no disponible en Normal)* |
| **Difícil (T-0)** | **`0.5%`** |
| **Tormento I (`T-I`)** | **`0.6%`** |
| **Tormento II (`T-II`)** | **`0.7%`** |
| **Tormento III (`T-III`)** | **`0.8%`** |
| **Tormento IV (`T-IV`)** | **`0.9%`** |
| **Tormento V (`T-V`)** | **`1.0%`** |

- Cuando el sorteo resulta exitoso, en lugar de volver directo al resumen, el portal transporta al jugador a la **🌑 Cámara Secreta de Obsidiana y Ambrosía** (`src/world/ambrosiaCorridor.js`): un largo pasillo ceremonial de obsidiana rodeado de vacío cósmico que conduce a un podio iluminado con el **Fragmento de Ambrosía (`✦`)**. Al acercarse e interactuar, se reproduce una **cinemática 3D en vivo** donde el dios toma la gema con sus manos, ésta irradia un estallido violeta-dorado, suma `+1 ✦` permanente a la cuenta y devuelve al jugador al Lobby. *(El Mercader del Olimpo comparte pistas de lore sobre esta cámara en sus diálogos del Lobby).*

---

## 2. Torre Infinita (`RUN_MODES.TOWER`)

Escalada sin fin con récord personal (`bestTowerFloor`):
- **Antes de Tier 4 (`9` pisos/ciclo)**: sortea cada ciclo 1 de 3 biomas en Pisos `1–3` (Olimpo / Bóreas / Anubis), Pisos `4–6` (Esporas / Necrópolis / Atlántida) y Pisos `7–9` (Forja / Nexo / Luna Carmesí con doble jefe aleatorio `50%/50%`).
- **Con Tier 4 desbloqueado (`12` pisos/ciclo)**: Pisos `10–12` (y `22–24`, `34–36`…) sortean aleatoriamente entre **El Crisol Fracturado (4A)** e **Islas de la Flor Celestial (4B)**.
- Escalado acumulado (`floorOffset = towerFloor - 1`): HP `× (1 + floorOffset × 0.065 + cycle × 0.15)`, Esencia `× (1 + floorOffset × 0.12)`, enemigos extra `+min(3, cycle)`, trampas extra `+1` desde Ciclo 2, Bendición de Jefe **Épica+** desde Ciclo 2 / Tormento V / Minijefe `4-2`.

---

## 3. Niveles de Tormento I–V (`TORMENT_LEVELS`)

Seleccionables en el **Pedestal de Dificultad y Tormento** (desbloqueo secuencial `T-I → T-V` venciendo el nivel anterior en Difícil):

| Nivel | Nombre | HP Enemigos | Cadencia | Vel. Balas | Enemigos Extra | Trampas Extra | Peso Élites | Retraso Escudo | Esencia (`◈`) | Drop `✦` Tier 4 |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **T-0** | *Sin Tormento* | `×1.00` | `×1.00` | `×1.00` | `+0` | `+0` | `×1.00` | `+0.0 s` | `×1.00` | `0.5%` *(Difícil)* |
| **T-I** | *Furia Titánica* | `×1.25` | `×1.10` | `×1.05` | `+1` | `+0` | `×1.25` | `+0.0 s` | **`+35%`** | **`0.6%`** |
| **T-II** | *Lluvia Abisal* | `×1.50` | `×1.20` | `×1.12` | `+1` | `+1` | `×1.45` | `+0.4 s` | **`+75%`** | **`0.7%`** |
| **T-III** | *Guardia de Élite* | `×1.80` | `×1.30` | `×1.18` | `+2` | `+1` | `×1.75` | `+0.7 s` | **`+120%`** | **`0.8%`** |
| **T-IV** | *Sello de Sangre* | `×2.15` | `×1.40` | `×1.24` | `+2` | `+1` | `×1.95` | `+1.2 s` | **`+175%`** | **`0.9%`** |
| **T-V** | *Juicio del Panteón* | `×2.55` | `×1.52` | `×1.30` | `+3` | `+2` | `×2.25` | `+1.8 s` | **`+250%`** *(Épica+)* | **`1.0%`** |

---

## 4. Game Feel, Legibilidad y Fluidez de Combate (`v2.0.0`)

1. **Apuntado Híbrido y *Hold-to-Aim***: soporte nativo de previsualización en el suelo para **Arcos Cargados** (manteniendo estrictamente el ángulo apuntado al soltar en PC, móvil y mando), **Seleneira** (corredor exacto del Haz Astral en `v2.0.0` por `25 ✦`), **Petalia** (arco de floración) y **Alchemion** (parábola rúnica).
2. **Silueta hostil de proyectiles (`enemyHalo`)**, **telegraphs de embestida de jefes (`dashTelegraph`)**, **marcadores de fase (`30%` / `60%`)**, **micro *Hit-Stop*** (`0.024–0.036 s`), **destellos de boca (*Muzzle Flash*)**, **ruptura de escudo**, **pulso de vida crítica** y **racha de bajas (`🔥 ×N RACHA`)**.
3. **Espectáculo VFX/SFX de Skins T1**: todas las habilidades de los aspectos del Pase y de Tienda cuentan con capas visuales tridimensionales dedicadas (calderas eruptivas con radio alineado en Vulkanox, grietas umbrías en Nyxario, haces eclipsados con escoria en Seleneira, pradera lunar en Petalia, y erupciones imperiales/rubí en Aurelius).
4. **Fluidez 60 FPS en Móvil**: optimización GPU/CPU mediante *Dynamic Resolution Scaling (DRS)* y reducción selectiva de partículas/sombras manteniendo intacta la frecuencia de actualización y agilidad de personajes, enemigos y proyectiles.
