# ASCENSION OF GODS

**Ascension of Gods** es un action-RPG roguelike de mazmorras y arenas 3D con vista cenital (*top-down*) y combate *bullet hell*, ambientado en un panteón mítico 100% original con estilo visual **low-poly cartoon facetado** y contornos oscuros uniformes. Está construido con módulos ES nativos, **Three.js** empaquetado **100% offline con Vite 6** (y *import map* de respaldo para servidor estático) y **Web Audio API**, listo para **Android (Google Play Store)**, **Web** y futuras versiones **Steam / Epic**.

## Características principales

- **🏛️ Lobby 3D Jugable — *El Gran Salón del Panteón* (estilo *Soul Knight*)**:
  - La pantalla de título conserva el pedestal flotante del Santuario con dioses aleatorios; al pulsar **JUGAR** entras al **Gran Salón del Panteón** construido con la arquitectura y paleta solar del pedestal olímpico (mármol marfil, arena dorada, columnas estriadas y braseros vivos).
  - **Flujo en 2 fases (Opción A)**: al entrar observas una **vista panorámica** con los **10 Dioses** distribuidos en sus estaciones temáticas (*Aurelius* inicia desbloqueado gratis; los otros 9 aguardan como estatuas de piedra `🔒` que emanan auras/partículas doradas ⚡ en cuanto cumples sus hazañas y tienes la Esencia necesaria, despertando con cinemática de acercamiento y rayo estilo Forja). Al hacer clic en un dios (en 3D o en la barra inferior) la cámara se acerca a su ficha (estadísticas, kits y mejoras **Nv. 1 → 5**); al confirmarlo pasas a **modo libre (`WASD` / Stick / Mando)** para caminar, probar armas/habilidades con recarga rápida e interactuar (`[E]` / botón `X` en mando) con todas las estaciones del Salón.
  - **Estación de Forja — El Forjador Supremo de los Dioses (`🔨`)**: las evoluciones de **Arma Nv. 5 (`4000 ◈`)** y **Armadura / Ascensión Suprema (`4500 ◈`)** requieren caminar hasta el Forjador (`"🔨 Visita al Forjador Supremo en el Salón"`). Al mejorar, se desata una **cinemática 3D en vivo**: el Forjador golpea su Yunque Rúnico con un gran estruendo y **cae un rayo celestial del color del arma/dios sobre tu personaje**, mostrando su evolución instantánea en tiempo real.
  - **Estatua de la Plegaria (`🗿`, Desbloqueo + 5 Niveles + Plegaria Extra)**: estatua comprable (`100 ◈` → Base Nv. 0) y mejorable 5 veces con Esencia Divina (`140 / 200 / 280 / 380 / 500 ◈`) cuyo modelo 3D evoluciona hasta coronarse con un halo solar dorado. Ofrece **1 plegaria gratuita antes de cada incursión** (y opción de **Plegaria Extra** vía anuncio recompensado o instantánea con Pase Sin Anuncios, `2×/día`): invoca un rayo del cielo y genera **1 arma aleatoria de entre las 64 existentes** con ficha comparativa inferior (`▲`/`▼`) que llevas equipada al cruzar el Portal. Sus probabilidades escalan desde `100% Común` (Base) hasta **`28% Común · 44% Rara · 26% Épica · 2% Legendaria` en Nv. 5**.
  - **🛒 Puesto Físico 3D — *Bazar del Panteón* + Botón Rápido `🛒 Tienda`**: el puesto comercial 3D del Tesorero del Olimpo se alza en el ala este del Gran Salón (clickable desde la vista panorámica e interactuable con **`[E]`** al caminar), sincronizado con el botón superior **`🛒 Tienda`** (con indicador rojo de Cofre Diario / Buzón).
  - **🌿 Jardín de Mascotas y 4 Mascotas Míticas Compañeras (`src/data/pets.js`, `src/entities/pet.js`)**: cruzando el **Arco Oeste abierto** del Salón accedes a una **isla flotante de jardín místico** con flora mágica, estanque de loto, luciérnagas y el **🌳 Árbol Sagrado del Despertar**. Las **4 mascotas** (*🔥 Pirofénix*, *🦉 Aureobúho*, *🐢 Quelonio* y *🐺 Cerberito*) descansan dispersas como **estatuas de piedra selladas (`1000 ◈` c/u)**; al despertarlas **cae un rayo celestial** revelando su verdadera forma 3D viva. Cada mascota cuenta con **5 niveles (`120 / 220 / 360 / 520 ◈`)**, corona dorada en Nv. 5, **ataques tácticos espaciados (`3.5–6.2 s`)** y **vida táctica (`3–5 ♥`, Opción B)**: al quedarse sin vida adopta su **forma única de descanso** (*🥚 Huevo de Brasas*, *🪶 Nido de Plumas Rúnicas*, *🛡️ Caparazón Sellado*, *💤 Siesta Tricéfala*) hasta la siguiente sala. Al alcanzar **Nv. 5**, el **🌳 Árbol Sagrado** permite despertar su **Habilidad de Descanso (`600 ◈`)** (*Eclosión Fénix*, *Lluvia de Sabiduría*, *Égida Glacial* y *Aullido del Inframundo*).
  - **🎯 Galería de Tiro y Armería (Ala Este abierta — `src/world/lobby.js`, `src/ui/weaponThumbnails.js`)**: cruzando el **Arco Este abierto (`🎯 GALERÍA DE TIRO`)** accedes a una **isla flotante de armería y campo de tiro** que reúne al **🎯 Gólem de Pruebas de Mármol** (indestructible, con autoapuntado solo de cerca), al **🏪 Mercader del Olimpo** (hablar directamente sigue dando consejos, y frente a su mostrador exhibe **2 armas al azar renovadas en cada entrada al Lobby** comprables con Esencia según rareza: `Común 45 ◈ · Rara 90 ◈ · Épica 160 ◈ · Legendaria 280 ◈`), el **📖 Códice de Armas** (catálogo de las **84 armas** — 64 de botín + 20 armas de dioses — agrupadas por las 16 categorías, ordenadas por rareza y alfabéticamente, con siluetas negras `????` en `0/10` y revelación progresiva hasta `10/10` con borde luminoso por rareza) y la **🔨 Mesa de Forja de Armas · Próximamente**.
  - **Estaciones completas del Salón**: **Portal de Campaña Norte (`⛩`)**, **Pedestal de Dificultad y Tormento I–V (`🔥`)** (tiñe en vivo el fuego de los braseros del Salón), **Obelisco de la Torre Infinita (`🗼`)**, **Estación del Forjador Supremo (`🔨`)**, **Estatua de la Plegaria (`🗿`)**, **Tablón de Crónicas del Panteón (`📜`)**, **Bazar del Panteón (`🛒`)**, **Puente Oeste abierto al 🌿 Jardín de Mascotas** y **Puente Este abierto a la 🎯 Galería de Tiro**.
