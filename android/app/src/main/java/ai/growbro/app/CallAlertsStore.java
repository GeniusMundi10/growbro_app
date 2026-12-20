package ai.growbro.app;

import android.content.Context;
import android.content.SharedPreferences;
import androidx.annotation.Nullable;

/** Whether this install's call alerts are on, and its latest Firebase token. */
final class CallAlertsStore {

    private static final String PREFS = "growbro_call_alerts";
    private static final String ENABLED = "enabled";
    private static final String TOKEN = "token";

    private CallAlertsStore() {}

    private static SharedPreferences prefs(Context context) {
        return context.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static boolean enabled(Context context) {
        return prefs(context).getBoolean(ENABLED, false);
    }

    static void setEnabled(Context context, boolean enabled) {
        prefs(context).edit().putBoolean(ENABLED, enabled).apply();
    }

    @Nullable
    static String token(Context context) {
        return prefs(context).getString(TOKEN, null);
    }

    static void setToken(Context context, @Nullable String token) {
        if (token == null) prefs(context).edit().remove(TOKEN).apply();
        else prefs(context).edit().putString(TOKEN, token).apply();
    }
}
