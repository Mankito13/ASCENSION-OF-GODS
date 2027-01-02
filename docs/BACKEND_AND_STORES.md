# Arquitectura Comercial, Backend Supabase, Pase de Batalla, Tiendas y Anuncios (`v2.0.0`)

Este documento describe la infraestructura comercial multiplataforma de **ASCENSION OF GODS (`v2.0.0`)** para **Google Play Store (Android)**, **Tienda Web DYLTEC Games** y futuras versiones **Steam / Epic Games Store**.

---

## 1. Arquitectura de Servicios (`src/services/`)

| Módulo | Responsabilidad |
|---|---|
| `src/services/platform.js` | Detecta la plataforma activa (`web`, `android`, `steam`, `epic`), expone capacidades (`adsSupported()`, `storeSupported()`, `isPremiumStore()`, `allowDevSimulators()`), lee variables Vite y monitorea conectividad `online` / `offline`. |
| `src/services/cloudSync.js` | Inicio sin fricción como **Invitado (`AOG-XXXX-XXXX`)**, vinculación opcional por **Correo + Contraseña** o **Google Play Games v2**, sincronización automática con *debounce* (incluyendo `player_skins`, aspectos de arma, Pase de Batalla y `entitlements.purchaseHistory`) y **resolución visual de conflictos Nube vs. Local** (preservando siempre la unión de compras permanentes, skins y recibos). |
| `src/services/storeService.js` | Catálogo unificado de **26 SKUs**, compras con dinero real vía **Google Play Billing / RevenueCat** (y simulador local estrictamente restringido a entornos `DEV`), compras con **Fragmentos de Ambrosía (`✦`)** (`purchaseSkinWithFragments`, `purchaseBattlePassWithFragments`), **Buzón Web Shop (`inbox`)**, **Códigos Promocionales**, registro local/nube de recibos (`purchaseHistory`), protección anti-duplicados (`claimedReceipts`) y **Restaurar Compras**. |
| `src/services/nativeBridge.js` | Puente seguro hacia Capacitor 8 (`@capacitor/preferences`, `@capacitor-community/admob` + UMP, `@revenuecat/purchases-capacitor` con diagnóstico detallado de `underlyingErrorMessage` / errores de credenciales, y `PlayGamesPlugin.java`). |
| `src/services/adService.js` | Gestión de los **4 emplazamientos voluntarios de anuncios recompensados**, límites diarios persistentes, bypass instantáneo offline para poseedores del **Pase Sin Anuncios**, Google AdMob real en Android y simulador QA en `DEV`. |

---

## 2. Temporada I: *Eclipse del Olimpo* — Pase de Batalla y Ambrosía (`✦`)

- **Moneda Premium — Fragmentos de Ambrosía (`✦`)**:
  - Se adquiere en paquetes de la Tienda (`60 / 200 / 450 / 1,000 ✦`), en el **Pase del Olimpo** (`30 ✦` gratis + `220 ✦` pago = **`250 ✦`**) o **gratis jugando**: al vencer cualquier **Bioma Tier 4** (*El Crisol Fracturado* o *Islas de la Flor Celestial*) en **Difícil** existe un **`0.5%`** de probabilidad base (`+0.1%` por nivel de Tormento hasta **`1.0%` en Tormento V**) de abrir la **Cámara Secreta de Obsidiana y Ambrosía** (`+1 ✦`).
- **Pase del Olimpo (`BATTLE_PASS_SEASON` en `src/data/battlePass.js`) — 30 Niveles exactos**:
  - **Carril Gratis**: `30 ✦` (Niv. 5, 10, 15, 20 y 30) + `10,000 ◈` Esencia Divina + `3` Runas de Prueba + **Emblema *Testigo del Eclipse*** (Niv. 25).
  - **Carril Pago (`200 ✦` o compra directa `\$4.49 USD` — más económica que el pack de `200 ✦` a `\$4.99`)**: desbloquea al instante **Aurelius · Heraldo del Crepúsculo** (Niv. 1), devuelve **`220 ✦` adicionales** (`250 ✦` en total sumando el carril gratis), otorga **`15,000 ◈` adicionales** (`25,000 ◈` totales) y culmina con **Aurelius · Soberano de Porcelana y Rubí (Prestigio)** al **Niv. 30**.
  - **Misiones Diarias y Semanales**: progresión automática de XP de temporada jugando incursiones, usando habilidades, venciendo jefes y completando salas.

---

## 3. Catálogo Completo de la Tienda del Panteón (`26 SKUs`)

