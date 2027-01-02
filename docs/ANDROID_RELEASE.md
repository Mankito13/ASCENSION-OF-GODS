# Guía de Empaquetado y Publicación Android — Google Play Store (`v2.0.0 · versionCode 6`)

Esta guía documenta la arquitectura nativa **Android (Capacitor 8)** de **ASCENSION OF GODS** (`com.dyltecgames.ascensionofgods`) desarrollada por **DYLTEC Games**, los comandos de compilación `.apk` / `.aab`, el catálogo completo de **26 SKUs** y la resolución de incidencias comunes en **Google Play Console + RevenueCat**.

---

## 1. Ficha Técnica del Proyecto Nativo (`android/`)

| Parámetro | Valor configurado (`v2.0.0`) |
|---|---|
| **Application ID** | `com.dyltecgames.ascensionofgods` |
| **Versión actual** | `versionName "2.0.0"` · `versionCode 6` |
| **Nombre de App** | `Ascension of Gods` |
| **Motor Web → Nativo** | **Vite 6 (`dist/`, 100% offline)** + **Capacitor 8** |
| **SDK Android** | `minSdk 24` (Android 7.0+) · `compileSdk 36` · `targetSdk 36` |
| **Gráficos requeridos** | OpenGL ES 3.0 (`glEsVersion="0x00030000"`) / WebGL 2 |
| **Orientación** | Bloqueo nativo horizontal (`android:screenOrientation="sensorLandscape"`) |
| **Pantalla completa** | Modo inmersivo *edge-to-edge* (`WindowInsetsControllerCompat`), soporte *notch* (`shortEdges`) y `FLAG_KEEP_SCREEN_ON` |
| **Splash nativo → Intro** | Splash Android 12+ `#0B0E14` enlazado sin parpadeo con la intro vectorial **DYLTEC Games (2.2 s)** |
| **Íconos y Assets Play Store** | `mipmap-{mdpi..xxxhdpi}` + [`assets/brand/app-icon/playstore-512.png`](../assets/brand/app-icon/playstore-512.png) + [`playstore-feature-1024x500.png`](../assets/brand/app-icon/playstore-feature-1024x500.png) |
| **Botón físico Atrás** | Gestionado por [`handleAndroidBackButton()`](../src/core/game.js): cierra modales/Tienda/Pase/Cuenta/Ajustes, pausa combate y retrocede del Salón al Título |

### Plugins nativos integrados (`src/services/nativeBridge.js`)
- **`@capacitor/app`**: ciclo de vida (auto-pausa, silencio de audio y sync a la nube) + botón físico Atrás.
- **`@capacitor/preferences`**: espejo persistente en `SharedPreferences` + hidratación automática al arranque.
- **`@capacitor/status-bar` & `@capacitor/splash-screen`**: modo inmersivo sin parpadeos.
- **`@capacitor-community/admob`**: anuncios recompensados + consentimiento **Google UMP (GDPR/EEA)**.
- **`@revenuecat/purchases-capacitor`**: compras **Google Play Billing** con precios reales en moneda local, verificación de recibos, diagnósticos claros de error y **Restaurar Compras**.
- **`PlayGamesPlugin.java`**: plugin nativo propio para **Google Play Games Services v2** (`com.google.android.gms:play-services-games-v2`).

---

## 2. Comandos de Compilación Local y Verificación Pre-Release

```bash
# 1. Verificar seguridad, manifest, versión y assets (debe dar 0 FAIL)
npm run release:check

# 2. Compilar web offline (dist/) y sincronizar hacia android/
npm run android:sync

# 3. Generar APK de pruebas para teléfono Android
npm run android:apk
# Salida: android/app/build/outputs/apk/debug/app-debug.apk

# 4. Generar Android App Bundle (.aab) firmado para Google Play Console
npm run android:aab
# Salida: android/app/build/outputs/bundle/release/app-release.aab

# 5. (Opcional) Abrir proyecto nativo en Android Studio
npm run android:open
```

> **Hardening de producción**: en compilaciones `release`, `storeService.js` y `adService.js` bloquean automáticamente los simuladores locales de prueba; nunca se regalan compras ni anuncios simulados fuera de `npm run dev`.

---

## 3. Credenciales de Producción (`.env.local`) y Firma (`.aab`)

Copia [`.env.example`](../.env.example) a `.env.local` (ignorado en Git) en tu PC de compilación:

```env
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=tu_anon_public_key
VITE_APP_PLATFORM=auto

VITE_ADMOB_APP_ID=ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY
VITE_ADMOB_REWARDED_UNIT_ID=ca-app-pub-XXXXXXXXXXXXXXXX/ZZZZZZZZZZ
VITE_ADMOB_TESTING=false

VITE_REVENUECAT_ANDROID_KEY=goog_xxxxxxxxxxxxxxxxxxxxxxxx
VITE_PLAY_GAMES_APP_ID=123456789012
```

Para firmar el `.aab`, coloca tu `android/keystore.properties` (ignorado en Git) apuntando a tu Upload Keystore (`android/dyltec-upload-key.jks`) e incrementa `versionCode` en [`android/app/build.gradle`](../android/app/build.gradle) en cada nueva subida a Play Console.

---

## 4. Tabla Completa de los 26 Productos Integrados (`In-App Products`)

Registrar cada artículo en **Play Console → Monetizar con Play → Productos → Productos únicos (*One-time products*)** y vincular exactamente el mismo identificador en **RevenueCat → Products**:

