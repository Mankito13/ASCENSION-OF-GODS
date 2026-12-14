# ASCENSION OF GODS — ProGuard / R8 Keep Rules (Capacitor 8, AdMob, RevenueCat, Play Games v2)

# Keep Capacitor plugins & bridge methods invoked via reflection
-keep class com.dyltecgames.ascensionofgods.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod <methods>;
}

# Keep RevenueCat / Google Play Billing classes
-keep class com.revenuecat.** { *; }
-keep class com.android.billingclient.** { *; }

# Keep Google Mobile Ads (AdMob) & UMP consent SDK classes
-keep public class com.google.android.gms.ads.** { public *; }
-keep public class com.google.android.ump.** { public *; }

# Keep Google Play Games Services v2
-keep class com.google.android.gms.games.** { *; }
