# ASCENSION OF GODS

**Ascension of Gods** es un action-RPG roguelike de mazmorras y arenas 3D con vista cenital (*top-down*) y combate *bullet hell*, ambientado en un panteón mítico 100% original con estilo visual **low-poly cartoon facetado** y contornos oscuros uniformes. Está construido con módulos ES nativos, **Three.js** (vía CDN *import map*) y **Web Audio API**, sin imágenes, modelos ni archivos de audio externos.

## Características principales

- **🏛️ Lobby 3D Jugable — *El Gran Salón del Panteón* (estilo *Soul Knight*)**:
  - La pantalla de título conserva el pedestal flotante del Santuario con dioses aleatorios; al pulsar **JUGAR** entras al **Gran Salón del Panteón** construido con la arquitectura y paleta solar del pedestal olímpico (mármol marfil, arena dorada, columnas estriadas y braseros vivos).
  - **Flujo en 2 fases (Opción A)**: al entrar observas una **vista panorámica** con los **8 Dioses** distribuidos en sus estaciones temáticas (*Alchemion* aguarda sellado como estatua de piedra `🔒` hasta conquistar Tier 4). Al hacer clic en un dios (en 3D o en la barra inferior) la cámara se acerca a su ficha (estadísticas, kits y mejoras **Nv. 1 → 5**); al confirmarlo pasas a **modo libre (`WASD`)** para caminar, probar armas/habilidades con recarga rápida e interactuar (`[E]`) con todas las estaciones del Salón.
  - **Estación de Forja — El Forjador Supremo de los Dioses (`🔨`)**: las evoluciones de **Arma Nv. 5 (`360 ◈`)** y **Armadura / Ascensión Suprema (`520 ◈`)** requieren caminar hasta el Forjador (`"🔨 Visita al Forjador Supremo en el Salón"`). Al mejorar, se desata una **cinemática 3D en vivo**: el Forjador golpea su Yunque Rúnico con un gran estruendo y **cae un rayo celestial del color del arma/dios sobre tu personaje**, mostrando su evolución instantánea en tiempo real.
  - **Estatua de la Plegaria (`🗿`, Desbloqueo + 5 Niveles)**: estatua comprable (`100 ◈` → Base Nv. 0) y mejorable 5 veces con Esencia Divina (`140 / 200 / 280 / 380 / 500 ◈`) cuyo modelo 3D evoluciona hasta coronarse con un halo solar dorado. Ofrece **1 plegaria gratuita antes de cada incursión** (sin re-tirar hasta entrar a una run): invoca un rayo del cielo y genera **1 arma aleatoria de entre las 64 existentes** con ficha comparativa inferior (`▲`/`▼`) que llevas equipada al cruzar el Portal. Sus probabilidades escalan desde `100% Común` (Base) hasta **`28% Común · 44% Rara · 26% Épica · 2% Legendaria` en Nv. 5**.
  - **🌿 Jardín de Mascotas y 4 Mascotas Míticas Compañeras (`src/data/pets.js`, `src/entities/pet.js`)**: cruzando el **Arco Oeste abierto** del Salón accedes a una **isla flotante de jardín místico** con flora mágica, estanque de loto, luciérnagas y el **🌳 Árbol Sagrado del Despertar**. Las **4 mascotas** (*🔥 Pirofénix*, *🦉 Aureobúho*, *🐢 Quelonio* y *🐺 Cerberito*) descansan dispersas como **estatuas de piedra selladas (`1000 ◈` c/u)**; al despertarlas **cae un rayo celestial** revelando su verdadera forma 3D viva. Cada mascota cuenta con **5 niveles (`120 / 220 / 360 / 520 ◈`)**, corona dorada en Nv. 5, **ataques tácticos espaciados (`3.5–6.2 s`)** y **vida táctica (`3–5 ♥`, Opción B)**: al quedarse sin vida adopta su **forma única de descanso** (*🥚 Huevo de Brasas*, *🪶 Nido de Plumas Rúnicas*, *🛡️ Caparazón Sellado*, *💤 Siesta Tricéfala*) hasta la siguiente sala. Al alcanzar **Nv. 5**, el **🌳 Árbol Sagrado** permite despertar su **Habilidad de Descanso (`600 ◈`)** (*Eclosión Fénix*, *Lluvia de Sabiduría*, *Égida Glacial* y *Aullido del Inframundo*).
  - **🎯 Galería de Tiro y Armería (Ala Este abierta — `src/world/lobby.js`, `src/ui/weaponThumbnails.js`)**: cruzando el **Arco Este abierto (`🎯 GALERÍA DE TIRO`)** accedes a una **isla flotante de armería y campo de tiro** que reúne al **🎯 Gólem de Pruebas de Mármol** (indestructible, con autoapuntado solo de cerca), al **🏪 Mercader del Olimpo** (hablar directamente sigue dando consejos, y frente a su mostrador exhibe **2 armas al azar renovadas en cada entrada al Lobby** comprables con Esencia según rareza: `Común 45 ◈ · Rara 90 ◈ · Épica 160 ◈ · Legendaria 280 ◈`; si tienes una mano libre se equipa al instante, si no cae al suelo y te la llevas al entrar a la run), el **📖 Códice de Armas** (catálogo de las **80 armas** — 64 de botín + 16 armas de dioses — agrupadas por las 16 categorías, ordenadas por rareza y alfabéticamente, con siluetas negras `????` en `0/10`, revelación progresiva `1/10 → 3/10 → 6/10 → 10/10` contando máximo `+1` por incursión y borde luminoso por rareza al llegar a `10/10`; las armas iniciales de dioses desbloqueados — y sus versiones legendarias Nv. 5 al forjarlas — aparecen en cofres/incursiones y muestran toda su ficha al instante) y la **🔨 Mesa de Forja de Armas · Próximamente**.
  - **Estaciones completas del Salón**: **Portal de Campaña Norte (`⛩`)**, **Pedestal de Dificultad y Tormento I–V (`🔥`)** (tiñe en vivo el fuego de los braseros del Salón), **Obelisco de la Torre Infinita (`🗼`)**, **Estación del Forjador Supremo (`🔨`)**, **Estatua de la Plegaria (`🗿`)**, **Tablón de Crónicas del Panteón (`📜`)**, **Puente Oeste abierto al 🌿 Jardín de Mascotas** y **Puente Este abierto a la 🎯 Galería de Tiro**.
