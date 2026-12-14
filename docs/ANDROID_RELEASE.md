# Guía de Empaquetado y Publicación Android — Google Play Store (Fase 3)

Esta guía documenta la arquitectura nativa **Android (Capacitor 8)** de **ASCENSION OF GODS** (`com.dyltecgames.ascensionofgods`) desarrollada por **DYLTEC Games**, junto con los comandos de compilación `.apk` / `.aab` y el checklist paso a paso para publicar en **Google Play Console**.

---

## 1. Ficha Técnica del Proyecto Nativo (`android/`)

| Parámetro | Valor configurado |
|---|---|
| **Application ID** | `com.dyltecgames.ascensionofgods` |
| **Nombre de App** | `Ascension of Gods` |
| **Motor Web → Nativo** | **Vite 6 (`dist/`, 100% offline)** + **Capacitor 8** |
| **SDK Android** | `minSdk 24` (Android 7.0+) · `compileSdk 36` · `targetSdk 36` |
| **Gráficos requeridos** | OpenGL ES 3.0 (`glEsVersion="0x00030000"`) / WebGL 2 |
| **Orientación** | Bloqueo nativo horizontal (`android:screenOrientation="sensorLandscape"`) |
| **Pantalla completa** | Modo inmersivo *edge-to-edge* (`WindowInsetsControllerCompat`), soporte de *notch* (`shortEdges`) y `FLAG_KEEP_SCREEN_ON` |
| **Splash nativo → Intro** | Splash Android 12+ en *Deep Void* `#0B0E14` sin ícono intrusivo, enlazado sin parpadeo con la intro vectorial **DYLTEC Games (2.2 s, no saltable)** |
| **Íconos adaptables** | Generados en `mipmap-{mdpi..xxxhdpi}` + `mipmap-anydpi-v26` + maestros Play Store en [`assets/brand/app-icon/`](../assets/brand/app-icon/) (`playstore-512.png`, `icon-1024.png`) |
| **Botón físico Atrás** | Gestionado por [`handleAndroidBackButton()`](../src/core/game.js): cierra modales/Tienda/Cuenta/Ajustes, pausa combate, retrocede del Salón al Título y nunca salta la intro DYLTEC |

### Plugins nativos integrados (`src/services/nativeBridge.js`)
- **`@capacitor/app`**: ciclo de vida (`appStateChange` → auto-pausa, silencio de audio y flush de guardado en la nube) + botón físico Atrás (`backButton`).
- **`@capacitor/preferences`**: espejo persistente en `SharedPreferences` de Android + hidratación automática al arranque (`hydrateFromNativePreferences()`) para evitar pérdida de progreso si el sistema limpia la caché del WebView.
- **`@capacitor/status-bar` & `@capacitor/splash-screen`**: ocultamiento de barras del sistema y transición limpia del *splash* nativo.
- **`@capacitor-community/admob`**: anuncios recompensados + flujo de consentimiento **Google UMP (GDPR/EEA)** en [`src/services/adService.js`](../src/services/adService.js).
- **`@revenuecat/purchases-capacitor`**: compras integradas de **Google Play Billing** con precios reales en moneda local, verificación de recibos y botón obligatorio **Restaurar Compras** en [`src/services/storeService.js`](../src/services/storeService.js).
- **`PlayGamesPlugin.java` (plugin nativo propio)**: integración directa con el SDK oficial **Google Play Games Services v2** (`com.google.android.gms:play-services-games-v2`) en [`android/app/src/main/java/com/dyltecgames/ascensionofgods/PlayGamesPlugin.java`](../android/app/src/main/java/com/dyltecgames/ascensionofgods/PlayGamesPlugin.java).

---

## 2. Comandos de Compilación Local

```bash
# 1. Compilar web offline (dist/) y sincronizar recursos/plugins hacia android/
npm run android:sync

# 2. Generar APK de pruebas para instalar directo en tu teléfono Android
npm run android:apk
# Salida: android/app/build/outputs/apk/debug/app-debug.apk

# 3. Generar Android App Bundle (.aab) para Google Play Console
npm run android:aab
# Salida: android/app/build/outputs/bundle/release/app-release.aab

# 4. (Opcional) Abrir el proyecto nativo en Android Studio
npm run android:open
```

> **Pruebas tempranas sin credenciales**: si aún no has creado `.env.local`, el APK compila y funciona al instante usando automáticamente el **App ID y Unidad Recompensada de prueba oficiales de Google AdMob** (`ca-app-pub-3940256099942544~3347511713` / `5224354917`, evitando cualquier riesgo de sanción de AdMob), el simulador verificado para la Tienda y manejo seguro sin fallos en Play Games.

---

## 3. Configuración de Credenciales de Producción (`.env.local`)

Copia [`.env.example`](../.env.example) a `.env.local` (ignorado en Git) y completa tus claves reales antes de compilar el `.aab` final:

```env
# Supabase (Guardado en la nube, Buzón Web Shop y Códigos Promocionales)
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=tu_anon_public_key
VITE_APP_PLATFORM=auto

# Google AdMob (Gradle inyecta VITE_ADMOB_APP_ID automáticamente en AndroidManifest.xml)
VITE_ADMOB_APP_ID=ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY
VITE_ADMOB_REWARDED_UNIT_ID=ca-app-pub-XXXXXXXXXXXXXXXX/ZZZZZZZZZZ
VITE_ADMOB_TESTING=false

# RevenueCat (clave pública Android goog_... conectada a Google Play Billing)
VITE_REVENUECAT_ANDROID_KEY=goog_xxxxxxxxxxxxxxxxxxxxxxxx

# Google Play Games Services v2 (ID numérico del proyecto en Play Console)
VITE_PLAY_GAMES_APP_ID=123456789012
```

