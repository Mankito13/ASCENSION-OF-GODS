# ASCENSION OF GODS

**Ascension of Gods** es un action-RPG roguelike de mazmorras y arenas 3D con vista cenital (*top-down*) y combate *bullet hell*, ambientado en un panteón mítico 100% original con estilo visual **low-poly cartoon facetado** y contornos oscuros uniformes. Está construido con módulos ES nativos, **Three.js** (vía CDN *import map*) y **Web Audio API**, sin imágenes, modelos ni archivos de audio externos.

## Características principales

- **8 Dioses jugables únicos**: *Kronar*, *Seleneira*, *Vulkanox*, *Zephyrion*, *Sylvana*, *Aetherion* (*Señor del Trueno*), *Nyxario* (*Tejedor de Sombras*, invocador de clones autónomos) y **Alchemion** (*Alquimista Rúnico*, estratega elemental que arroja por los aires en arco parabólico **Runas Inestables Forjadas** aleatorias 🔥/❄️/☠️/⚡ inmunes para sí mismo, exhibiendo 2 runas en sus hombros desde Nv. 4 y disparando doble frasco elemental recto con su arma forjada), cada uno con arma inicial gratuita en Nv. 1–4 (`0 ✦`), habilidad divina y pasiva propia, exhibidos en un **Santuario del Olimpo flotante** interactivo (arrastrable para rotar en 3D).
- **Progresión completa: Niveles 1–5 + Forja de Arma Nv. 5 + Ascensión Suprema**:
  - Sube de nivel con **Esencia Divina (`◈`)** (el Nivel 4 potencia la Habilidad Divina).
  - En Nivel 5 puedes **Forjar el Arma Especial**, evolucionando su rendimiento, modelo 3D exclusivo y pasándola a coste equilibrado de **`2–4 ✦` de maná** por disparo.
  - Al tener el Arma Nv. 5 forjada se desbloquea la **Ascensión Suprema (Forma Divina)** (`520 ◈`), que transforma el aspecto 3D del dios con corona/halo giratorio acorde a su arma, aumenta sus estadísticas y mejora el aspecto visual de sus disparos y habilidades.
- **Modo Endgame (Torre Infinita + Tormento I–V)**:
  - Se desbloquea al Ascender al menos 1 Dios a su Forma Suprema.
  - **Torre Infinita**: escalada sin fin por ciclos de 9 pisos con **re-sorteo dinámico de los 3 biomas al iniciar cada nuevo ciclo**, escalado creciente de enemigos, trampas, élites y récord de piso máximo.
  - **Niveles de Tormento I–V**: modificadores de dificultad acumulables aplicables a Campaña o Torre con hasta **+250% Esencia Divina** y Bendiciones de Jefe **Épicas+** en Tormento V.
- **6 Biomas Míticos y Cósmicos con Rutas Dinámicas (`8` combinaciones) y Oleadas por Sala (`1–4` rondas)**:
  - **2 biomas alternos por cada estrato** sorteados al azar al comenzar cada incursión (y re-sorteados cada 9 pisos en la Torre Infinita):
    - **Piso 1**: *Ruinas del Olimpo Solar* (**HELIOS-REX**) o *Cumbres Glaciares de Bóreas* (**BÓREAS-KRON**).
    - **Piso 2**: *Bosque de Esporas Élficas* (**MYCELIA**) o *Necrópolis de las Almas* (**THANATOS-REX**).
    - **Piso 3**: *Forja de Obsidiana Abisal* (**IGNIS-VORTEX**) o *Nexo Cibernético* (**OMEGA-PRIME**).
  - **48 enemigos temáticos** (`8` por bioma: 4 normales — Melee, Arquero, **Thrower parabólico** que bombardea sobre muros y **Saltador de saltos largos** que brinca sobre obstáculos — + **4 Élites**, incluyendo **Élites Thrower** con salvas triples de bombas y **Élites Saltadores** con anillo radial al aterrizar; los Saltadores de Glaciar ❄️, Bosque ☠️, Forja 🔥 y Nexo ⚡ llevan una **Runa Inestable incrustada** — **Sobrecargada** en los Élites — que parpadea `0.55s` y detona al morir), **6 Jefes Titanes multifase** y densidad elevada por oleada (`5–7`, `6–8` y `7–10` base).
  - Las salas de **Combate (`COMBAT`)** y **Portal (`PORTAL`)** generan progresivamente **`1–2` oleadas** (Piso 1), **`1–3`** (Piso 2) y **`2–4`** (Piso 3 / Torre Ciclo 2+) en puntos y cantidades distintas con anillos de aviso en el suelo antes de cada ronda.
  - Generación aleatoria de grafos conectados de `7–10` salas con minimapa con niebla de guerra, cierre de puertas en combate hasta limpiar todas las oleadas y persistencia del estado de cada sala visitada.
