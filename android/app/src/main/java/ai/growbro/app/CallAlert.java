package ai.growbro.app;

import android.os.Bundle;
import androidx.annotation.Nullable;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * One WhatsApp call alert from the CRM, as its Firebase data message carries
 * it (growbro_crmtool: lib/call-alerts.ts fcmData). The same fields the CRM's
 * browser service worker reads.
 *
 * type: ring (Answer and Decline, rings until handled), answered / ended (the
 * call stopped ringing: clear the ring), missed / callback (stays, with Call
 * back), test (the ring a person sends themselves from Calls settings).
 */
final class CallAlert {

    static final String RING = "ring";
    static final String ANSWERED = "answered";
    static final String ENDED = "ended";
    static final String MISSED = "missed";
    static final String CALLBACK = "callback";
    static final String TEST = "test";

    private static final Pattern CALL_ID = Pattern.compile("^[0-9a-fA-F-]{36}$");
    private static final Pattern TAG = Pattern.compile("^[A-Za-z0-9_-]{1,100}$");
    private static final int MAX_TEXT = 300;

    final String type;
    // Empty for the test ring.
    final String callId;
    final String title;
    final String body;
    // Alerts for one call share a tag, so each replaces the one before.
    final String tag;
    // A CRM page path, never another site.
    final String path;
    // When the ring is over (ms since the epoch), or 0.
    final long expiresAt;
    final String answer;
    final String decline;
    final String callBack;
    final String lateTitle;
    final String lateBody;

    private CallAlert(
        String type,
        String callId,
        String title,
        String body,
        String tag,
        String path,
        long expiresAt,
        String answer,
        String decline,
        String callBack,
        String lateTitle,
        String lateBody
    ) {
        this.type = type;
        this.callId = callId;
        this.title = title;
        this.body = body;
        this.tag = tag;
        this.path = path;
        this.expiresAt = expiresAt;
        this.answer = answer;
        this.decline = decline;
        this.callBack = callBack;
        this.lateTitle = lateTitle;
        this.lateBody = lateBody;
    }

    static boolean isCallId(@Nullable String value) {
        return value != null && CALL_ID.matcher(value).matches();
    }

    static String tagFor(String callId) {
        return "whatsapp-call-" + callId;
    }

    /** A CRM path such as /calls?call=…, or /calls for anything else. */
    static String safePath(@Nullable String value) {
        if (value == null || value.length() > MAX_TEXT) return "/calls";
        if (!value.startsWith("/") || value.startsWith("//") || value.contains("\\")) return "/calls";
        for (int i = 0; i < value.length(); i++) {
            if (value.charAt(i) < 0x20) return "/calls";
        }
        return value;
    }

    private static String text(@Nullable String value) {
        if (value == null) return "";
        String clean = value.replaceAll("[\\u0000-\\u001f\\u007f]", " ").trim();
        return clean.length() > MAX_TEXT ? clean.substring(0, MAX_TEXT) : clean;
    }

    @Nullable
    static CallAlert from(@Nullable Map<String, String> data) {
        if (data == null || !"1".equals(data.get("v"))) return null;
        String type = data.get("type");
        if (
            !RING.equals(type) &&
            !ANSWERED.equals(type) &&
            !ENDED.equals(type) &&
            !MISSED.equals(type) &&
            !CALLBACK.equals(type) &&
            !TEST.equals(type)
        ) {
            return null;
        }
        String callId = data.get("call_id");
        if (TEST.equals(type)) {
            callId = "";
        } else if (!isCallId(callId)) {
            return null;
        }
        String tag = data.get("tag");
        if (tag == null || !TAG.matcher(tag).matches()) return null;
        long expiresAt = 0;
        try {
            String raw = data.get("expires_at");
            if (raw != null) expiresAt = Long.parseLong(raw);
        } catch (NumberFormatException ignored) {
            expiresAt = 0;
        }
        return new CallAlert(
            type,
            callId,
            text(data.get("title")),
            text(data.get("body")),
            tag,
            safePath(data.get("url")),
            expiresAt,
            text(data.get("answer")),
            text(data.get("decline")),
            text(data.get("call_back")),
            text(data.get("late_title")),
            text(data.get("late_body"))
        );
    }

    boolean expired(long now) {
        return expiresAt > 0 && now >= expiresAt;
    }

    /** A ring that arrived after the call stopped ringing shows as missed. */
    CallAlert asLate() {
        return new CallAlert(
            MISSED,
            callId,
            lateTitle.isEmpty() ? title : lateTitle,
            lateBody.isEmpty() ? body : lateBody,
            tag,
            "/calls",
            0,
            "",
            "",
            callBack,
            "",
            ""
        );
    }

    /** Where Answer opens the CRM: on the call, which it then connects (growbro_crmtool: whatsapp-call-provider). */
    String answerPath() {
        return path + (path.contains("?") ? "&" : "?") + "answer=" + callId;
    }

    Bundle toBundle() {
        Bundle bundle = new Bundle();
        bundle.putString("type", type);
        bundle.putString("call_id", callId);
        bundle.putString("title", title);
        bundle.putString("body", body);
        bundle.putString("tag", tag);
        bundle.putString("url", path);
        bundle.putLong("expires_at", expiresAt);
        bundle.putString("answer", answer);
        bundle.putString("decline", decline);
        bundle.putString("call_back", callBack);
        bundle.putString("late_title", lateTitle);
        bundle.putString("late_body", lateBody);
        return bundle;
    }

    @Nullable
    static CallAlert fromBundle(@Nullable Bundle bundle) {
        if (bundle == null) return null;
        java.util.HashMap<String, String> data = new java.util.HashMap<>();
        data.put("v", "1");
        for (String key : new String[] { "type", "call_id", "title", "body", "tag", "url", "answer", "decline", "call_back", "late_title", "late_body" }) {
            data.put(key, bundle.getString(key));
        }
        long expiresAt = bundle.getLong("expires_at", 0);
        if (expiresAt > 0) data.put("expires_at", Long.toString(expiresAt));
        return from(data);
    }
}
