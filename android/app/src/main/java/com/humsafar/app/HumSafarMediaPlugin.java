package com.humsafar.app;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Bridge between the web player and the foreground media service.
 * JavaScript calls {@code update(...)} with the current song and state;
 * notification / lock-screen button taps come back as "mediaAction" events.
 */
@CapacitorPlugin(name = "HumSafarMedia")
public class HumSafarMediaPlugin extends Plugin {

    /** Read by MainActivity to keep the WebView alive while music plays. */
    public static volatile boolean isPlaying = false;

    private static final int NOTIFICATION_PERMISSION_REQUEST = 7917;
    private boolean permissionRequested = false;

    @Override
    public void load() {
        try {
            MediaPlaybackService.setActionListener((action, positionMs) -> {
                try {
                    if (getBridge() != null && getBridge().getWebView() != null) {
                        getBridge().getWebView().onResume();
                    }
                } catch (Throwable ignored) {
                    // Best-effort keep-alive
                }
                JSObject data = new JSObject();
                data.put("action", action);
                data.put("positionMs", positionMs);
                notifyListeners("mediaAction", data);
            });
        } catch (Throwable ignored) {
            // Media bridge is optional: the app must always start
        }
    }

    @PluginMethod
    public void update(PluginCall call) {
        String state = call.getString("state", "none");
        isPlaying = "playing".equals(state);

        // Android 13+: the media notification needs the notification permission
        if (Build.VERSION.SDK_INT >= 33 && !permissionRequested
                && getContext() != null
                && ContextCompat.checkSelfPermission(getContext(), Manifest.permission.POST_NOTIFICATIONS)
                        != PackageManager.PERMISSION_GRANTED
                && getActivity() != null) {
            permissionRequested = true;
            try {
                ActivityCompat.requestPermissions(
                        getActivity(),
                        new String[]{Manifest.permission.POST_NOTIFICATIONS},
                        NOTIFICATION_PERMISSION_REQUEST);
            } catch (Throwable ignored) {
                // Permission dialog is best-effort
            }
        }

        if ("none".equals(state)) {
            getContext().stopService(new Intent(getContext(), MediaPlaybackService.class));
            call.resolve();
            return;
        }

        Double durationMs = call.getDouble("durationMs");
        Double positionMs = call.getDouble("positionMs");
        Intent intent = MediaPlaybackService.updateIntent(
                getContext(),
                call.getString("title", ""),
                call.getString("artist", ""),
                call.getString("album", ""),
                call.getString("artworkUrl"),
                state,
                durationMs == null ? 0 : durationMs.longValue(),
                positionMs == null ? 0 : positionMs.longValue());
        try {
            ContextCompat.startForegroundService(getContext(), intent);
        } catch (Throwable ignored) {
            // Starting the notification must never break playback
        }

        // The activity may already be paused (screen lock): make sure the
        // WebView's timers/media are running so playback continues.
        try {
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().onResume();
            }
        } catch (Exception ignored) {
            // Never let the keep-alive break playback sync
        }
        call.resolve();
    }
}
