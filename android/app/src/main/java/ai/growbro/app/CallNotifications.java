package ai.growbro.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.util.Log;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.app.Person;

/**
 * The phone's side of a call alert: a ringing call notification (Android's
 * call style, full screen on the lock screen, with the ringtone repeating
 * until it is handled), and the missed-call and callback alerts.
 */
final class CallNotifications {

    // Ringing calls: the ringtone, full screen on the lock screen.
    static final String CHANNEL_CALLS = "incoming_calls";
    // Missed calls, callbacks the AI promised, and the test ring.
    static final String CHANNEL_ALERTS = "call_alerts";
    // Each alert's tag names it; one id is enough.
    private static final int ID = 1;
    private static final long[] VIBRATION = new long[] { 0, 800, 600, 800, 600 };
    private static final int ACCENT = 0xFF10B981;
    private static final String TAG = "GrowbroCallAlerts";

    private CallNotifications() {}

    static void ensureChannels(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager == null) return;
        if (manager.getNotificationChannel(CHANNEL_CALLS) == null) {
            NotificationChannel calls = new NotificationChannel(
                CHANNEL_CALLS,
                context.getString(R.string.channel_calls),
                NotificationManager.IMPORTANCE_HIGH
            );
            calls.setDescription(context.getString(R.string.channel_calls_description));
            calls.setSound(
                Settings.System.DEFAULT_RINGTONE_URI,
                new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()
            );
            calls.enableVibration(true);
            calls.setVibrationPattern(VIBRATION);
            calls.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            manager.createNotificationChannel(calls);
        }
        if (manager.getNotificationChannel(CHANNEL_ALERTS) == null) {
            NotificationChannel alerts = new NotificationChannel(
                CHANNEL_ALERTS,
                context.getString(R.string.channel_alerts),
                NotificationManager.IMPORTANCE_HIGH
            );
            alerts.setDescription(context.getString(R.string.channel_alerts_description));
            manager.createNotificationChannel(alerts);
        }
    }

    private static int requestCode(CallAlert alert, int action) {
        return (alert.tag.hashCode() & 0x0fffffff) * 8 + action;
    }

    private static PendingIntent openApp(Context context, String path, String callId, int requestCode) {
        Intent intent = CallActions.openAppIntent(context, path, callId);
        // A distinct data URI keeps each call's intents apart.
        intent.setData(Uri.parse("growbro-alert://open/" + requestCode));
        return PendingIntent.getActivity(context, requestCode, intent, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private static void post(Context context, String tag, Notification notification) {
        if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) return;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager == null) return;
        try {
            manager.notify(tag, ID, notification);
        } catch (RuntimeException error) {
            // Notifications turned off, or the system refused this one.
            Log.w(TAG, "Could not show the call alert", error);
        }
    }

    static void showRing(Context context, CallAlert alert) {
        Intent screen = new Intent(context, IncomingCallActivity.class);
        screen.putExtras(alert.toBundle());
        screen.setData(Uri.parse("growbro-alert://ring/" + alert.callId));
        screen.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_USER_ACTION);
        PendingIntent screenIntent = PendingIntent.getActivity(
            context,
            requestCode(alert, 1),
            screen,
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
        );
        PendingIntent answer = openApp(context, alert.answerPath(), alert.callId, requestCode(alert, 2));
        Intent decline = new Intent(context, CallActionReceiver.class);
        decline.setAction(CallActionReceiver.ACTION_DECLINE);
        decline.putExtra(CallActions.EXTRA_CALL_ID, alert.callId);
        PendingIntent declineIntent = PendingIntent.getBroadcast(
            context,
            requestCode(alert, 3),
            decline,
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
        );

        String caller = alert.body.isEmpty() ? alert.title : alert.body;
        Person person = new Person.Builder().setName(caller).setImportant(true).build();
        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_CALLS)
            .setSmallIcon(R.drawable.ic_stat_call)
            .setColor(ACCENT)
            .setContentTitle(caller)
            .setContentText(alert.title)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setAutoCancel(false)
            .setOnlyAlertOnce(false)
            .setContentIntent(screenIntent)
            // Android's call screen over the lock screen. Android 14+ asks
            // the person to allow it; without it this shows as a heads-up.
            .setFullScreenIntent(screenIntent, true)
            .setStyle(NotificationCompat.CallStyle.forIncomingCall(person, declineIntent, answer))
            // Android 7 and older have no channels.
            .setSound(Settings.System.DEFAULT_RINGTONE_URI, AudioManager.STREAM_RING)
            .setVibrate(VIBRATION);
        long left = alert.expiresAt - System.currentTimeMillis();
        if (alert.expiresAt > 0 && left > 0) builder.setTimeoutAfter(left);
        Notification notification = builder.build();
        // Repeat the ringtone until the ring is answered, declined or over.
        notification.flags |= Notification.FLAG_INSISTENT;
        post(context, alert.tag, notification);
    }

    static void showAlert(Context context, CallAlert alert) {
        boolean test = CallAlert.TEST.equals(alert.type);
        PendingIntent open = openApp(context, alert.path, alert.callId, requestCode(alert, 4));
        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, test ? CHANNEL_CALLS : CHANNEL_ALERTS)
            .setSmallIcon(R.drawable.ic_stat_call)
            .setColor(ACCENT)
            .setContentTitle(alert.title)
            .setContentText(alert.body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(alert.body))
            .setCategory(test ? NotificationCompat.CATEGORY_CALL : NotificationCompat.CATEGORY_MISSED_CALL)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setShowWhen(true)
            .setWhen(System.currentTimeMillis())
            .setContentIntent(open);
        if (test) {
            // The test plays the ringtone once, so the person hears what a call sounds like.
            builder.setSound(Settings.System.DEFAULT_RINGTONE_URI, AudioManager.STREAM_RING).setTimeoutAfter(30_000);
        }
        if (!alert.callBack.isEmpty()) {
            builder.addAction(0, alert.callBack, openApp(context, alert.path, alert.callId, requestCode(alert, 5)));
        }
        post(context, alert.tag, builder.build());
    }

    static void cancel(Context context, String tag) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager != null) manager.cancel(tag, ID);
    }

    /** Android 14+: whether the app may show the call screen over the lock screen. */
    static boolean canUseFullScreen(Context context) {
        if (Build.VERSION.SDK_INT < 34) return true;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        return manager != null && manager.canUseFullScreenIntent();
    }
}