Accesible desde el botón **`🛒 Tienda`**, el puesto 3D **`🛒 BAZAR DEL PANTEÓN`** en el Gran Salón y los accesos rápidos de skins/pase.

### Experiencia de Compra Verificada (`v2.0.0`)
- Cada compra confirmada (dinero real, canje con Ambrosía `✦`, entrega del Buzón o código promocional) abre el **modal visual de confirmación (`#modal-reward-claim`)** mostrando tarjetas grandes con retratos 3D/iconos de todo lo recibido y su número de comprobante.
- Todas las compras y canjes se registran automáticamente en la sección **`🧾 Registro de Compras`** dentro de la pestaña **`📬 Buzón & Códigos`** (sincronizado con la nube en `entitlements.purchaseHistory`).

### Tabla de los 26 SKUs (`src/services/storeService.js`)

| Categoría | SKU exacto | Producto | Tipo | Precio Ref. | Contenido |
|---|---|---|---|---|---|
| **Pase** | `aog_battlepass_t1` | **👑 Pase del Olimpo · Temporada I** | Único | \$4.49 USD *(o 200 ✦)* | Carril Pago + *Aurelius · Heraldo del Crepúsculo* (Niv. 1) + ruta hasta *Porcelana y Rubí* (Niv. 30) y `250 ✦` recuperables. |
| **Destacado** | `aog_remove_ads_pass` | **🛡️ Pase Sin Anuncios** | Único | \$3.99 USD | Reclama los 4 beneficios de anuncio al instante **incluso 100% sin internet** + `+1,500 ◈`. |
| **Destacado** | `aog_starter_bundle` | **⚔️ Paquete Iniciado del Panteón** | Único | \$1.99 USD | Despierta a **Kronar** (o `+1,200 ◈` si ya lo posees), desbloquea la **Estatua de la Plegaria** y otorga `+1,200 ◈`. |
| **Ambrosía** | `aog_ambrosia_60` | **✦ Puñado de Ambrosía** | Consumible | \$1.49 USD | `+60 ✦` Fragmentos de Ambrosía. |
| **Ambrosía** | `aog_ambrosia_200` | **✦✦ Cofre de Ambrosía** | Consumible | \$4.99 USD | `+200 ✦` Fragmentos de Ambrosía (1 Skin Legendaria o Pase). |
| **Ambrosía** | `aog_ambrosia_450` | **💎 Relicario de Ambrosía** | Consumible | \$8.99 USD | `+450 ✦` (`400 + 50 Bonus`). |
| **Ambrosía** | `aog_ambrosia_1000` | **👑 Tesoro de Ambrosía** | Consumible | \$17.99 USD | `+1,000 ✦` (`800 + 200 Bonus`). |
| **Esencia** | `aog_essence_1000` | **💠 Puñado de Esencia** | Consumible | \$0.99 USD | `+1,000 ◈` Esencia Divina. |
| **Esencia** | `aog_essence_3200` | **💎 Cofre del Olimpo** | Consumible | \$2.99 USD | `+3,200 ◈` Esencia Divina (`+10% bonus`). |
| **Esencia** | `aog_essence_8500` | **🏺 Tesoro de los Titanes** | Consumible | \$6.99 USD | `+8,500 ◈` Esencia Divina (`+25% bonus`). |
| **Esencia** | `aog_essence_20000` | **👑 Reliquia Suprema** | Consumible | \$14.99 USD | `+20,000 ◈` Esencia Divina (`Mejor valor`). |
| **Skins (Épica)** | `aog_skin_aurelius_eclipse_imperial` | **⚔️ Aurelius · Emperador del Eclipse Imperial** | Único | \$2.99 USD *(o 140 ✦)* | Skin 3D Base + Ascendida + Aspecto de Arma + VFX/SFX. |
| **Skins (T1)** | `aog_skin_seleneira_eclipse` | **🌑 Seleneira · Sacerdotisa de la Luna Negra** | Único | \$4.99 USD *(o 200 ✦)* | Skin 3D Base + Ascendida + Arco Luna Negra + Haz Eclipse + SFX. |
| **Skins (T1)** | `aog_skin_nyxario_eclipse` | **🌑 Nyxario · Asesino de la Corona Umbría** | Único | \$4.99 USD *(o 200 ✦)* | Skin 3D Base + Ascendida + Clones con skin + Dagas/Grimorio + Marca Umbría Eclipse. |
| **Skins (T1)** | `aog_skin_vulkanox_eclipse` | **🌑 Vulkanox · Titán de la Corona Solar** | Único | \$4.99 USD *(o 200 ✦)* | Skin 3D Base + Ascendida + Cañón Corona Solar + Caldera Eclipse + SFX. |
| **Skins (T1)** | `aog_skin_petalia_eclipse` | **🌑 Petalia · Hada Estelar del Eclipse** | Único | \$4.99 USD *(o 200 ✦)* | Skin 3D Base + Ascendida + Arco Estelar del Eclipse + Pradera de Eclipses/Lunas. |
| **Dioses (×10)** | `aog_god_<id>` | **⚡ Despertar Directo (10 Dioses)** | Único | \$1.99 – \$2.99 USD | `kronar`, `seleneira`, `sylvana` (`\$1.99`); `vulkanox`, `zephyrion`, `aetherion` (`\$2.49`); `nyxario`, `hefaestion`, `alchemion`, `petalia` (`\$2.99`). |

