package ai.growbro.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import java.util.HashMap;
import java.util.Map;
import org.junit.Test;

/** The CRM's call alert messages (growbro_crmtool: lib/call-alerts.ts fcmData), as the app reads them. */
public class CallAlertTest {

    private static final String CALL = "11111111-1111-4111-8111-111111111111";

    private static Map<String, String> ring() {
        Map<String, String> data = new HashMap<>();
        data.put("v", "1");
        data.put("type", "ring");
        data.put("call_id", CALL);
        data.put("title", "Incoming WhatsApp call");
        data.put("body", "Asha");
        data.put("tag", "whatsapp-call-" + CALL);
        data.put("url", "/calls?call=" + CALL);
        data.put("expires_at", "1766232000000");
        data.put("answer", "Answer");
        data.put("decline", "Decline");
        data.put("late_title", "Missed call");
        data.put("late_body", "Asha called");
        return data;
    }

    @Test
    public void readsARing() {
        CallAlert alert = CallAlert.from(ring());
        assertNotNull(alert);
        assertEquals("ring", alert.type);
        assertEquals(CALL, alert.callId);
        assertEquals("Asha", alert.body);
        assertEquals(1766232000000L, alert.expiresAt);
        assertEquals("/calls?call=" + CALL + "&answer=" + CALL, alert.answerPath());
        assertTrue(alert.expired(1766232000000L));
        assertFalse(alert.expired(1766231999999L));
    }

    @Test
    public void aLateRingShowsAsMissed() {
        CallAlert late = CallAlert.from(ring()).asLate();
        assertEquals("missed", late.type);
        assertEquals("Missed call", late.title);
        assertEquals("Asha called", late.body);
        assertEquals("whatsapp-call-" + CALL, late.tag);
        assertEquals(0L, late.expiresAt);
    }

    @Test
    public void refusesWhatIsNotACallAlert() {
        Map<String, String> data = ring();
        data.put("v", "2");
        assertNull(CallAlert.from(data));

        data = ring();
        data.put("type", "open_url");
        assertNull(CallAlert.from(data));

        data = ring();
        data.put("call_id", "../../etc");
        assertNull(CallAlert.from(data));

        data = ring();
        data.put("tag", "bad tag with spaces");
        assertNull(CallAlert.from(data));

        assertNull(CallAlert.from(null));
    }

    @Test
    public void opensOnlyCrmPages() {
        assertEquals("/calls?call=x", CallAlert.safePath("/calls?call=x"));
        assertEquals("/calls", CallAlert.safePath("https://evil.example/"));
        assertEquals("/calls", CallAlert.safePath("//evil.example/"));
        assertEquals("/calls", CallAlert.safePath("/\\evil.example"));
        assertEquals("/calls", CallAlert.safePath("/calls\n"));
        assertEquals("/calls", CallAlert.safePath(null));

        Map<String, String> data = ring();
        data.put("url", "javascript:alert(1)");
        assertEquals("/calls", CallAlert.from(data).path);
    }

    @Test
    public void theTestRingNeedsNoCall() {
        Map<String, String> data = new HashMap<>();
        data.put("v", "1");
        data.put("type", "test");
        data.put("call_id", "");
        data.put("title", "Test ring");
        data.put("body", "Calls will ring here.");
        data.put("tag", "whatsapp-call-test");
        data.put("url", "/calls/settings");
        CallAlert alert = CallAlert.from(data);
        assertNotNull(alert);
        assertEquals("", alert.callId);
        assertEquals(0L, alert.expiresAt);
    }

    @Test
    public void keepsTextShortAndOnOneLine() {
        Map<String, String> data = ring();
        StringBuilder longName = new StringBuilder("A\nB");
        for (int i = 0; i < 400; i++) longName.append('x');
        data.put("body", longName.toString());
        CallAlert alert = CallAlert.from(data);
        assertEquals(300, alert.body.length());
        assertTrue(alert.body.startsWith("A B"));
    }
}