- **Economía exigente de Doble Moneda y Esencia Divina por Desempeño**:
  - **Monedas de Incursión (`🪙 ORO`)**: única moneda visible en el HUD y dropeada durante la partida para comprar en el Mercader del Olimpo; se reinicia a `0` al morir o terminar la run.
  - **Esencia Divina (`◈ ESENCIA`)**: **nunca cae como botín durante la partida**; se calcula con desglose transparente al finalizar la incursión según **enemigos derrotados (`×2 ◈`)**, **salas de combate/portal despejadas (`×12 ◈`)**, **Desafíos de Sangre (`×28 ◈`)**, **Cámaras de Élites (`×24 ◈`)**, **Jefes Titanes (`×75 ◈`)** y **bono de Victoria (`+120 ◈`) o Torre (`Piso × 15 ◈`)**, multiplicado por Dificultad, Tormento, Torre y *Sifón de Almas*.
  - **Arsenal de 64 Armas de Botín (32 Míticas + 32 Armas de Fuego — 16 Tipos × 4 Rarezas), Cadencias Equilibradas, Enfriamiento por Ranura y Golpe a `0` Maná**: catálogo completo con 1 arma `Común`, `Rara`, `Épica` y `Legendaria` por cada uno de los **8 tipos míticos** (*Pesada*, *Hoja Rápida*, *Precisión*, *Abanico*, *Rebote*, *Mortero*, *Haz Láser* y *Rayo Celestial*) y **8 tipos de Armas de Fuego modernas/tácticas** (*Pistola*, *SMG*, *Rifle*, *Francotirador*, *Escopeta*, *Lanzacohetes*, *Rifle Láser con rebote en muros* y *Cañón de Riel electromagnético*) con siluetas 3D low-poly y sonidos propios, **cadencias y retroceso equilibrados anti-spam**, **enfriamiento independiente por ranura visible en el HUD** (cambiar con `Q` no reinicia el enfriamiento) y **golpe cuerpo a cuerpo de emergencia gratuito (`0 ✦`, estilo *Soul Knight*)** cuando te quedas sin maná. Las armas de cofres, Mercader y salas especiales **caen siempre primero al suelo hacia el jugador** mostrando una **ficha resumida inferior** (nombre, rareza, tipo, stats con intervalo de disparo y `▲`/`▼`, y efecto); al pulsar `[E]`, entran automáticamente en tu mano libre o se intercambian directamente con el arma activa.
  - **Drops tácticos exigentes**: cajas destructibles con posibilidad de estar **vacías** (`38%`), soltar `2–8 ✦` maná (`26%`) o `2–6 🪙` monedas (`24%`); enemigos normales sueltan `0–4 🪙` y `0–4 ✦`, élites `0–7 🪙` y `0–7 ✦`, y los **Jefes Titanes garantizan `80–120 ✦` de maná y `25–45 🪙` monedas**.