> **Versiones Premium de PC (Steam / Epic)**: con `VITE_APP_PLATFORM=steam` o `epic`, `platformService.isPremiumStore()` desactiva automáticamente IAP y Anuncios sin afectar el juego base.

---

## 4. Los 4 Anuncios Recompensados y Política Sin Conexión

| Placement ID | Emplazamiento | Recompensa | Límite | Con Pase Sin Anuncios | Jugador Gratis SIN Internet |
|---|---|---|---|---|---|
| `revive_run` | **💫 Segunda Oportunidad** (8s al caer) | Revive con ≥50% Vida, Escudo lleno, 2.4s invulnerable y Onda aturdidora | `1×/run` | **Instantáneo (online u offline)** | Opción limpia **`◈ Revivir Offline (150 ◈)`** o *Terminar*. |
| `endgame_essence` | **🎬 +50% Esencia Extra** (resumen) | `+50%` de la Esencia ganada en esa run (mín. `+15 ◈`) | `3×/día` | **Instantáneo (online u offline)** | Deshabilitado con etiqueta `📡 Sin conexión`. |
| `extra_prayer` | **🗿 Plegaria Extra** (Estatua) | 1 invocación adicional de arma antes del portal | `2×/día` | **Instantáneo (online u offline)** | Deshabilitado con etiqueta `📡 Sin conexión`. |
| `daily_essence_chest` | **🎁 Cofre Diario** (Tienda) | `+250 ◈` Esencia Divina | `1×/día` | **Instantáneo (online u offline)** | Deshabilitado con etiqueta `📡 Sin conexión`. |

---

## 5. Base de Datos Supabase (`supabase/schema.sql`)

Ejecutar [`supabase/schema.sql`](../supabase/schema.sql) en el **SQL Editor** de Supabase habilita todas las tablas con **Row Level Security (RLS)** y la función `claim_inbox_item` segura:
- `player_profiles` — ID público legible (`AOG-XXXX-XXXX`), correo vinculado y datos de pasaporte.
- `player_saves` — Guardado JSONB Schema v2 (`save_data`), revisión incremental y `entitlements` (incl. `purchaseHistory`, `battlePass`, `ambrosiaFragments`, `unlockedSkins`, `unlockedWeaponSkins`).
- `player_skins` — Registro normalizado de skins desbloqueadas por cuenta (sincronizado automáticamente desde `cloudSync.js` y visible en el panel Admin de DYLTEC Games).
- `purchase_receipts` — Registro inmutable de recibos (Google Play / RevenueCat / Wompi / MercadoPago / Stripe).
- `player_inbox` — Buzón de entregas seguras desde la **Tienda Web de DYLTEC Games** o regalos de desarrollador desde el panel Admin (soporta `essence`, `ambrosiaFragments`, `battlePassPremium`, `skinId`, `skinIds`, `godId`, `trialRunes`, `emblemId`, `removeAds`).
- `promo_codes` y `promo_redemptions` — Canje único por cuenta (`PANTEON2026`, `AURELIUS`, `BIENVENIDO` + códigos creados en vivo desde el panel Admin).

---

## 6. Flujo de Pagos Externos (Web Shop DYLTEC Games)

- **Dentro del APK de Android**: todas las compras se procesan exclusivamente mediante **Google Play Billing / RevenueCat**.
- **Tienda Web oficial (DYLTEC Games)**: el jugador inicia sesión o ingresa su ID (`AOG-XXXX-XXXX`), paga mediante pasarela externa (Wompi / MercadoPago / Stripe) y el servidor registra la entrega en `player_inbox`. Al abrir el juego, el jugador reclama su entrega con un toque en **`📬 Buzón & Códigos`**, desplegando la tarjeta visual de celebración.