- **8 Dioses jugables únicos**: *Kronar*, *Seleneira*, *Vulkanox*, *Zephyrion*, *Sylvana*, *Aetherion* (*Señor del Trueno*), *Nyxario* (*Tejedor de Sombras*, invocador de clones autónomos) y **Alchemion** (*Alquimista Rúnico*, **dios secreto bloqueado `🔒` hasta conquistar el Bioma Tier 4**; estratega elemental que arroja por los aires en arco parabólico **Runas Inestables Forjadas** aleatorias 🔥/❄️/☠️/⚡ inmunes para sí mismo, exhibiendo 2 runas en sus hombros desde Nv. 4 y disparando doble frasco elemental recto con su arma forjada), cada uno con arma inicial gratuita en Nv. 1–4 (`0 ✦`), habilidad divina y pasiva propia.
- **Progresión completa: Niveles 1–5 + Forja de Arma Nv. 5 + Ascensión Suprema**:
  - Sube de nivel (**Nv. 1 → 5**) con **Esencia Divina (`◈`)** desde la ficha del Dios en el Salón (el Nivel 4 potencia la Habilidad Divina).
  - En Nivel 5 visita al **Forjador Supremo** para **Forjar el Arma Especial (`360 ◈`)**, evolucionando su rendimiento, modelo 3D exclusivo y pasándola a coste equilibrado de **`2–4 ✦` de maná** por disparo.
  - Al tener el Arma Nv. 5 forjada, regresa al **Forjador Supremo** para desbloquear la **Ascensión Suprema (Forma Divina)** (`520 ◈`), que transforma el aspecto 3D del dios con corona/halo giratorio acorde a su arma, aumenta sus estadísticas y mejora el aspecto visual de sus disparos y habilidades.
