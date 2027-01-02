# ASCENSION OF GODS (`v2.0.0`)

**Ascension of Gods** es un action-RPG roguelike de mazmorras y arenas 3D con vista cenital (*top-down*) y combate *bullet hell*, ambientado en un panteón mítico 100% original con estilo visual **low-poly cartoon facetado** y contornos oscuros uniformes. Está construido con módulos ES nativos, **Three.js** empaquetado **100% offline con Vite 6** y **Web Audio API**, listo para **Android (Google Play Store)**, **Web** y futuras versiones **Steam / Epic**, desarrollado por **DYLTEC Games**.

---

## Novedades destacadas de la Versión 2.0.0 — *Temporada I: Eclipse del Olimpo*

- **🌑 Pase del Olimpo (30 Niveles) y Fragmentos de Ambrosía (`✦`)**:
  - **Carril Gratis**: `30 ✦` Fragmentos de Ambrosía garantizados (Niv. 5, 10, 15, 20 y 30), `10,000 ◈` Esencia Divina, `3` Runas de Prueba y el **Emblema de Temporada** (*Testigo del Eclipse* en Niv. 25, equipable en el Pasaporte).
  - **Carril Pago (`200 ✦` o `\$4.49 USD` directo)**: recupera **`250 ✦` totales** (`220 ✦` pago + `30 ✦` gratis), **`25,000 ◈` totales** y desbloquea al instante a **Aurelius · Heraldo del Crepúsculo** (Niv. 1) y la skin prestigio **Aurelius · Soberano de Porcelana y Rubí** (Niv. 30).
  - **Misiones Diarias y Semanales** en el panel del Pase + **Drop gratuito de Ambrosía (`✦`)** al conquistar cualquier **Bioma Secreto Tier 4** en Difícil (`0.5%`, escalando `+0.1%` por Tormento hasta **`1.0%` en Tormento V**), abriendo la **Cámara Secreta de Obsidiana y Ambrosía** (`src/world/ambrosiaCorridor.js`) con pasillo ceremonial y cinemática de recolección en vivo.
- **🎨 7 Aspectos Divinos Esculpidos en 3D + 7 Aspectos de Arma + VFX & SFX propios**:
  - **2 Skins Exclusivas del Pase**: *Aurelius · Heraldo del Crepúsculo* (Niv. 1) y *Aurelius · Soberano de Porcelana y Rubí* (Niv. 30).
  - **5 Skins de Tienda** (comprables con Ambrosía `✦` o dinero real): *Aurelius · Emperador del Eclipse Imperial* (`140 ✦` / `\$2.99`), *Seleneira · Sacerdotisa de la Luna Negra*, *Nyxario · Asesino de la Corona Umbría* (con clones de sombra vestidos con la skin), *Vulkanox · Titán de la Corona Solar* y *Petalia · Hada Estelar del Eclipse* (`200 ✦` / `\$4.99`).
  - Cada aspecto incluye **Forma Base + Forma Ascendida** seleccionables libremente (botón de vista/fase), **Aspecto de Arma equipable en el Códice**, **VFX/SFX dedicados** y **exhibición 3D de la skin del arma en el suelo y en pedestales del Mercader con Aura y cresta del Dios**.
- **⚔️ 11 Dioses Jugables, 5 Mascotas y 2 Biomas Secretos Tier 4**:
  - **11 Dioses** con desbloqueo progresivo: *Aurelius* (gratis), *Kronar*, *Seleneira* (actualizada en `v2.0.0` con **Haz Astral a `25 ✦` de maná** y **apuntado mantenido *Hold-to-Aim***), *Sylvana*, *Zephyrion*, *Vulkanox*, *Aetherion*, *Hefaestion*, *Nyxario*, *Alchemion* (Tier 4A) y **🌸 Petalia** (Tier 4B, oculta en el Jardín de Mascotas).
  - **5 Mascotas Míticas** en el Jardín de Mascotas: *Pirofénix*, *Aureobúho*, *Quelonio*, *Cerberito* y **🪲 Bichito** (*Escarabajo Iridiscente*).
  - **11 Biomas** (`9` en Pisos 1–3 con `27` combinaciones + **2 Biomas Tier 4 sorteados al azar `50%/50%`**: *4A El Crisol Fracturado* y *4B Islas de la Flor Celestial*), **88 enemigos**, **16 Jefes y Minijefes**, **90 armas en el Códice** (68 de botín en 17 tipos — incluyendo los **4 Arcos Cargados** con apuntado manual preciso — + 22 armas de dioses) y **30 trampas interactivas**.
