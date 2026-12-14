package com.dyltecgames.ascensionofgods;

import android.app.Activity;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.games.GamesSignInClient;
import com.google.android.gms.games.PlayGames;
import com.google.android.gms.games.Player;

/**
 * Custom Capacitor 8 native plugin wrapping official Google Play Games Services v2.
 * Fails cleanly with `reason: "not_configured"` when `play_games_app_id` is still placeholder,
 * and seamlessly authenticates Play Games players once configured with a real Play Console App ID.
 */
@CapacitorPlugin(name = "PlayGames")
public class PlayGamesPlugin extends Plugin {

    private static final String PLACEHOLDER_APP_ID = "000000000000";

    private boolean isConfigured() {
        try {
            String appId = getContext().getString(R.string.play_games_app_id);
            return appId != null && !appId.trim().isEmpty() && !PLACEHOLDER_APP_ID.equals(appId.trim());
        } catch (Exception ignored) {
            return false;
        }
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        JSObject result = new JSObject();
        result.put("available", true);
        boolean configured = isConfigured();
        result.put("configured", configured);

        if (!configured) {
            result.put("signedIn", false);
            call.resolve(result);
            return;
        }

        Activity activity = getActivity();
        if (activity == null) {
            result.put("signedIn", false);
            call.resolve(result);
            return;
        }

        try {
            GamesSignInClient signInClient = PlayGames.getGamesSignInClient(activity);
            signInClient
                .isAuthenticated()
                .addOnCompleteListener(task -> {
                    boolean signedIn = task.isSuccessful() && task.getResult() != null && task.getResult().isAuthenticated();
                    result.put("signedIn", signedIn);
                    call.resolve(result);
                });
        } catch (Exception e) {
            result.put("signedIn", false);
            result.put("error", e.getMessage());
            call.resolve(result);
        }
    }

    @PluginMethod
    public void signIn(PluginCall call) {
        if (!isConfigured()) {
            JSObject out = new JSObject();
            out.put("ok", false);
            out.put("reason", "not_configured");
            call.resolve(out);
            return;
        }

        Activity activity = getActivity();
        if (activity == null) {
            JSObject out = new JSObject();
            out.put("ok", false);
            out.put("reason", "no_activity");
            call.resolve(out);
            return;
        }

        try {
            GamesSignInClient signInClient = PlayGames.getGamesSignInClient(activity);
            signInClient
                .signIn()
                .addOnCompleteListener(authTask -> {
                    boolean isAuth =
                        authTask.isSuccessful() &&
                        authTask.getResult() != null &&
                        authTask.getResult().isAuthenticated();
                    if (!isAuth) {
                        JSObject out = new JSObject();
                        out.put("ok", false);
                        out.put("reason", "cancelled");
                        if (authTask.getException() != null) {
                            out.put("error", authTask.getException().getMessage());
                        }
                        call.resolve(out);
                        return;
                    }

                    PlayGames.getPlayersClient(activity)
                        .getCurrentPlayer()
                        .addOnCompleteListener(playerTask -> {
                            JSObject out = new JSObject();
                            if (playerTask.isSuccessful() && playerTask.getResult() != null) {
                                Player player = playerTask.getResult();
                                out.put("ok", true);
                                out.put("playerId", player.getPlayerId());
                                out.put("displayName", player.getDisplayName());
                                out.put("title", player.getTitle());
                            } else {
                                out.put("ok", false);
                                out.put("reason", "player_fetch_failed");
                                if (playerTask.getException() != null) {
                                    out.put("error", playerTask.getException().getMessage());
                                }
                            }
                            call.resolve(out);
                        });
                });
        } catch (Exception e) {
            JSObject out = new JSObject();
            out.put("ok", false);
            out.put("reason", "exception");
            out.put("error", e.getMessage());
            call.resolve(out);
        }
    }
}