- **Modo Endgame (Bioma Secreto Tier 4 + Torre Infinita + Tormento I–V)**:
  - **⚗️ Bioma Secreto Tier 4 (*El Crisol Fracturado*, `4-1` a `4-3`)**: se desbloquea al completar la Campaña (`3-3`) tanto en **Normal** como en **Difícil**. Una vez activo, derrotar al Titán de `3-3` abre **dos portales simultáneos**: salir con Victoria Normal (**✨ Portal de Ascensión**) o arriesgar tu victoria cruzando la **⚗️ Grieta del Crisol** para enfrentar a los 2 Minijefes exclusivos (*Ignis-Glacies* en `4-1` y *Veno-Volt* en `4-2`) y al Jefe Final **PRISMA-ALCHEMOS (`4-3`)**, logrando **👑 Victoria Suprema del Crisol**, **`+250 ◈`** de bono base y el **desbloqueo permanente de ALCHEMION**.
  - **Torre Infinita**: se desbloquea al Ascender al menos 1 Dios; escalada sin fin por ciclos de **9 pisos** (ampliados a **12 pisos** al desbloquear Tier 4, ubicando *El Crisol Fracturado* en los Pisos `10–12` de cada ciclo) con re-sorteo dinámico de biomas y récord de piso máximo.
  - **Niveles de Tormento I–V**: modificadores de dificultad acumulables aplicables a Campaña o Torre con hasta **+250% Esencia Divina** y Bendiciones de Jefe **Épicas+** en Tormento V.
- **10 Biomas Míticos, Cósmicos, Imperiales y Secretos con Rutas Dinámicas (`27` combinaciones + Tier 4) y Oleadas por Sala (`1–4` rondas)**:
  - **3 biomas alternos por cada estrato estándar** sorteados al azar al comenzar cada incursión y re-sorteados en cada nuevo ciclo de la **Torre Infinita** (más el **Bioma Secreto Tier 4**):
    - **Piso 1**: *Ruinas del Olimpo Solar* (**HELIOS-REX**), *Cumbres Glaciares de Bóreas* (**BÓREAS-KRON**) o **🏜️ *Dunas y Pirámides de Anubis*** (**ANUBIS-KHEP**).
    - **Piso 2**: *Bosque de Esporas Élficas* (**MYCELIA**), *Necrópolis de las Almas* (**THANATOS-REX**) o **🔱 *Abismo de Atlántida*** (**THALASSOS-KRAKEN**).
    - **Piso 3**: *Forja de Obsidiana Abisal* (**IGNIS-VORTEX**), *Nexo Cibernético* (**OMEGA-PRIME**) o **⛩️ *Santuario de la Luna Carmesí*** *(Japón Mítico — **primer bioma con 2 Jefes Finales aleatorios `50% / 50%`**: 🦁 **KOMAINU-JADE, León Guardián** o 🐉 **RYŪJIN-KAZE, Dragón Imperial**, tanto en Campaña `3-3` como en Torre Infinita)*.
    - **Piso 4 Secreto (Tier 4)**: **⚗️ El Crisol Fracturado** (**IGNIS-GLACIES**, **VENO-VOLT** y **PRISMA-ALCHEMOS**).
  - **80 enemigos temáticos** (`8` por bioma: 4 normales — Melee, Arquero, **Thrower parabólico** y **Saltador de saltos largos** — + **4 Élites**, incluyendo **Élites Thrower**, **Élites Saltadores**, los **Portarrunas Prismáticos** del Crisol que mutan de elemento al saltar y las **Runas Inestables Sobrecargadas**), **10 Jefes Titanes + 2 Minijefes y Jefe Final Tier 4 (`13` totales)** y densidad elevada por oleada (`5–7`, `6–8`, `7–10` y **`8–11`** base en Tier 4).
  - Las salas de **Combate (`COMBAT`)** y **Portal (`PORTAL`)** generan progresivamente **`1–2` oleadas** (Piso 1), **`1–3`** (Piso 2), **`2–4`** (Piso 3 / Torre Ciclo 2+) y **`3–4`** en Tier 4 en puntos y cantidades distintas con anillos de aviso en el suelo antes de cada ronda.
  - Generación aleatoria de grafos conectados de `7–10` salas con minimapa con niebla de guerra, cierre de puertas en combate hasta limpiar todas las oleadas y persistencia del estado de cada sala visitada.
