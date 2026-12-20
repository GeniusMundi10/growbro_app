package ai.growbro.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Decline on the ringing notification: stops the ring here and declines the call. */
public class CallActionReceiver extends BroadcastReceiver {

    static final String ACTION_DECLINE = "ai.growbro.app.DECLINE_CALL";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || !ACTION_DECLINE.equals(intent.getAction())) return;
        String callId = intent.getStringExtra(CallActions.EXTRA_CALL_ID);
        if (!CallAlert.isCallId(callId)) return;
        CallNotifications.cancel(context, CallAlert.tagFor(callId));
        IncomingCallActivity.finishFor(callId);
        final PendingResult pending = goAsync();
        CallActions.decline(context, callId, pending::finish);
    }
}