- **10 Dioses jugables únicos con Desbloqueo Progresivo**:
  - **☀️ Aurelius** (*Heraldo del Alba*, **dios inicial gratuito**): pistolero equilibrado cuya habilidad *Furia Dual* invoca una **segunda pistola en su mano izquierda** para disparar en paralelo desde ambas manos.
  - **9 Dioses desbloqueables por Hazañas + Esencia (`1000–4000 ◈`) u opcionalmente desde la Tienda**: *Kronar*, *Seleneira*, *Sylvana*, *Vulkanox*, *Zephyrion*, *Aetherion* (*Señor del Trueno*), *Nyxario* (*Tejedor de Sombras*, invocador de clones autónomos), **🔥 Hefaestion** (*Arquitecto de la Forja*, despliega torretas mecánicas tarjeteables por enemigos) y **⚗️ Alchemion** (*Alquimista Rúnico*, lanzador de Runas Inestables con apuntado mantenido, hazaña del Bioma Tier 4).
- **Progresión completa: Niveles 1–5 + Forja de Arma Nv. 5 + Ascensión Suprema**:
  - Sube de nivel (**Nv. 1 → 5**: `500 / 1000 / 1500 / 2000 ◈`) con **Esencia Divina (`◈`)** desde la ficha del Dios en el Salón (el Nivel 4 potencia la Habilidad Divina).
  - En Nivel 5 visita al **Forjador Supremo** para **Forjar el Arma Especial (`4000 ◈`)**, evolucionando su rendimiento, modelo 3D exclusivo y pasándola a coste equilibrado de **`2–4 ✦` de maná** por disparo.
  - Al tener el Arma Nv. 5 forjada, regresa al **Forjador Supremo** para desbloquear la **Ascensión Suprema (Forma Divina)** (`4500 ◈`), que transforma el aspecto 3D del dios con corona/halo giratorio acorde a su arma, aumenta sus estadísticas y mejora el aspecto visual de sus disparos y habilidades.
