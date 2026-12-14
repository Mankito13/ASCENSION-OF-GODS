# Arquitectura Comercial, Backend Supabase, Tiendas y Anuncios (Fases 1–3)

Este documento describe la infraestructura multiplataforma de **ASCENSION OF GODS** para publicar inicialmente en **Google Play Store (Android)** y escalar limpiamente a **Web Shop externa**, **Steam** y **Epic Games Store**.

---

## 1. Arquitectura de Servicios (`src/services/`)

| Módulo | Responsabilidad |
|---|---|
| `src/services/platform.js` | Detecta la plataforma activa (`web`, `android`, `steam`, `epic`), expone capacidades (`adsSupported()`, `storeSupported()`, `isPremiumStore()`), lee credenciales Vite (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) y monitorea en vivo el estado de red (`online` / `offline`, incluyendo simulación QA). |
| `src/services/cloudSync.js` | Gestiona el **inicio sin fricción como Invitado**, vinculación/inicio de sesión opcional con correo y contraseña, hook de **Google Play Games** (Fase 3), sincronización automática con *debounce* al modificar el guardado, reintento automático al recuperar internet y **resolución visual de conflictos Nube vs. Local** (preservando siempre la unión de compras permanentes). Si `.env.local` no define Supabase, opera con un **Simulador de Nube Local** idéntico para pruebas completas. |
| `src/services/storeService.js` | Catálogo unificado de la **Tienda del Panteón**, adaptador de compras (Play Billing / RevenueCat en Android Fase 3; simulador local verificado en Web/Pruebas), **Buzón Web Shop (`inbox`)**, **Códigos Promocionales** (`PANTEON2026`, `AURELIUS`, `BIENVENIDO`), protección anti-duplicados por recibo (`claimedReceipts`) y botón obligatorio **Restaurar Compras**. |
| `src/services/adService.js` | Gestión de los **4 emplazamientos voluntarios de anuncios recompensados** (`revive_run`, `endgame_essence`, `extra_prayer`, `daily_essence_chest`), límites diarios persistentes, bypass instantáneo offline para poseedores del **Pase Sin Anuncios**, hook de Google AdMob (Fase 3) y **Simulador Interactivo de Anuncio de 3 segundos** para Web/QA. |

---

## 2. Catálogo de la Tienda del Panteón

La tienda es accesible desde **dos entradas sincronizadas**:
1. Botón superior **`🛒 Tienda`** en Pantalla de Título y Gran Salón (con punto de notificación rojo cuando hay Cofre Diario o regalos sin reclamar en el Buzón).
2. Puesto físico 3D **`🛒 BAZAR DEL PANTEÓN`** en el Gran Salón (clickable desde la vista panorámica e interactuable con **`[E]`** al caminar).

### Productos configurados (`storeService.js`)

| SKU | Producto | Tipo | Precio Ref. | Contenido |
|---|---|---|---|---|
| `aog_remove_ads_pass` | **🛡️ Pase Sin Anuncios** | Único permanente | \$3.99 USD | Reclama los 4 beneficios de anuncio al instante **incluso 100% sin internet** + `+1,500 ◈`. |
| `aog_starter_bundle` | **⚔️ Paquete Iniciado del Panteón** | Único permanente | \$1.99 USD | Despierta a **Kronar** (o `+1,200 ◈` si ya lo posees), desbloquea la **Estatua de la Plegaria** y otorga `+1,200 ◈`. |
| `aog_essence_1000` | **💠 Puñado de Esencia** | Consumible | \$0.99 USD | `+1,000 ◈` Esencia Divina. |
| `aog_essence_3200` | **💎 Cofre del Olimpo** | Consumible | \$2.99 USD | `+3,200 ◈` Esencia Divina (`+10% bonus`). |
| `aog_essence_8500` | **🏺 Tesoro de los Titanes** | Consumible | \$6.99 USD | `+8,500 ◈` Esencia Divina (`+25% bonus`). |
| `aog_essence_20000` | **👑 Reliquia Suprema** | Consumible | \$14.99 USD | `+20,000 ◈` Esencia Divina (`Mejor valor`). |
| `aog_god_<id>` | **⚡ Despertar Directo (9 Dioses)** | Único permanente | \$1.99 – \$2.99 USD | Desbloqueo inmediato opcional de cualquiera de los 9 dioses bloqueados (también disponible dentro de la ficha de estatua sellada del Salón). |

> **Versiones Premium de PC (Steam / Epic)**: cuando `VITE_APP_PLATFORM=steam` o `epic`, `platformService.isPremiumStore()` desactiva automáticamente la Tienda IAP y los Anuncios Recompensados sin alterar el juego base.

---

## 3. Los 4 Anuncios Recompensados y Política Sin Conexión (Offline)