- **Bendiciones Divinas por Incursión y 6 Salas Especiales Probabilísticas**:
  - **12 Bendiciones por incursión** elegidas 1 entre 3; los **Altares de Bendiciones de fin de nivel aparecen exactamente 5 veces por incursión** en los niveles **`1-2`**, **`1-3`**, **`2-2`**, **`2-3`** y **`3-2`** (y también pueden aparecer en Mercader, Altar de Riesgo o Desafío de Sangre).
  - **Mercader del Olimpo (`SHOP`, 58% por piso)**: acepta solo `🪙 ORO` con precios que inflan por profundidad de piso; con un 52% de probabilidad ofrece **1 única bendición al azar** visible por su icono sobre el pedestal (se adquiere directamente sin lista de elección).
  - **Altar de Riesgo (`ALTAR`, 48% por piso)**: *Pacto de Sangre Permanente* que reduce **`-1 ♥` tu Vida Máxima de forma irreversible** toda la run (`6 → 5 → 4...`) a cambio de grandes recompensas… o un `22%` de **no recibir nada**.
  - **Sala del Desafío de Sangre (`CHALLENGE`, 54% por piso)**: arena especial independiente que sella las puertas al entrar para enfrentar **`2–4` oleadas élite progresivas**; superarla premia con monedas extra y rueda Arma Épica/Legendaria (`42%`), Altar de Bendiciones Rara+ (`36%`) o **nada (`22%`)**.
  - **Cámara de Élites (`ELITE_TRAP`, 44% por piso)**: sala especial de alto riesgo con **100% enemigos Élite (`1–2` oleadas)** y **mayor densidad de trampas (`6–7` base)**; al superarla recompensa con **Vida (`20%`), Arma (`24%`), Monedas (`20%`), Maná (`20%`) o Nada (`16%`)**.
  - **Cámara de Maná (`MANA_ROOM`, 42% por piso)** y **Cámara de Oro (`GOLD_ROOM`, 42% por piso)**: salas seguras sin enemigos ni trampas que albergan monumentos destructibles — un **Cristal de Maná** (`110 HP`, suelta **`80–180 ✦`**) y una **Estatua de Oro** (`120 HP`, suelta **`20–50 🪙`**).
- **4 Estados Elementales Unificados con VFX 3D animados y fichas en HUD**:
  - **🔥 Quemadura**: daño periódico por ticks (enemigos `9/0.6s`, jefes `10/0.6s`, jugador `-1` impacto cada `1.5s` Escudo→Vida) con llamas orbitando al personaje.
  - **❄️ Escarcha → 🧊 Congelación**: 1–2 cargas ralentizan; la **3ª carga** (o detonación cercana de Runa de Hielo) congela al objetivo en un bloque translúcido impidiendo moverse y atacar, **mientras sigue recibiendo todo el daño**.
  - **☠️ Envenenamiento + Fuego Amigo (`6.0s`)**: ticks tóxicos (solo Escudo en el jugador, sin matar HP directo) + **confusión de aliados**: enemigos envenenados atacan a sus propios aliados/jefe, y el dios envenenado puede dañar a sus propios clones/invocaciones.
  - **⚡ Electrocución → Rooteo**: 1–3 cargas electrifican; la **4ª carga** rootea al objetivo en una jaula de rayos impidiendo moverse o usar dash/salto, **pero permitiéndole seguir apuntando y disparando**.
- **19 Trampas interactivas (7 generales + 2 exclusivas por cada uno de los 6 biomas)**:
  - **Generales clásicas**: *Baldosas de Pinchos*, *Tótem Lanzadardos* (con paleta por bioma) y *Runa Explosiva*.
  - **4 Runas Inestables elementales (aparecen en todos los biomas y se activan EXCLUSIVAMENTE al recibir daño)**: *Runa de Fuego* (empuje + quemadura + charco de fuego `6s`), *Runa de Hielo* (congela cerca + 6 pinchos de hielo en `60°`), *Runa de Veneno* (nube tóxica `5.5s` con veneno `6s` y fuego amigo) y *Runa de Trueno* (tormenta de rayos desde el cielo `4.2s` que acumula cargas hasta rootear).
  - **Exclusivas por bioma**: *Obelisco Solar* y *Sello de Rayo Celestial* (Olimpo), *Cristal de Ventisca* y *Sello de Estalagmita* (Cumbres Glaciares), *Vaina de Esporas* y *Raíces Espinosas* (Bosque), *Lápida Maldita* y *Manos de la Tumba* (Necrópolis), *Géiser de Magma* y *Sierra de Obsidiana* (Forja), *Emisor Láser Dual* y *Mina de Pulso EMP* (Nexo Cibernético).
  - Dañan y aplican estados tanto al jugador como a enemigos y clones; 12 tipos son destructibles, aparecen en **mayor densidad en las Cámaras de Élites**, pueden **aparecer de forma aleatoria (`65%`) al comenzar nuevas oleadas** (Oleadas 2–4), y las trampas ambientales/mecánicas y Runas Inestables permanecen activas tras limpiar la sala.
- **Game Feel, legibilidad en combate y 60 FPS**:
  - Halos hostiles en proyectiles enemigos, telegraph de suelo en embestidas de jefes, marcas de fase `30%/60%` en barra de jefe, micro *hit-stop*, destellos de disparo, rotura de escudo cristalina, pulso de vida crítica y racha de bajas rápidas (`🔥 ×N RACHA`), todo sobre Web Audio procedural y *object pooling*.

