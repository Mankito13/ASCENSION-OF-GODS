# Armas, Cofres, Críticos y Botín

> **Fuentes en código**: `src/data/weapons.js`, `src/entities/models.js`, `src/entities/combat.js`, `src/core/game.js`, `src/ui/screens.js`

---

## 1. Sistema de 2 Ranuras y Armas en el Suelo

- Cada dios inicia la incursión con su **Arma Inicial en la Ranura 1** (siempre coste `0` de maná) y la **Ranura 2 vacía**.
- Puedes alternar libremente entre ambas ranuras con `Q`, `Tab`, rueda del ratón, teclas `1`/`2` o haciendo clic en los huecos del HUD.
- **Inspección y comparación**: al abrir un arma de cofre o inspeccionar un arma del suelo con `E`, se abre un modal comparativo que enfrenta el arma encontrada contra el arma en mano mostrando flechas verdes (`▲`) y rojas (`▼`) de daño, cadencia, coste de maná, probabilidad crítica y alcance.
- **Armas caídas utilizables**: si reemplazas el arma que llevas en mano (o si rechazas el arma recién salida de un cofre), el arma descartada queda físicamente **flotando en el suelo** con su aro de rareza y puede volver a inspeccionarse y equiparse en cualquier momento (y persiste si sales y vuelves a entrar a la sala).

---

## 2. Armas Iniciales (Base y Forjadas Nv. 5)

Todas cuestan **0 Maná**. Al forjarlas en Nivel 5 (`360 ◈`), pasan a rareza `legendary`, ganan un **modelo 3D evolucionado propio** (`starter_*_lv5` en `src/entities/models.js`) y desbloquean nuevas mecánicas. Además, si el dios tiene activa su **Ascensión Suprema**, los disparos y efectos de su arma inicial adquieren estética dorada suprema.

| Dios | Arma Base (`0 ✦`) | Arma Forjada Nv. 5 (`+★`, `0 ✦`) | Tipo | Mejora de Forja Nv. 5 |
|---|---|---|---|---|
| **Kronar** | *Mazo de Basalto* (`32` dmg, `1.55/s`, `14%` crít, `3.6m`) | *Mazo de Basalto +★* (`44` dmg, `1.75/s`, `22%` crít, `4.2m`) | `melee_cone` | Libera onda sísmica frontal perforante (`pierce: 4`) y aturde `0.6s`. |
| **Seleneira** | *Arco de Luz Astral* (`24` dmg, `2.35/s`, `24%` crít, `18m`) | *Arco de Luz Astral +★* (`32` dmg, `2.6/s`, `34%` crít, `20m`) | `projectile` | Flecha perforante (`pierce: 2`) + 2 esquirlas estelares laterales. |
| **Vulkanox** | *Lanzabrasas en Parábola* (`34` dmg, `1.35/s`, `14%` crít, radio `2.55m`) | *Lanzabrasas en Parábola +★* (`46` dmg, `1.55/s`, `22%` crít, radio `3.3m`) | `parabolic_bomb` | Explosión ampliada + fragmentación en 3 minibombas ardientes. |
| **Zephyrion** | *Dagas de Viento* (`18` dmg, `3.5/s`, `22%` crít, `3.2m`) | *Dagas de Viento +★* (`25` dmg, `4.2/s`, `34%` crít, `3.7m`) | `melee_fan` | Mayor cadencia/crítico + abanico de 3 cuchillas ciclónicas a distancia. |
| **Sylvana** | *Vara de Esporas* (`21` dmg, `2.15/s`, `14%` crít, `1` rebote) | *Vara de Esporas +★* (`29` dmg, `2.45/s`, `22%` crít, `3` rebotes) | `spore_bounce` | Rebota hasta 3 veces y regenera `+1` Escudo cada 5 impactos. |

---

## 3. Catálogo de Armas Divinas de Cofre (`CHEST_WEAPONS`)

Las armas encontradas en cofres tienen un coste de maná por disparo y efectos especiales únicos.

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

## 4. Sistema de Críticos Extensible (`applyCritEffectHook`)

Cada arma posee metadatos `critEffect` evaluados en `CombatSystem.damageTarget()` (`src/entities/combat.js`):
- La probabilidad crítica total es `weapon.critChance + godConfig.stats.critBonus`.
- Al impactar un crítico, se multiplica el daño por `weapon.critMult`, se dispara un *zoom punch* de cámara y, si el tipo de enemigo coincide con `critEffect.targetType` (`melee`, `archer`, `elite`, `boss`), aplica bonificaciones extra (`bonusMult`, `bonusStun`, `bonusBurn` o `slowDuration`).

---

## 5. Probabilidades de Cofres, Pociones y Cajas

### Cofre Normal (`_openChest` en `src/core/game.js`)
Aparece en salas del tesoro (desbloqueado), en el 55% de salas de combate (se desbloquea al despejarla) y ocasionalmente al romper cajas:

| Resultado | Probabilidad | Contenido |
|---|---:|---|
| **Arma Divina** | **30%** | Arma aleatoria escalada al bioma actual (abre modal comparativo). |
| **Poción de Vida** | **26%** | Frasco rojo en el suelo (`E` para beber: `+2 ♥`). |
| **Poción de Maná** | **24%** | Frasco violeta en el suelo (`E` para beber: `+85 ✦`). |
| **Lluvia de Maná y Esencia** | **20%** | 7 orbes de maná (`12 ✦` c/u) + fragmento de Esencia (`18 + 8 × bioma`). |

### Cofre de Jefe (`isBossChest === true`)
- Aparece siempre al derrotar a un Jefe Titán.
- **100% garantiza un Arma Divina** de nivel superior (`biomeIndex + 1`) + 4 orbes de maná extra.

### Cajas Destructibles (`damageCrate` en `src/entities/combat.js`)
- Tienen `28 HP` y sirven como cobertura temporal. Al romperse:
  - **7%**: ¡Cofre Oculto! (cofre normal con botín aleatorio).
  - **18%**: Orbe de Vida (`+1 ♥`).
  - **75%**: 1 o 2 orbes de Maná (`+14 ✦` cada uno).

### Fuente Sagrada (Salas del Tesoro de pisos `X-3`)
- Un solo uso por piso (`E` para activar): restaura **`+2 ♥` de Vida**, rellena el **Escudo al máximo** y otorga **`+80 ✦` de Maná**.
