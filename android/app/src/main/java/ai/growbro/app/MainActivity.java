package ai.growbro.app;

import android.content.Intent;
import android.os.Bundle;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    // Whether the app is on screen: then the CRM rings itself, and a ringing
    // notification would only ring twice.
    private static volatile boolean onScreen = false;

    static boolean isOnScreen() {
        return onScreen;
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Plugins of the app's own register before the bridge starts.
        registerPlugin(CallAlertsPlugin.class);
        super.onCreate(savedInstanceState);
        CallNotifications.ensureChannels(this);
    }

    @Override
    public void onResume() {
        super.onResume();
        onScreen = true;
    }

    @Override
    public void onPause() {
        onScreen = false;
        super.onPause();
    }

    /** Also runs once at start with the launch intent (BridgeActivity.load). */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        openFromAlert(intent);
    }

    /** An alert's Answer, Call back or tap: open the CRM on that page. */
    private void openFromAlert(Intent intent) {
        if (intent == null || !CallActions.ACTION_OPEN.equals(intent.getAction())) return;
        String path = intent.getStringExtra(CallActions.EXTRA_OPEN_PATH);
        String callId = intent.getStringExtra(CallActions.EXTRA_CALL_ID);
        // Handled once: a recreated activity must not answer again.
        intent.setAction(Intent.ACTION_MAIN);
        intent.removeExtra(CallActions.EXTRA_OPEN_PATH);
        if (path == null) return;
        if (CallAlert.isCallId(callId)) {
            CallNotifications.cancel(this, CallAlert.tagFor(callId));
            IncomingCallActivity.finishFor(callId);
        }
        if (bridge == null) return;
        final WebView webView = bridge.getWebView();
        if (webView == null) return;
        final String url = CallActions.crmOrigin(this) + CallAlert.safePath(path);
        webView.post(() -> webView.loadUrl(url));
    }
}