- **☁️ Cuenta, Guardado Automático en la Nube (Supabase) y Respaldo Offline (Fase 2)**:
  - **Cero fricción al iniciar**: los jugadores entran directo como **Invitado** con un ID único (`AOG-XXXX-XXXX`), guardado local inmediato (espejado para `@capacitor/preferences`) y sincronización silenciosa automática.
  - **Vinculación opcional**: crea o inicia sesión con **Correo + Contraseña** (o **Google Play Games** en Android Fase 3) para sincronizar dioses, Esencia y compras entre Android, Web, Steam y Epic.
  - **Resolución segura de conflictos Nube vs. Local**: si se detectan guardados divergentes, el jugador elige cuál conservar **preservando siempre la unión de compras permanentes** (`removeAds`, dioses comprados).
  - **Respaldo portátil offline (`AOG2:...`)**: exporta o importa tu partida completa sin necesidad de internet.
- **🛒 Tienda del Panteón, Web Shop Inbox y 4 Anuncios Recompensados con Política Offline (Fase 2)**:
  - **Catálogo comercial**: **🛡️ Pase Sin Anuncios** (`$3.99 USD`, +1,500 ◈ y reclamo instantáneo de las 4 ventajas **incluso 100% sin internet**), **⚔️ Paquete Iniciado** (`$1.99 USD`), **4 Paquetes de Esencia**, **desbloqueo directo opcional de los 9 dioses**, **📬 Buzón Web Shop** (entregas externas Wompi / MercadoPago / Stripe), **🎟️ Códigos Promocionales** (`PANTEON2026`, `AURELIUS`, `BIENVENIDO`) y **🔄 Restaurar Compras**.
  - **4 Anuncios Recompensados 100% Voluntarios**: *💫 Segunda Oportunidad* (`1×/run` con temporizador de 8s y alternativa limpia offline de `150 ◈`), *🎬 +50% Esencia Extra* (`3×/día` en resumen), *🗿 Plegaria Extra* (`2×/día` en la Estatua) y *🎁 Cofre Diario +250 ◈* (`1×/día` en la Tienda). En Web/QA incluye un **Simulador de Anuncio de 3 segundos** cancelable.
- **🤖 Empaquetado Nativo Android — Google Play Store (Fase 3 · Capacitor 8)**:
  - Proyecto Android listo para compilación en [`android/`](./android/) (`applicationId: com.dyltecgames.ascensionofgods`, `minSdk 24`, `targetSdk 36`), con bloqueo nativo horizontal (`sensorLandscape`), pantalla completa inmersiva *edge-to-edge* (`FLAG_KEEP_SCREEN_ON`), manejo del **botón físico Atrás**, ícono adaptable oficial de **Ascension of Gods** ([`assets/brand/app-icon/`](./assets/brand/app-icon/)) y *Splash* nativo `#0B0E14` enlazado sin parpadeo con la intro **DYLTEC Games**.
  - Puentes nativos reales en [`src/services/nativeBridge.js`](./src/services/nativeBridge.js): **Google AdMob + UMP (GDPR)** (`@capacitor-community/admob`), **Google Play Billing vía RevenueCat** (`@revenuecat/purchases-capacitor`), espejo nativo persistente (`@capacitor/preferences`) y plugin nativo propio **`PlayGamesPlugin.java`** para **Google Play Games Services v2**.
  - Compila APK y AAB directamente con `npm run android:apk` y `npm run android:aab`; consulta la guía completa en [`docs/ANDROID_RELEASE.md`](./docs/ANDROID_RELEASE.md).
- **🌐 Localización Extensible (Español / English) e Intro Minimalista de Estudio (DYLTEC Games)**:
  - **Motor i18n modular (`src/i18n/`)**: autodetección automática del idioma del dispositivo (`ES` / `EN`) en el primer arranque, cambio instantáneo en vivo desde la pantalla de título o desde `⚙ Ajustes` (con persistencia en guardado local y nube) y traducción completa de menús, HUD, tienda, cuenta, 3D Lobby (carteles de estaciones), 10 Dioses, 84 Armas, 22 Bendiciones, 4 Mascotas, 10 Biomas, 13 Jefes y Tormento I–V. Preparado para sumar nuevos idiomas (`PT`, `FR`, `JA`, etc.) agregando solo archivos de catálogo.
  - **🎬 Intro Minimalista DYLTEC Games (`2.2 s`, SVG vectorial, no saltable)**: al abrir el juego se reproduce la secuencia oficial de estudio (emblema angular **DT** trazado en vector sobre Deep Void `#0B0E14`, palabra **DYLTEC GAMES**, reflejo titanio con destello cian/ámbar y *audio cue* minimalista sub-bass + eco metálico) con soporte de tema oscuro (`dark`) y claro (`light`), botón de repetición en `⚙ Ajustes` y repositorio de identidad de marca en [`assets/brand/dyltec/`](./assets/brand/dyltec/README.md).
