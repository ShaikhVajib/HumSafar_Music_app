package com.humsafar.app;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(HumSafarMediaPlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    public void onPause() {
        super.onPause();
        // Screen lock / minimise must not pause the music. Bridge.onPause()
        // pauses the WebView; while the media service is playing, resume it
        // straight away so timers and audio keep running in the background.
        if (!HumSafarMediaPlugin.isPlaying) {
            return;
        }
        try {
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().onResume();
            }
        } catch (Exception ignored) {
            // Keep-alive is best-effort; the service still protects playback
        }
    }
}