| Placement ID | Emplazamiento | Recompensa | Límite | Con Pase Sin Anuncios (Online u Offline) | Jugador Gratis SIN Internet |
|---|---|---|---|---|---|
| `revive_run` | **💫 Segunda Oportunidad** (modal de 8s al caer) | Revive con ≥50% Vida, Escudo lleno, 2.4s invulnerable y Onda Divina aturdidora | `1×` por run | **Revive al instante** (incluso offline) | Muestra opción limpia **`◈ Revivir Offline (150 ◈)`** o *Terminar Incursión* (nunca congela). |
| `endgame_essence` | **🎬 +50% Esencia Extra** (resumen de partida) | `+50%` de la Esencia ganada en esa run (mín. `+15 ◈`) | `3×` al día | **Reclamo instantáneo** (incluso offline) | Botón deshabilitado claramente con etiqueta `📡 Sin conexión`. |
| `extra_prayer` | **🗿 Plegaria Extra** (Estatua de la Plegaria tras usar la gratis) | 1 invocación adicional de arma antes de cruzar el portal | `2×` al día | **Invocación instantánea** (incluso offline) | Botón deshabilitado claramente con etiqueta `📡 Sin conexión`. |
| `daily_essence_chest` | **🎁 Cofre Diario** (Tienda del Panteón) | `+250 ◈` Esencia Divina | `1×` al día | **Reclamo instantáneo** (incluso offline) | Botón deshabilitado claramente con etiqueta `📡 Sin conexión`. |

---

## 4. Cómo Conectar Supabase Real (Producción)

1. Crea un proyecto gratuito en [Supabase](https://supabase.com/).
2. Abre el **SQL Editor** en tu proyecto y ejecuta íntegramente el script [`supabase/schema.sql`](../supabase/schema.sql). Esto crea con **Row Level Security (RLS)** activado:
   - `player_profiles` (ID público legible `AOG-XXXX-XXXX` para compras en Web Shop y soporte).
   - `player_saves` (JSONB Schema v2, revisión incremental y `entitlements` verificados).
   - `purchase_receipts` (registro inmutable de transacciones Google Play / RevenueCat / Wompi / MercadoPago / Stripe).
   - `player_inbox` (buzón de entregas seguras desde tienda web externa o regalos de soporte).
   - `promo_codes` y `promo_redemptions` (canje único por cuenta).
3. En **Authentication → Providers**, activa:
   - **Anonymous Sign-Ins** (para inicio instantáneo de Invitados con nube automática).
   - **Email / Password** (para vinculación opcional cross-device).
4. Copia `.env.example` a `.env.local` y rellena:
   ```env
   VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
   VITE_SUPABASE_ANON_KEY=tu_anon_public_key
   VITE_APP_PLATFORM=auto
   ```
5. Compila con `npm run build`: `CloudSyncService` cambiará automáticamente del simulador local al backend real de Supabase sin tocar una sola línea de código.

---

## 5. Flujo de Pagos Externos (Web Shop: Wompi / MercadoPago / Stripe)

Para cumplir al 100% con las políticas de **Google Play Store**:
- **Dentro del APK de Android**, las compras se procesan exclusivamente mediante **Google Play Billing / RevenueCat** (sin enlaces externos a pasarelas dentro de la app).
- **Fuera de la app (tu página Web Shop oficial)**:
  1. El jugador ingresa su **ID de Jugador** (`AOG-XXXX-XXXX`, copiable desde `👤 Cuenta`).
  2. Paga con **Wompi (PSE/Nequi/Bancolombia)**, **MercadoPago** o **Stripe**.
  3. El webhook verificado de tu servidor inserta una fila en `purchase_receipts` y otra en `player_inbox` con el payload `reward` (`{ "essence": 3200 }`, `{ "godId": "vulkanox" }`, etc.).
  4. Al abrir el juego, el botón `🛒 Tienda` muestra el indicador rojo y el jugador reclama su compra con un toque en la pestaña **`📬 Buzón & Códigos`**.

---

## 6. Fase 3 Implementada — Empaquetado Android APK/AAB (Google Play Store)

La infraestructura nativa Android ya está implementada y compilable en `android/` (`com.dyltecgames.ascensionofgods`, `minSdk 24`, `targetSdk 36`):
1. **Capacitor 8** configurado en [`capacitor.config.json`](../capacitor.config.json) apuntando a `webDir: "dist"` (100% offline), con bloqueo nativo horizontal `sensorLandscape`, modo inmersivo *edge-to-edge*, botón físico Atrás y *Splash* `#0B0E14` enlazado a la intro **DYLTEC Games**.
2. **Plugins nativos integrados** mediante [`src/services/nativeBridge.js`](../src/services/nativeBridge.js):
   - `@capacitor/preferences` (espejo persistente + hidratación automática en `src/core/storage.js`).
   - `@capacitor-community/admob` + consentimiento UMP (conectado en `src/services/adService.js`).
   - `@revenuecat/purchases-capacitor` (conectado en `src/services/storeService.js` con precios locales reales y restauración).
   - **`PlayGamesPlugin.java`** (plugin nativo propio para **Google Play Games Services v2** conectado a `signInWithPlayGames()` en `src/services/cloudSync.js`).
3. Para generar `.apk` / `.aab` firmados y completar la subida en Google Play Console, sigue la guía detallada en [`docs/ANDROID_RELEASE.md`](./ANDROID_RELEASE.md).