> Tanto Vite (`dist/`) como `android/app/build.gradle` leen `.env.local` automáticamente en un solo lugar.

---

## 4. Firma del App Bundle (`.aab`) para Google Play Store

1. Genera tu llave de subida (*Upload Keystore*) una única vez y **guárdala en un respaldo seguro fuera del repositorio**:
   ```bash
   keytool -genkey -v \
     -keystore android/dyltec-upload-key.jks \
     -keyalg RSA -keysize 2048 -validity 10000 \
     -alias ascension_upload
   ```
2. Copia [`android/keystore.properties.example`](../android/keystore.properties.example) a `android/keystore.properties` (ignorado en Git) y escribe tus contraseñas.
3. Incrementa `versionCode` y `versionName` en [`android/app/build.gradle`](../android/app/build.gradle) en cada nueva subida a Play Console.
4. Ejecuta `npm run android:aab`: Gradle firmará automáticamente `android/app/build/outputs/bundle/release/app-release.aab`.

---

## 5. Checklist Paso a Paso en Google Play Console

### A. Ficha de la Tienda (*Store Listing*)
- **Ícono de alta resolución (512 × 512 px)**: subir [`assets/brand/app-icon/playstore-512.png`](../assets/brand/app-icon/playstore-512.png).
- **Idiomas iniciales**: Español (`es-419` / `es-ES`) e Inglés (`en-US`), alineados con la localización `ES/EN` integrada en el juego.
- **Categoría**: Juegos → Acción / Rol (*Action Roguelike*).

### B. Productos Integrados (*In-App Products* — mismos SKUs en Play Console y RevenueCat)
Crear cada artículo como **Producto único (*One-time product*)** en Play Console y vincularlos en RevenueCat:

| SKU exacto | Tipo en Play Console | Entitlement sugerido en RevenueCat | Precio ref. |
|---|---|---|---|
| `aog_remove_ads_pass` | No consumible | `remove_ads` | \$3.99 USD |
| `aog_starter_bundle` | No consumible | `starter_bundle` | \$1.99 USD |
| `aog_essence_1000` | Consumible | *(ninguno)* | \$0.99 USD |
| `aog_essence_3200` | Consumible | *(ninguno)* | \$2.99 USD |
| `aog_essence_8500` | Consumible | *(ninguno)* | \$6.99 USD |
| `aog_essence_20000` | Consumible | *(ninguno)* | \$14.99 USD |
| `aog_god_kronar` | No consumible | *(o por SKU)* | \$1.99 USD |
| `aog_god_seleneira` | No consumible | *(o por SKU)* | \$1.99 USD |
| `aog_god_sylvana` | No consumible | *(o por SKU)* | \$1.99 USD |
| `aog_god_vulkanox` | No consumible | *(o por SKU)* | \$2.49 USD |
| `aog_god_zephyrion` | No consumible | *(o por SKU)* | \$2.49 USD |
| `aog_god_aetherion` | No consumible | *(o por SKU)* | \$2.49 USD |
| `aog_god_nyxario` | No consumible | *(o por SKU)* | \$2.99 USD |
| `aog_god_hefaestion` | No consumible | *(o por SKU)* | \$2.99 USD |
| `aog_god_alchemion` | No consumible | *(o por SKU)* | \$2.99 USD |

### C. Google AdMob y Consentimiento UMP
1. Crea tu app Android en AdMob (`com.dyltecgames.ascensionofgods`) y copia el **App ID** (`~`) y la unidad **Bonificado / Rewarded** (`/`) en `.env.local`.
2. En **AdMob → Privacidad y mensajes**, activa un mensaje de **Reglamento Europeo (GDPR)** (el SDK UMP ya se invoca automáticamente desde `nativeAdMobInit()`).
3. En Play Console → **Contenido de la app → ID de publicidad**, marca **Sí** (usado para publicidad/análisis vía AdMob).

### D. Google Play Games Services v2
1. En **Play Console → Crecer → Servicios de juegos de Play → Configuración**, crea el proyecto de Play Games y obtén su **ID numérico** (`VITE_PLAY_GAMES_APP_ID`).
2. Agrega la huella **SHA-1** de tu clave de subida (`keytool -list -v -keystore android/dyltec-upload-key.jks`) y la **SHA-1 de Play App Signing** de Play Console.
3. Añade tu correo de prueba en la lista de *Testers* de Play Games antes de pasar a producción.

### E. Seguridad de Datos (*Data Safety*) y Política de Privacidad
- Publica una página pública de **Política de Privacidad** (GitHub Pages o tu dominio de DYLTEC Games) cubriendo:
  - Correo electrónico opcional (solo si el jugador vincula cuenta en Supabase para guardado en la nube).
  - ID interno de jugador (`AOG-XXXX-XXXX`), progreso de juego e historial de compras (para restaurar artículos y soporte).
  - Identificador de publicidad de Android (`AD_ID`) recopilado por Google AdMob para anuncios recompensados voluntarios (desactivable con Pase Sin Anuncios / UMP).
  - Instrucciones claras para solicitar eliminación de cuenta y datos (requisito obligatorio de Google Play).
- Sube tu primer `.aab` firmado a **Pruebas Internas (*Internal Testing*)**, verifica compras con **License Testers**, anuncios recompensados y Play Games en un teléfono real, y luego promociona a **Pruebas Cerradas → Producción**.