- **⚡ Optimización 60 FPS para Móviles y Build Offline (Fase 1)**:
  - Empaquetado **Vite 6 (`dist/`)** con **0 dependencias CDN externas**, caché global de geometrías fusionadas (`cachedMergeParts()`), materiales compartidos, precalentamiento de enemigos por bioma, VFX elementales bajo demanda, números de daño flotantes con GPU `translate3d`, selector de **Calidad Gráfica (`Auto` / `Alto` / `Medio` / `⚡ Rend.`)**, **Contador FPS** opcional y **auto-pausa segura** al pasar la app a segundo plano en móvil.
- **Modo Endgame (Bioma Secreto Tier 4 + Torre Infinita + Tormento I–V)**:
  - **⚗️ Bioma Secreto Tier 4 (*El Crisol Fracturado*, `4-1` a `4-3`)**: se desbloquea al completar la Campaña (`3-3`) tanto en **Normal** como en **Difícil**. Al vencer `3-3` abre **dos portales simultáneos**: salir con Victoria Normal o arriesgar en la **⚗️ Grieta del Crisol** ante *Ignis-Glacies* (`4-1`), *Veno-Volt* (`4-2`) y **PRISMA-ALCHEMOS (`4-3`)** (`+250 ◈` bono base + hazaña de **ALCHEMION**).
  - **Torre Infinita**: se desbloquea al Ascender al menos 1 Dios; escalada sin fin por ciclos de **9 pisos** (**12 pisos** con Tier 4) con re-sorteo dinámico de biomas y récord de piso máximo.
  - **Niveles de Tormento I–V**: modificadores de dificultad acumulables con hasta **+250% Esencia Divina** y Bendiciones de Jefe **Épicas+** en Tormento V.
- **10 Biomas Míticos, Cósmicos, Imperiales y Secretos (`27` combinaciones + Tier 4) y Oleadas por Sala (`1–4` rondas)**:
  - **Piso 1**: *Ruinas del Olimpo Solar* (**HELIOS-REX**), *Cumbres Glaciares de Bóreas* (**BÓREAS-KRON**) o **🏜️ *Dunas y Pirámides de Anubis*** (**ANUBIS-KHEP**).
  - **Piso 2**: *Bosque de Esporas Élficas* (**MYCELIA**), *Necrópolis de las Almas* (**THANATOS-REX**) o **🔱 *Abismo de Atlántida*** (**THALASSOS-KRAKEN**).
  - **Piso 3**: *Forja de Obsidiana Abisal* (**IGNIS-VORTEX**), *Nexo Cibernético* (**OMEGA-PRIME**) o **⛩️ *Santuario de la Luna Carmesí*** *(Japón Mítico — **doble Jefe Final aleatorio `50% / 50%`**: 🦁 **KOMAINU-JADE** o 🐉 **RYŪJIN-KAZE**)*.
  - **Piso 4 Secreto (Tier 4)**: **⚗️ El Crisol Fracturado** (**IGNIS-GLACIES**, **VENO-VOLT** y **PRISMA-ALCHEMOS**).
  - **80 enemigos temáticos**, **13 Jefes y Minijefes**, **64 Armas de Botín + 20 Armas de Dioses**, **22 Bendiciones Divinas** (`57% Común · 30% Rara · 10% Épica · 3% Legendaria`), **6 Salas Especiales**, **4 Estados Elementales** y **27 Trampas interactivas**.

## Documentación técnica, diseño y lore

Toda la especificación detallada del juego está registrada en la carpeta [`docs/`](./docs/README.md):