## Documentación técnica, diseño y lore

Toda la especificación detallada del juego (lore oficial, dioses, 6 biomas, 48 enemigos, 6 jefes, economía de doble moneda, 64 armas, 4 estados elementales, bendiciones, salas especiales, endgame, game feel, 19 trampas y arquitectura técnica) está registrada en la carpeta [`docs/`](./docs/README.md):

- [Índice de documentación (`docs/README.md`)](./docs/README.md)
- [Crónicas del Panteón — Lore Oficial (`docs/lore.md`)](./docs/lore.md)
- [Dioses, progresión y Ascensión Suprema (`docs/dioses.md`)](./docs/dioses.md)
- [Biomas, generación de pisos, enemigos y jefes (`docs/biomas-y-enemigos.md`)](./docs/biomas-y-enemigos.md)
- [Armas, estados elementales, economía de doble moneda, cofres y botín (`docs/armas-y-botin.md`)](./docs/armas-y-botin.md)
- [Bendiciones por incursión y Salas Especiales (`docs/bendiciones-y-salas-especiales.md`)](./docs/bendiciones-y-salas-especiales.md)
- [Modo Endgame (Torre Infinita + Tormento I–V) y Game Feel (`docs/endgame-y-game-feel.md`)](./docs/endgame-y-game-feel.md)
- [Sistema de trampas generales, Runas Inestables y por bioma (`docs/trampas.md`)](./docs/trampas.md)
- [Arquitectura, arte procedural, audio y persistencia (`docs/arquitectura-y-estilo.md`)](./docs/arquitectura-y-estilo.md)

## Estructura del proyecto

```text
ASCENSION-OF-GODS/
├── index.html
├── README.md
├── docs/
│   ├── README.md
│   ├── arquitectura-y-estilo.md
│   ├── armas-y-botin.md
│   ├── bendiciones-y-salas-especiales.md
│   ├── biomas-y-enemigos.md
│   ├── dioses.md
│   ├── endgame-y-game-feel.md
│   ├── lore.md
│   └── trampas.md
├── styles/
│   └── main.css
└── src/
    ├── main.js
    ├── audio/
    │   └── soundEngine.js
    ├── core/
    │   ├── constants.js
    │   ├── game.js
    │   ├── geometry.js
    │   ├── input.js
    │   ├── math.js
    │   ├── pool.js
    │   ├── storage.js
    │   └── textures.js
    ├── data/
    │   ├── blessings.js
    │   ├── enemies.js
    │   ├── gods.js
    │   └── weapons.js
    ├── entities/
    │   ├── bossAI.js
    │   ├── combat.js
    │   ├── enemiesAI.js
    │   ├── models.js
    │   ├── player.js
    │   └── statusEffects.js
    ├── ui/
    │   ├── hud.js
    │   ├── screens.js
    │   └── touchControls.js
    └── world/
        ├── biomes.js
        ├── dungeon.js
        ├── floorMap.js
        ├── sanctuary.js
        └── traps.js
```

## Cómo ejecutarlo en local

Debido al uso de módulos ES nativos (`<script type="module">`), el juego debe servirse desde un servidor HTTP local (no abriendo `file://` directamente).

### Opción 1: Python 3
```bash
python3 -m http.server 8080
```

### Opción 2: Node.js (`npx serve`)
```bash
npx serve -l 8080
```

Luego abre en Chrome o cualquier navegador moderno:
```text
http://localhost:8080
```

## Controles

- **WASD / Flechas**: mover al dios.
- **Ratón + Clic Izquierdo**: clic rápido para disparo con autoapuntado; mantener pulsado para apuntado manual con previsualización en el suelo.
- **Clic Derecho / Espacio**: activar Habilidad Divina.
- **Q / Tab / Rueda del ratón / 1-2**: intercambiar entre las 2 armas equipadas.
- **1 / 2 / 3** *(en Altar de Bendiciones)*: seleccionar rápidamente una de las 3 bendiciones.
- **E / F**: abrir cofres, comprar en el Mercader del Olimpo (`🪙`), activar Altares de Bendiciones y de Riesgo, beber pociones del suelo, tomar o intercambiar armas caídas al instante, activar fuentes sagradas o entrar en portales.
- **Esc**: menú de pausa / cerrar modal.
- **Táctil**: controles virtuales adaptativos automáticos en pantallas táctiles.