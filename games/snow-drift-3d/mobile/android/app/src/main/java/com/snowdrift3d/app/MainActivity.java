package com.snowdrift3d.app;

import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

/**
 * SNOW DRIFT 3D — Capacitor 8 bridge host (V4.20).
 *
 * <p>The whole game is the bundled three.js build in {@code assets/public} served by Capacitor from
 * {@code https://localhost/} (same origin as the web build: relative {@code ./assets/...} paths and the
 * {@code /packs/...} Play Asset Delivery overlay resolve identically). This activity adds the native shell:
 *
 * <ul>
 *   <li>immersive full-screen — status bar, navigation bar and cut-out margins are hidden
 *       ({@code BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE}); re-applied whenever the window regains focus;</li>
 *   <li>{@code FLAG_KEEP_SCREEN_ON} — the screen never sleeps mid-drive;</li>
 *   <li>WebView: media playback needs no user gesture (engine audio), pinched zoom off, system font scaling
 *       neutralised ({@code setTextZoom(100)}) so the pixel HUD never reflows, obsidian {@code #0B0F16} canvas,
 *       overscroll glow / scrollbars off, UA suffixed {@code SnowDrift3D/4.20.0};</li>
 *   <li>portrait lock + hardware acceleration are declared in AndroidManifest.xml.</li>
 * </ul>
 */
public class MainActivity extends BridgeActivity {
    /** Mirrors versionName in app/build.gradle (and GAME_VERSION in src/config.js). */
    public static final String GAME_VERSION = "4.20.0";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        hideSystemBars();

        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView != null) {
            WebSettings s = webView.getSettings();
            s.setMediaPlaybackRequiresUserGesture(false);   // exhaust / tyre audio starts on the first unlock() touch
            s.setDomStorageEnabled(true);                    // localStorage save (snowdrift3d.save.v1)
            s.setSupportZoom(false);
            s.setBuiltInZoomControls(false);
            s.setDisplayZoomControls(false);
            s.setTextZoom(100);
            s.setUserAgentString(s.getUserAgentString() + " SnowDrift3D/" + GAME_VERSION);
            webView.setBackgroundColor(0xFF0B0F16);
            webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
            webView.setVerticalScrollBarEnabled(false);
            webView.setHorizontalScrollBarEnabled(false);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    private void hideSystemBars() {
        Window window = getWindow();
        WindowCompat.setDecorFitsSystemWindows(window, false);
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, window.getDecorView());
        if (controller != null) {
            controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            controller.hide(WindowInsetsCompat.Type.systemBars());
        }
    }
}
