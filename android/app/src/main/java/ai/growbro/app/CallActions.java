package ai.growbro.app;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.util.Log;
import android.webkit.CookieManager;
import androidx.annotation.Nullable;
import com.getcapacitor.CapConfig;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/** Opening the CRM on a call, and declining a call without opening it. */
final class CallActions {

    static final String EXTRA_OPEN_PATH = "ai.growbro.app.OPEN_PATH";
    static final String EXTRA_CALL_ID = "ai.growbro.app.CALL_ID";
    // Not ACTION_VIEW, so the App plugin doesn't report it to the CRM as a deep link.
    static final String ACTION_OPEN = "ai.growbro.app.OPEN_CALL_ALERT";

    private static final String TAG = "GrowbroCallAlerts";
    // The same address capacitor.config.ts opens; used if the config can't be read.
    private static final String FALLBACK_ORIGIN = "https://crm.growbro.ai";
    private static volatile String origin;

    private CallActions() {}

    /** https://crm.growbro.ai: where the app's web view loads the CRM. */
    static String crmOrigin(Context context) {
        String cached = origin;
        if (cached != null) return cached;
        String found = FALLBACK_ORIGIN;
        try {
            String serverUrl = CapConfig.loadDefault(context.getApplicationContext()).getServerUrl();
            if (serverUrl != null) {
                Uri uri = Uri.parse(serverUrl);
                if ("https".equals(uri.getScheme()) && uri.getHost() != null && uri.getPort() == -1) {
                    found = "https://" + uri.getHost();
                }
            }
        } catch (Exception error) {
            Log.w(TAG, "Could not read the app config; using " + FALLBACK_ORIGIN, error);
        }
        origin = found;
        return found;
    }

    /** Opens the app on a CRM page (and clears that call's ring). */
    static Intent openAppIntent(Context context, String path, @Nullable String callId) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setAction(ACTION_OPEN);
        intent.putExtra(EXTRA_OPEN_PATH, CallAlert.safePath(path));
        if (CallAlert.isCallId(callId)) intent.putExtra(EXTRA_CALL_ID, callId);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return intent;
    }

    /**
     * Declines a ringing call (the CRM's own /decline), signed in as the
     * person signed in to the app's web view. Runs off the main thread; `done`
     * runs when it is over, whatever happened.
     */
    static void decline(Context context, String callId, @Nullable Runnable done) {
        if (!CallAlert.isCallId(callId)) {
            if (done != null) done.run();
            return;
        }
        final String base = crmOrigin(context);
        String cookies = null;
        try {
            // Read on the caller's thread: the web view's cookie store wants the main thread first.
            cookies = CookieManager.getInstance().getCookie(base);
        } catch (Exception error) {
            Log.w(TAG, "No web view cookies to decline with", error);
        }
        final String cookieHeader = cookies;
        new Thread(() -> {
            HttpURLConnection connection = null;
            try {
                if (cookieHeader == null || cookieHeader.isEmpty()) {
                    Log.w(TAG, "Not signed in in the app: the call keeps ringing for the team");
                    return;
                }
                connection = (HttpURLConnection) new URL(base + "/api/whatsapp-calls/" + callId + "/decline").openConnection();
                connection.setRequestMethod("POST");
                connection.setConnectTimeout(8000);
                connection.setReadTimeout(8000);
                connection.setInstanceFollowRedirects(false);
                connection.setRequestProperty("Cookie", cookieHeader);
                connection.setRequestProperty("Content-Type", "application/json");
                connection.setDoOutput(true);
                try (OutputStream out = connection.getOutputStream()) {
                    out.write("{}".getBytes(StandardCharsets.UTF_8));
                }
                int status = connection.getResponseCode();
                if (status >= 300) Log.w(TAG, "Decline answered " + status);
            } catch (Exception error) {
                Log.w(TAG, "Decline failed", error);
            } finally {
                if (connection != null) connection.disconnect();
                if (done != null) done.run();
            }
        }, "growbro-decline").start();
    }
}
