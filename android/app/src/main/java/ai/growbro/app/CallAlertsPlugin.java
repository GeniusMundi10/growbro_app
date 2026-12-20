package ai.growbro.app;

import android.Manifest;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.FirebaseMessaging;
import java.util.Locale;

/**
 * GrowbroCallAlerts: what the CRM (growbro_crmtool:
 * components/whatsapp-calls/push-alerts.ts) uses to turn this phone's call
 * alerts on and off.
 *
 * getStatus()           { available, notifications, fullScreen, token, model }
 * enable()              asks for notification permission, then a Firebase token
 * disable()             drops the token, so nothing more arrives
 * openSettings({page})  Android's notification or full-screen settings for the app
 * cancel({callIds})     clears those calls' rings (they stopped ringing in the CRM)
 */
@CapacitorPlugin(
    name = "GrowbroCallAlerts",
    permissions = { @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS }) }
)
public class CallAlertsPlugin extends Plugin {

    private boolean firebaseReady() {
        // No google-services.json in the build: no Firebase, no alerts.
        return !FirebaseApp.getApps(getContext()).isEmpty();
    }

    private String notificationsState() {
        boolean on = NotificationManagerCompat.from(getContext()).areNotificationsEnabled();
        if (Build.VERSION.SDK_INT < 33) return on ? "granted" : "denied";
        PermissionState state = getPermissionState("notifications");
        if (state == PermissionState.GRANTED) return on ? "granted" : "denied";
        if (state == PermissionState.DENIED) return "denied";
        return "prompt";
    }

    private static String model() {
        String maker = Build.MANUFACTURER == null ? "" : Build.MANUFACTURER.trim();
        String model = Build.MODEL == null ? "" : Build.MODEL.trim();
        if (maker.isEmpty() || model.toLowerCase(Locale.ROOT).startsWith(maker.toLowerCase(Locale.ROOT))) return model;
        return maker.substring(0, 1).toUpperCase(Locale.ROOT) + maker.substring(1) + " " + model;
    }

    private JSObject status(String token) {
        JSObject result = new JSObject();
        result.put("available", firebaseReady());
        result.put("notifications", notificationsState());
        result.put("fullScreen", CallNotifications.canUseFullScreen(getContext()));
        result.put("token", token);
        result.put("model", model());
        return result;
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        if (!firebaseReady()) {
            call.resolve(status(null));
            return;
        }
        FirebaseMessaging.getInstance()
            .getToken()
            .addOnCompleteListener(task -> {
                String token = task.isSuccessful() ? task.getResult() : CallAlertsStore.token(getContext());
                if (token != null) CallAlertsStore.setToken(getContext(), token);
                call.resolve(status(token));
            });
    }

    @PluginMethod
    public void enable(PluginCall call) {
        if (!firebaseReady()) {
            call.resolve(status(null));
            return;
        }
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.GRANTED) {
            requestPermissionForAlias("notifications", call, "notificationsAnswered");
            return;
        }
        fetchToken(call);
    }

    @PermissionCallback
    private void notificationsAnswered(PluginCall call) {
        if (!"granted".equals(notificationsState())) {
            call.resolve(status(null));
            return;
        }
        fetchToken(call);
    }

    private void fetchToken(PluginCall call) {
        if (!"granted".equals(notificationsState())) {
            call.resolve(status(null));
            return;
        }
        CallNotifications.ensureChannels(getContext());
        FirebaseMessaging messaging = FirebaseMessaging.getInstance();
        messaging.setAutoInitEnabled(true);
        messaging
            .getToken()
            .addOnCompleteListener(task -> {
                String token = task.isSuccessful() ? task.getResult() : null;
                if (token == null || token.isEmpty()) {
                    call.reject("Could not get this phone's alert token. Check the connection and try again.", "token_failed");
                    return;
                }
                CallAlertsStore.setToken(getContext(), token);
                CallAlertsStore.setEnabled(getContext(), true);
                call.resolve(status(token));
            });
    }

    @PluginMethod
    public void disable(PluginCall call) {
        CallAlertsStore.setEnabled(getContext(), false);
        if (!firebaseReady()) {
            call.resolve();
            return;
        }
        FirebaseMessaging.getInstance()
            .deleteToken()
            .addOnCompleteListener(task -> {
                CallAlertsStore.setToken(getContext(), null);
                call.resolve();
            });
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        String page = call.getString("page", "notifications");
        String pkg = getContext().getPackageName();
        Intent intent;
        if ("full_screen".equals(page) && Build.VERSION.SDK_INT >= 34) {
            intent = new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + pkg));
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
            intent.putExtra(Settings.EXTRA_APP_PACKAGE, pkg);
        } else {
            intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + pkg));
        }
        try {
            getActivity().startActivity(intent);
        } catch (ActivityNotFoundException error) {
            getActivity().startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + pkg)));
        }
        call.resolve();
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        JSArray ids = call.getArray("callIds", new JSArray());
        for (int i = 0; i < ids.length(); i++) {
            String callId = ids.optString(i, null);
            if (!CallAlert.isCallId(callId)) continue;
            CallNotifications.cancel(getContext(), CallAlert.tagFor(callId));
            IncomingCallActivity.finishFor(callId);
        }
        call.resolve();
    }
}