| SKU exacto | Categoría | Tipo en Play Console | Entitlement sugerido | Precio ref. |
|---|---|---|---|---|
| `aog_battlepass_t1` | Pase T1 | No consumible | `battle_pass_t1` | \$4.49 USD |
| `aog_remove_ads_pass` | Destacado | No consumible | `remove_ads` | \$3.99 USD |
| `aog_starter_bundle` | Destacado | No consumible | `starter_bundle` | \$1.99 USD |
| `aog_ambrosia_60` | Ambrosía | Consumible | *(ninguno)* | \$1.49 USD |
| `aog_ambrosia_200` | Ambrosía | Consumible | *(ninguno)* | \$4.99 USD |
| `aog_ambrosia_450` | Ambrosía | Consumible | *(ninguno)* | \$8.99 USD |
| `aog_ambrosia_1000` | Ambrosía | Consumible | *(ninguno)* | \$17.99 USD |
| `aog_essence_1000` | Esencia | Consumible | *(ninguno)* | \$0.99 USD |
| `aog_essence_3200` | Esencia | Consumible | *(ninguno)* | \$2.99 USD |
| `aog_essence_8500` | Esencia | Consumible | *(ninguno)* | \$6.99 USD |
| `aog_essence_20000` | Esencia | Consumible | *(ninguno)* | \$14.99 USD |
| `aog_skin_aurelius_eclipse_imperial` | Skin Épica | No consumible | *(o por SKU)* | \$2.99 USD |
| `aog_skin_seleneira_eclipse` | Skin T1 | No consumible | *(o por SKU)* | \$4.99 USD |
| `aog_skin_nyxario_eclipse` | Skin T1 | No consumible | *(o por SKU)* | \$4.99 USD |
| `aog_skin_vulkanox_eclipse` | Skin T1 | No consumible | *(o por SKU)* | \$4.99 USD |
| `aog_skin_petalia_eclipse` | Skin T1 | No consumible | *(o por SKU)* | \$4.99 USD |
| `aog_god_kronar` | Dios | No consumible | *(o por SKU)* | \$1.99 USD |
| `aog_god_seleneira` | Dios | No consumible | *(o por SKU)* | \$1.99 USD |
| `aog_god_sylvana` | Dios | No consumible | *(o por SKU)* | \$1.99 USD |
| `aog_god_vulkanox` | Dios | No consumible | *(o por SKU)* | \$2.49 USD |
| `aog_god_zephyrion` | Dios | No consumible | *(o por SKU)* | \$2.49 USD |
| `aog_god_aetherion` | Dios | No consumible | *(o por SKU)* | \$2.49 USD |
| `aog_god_nyxario` | Dios | No consumible | *(o por SKU)* | \$2.99 USD |
| `aog_god_hefaestion` | Dios | No consumible | *(o por SKU)* | \$2.99 USD |
| `aog_god_alchemion` | Dios | No consumible | *(o por SKU)* | \$2.99 USD |
| `aog_god_petalia` | Dios | No consumible | *(o por SKU)* | \$2.99 USD |

---

## 5. Solución de Problemas Frecuentes en Google Play Billing / RevenueCat

### Error: `"There was a credentials issue. Check the underlying error for more details."`
Este error aparece cuando **Google Play cobra el método de pago** (Nequi / tarjeta / PSE), pero al intentar **validar el recibo** en el backend de RevenueCat, Google rechaza la **Service Account JSON**:
1. **Google Cloud Console → APIs y servicios → Biblioteca**: confirma que **Google Play Android Developer API** esté **Habilitada**.
2. **Google Play Console → Usuarios y permisos**: busca el correo de la cuenta de servicio (`...@...iam.gserviceaccount.com`), entra en **Permisos de la app → Ascension of Gods** y verifica que estén marcados:
   - **Ver datos financieros, pedidos e informes de cancelación de encuestas**
   - **Gestionar pedidos y suscripciones**
   - *(Guarda cambios — Google tarda entre 5 minutos y 24 horas en propagar permisos de una Service Account nueva).*
3. **RevenueCat → Project Settings → Apps → Ascension of Gods (Play Store)**: revisa la sección **Service Account Credentials JSON** y comprueba que los checks de validación estén en verde (si cambiaste la clave o creaste una nueva, vuelve a subir el `.json` actualizado).
4. **Licencias de prueba (*License Testers*)**: añade tu correo personal en **Play Console → Configuración → Pruebas de licencias** para probar compras reales sin cargos monetarios en Pruebas Internas/Cerradas. *(Si un cobro real falló antes de confirmarse, Google Play reembolsa automáticamente el importe al método de pago en un plazo máximo de 72 horas).*

---

## 6. Checklist Adicional en Google Play Console
- **Google AdMob + UMP**: configura App ID y unidad recompensada en `.env.local`, activa mensaje GDPR en AdMob y declara **ID de publicidad = Sí** en Play Console.
- **Google Play Games Services v2**: registra las huellas **SHA-1 de Play App Signing** y **SHA-1 de clave de subida** en los clientes OAuth 2.0 y publica los cambios en Play Games.
- **Seguridad de Datos y Política de Privacidad**: declara correo opcional (Supabase), ID de jugador (`AOG-XXXX-XXXX`), progreso/historial de compras y `AD_ID` (AdMob), más enlace a solicitud de eliminación de cuenta.
