package ai.growbro.app;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.annotation.Nullable;
import java.lang.ref.WeakReference;

/**
 * The incoming call screen Android shows over the lock screen (the ringing
 * notification's full-screen intent). It shows only who is calling: the CRM
 * itself opens after Answer, once the phone is unlocked.
 */
public class IncomingCallActivity extends Activity {

    private static WeakReference<IncomingCallActivity> current = new WeakReference<>(null);
    private final Handler handler = new Handler(Looper.getMainLooper());
    @Nullable
    private CallAlert alert;

    /** Closes the screen if it shows this call (null: whatever it shows). */
    static void finishFor(@Nullable String callId) {
        new Handler(Looper.getMainLooper()).post(() -> {
            IncomingCallActivity screen = current.get();
            if (screen == null || screen.alert == null) return;
            if (callId == null || callId.equals(screen.alert.callId)) screen.finish();
        });
    }

    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        showOverLockScreen();
        if (!show(getIntent())) finish();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (!show(intent)) finish();
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        if (current.get() == this) current = new WeakReference<>(null);
        super.onDestroy();
    }

    private void showOverLockScreen() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    private boolean show(@Nullable Intent intent) {
        CallAlert next = intent == null ? null : CallAlert.fromBundle(intent.getExtras());
        if (next == null || !CallAlert.RING.equals(next.type) || next.expired(System.currentTimeMillis())) return false;
        alert = next;
        current = new WeakReference<>(this);
        setContentView(build(next));
        handler.removeCallbacksAndMessages(null);
        if (next.expiresAt > 0) {
            handler.postDelayed(this::finish, Math.max(0, next.expiresAt - System.currentTimeMillis()));
        }
        return true;
    }

    private int dp(int value) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, value, getResources().getDisplayMetrics()));
    }

    private View build(CallAlert call) {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER_HORIZONTAL);
        root.setBackgroundColor(Color.parseColor("#14161A"));
        root.setPadding(dp(24), dp(96), dp(24), dp(72));

        TextView title = new TextView(this);
        title.setText(call.title.isEmpty() ? getString(R.string.call_incoming) : call.title);
        title.setTextColor(Color.parseColor("#A7F3D0"));
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        title.setGravity(Gravity.CENTER);
        root.addView(title);

        TextView caller = new TextView(this);
        caller.setText(call.body);
        caller.setTextColor(Color.WHITE);
        caller.setTextSize(TypedValue.COMPLEX_UNIT_SP, 30);
        caller.setTypeface(Typeface.DEFAULT_BOLD);
        caller.setGravity(Gravity.CENTER);
        caller.setPadding(0, dp(16), 0, 0);
        root.addView(caller);

        View space = new View(this);
        root.addView(space, new LinearLayout.LayoutParams(1, 0, 1f));

        LinearLayout buttons = new LinearLayout(this);
        buttons.setOrientation(LinearLayout.HORIZONTAL);
        buttons.setGravity(Gravity.CENTER);
        buttons.addView(button(call.decline.isEmpty() ? getString(R.string.call_decline) : call.decline, "#DC2626", v -> decline()));
        View gap = new View(this);
        buttons.addView(gap, new LinearLayout.LayoutParams(dp(48), 1));
        buttons.addView(button(call.answer.isEmpty() ? getString(R.string.call_answer) : call.answer, "#16A34A", v -> answer()));
        root.addView(buttons);
        return root;
    }

    private Button button(String label, String color, View.OnClickListener onClick) {
        Button button = new Button(this);
        button.setText(label);
        button.setAllCaps(false);
        button.setTextColor(Color.WHITE);
        button.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        GradientDrawable background = new GradientDrawable();
        background.setColor(Color.parseColor(color));
        background.setCornerRadius(dp(32));
        button.setBackground(background);
        button.setMinWidth(dp(128));
        button.setMinHeight(dp(64));
        button.setPadding(dp(20), 0, dp(20), 0);
        button.setOnClickListener(onClick);
        return button;
    }

    private void answer() {
        CallAlert call = alert;
        if (call == null) return;
        CallNotifications.cancel(this, call.tag);
        KeyguardManager keyguard = (KeyguardManager) getSystemService(KEYGUARD_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && keyguard != null && keyguard.isKeyguardLocked()) {
            // Unlock first: the CRM opens only for whoever can unlock the phone.
            keyguard.requestDismissKeyguard(
                this,
                new KeyguardManager.KeyguardDismissCallback() {
                    @Override
                    public void onDismissSucceeded() {
                        openApp(call);
                    }

                    @Override
                    public void onDismissCancelled() {
                        // Back to ringing for the team; the person can still answer from the app.
                        finish();
                    }
                }
            );
            return;
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD);
        }
        openApp(call);
    }

    private void openApp(CallAlert call) {
        startActivity(CallActions.openAppIntent(this, call.answerPath(), call.callId));
        finish();
    }

    private void decline() {
        CallAlert call = alert;
        if (call == null) return;
        CallNotifications.cancel(this, call.tag);
        CallActions.decline(this, call.callId, null);
        finish();
    }
}