- **Economía exigente de Doble Moneda y Esencia Divina por Desempeño**:
  - **Monedas de Incursión (`🪙 ORO`)**: única moneda visible en el HUD y dropeada durante la partida para comprar en el Mercader del Olimpo; se reinicia a `0` al morir o terminar la run.
  - **Esencia Divina (`◈ ESENCIA`)**: **nunca cae como botín durante la partida**; se calcula con desglose transparente al finalizar la incursión según **enemigos derrotados (`×2 ◈`)**, **salas de combate/portal despejadas (`×12 ◈`)**, **Desafíos de Sangre (`×28 ◈`)**, **Cámaras de Élites (`×24 ◈`)**, **Jefes y Minijefes (`×75 ◈`)**, **bono de Victoria (`+120 ◈`) / Torre (`Piso × 15 ◈`)** y **bono Tier 4 (`+250 ◈`)**, multiplicado por Dificultad, Tormento, Torre y *Sifón de Almas*.
  - **Arsenal de 64 Armas de Botín (32 Míticas + 32 Armas de Fuego — 16 Tipos × 4 Rarezas), Empuje Explosivo de Cohetes y Morteros, Cadencias Equilibradas y Golpe a `0` Maná**: catálogo completo con 1 arma `Común`, `Rara`, `Épica` y `Legendaria` por cada uno de los **8 tipos míticos** (*Pesada*, *Hoja Rápida*, *Precisión*, *Abanico*, *Rebote*, *Mortero*, *Haz Láser* y *Rayo Celestial*) y **8 tipos de Armas de Fuego modernas/tácticas** (*Pistola*, *SMG*, *Rifle*, *Francotirador*, *Escopeta*, *Lanzacohetes*, *Rifle Láser con rebote en muros* y *Cañón de Riel electromagnético*) con siluetas 3D low-poly y sonidos propios, **sistema físico de empuje/knockback radial fuerte en Lanzacohetes y Morteros** (con salto de lanzamiento, interrupción de ataques, resistencia por peso en Élites/Jefes, chip `💨 Empuje` en la ficha y empuje sutil en el resto de armas de área), **cadencias y retroceso equilibrados anti-spam**, **enfriamiento independiente por ranura visible en el HUD** (cambiar con `Q` no reinicia el enfriamiento) y **golpe cuerpo a cuerpo de emergencia gratuito (`0 ✦`, estilo *Soul Knight*)** cuando te quedas sin maná. Las armas de cofres, Mercader y salas especiales **caen siempre primero al suelo hacia el jugador** mostrando una **ficha resumida inferior** (nombre, rareza, tipo, stats con intervalo de disparo, `💨 Empuje` y `▲`/`▼`, y efecto); al pulsar `[E]`, entran automáticamente en tu mano libre o se intercambian directamente con el arma activa.
  - **Drops tácticos exigentes**: cajas destructibles con posibilidad de estar **vacías** (`38%`), soltar `2–8 ✦` maná (`26%`) o `2–6 🪙` monedas (`24%`); enemigos normales sueltan `0–4 🪙` y `0–4 ✦`, élites `0–7 🪙` y `0–7 ✦`, y los **Jefes y Minijefes garantizan `80–120 ✦` de maná y `25–45 🪙` monedas**.