- **📱 Optimización 60 FPS Móvil, HUD Móvil Rediseñado y Experiencia de Compra Mejorada**:
  - **Dynamic Resolution Scaling (DRS)** y perfiles gráficos que mantienen **60 FPS fluidos en gama media Android** sin sacrificar la velocidad ni fluidez de personajes, enemigos y proyectiles.
  - **HUD Móvil rediseñado**, botón de cambio de arma separado del disparo, botón de mapa expandible, temas **Día / Híbrido / Noche** consistentes en todos los modales (Códice, Pausa, Tienda, Pase).
  - **Modal visual de confirmación de compra** (`#modal-reward-claim`) en toda compra real, canje con Ambrosía, buzón o código promocional, más **`🧾 Registro de Compras`** persistente (local + nube) dentro de `Buzón & Códigos`.

---

## Características principales

- **🏛️ Lobby 3D Jugable — *El Gran Salón del Panteón* (3 Islas Flotantes)**:
  - **Gran Salón Central**: vista panorámica de los **11 Dioses** (10 en el Salón + *Petalia* en el Jardín de Mascotas), modo libre (`WASD` / Stick / Mando), **Estación del Forjador Supremo (`🔨`)** con cinemática de yunque y rayo para Forja Nv. 5 (`4000 ◈`) y Ascensión Suprema (`4500 ◈`), **Estatua de la Plegaria (`🗿`)** con 5 niveles (`2%` Legendaria en Nv. 5), **Pedestal de Dificultad y Tormento I–V (`🔥`)**, **Obelisco de la Torre Infinita (`🗼`)**, **Portal de Campaña (`⛩`)**, **Tablón de Crónicas (`📜`)**, **Bazar del Panteón (`🛒`)** y acceso directo al **👑 Pase del Olimpo**.
  - **🌿 Ala Oeste — Jardín de Mascotas**: alberga las **5 mascotas míticas** (*Pirofénix*, *Aureobúho*, *Quelonio*, *Cerberito*, *Bichito*), el **🌳 Árbol Sagrado del Despertar** (Habilidades de Descanso en Nv. 5) y el santuario oculto de **🌸 Petalia**.
  - **🎯 Ala Este — Galería de Tiro y Armería**: **Gólem de Pruebas**, **Mercader del Olimpo** (diálogos de lore — incluyendo pistas sobre la Ambrosía en Tier 4 — y 2 pedestales rotativos de armas con Esencia), **📖 Códice de Armas (90 armas + selector de Skins de Arma)** y **Mesa de Forja**.
- **☁️ Cuenta, Guardado Automático en la Nube (Supabase) y Respaldo Offline**:
  - Inicio sin fricción como **Invitado (`AOG-XXXX-XXXX`)**, vinculación opcional con **Correo + Contraseña** o **Google Play Games v2**, sincronización de progreso, skins, aspectos de arma, pase de batalla e historial de compras (`entitlements.purchaseHistory`), resolución segura de conflictos Nube vs. Local y respaldo portátil offline (`AOG2:...`).