- [Índice de documentación (`docs/README.md`)](./docs/README.md)
- [Guía de Empaquetado y Publicación Android / Google Play Store (`docs/ANDROID_RELEASE.md`)](./docs/ANDROID_RELEASE.md)
- [Arquitectura Comercial, Supabase, Tiendas y Anuncios (`docs/BACKEND_AND_STORES.md`)](./docs/BACKEND_AND_STORES.md)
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
├── .env.example
├── capacitor.config.json
├── index.html
├── package.json
├── vite.config.js
├── README.md
├── android/                 # Proyecto nativo Android (Capacitor 8, Gradle, PlayGamesPlugin.java)
├── assets/
│   └── brand/
│       ├── app-icon/        # Íconos maestros Play Store (playstore-512.png, icon-1024.png)
│       └── dyltec/          # Logos oficiales DYLTEC Games (JPEGs + SVGs dark/light)
├── supabase/
│   └── schema.sql
├── docs/
│   ├── README.md
│   ├── ANDROID_RELEASE.md
│   ├── BACKEND_AND_STORES.md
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
    ├── i18n/
    │   ├── i18n.js
    │   └── locales/
    │       ├── es.js
    │       ├── en.js
    │       └── en_catalog.js
    ├── services/
    │   ├── adService.js
    │   ├── cloudSync.js
    │   ├── nativeBridge.js
    │   ├── platform.js
    │   └── storeService.js
    ├── ui/
    │   ├── brandIntro.js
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

## Cómo ejecutarlo y compilarlo en local

### Web & Desarrollo (Vite — build 100% offline)
```bash
npm install
npm run dev          # Servidor de desarrollo con recarga en vivo
npm run build        # Genera dist/ 100% offline sin CDNs externos
npm run preview      # Sirve dist/ para verificación de producción
```

### Android / Google Play Store (Capacitor 8)
```bash
npm run android:sync # Compila dist/ y sincroniza con android/
npm run android:apk  # Compila APK de pruebas (android/app/build/outputs/apk/debug/app-debug.apk)
npm run android:aab  # Compila App Bundle (.aab) para Google Play Console
npm run android:open # Abre el proyecto en Android Studio
```

*(Opcional)* Copia `.env.example` a `.env.local` para activar Supabase, AdMob real, RevenueCat y Play Games Services; consulta [`docs/ANDROID_RELEASE.md`](./docs/ANDROID_RELEASE.md) y [`docs/BACKEND_AND_STORES.md`](./docs/BACKEND_AND_STORES.md).

### Opción alternativa (servidor estático rápido sin compilación)
```bash
python3 -m http.server 8080
```

## Controles

- **WASD / Flechas**: mover al dios.
- **Ratón + Clic Izquierdo**: clic rápido para disparo con autoapuntado; mantener pulsado para apuntado manual con previsualización en el suelo.
- **Clic Derecho / Espacio**: activar Habilidad Divina (mantener con Alchemion para elegir destino de lanzamiento).
- **Q / Tab / Rueda del ratón / 1-2**: intercambiar entre las 2 armas equipadas.
- **1 / 2 / 3** *(en Altar de Bendiciones)*: seleccionar rápidamente una de las 3 bendiciones.
- **E / F**: abrir cofres, comprar en el Mercader del Olimpo (`🪙`), visitar el **Bazar del Panteón (`🛒`)**, activar Altares, tomar o intercambiar armas caídas, activar fuentes o cruzar portales.
- **Esc**: menú de pausa / cerrar modal o tienda.
- **🎮 Mando / Gamepad (Xbox, PlayStation, Bluetooth Android/PC)**:
  - **Stick Izquierdo / Cruceta (D-Pad)**: mover al dios.
  - **Stick Derecho**: apuntado manual 360° con previsualización en tiempo real.
  - **RT / R2 / Botón A (✕)**: atacar / disparar.
  - **LT / LB / Botón B (○)**: activar Habilidad Divina.
  - **RB / R1 / Botón Y (△)**: cambiar arma equipada.
  - **Botón X (□)**: interactuar (`[E]`).
  - **Start / Options**: pausa / cerrar overlays.
- **📱 Móvil / Táctil (adaptación nativa)**: detección automática con aviso de **modo horizontal obligatorio**, **stick izquierdo flotante**, **ataque híbrido estilo *Brawl Stars* / *Soul Knight*** (tap = Auto-Aim; arrastrar = apuntado manual 360°), **Habilidad Divina (`⚡`)**, botón contextual de interacción, selector de **Gráficos (`Auto`/`Alto`/`Medio`/`⚡ Rend.`)** y **Controles (`Auto`/`📱 Táctil`/`🖱️ PC`)** en Ajustes.