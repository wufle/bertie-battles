package au.bertie.battles;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.hardware.input.InputManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Full-screen host for the game, which ships entirely inside assets/index.html. */
public class MainActivity extends Activity implements InputManager.InputDeviceListener {
    /** Every axis the game might need, in the order src/pad.js reads them. */
    private static final int[] AXES = {
        MotionEvent.AXIS_X, MotionEvent.AXIS_Y, MotionEvent.AXIS_Z, MotionEvent.AXIS_RZ,
        MotionEvent.AXIS_RX, MotionEvent.AXIS_RY, MotionEvent.AXIS_LTRIGGER,
        MotionEvent.AXIS_RTRIGGER, MotionEvent.AXIS_HAT_X, MotionEvent.AXIS_HAT_Y,
        MotionEvent.AXIS_BRAKE, MotionEvent.AXIS_GAS};

    private WebView web;
    private String sticks;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        startWeb();
        ((InputManager) getSystemService(Context.INPUT_SERVICE)).registerInputDeviceListener(this, null);
    }

    private void startWeb() {
        web = new WebView(this);
        sticks = null;
        web.setBackgroundColor(0xff2b1a12);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setHapticFeedbackEnabled(false);
        web.setLongClickable(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        // lets a controller press open the download link, which Android doesn't count as a tap
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView v, String url) {
                findPads();
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, String url) {
                // The game never leaves its own page. The one link out is to its own releases.
                if (url.startsWith("https://github.com/wufle/bertie-battles/releases/")) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                    } catch (ActivityNotFoundException e) {
                        // no browser on this phone
                    }
                }
                return true;
            }

            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                // Android reclaimed the renderer: rebuild rather than crash.
                ((ViewGroup) v.getParent()).removeView(v);
                v.destroy();
                startWeb();
                return true;
            }
        });
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
        hideBars();
    }

    @SuppressWarnings("deprecation")
    private void hideBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.systemBars());
                c.setSystemBarsBehavior(
                        WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    // ---- game controllers. Android's own readings go to src/pad.js, which works out the rest.

    private static boolean isPad(InputDevice d) {
        return d != null && !d.isVirtual() && d.supportsSource(InputDevice.SOURCE_JOYSTICK)
                && d.getMotionRange(MotionEvent.AXIS_X) != null
                && d.hasKeys(KeyEvent.KEYCODE_BUTTON_A)[0];
    }

    private void tell(String call) {
        web.evaluateJavascript("window.padNative&&window.padNative." + call, null);
    }

    private void findPads() {
        for (int id : InputDevice.getDeviceIds()) onInputDeviceAdded(id);
    }

    @Override
    public void onInputDeviceAdded(int id) {
        InputDevice d = InputDevice.getDevice(id);
        if (!isPad(d)) return;
        boolean[] k = d.hasKeys(KeyEvent.KEYCODE_BUTTON_B, KeyEvent.KEYCODE_BUTTON_C,
                KeyEvent.KEYCODE_BUTTON_THUMBR);
        boolean triggers = d.getMotionRange(MotionEvent.AXIS_LTRIGGER) != null
                || d.getMotionRange(MotionEvent.AXIS_BRAKE) != null;
        tell("add(" + id + ",{vendor:" + d.getVendorId() + ",b:" + k[0] + ",c:" + k[1]
                + ",r3:" + k[2] + ",triggers:" + triggers + "})");
    }

    @Override
    public void onInputDeviceRemoved(int id) {
        tell("gone(" + id + ")");
    }

    @Override
    public void onInputDeviceChanged(int id) {
        onInputDeviceAdded(id);
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        int c = e.getKeyCode();
        boolean ours = KeyEvent.isGamepadButton(c) || (c >= KeyEvent.KEYCODE_DPAD_UP
                && c <= KeyEvent.KEYCODE_DPAD_CENTER);
        if (!ours || c == KeyEvent.KEYCODE_BUTTON_MODE || !isPad(e.getDevice())) {
            return super.dispatchKeyEvent(e);
        }
        if (e.getRepeatCount() == 0) {
            tell("key(" + e.getDeviceId() + "," + c + "," + e.getScanCode() + ","
                    + (e.getAction() == KeyEvent.ACTION_DOWN) + ")");
        }
        return true;
    }

    @Override
    public boolean dispatchGenericMotionEvent(MotionEvent e) {
        if (!e.isFromSource(InputDevice.SOURCE_JOYSTICK)
                || e.getActionMasked() != MotionEvent.ACTION_MOVE || !isPad(e.getDevice())) {
            return super.dispatchGenericMotionEvent(e);
        }
        StringBuilder b = new StringBuilder("axes(").append(e.getDeviceId()).append(",[");
        for (int a : AXES) b.append(Math.round(e.getAxisValue(a) * 1000) / 1000f).append(',');
        // sticks report far more often than the screen draws, so only the latest goes across
        boolean waiting = sticks != null;
        sticks = b.append("])").toString();
        if (!waiting) {
            web.postOnAnimation(() -> {
                tell(sticks);
                sticks = null;
            });
        }
        return true;
    }

    @Override
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) hideBars();
    }

    @Override
    protected void onPause() {
        web.evaluateJavascript("window.gamePause&&window.gamePause()", null);
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        findPads();
        hideBars();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        // The page answers true when it used the press (pause, or back to the menu).
        web.evaluateJavascript("!!(window.gameBack&&window.gameBack())", used -> {
            if (!"true".equals(used)) finish();
        });
    }

    @Override
    protected void onDestroy() {
        ((InputManager) getSystemService(Context.INPUT_SERVICE)).unregisterInputDeviceListener(this);
        web.destroy();
        super.onDestroy();
    }
}