- **🛒 Tienda del Panteón, Tienda Web DYLTEC Games y 4 Anuncios Recompensados**:
  - Catálogo completo de **26 SKUs** en Google Play Billing / RevenueCat (Pase del Olimpo, Pase Sin Anuncios, Paquete Iniciado, 4 Packs de Ambrosía `✦`, 4 Packs de Esencia `◈`, 5 Skins de Tienda y 10 Dioses), **Buzón Web Shop** (Wompi / MercadoPago / Stripe), **Códigos Promocionales** y **4 anuncios recompensados 100% voluntarios** con bypass offline para poseedores del Pase Sin Anuncios.
- **🌐 Localización `ES / EN` e Intro DYLTEC Games (`2.2 s`)**:
  - Autodetección de idioma y cambio en vivo en toda la interfaz, menús, carteles 3D del Lobby, 11 dioses, 7 skins, 90 armas, 22 bendiciones, 5 mascotas, 11 biomas y 16 jefes.

---

## Documentación técnica, diseño y lore

Toda la especificación detallada de la versión **`v2.0.0`** está registrada en [`docs/`](./docs/README.md):

- [Índice de documentación (`docs/README.md`)](./docs/README.md)
- [Guía de Empaquetado y Publicación Android / Google Play Store (`docs/ANDROID_RELEASE.md`)](./docs/ANDROID_RELEASE.md)
- [Arquitectura Comercial, Supabase, Tiendas, Pase de Batalla y Anuncios (`docs/BACKEND_AND_STORES.md`)](./docs/BACKEND_AND_STORES.md)
- [Crónicas del Panteón — Lore Oficial y Temporada I: Eclipse del Olimpo (`docs/lore.md`)](./docs/lore.md)
- [Dioses (11), Progresión, Ascensión Suprema y Skins 3D (`docs/dioses.md`)](./docs/dioses.md)
- [Biomas (11), Generación de Pisos, 88 Enemigos y 16 Jefes (`docs/biomas-y-enemigos.md`)](./docs/biomas-y-enemigos.md)
- [Armas (90), Arcos Cargados, Aspectos de Arma, Estados Elementales y Botín (`docs/armas-y-botin.md`)](./docs/armas-y-botin.md)
- [Bendiciones por Incursión y Salas Especiales (`docs/bendiciones-y-salas-especiales.md`)](./docs/bendiciones-y-salas-especiales.md)
- [Modo Endgame (Tier 4A/4B, Cámara de Ambrosía, Torre Infinita, Tormento I–V) y Game Feel (`docs/endgame-y-game-feel.md`)](./docs/endgame-y-game-feel.md)
- [Sistema de 30 Trampas Generales, Runas Inestables y por Bioma (`docs/trampas.md`)](./docs/trampas.md)
- [Arquitectura, Optimización 60 FPS, Arte Procedural, Audio y Persistencia (`docs/arquitectura-y-estilo.md`)](./docs/arquitectura-y-estilo.md)

---

## Estructura del proyecto

```text
ASCENSION-OF-GODS/
├── .env.example
├── capacitor.config.json
├── index.html
├── package.json             # v2.0.0
├── vite.config.js
├── README.md
├── android/                 # Proyecto nativo Android (Capacitor 8, versionCode 6 · 2.0.0, PlayGamesPlugin.java)
├── assets/brand/            # Íconos Play Store (512px, 1024x500 feature) + logos oficiales DYLTEC Games
├── scripts/                 # check-release-readiness.mjs, run-gradle.mjs
├── supabase/
│   └── schema.sql           # Tablas RLS: profiles, saves, receipts, inbox, promo_codes, player_skins
├── docs/                    # 11 documentos técnicos y de lore actualizados a v2.0.0
├── styles/
│   ├── main.css
│   └── olympus-ui.css       # Temas Día / Híbrido / Noche, HUD móvil, Pase del Olimpo y Tienda
└── src/
    ├── main.js
    ├── audio/soundEngine.js
    ├── core/                # constants.js, game.js, geometry.js, input.js, math.js, pool.js, storage.js, textures.js
    ├── data/                # battlePass.js, blessings.js, enemies.js, gods.js, pets.js, skins.js, tutorialData.js, weapons.js
    ├── entities/            # bossAI.js, combat.js, enemiesAI.js, models.js, pet.js, player.js, skinModels.js, statusEffects.js
    ├── i18n/                # i18n.js + locales/{es.js, en.js, en_catalog.js}
    ├── services/            # adService.js, cloudSync.js, nativeBridge.js, platform.js, storeService.js
    ├── ui/                  # battlePassUI.js, brandIntro.js, gamepadNav.js, hud.js, modelPreviewer.js, screens.js, touchControls.js, weaponThumbnails.js
    └── world/               # ambrosiaCorridor.js, biomes.js, dungeon.js, floorMap.js, lobby.js, sanctuary.js, traps.js
```

