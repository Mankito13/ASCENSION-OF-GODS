package com.dyltecgames.ascensionofgods;

import android.os.Bundle;
import android.view.Window;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.google.android.gms.games.PlayGamesSdk;

public class MainActivity extends BridgeActivity {

    private static final String PLACEHOLDER_PLAY_GAMES_ID = "000000000000";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Register custom native Google Play Games Services v2 Capacitor plugin before bridge init
        registerPlugin(PlayGamesPlugin.class);

        super.onCreate(savedInstanceState);

        // Keep screen awake during active dungeon runs & boss battles
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        applyImmersiveFullscreen();

        // Initialize Google Play Games SDK v2 only when a real Play Console App ID is configured
        try {
            String playGamesId = getString(R.string.play_games_app_id);
            if (playGamesId != null && !playGamesId.trim().isEmpty() && !PLACEHOLDER_PLAY_GAMES_ID.equals(playGamesId.trim())) {
                PlayGamesSdk.initialize(this);
            }
        } catch (Exception ignored) {
            // Keep startup resilient if Play Games ID is omitted in early test builds
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            applyImmersiveFullscreen();
        }
    }

    private void applyImmersiveFullscreen() {
        Window window = getWindow();
        if (window == null) return;
        WindowCompat.setDecorFitsSystemWindows(window, false);
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, window.getDecorView());
        if (controller != null) {
            controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            controller.hide(WindowInsetsCompat.Type.systemBars());
        }
    }
}
