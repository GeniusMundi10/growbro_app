package ai.growbro.app;

import androidx.annotation.NonNull;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

/**
 * Receives the CRM's call alerts (high-priority Firebase data messages), even
 * with the app closed, and rings the phone or updates the alert.
 */
public class CallAlertsMessagingService extends FirebaseMessagingService {

    @Override
    public void onNewToken(@NonNull String token) {
        // The CRM saves the new token the next time the app opens
        // (growbro_crmtool: push-alerts.ts syncPushAlerts).
        CallAlertsStore.setToken(this, token);
    }

    @Override
    public void onMessageReceived(@NonNull RemoteMessage message) {
        CallAlert alert = CallAlert.from(message.getData());
        if (alert == null || !CallAlertsStore.enabled(this)) return;
        CallNotifications.ensureChannels(this);
        switch (alert.type) {
            case CallAlert.RING:
                if (alert.expired(System.currentTimeMillis())) {
                    // Arrived after the call stopped ringing (the phone was offline).
                    CallNotifications.showAlert(this, alert.asLate());
                } else if (!MainActivity.isOnScreen()) {
                    // With the app on screen the CRM rings itself.
                    CallNotifications.showRing(this, alert);
                }
                break;
            case CallAlert.ANSWERED:
            case CallAlert.ENDED:
                CallNotifications.cancel(this, alert.tag);
                IncomingCallActivity.finishFor(alert.callId);
                break;
            case CallAlert.MISSED:
                IncomingCallActivity.finishFor(alert.callId);
                CallNotifications.showAlert(this, alert);
                break;
            default:
                CallNotifications.showAlert(this, alert);
                break;
        }
    }
}