---

## Cómo ejecutarlo y compilarlo en local

### Web & Desarrollo (Vite 6 — build 100% offline)
```bash
npm install
npm run dev            # Servidor de desarrollo con recarga en vivo
npm run build          # Genera dist/ 100% offline sin CDNs externos
npm run preview        # Sirve dist/ para verificación de producción
npm run release:check  # Verifica hardening de seguridad, AndroidManifest, versión y assets
```

### Android / Google Play Store (Capacitor 8)
```bash
npm run android:sync   # Compila dist/ y sincroniza con android/
npm run android:apk    # Compila APK de pruebas (android/app/build/outputs/apk/debug/app-debug.apk)
npm run android:aab    # Compila App Bundle (.aab) firmado para Google Play Console
npm run android:open   # Abre el proyecto en Android Studio
```

*(Opcional)* Copia `.env.example` a `.env.local` para activar Supabase, AdMob real, RevenueCat y Play Games Services; consulta [`docs/ANDROID_RELEASE.md`](./docs/ANDROID_RELEASE.md) y [`docs/BACKEND_AND_STORES.md`](./docs/BACKEND_AND_STORES.md).

---

## Controles

- **WASD / Flechas**: mover al dios.
- **Ratón + Clic Izquierdo**: clic rápido para disparo con autoapuntado; mantener pulsado para apuntado manual 360° con previsualización en el suelo (en **Arcos Cargados**, mantiene la dirección apuntada al soltar sin volver al enemigo cercano).
- **Clic Derecho / Espacio**: activar Habilidad Divina (toque rápido = autoapuntado inteligente; **mantener pulsado** con **Seleneira**, **Petalia** o **Alchemion** muestra línea/arco de apuntado manual en tiempo real antes de soltar).
- **Q / Tab / Rueda del ratón / 1-2**: intercambiar entre las 2 armas equipadas.
- **M**: abrir/cerrar mapa expandido de la mazmorra.
- **1 / 2 / 3** *(en Altar de Bendiciones)*: seleccionar rápidamente una de las 3 bendiciones.
- **E / F**: abrir cofres, comprar en el Mercader del Olimpo (`🪙`), visitar el **Bazar del Panteón (`🛒`)**, activar Altares, recoger/intercambiar armas caídas, activar fuentes o cruzar portales.
- **Esc**: menú de pausa / cerrar modal o tienda.
- **🎮 Mando / Gamepad (Xbox, PlayStation, Bluetooth Android/PC)**: Stick Izq./D-Pad mover, Stick Der. apuntar 360°, `RT`/`A` atacar, `LT`/`LB`/`B`/`Y` Habilidad Divina (con soporte *Hold-to-Aim*), `RB`/`R1` cambiar arma, `X` interactuar, `Start` pausa.
- **📱 Móvil / Táctil**: orientación horizontal nativa, stick izquierdo flotante, ataque híbrido (tap = autoapuntado, arrastrar = apuntado manual 360° con sensibilidad optimizada para arcos cargados), botón `⚡` con tap o arrastre para apuntar habilidad, botón de cambio de arma separado ergonómicamente del disparo, mapa tocable para expandir y controles `Auto / Táctil / PC` + Calidad Gráfica (`Auto / Alto / Medio / ⚡ Rend.`) en Ajustes.