- **Bendiciones Divinas por Incursión y 6 Salas Especiales Probabilísticas**:
  - **22 Bendiciones por incursión** disponibles en todos los modos y biomas con tasas exactas por rareza (**`57% Común · 30% Rara · 10% Épica · 3% Legendaria`**), incluyendo **5 inmunidades elementales** (Fuego/Lava, Escarcha/Hielo, Veneno/Fuego Amigo, Rayo/Rooteo y *Égida Prismática*), *Pólvora Divina*, *Resonancia Elemental*, *Favor de Midas*, *Ojo del Verdugo* y *Velo del Fénix* (`1×` resurrección). Los **Altares de Bendiciones de fin de nivel** aparecen al completar `1-2`, `1-3`, `2-2`, `2-3`, `3-2` y tras derrotar los Minijefes `4-1` y `4-2` (**Altar del Crisol** con **1 inmunidad elemental garantizada**, nunca al entrar a `4-1`), además de Mercader, Altar de Riesgo y Desafío de Sangre.
  - **Mercader del Olimpo (`SHOP`, 58% por piso)**: acepta solo `🪙 ORO` con precios que inflan por profundidad de piso; con un 52% de probabilidad ofrece **1 única bendición al azar** visible por su icono sobre el pedestal (se adquiere directamente sin lista de elección).
  - **Altar de Riesgo (`ALTAR`, 48% por piso)**: *Pacto de Sangre Permanente* que reduce **`-1 ♥` tu Vida Máxima de forma irreversible** toda la run (`6 → 5 → 4...`) a cambio de grandes recompensas… o un `22%` de **no recibir nada**.
  - **Sala del Desafío de Sangre (`CHALLENGE`, 54% por piso)**: arena especial independiente que sella las puertas al entrar para enfrentar **`2–4` oleadas élite progresivas**; superarla premia con monedas extra y rueda Arma Épica/Legendaria (`42%`), Altar de Bendiciones Rara+ (`36%`) o **nada (`22%`)**.
  - **Cámara de Élites (`ELITE_TRAP`, 44% por piso)**: sala especial de alto riesgo con **100% enemigos Élite (`1–2` oleadas)** y **mayor densidad de trampas (`6–8` base)**; al superarla recompensa con **Vida (`20%`), Arma (`24%`), Monedas (`20%`), Maná (`20%`) o Nada (`16%`)**.
  - **Cámara de Maná (`MANA_ROOM`, 42% por piso)** y **Cámara de Oro (`GOLD_ROOM`, 42% por piso)**: salas seguras sin enemigos ni trampas que albergan monumentos destructibles — un **Cristal de Maná** (`110 HP`, suelta **`80–180 ✦`**) y una **Estatua de Oro** (`120 HP`, suelta **`20–50 🪙`**).
- **4 Estados Elementales Unificados con VFX 3D animados y fichas en HUD**:
  - **🔥 Quemadura**: daño periódico por ticks (enemigos `9/0.6s`, jefes `10/0.6s`, jugador `-1` impacto cada `1.5s` Escudo→Vida) con llamas orbitando al personaje.
  - **❄️ Escarcha → 🧊 Congelación**: 1–2 cargas ralentizan; la **3ª carga** (o detonación cercana de Runa de Hielo) congela al objetivo en un bloque translúcido impidiendo moverse y atacar, **mientras sigue recibiendo todo el daño**.
  - **☠️ Envenenamiento + Fuego Amigo (`6.0s`)**: ticks tóxicos (solo Escudo en el jugador, sin matar HP directo) + **confusión de aliados**: enemigos envenenados atacan a sus propios aliados/jefe, y el dios envenenado puede dañar a sus propios clones/invocaciones.
  - **⚡ Electrocución → Rooteo**: 1–3 cargas electrifican; la **4ª carga** rootea al objetivo en una jaula de rayos impidiendo moverse o usar dash/salto, **pero permitiéndole seguir apuntando y disparando**.
- **27 Trampas interactivas (7 generales + 2 exclusivas por cada uno de los 10 biomas)**:
  - **Generales clásicas**: *Baldosas de Pinchos*, *Tótem Lanzadardos* (con paleta por bioma) y *Runa Explosiva*.
  - **4 Runas Inestables elementales (aparecen en todos los biomas y se activan EXCLUSIVAMENTE al recibir daño)**: *Runa de Fuego*, *Runa de Hielo*, *Runa de Veneno* y *Runa de Trueno*.
  - **Exclusivas por bioma**: *Obelisco Solar* y *Sello de Rayo Celestial* (Olimpo), *Cristal de Ventisca* y *Sello de Estalagmita* (Cumbres Glaciares), ***Obelisco Escarabajo* y *Vórtice de Arena Movediza* (Dunas de Anubis)**, *Vaina de Esporas* y *Raíces Espinosas* (Bosque), *Lápida Maldita* y *Manos de la Tumba* (Necrópolis), ***Torreta de Perla Abisal* y *Géiser Abisal* (Atlántida)**, *Géiser de Magma* y *Sierra de Obsidiana* (Forja), *Emisor Láser Dual* y *Mina de Pulso EMP* (Nexo Cibernético), ***Linterna Kitsune* y *Sello de Shurikens* (Santuario Carmesí)**, y en **Tier 4 (*El Crisol Fracturado*)**: **Pilar Catalizador de Runas** (detona en cadena todas las Runas Inestables en `5.5m`) y **Fisura de Flujo Elemental** (rota 🔥 → ❄️ → ☠️ → ⚡).
  - Dañan y aplican estados tanto al jugador como a enemigos y clones; **16 tipos son destructibles**, aparecen en **mayor densidad en las Cámaras de Élites y en Tier 4**, pueden **aparecer de forma aleatoria (`65%`) al comenzar nuevas oleadas** (Oleadas 2–4), y las trampas ambientales/mecánicas y Runas Inestables permanecen activas tras limpiar la sala.
- **Game Feel, legibilidad en combate y 60 FPS**:
  - Halos hostiles en proyectiles enemigos, telegraph de suelo en embestidas y saltos sísmicos de jefes, marcas de fase `30%/60%` en barra de jefe, micro *hit-stop*, destellos de disparo, rotura de escudo cristalina, pulso de vida crítica y racha de bajas rápidas (`🔥 ×N RACHA`), todo sobre Web Audio procedural y *object pooling*.

## Documentación técnica, diseño y lore

Toda la especificación detallada del juego (lore oficial, dioses, 10 biomas incluyendo Tier 4 Secreto y Japón Mítico de doble jefe, 80 enemigos, 13 jefes/minijefes, economía de doble moneda, 64 armas + 16 armas de dioses, 4 estados elementales, 22 bendiciones, salas especiales, endgame, game feel, 27 trampas y arquitectura técnica) está registrada en la carpeta [`docs/`](./docs/README.md):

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
    │   ├── pets.js
    │   └── weapons.js
    ├── entities/
    │   ├── bossAI.js
    │   ├── combat.js
    │   ├── enemiesAI.js
    │   ├── models.js
    │   ├── pet.js
    │   ├── player.js
    │   └── statusEffects.js
    ├── ui/
    │   ├── hud.js
    │   ├── screens.js
    │   ├── touchControls.js
    │   └── weaponThumbnails.js
    └── world/
        ├── biomes.js
        ├── dungeon.js
        ├── floorMap.js
        ├── lobby.js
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
- **Móvil / Táctil (adaptación nativa)**: detección automática de teléfonos/tablets con aviso de **modo horizontal obligatorio** (pausa segura en vertical), **mirada inteligente** hacia la dirección de movimiento (sin cursor), **stick izquierdo flotante**, **ataque híbrido estilo *Brawl Stars* / *Soul Knight*** (tap/mantener = Auto-Aim; arrastrar = apuntado manual 360° con control proporcional de distancia y previsualización en el suelo para Morteros, Rayos, Cohetes, Francotiradores y Railguns + cancelar volviendo al centro), **Habilidad Divina (`⚡`) con tap inteligente o arrastrar para apuntar**, botón contextual de interacción (`ABRIR`, `EQUIPAR`, `PORTAL`, `HABLAR`), HUD compacto libre de solapes y selector **Controles (`Auto` / `📱 Táctil` / `🖱️ PC`)** en Pausa.