# WhatsApp call alerts in the Android app

The app rings like a phone call when a WhatsApp call comes in, even when it is
closed or the phone is locked. The CRM (growbro_crmtool) sends the alerts; the
app's native code shows them.

## How it works

1. A call comes in. The CRM's database trigger tells the CRM, which sends a
   high-priority Firebase Cloud Messaging data message to every phone of
   every person the call rings for (growbro_crmtool: `lib/server/fcm.ts`).
2. `CallAlertsMessagingService` receives it and `CallNotifications` shows
   Android's call-style notification: the ringtone repeats, and on a locked
   phone `IncomingCallActivity` shows the caller with Answer and Decline.
3. **Answer** unlocks the phone, opens the CRM on `/calls?call=…&answer=…`, and
   the CRM connects the call at once (`whatsapp-call-provider.tsx`).
   **Decline** declines it through the CRM's `/decline`, signed in as the
   person signed in to the app.
4. When someone answers elsewhere, or the call ends, the CRM sends a stop and
   the ring clears. A missed call leaves a "Missed call" alert with Call back.

People turn it on per phone in the CRM: Calls > Settings > "Ring me when the
CRM is closed". The CRM talks to the app through the `GrowbroCallAlerts`
plugin (`CallAlertsPlugin.java`).

## Setup (once)

1. **Firebase project.** In the Firebase console, add an Android app with the
   package name **`ai.growbro.app`** (the `applicationId` in
   `android/app/build.gradle`, and the Play Store listing). Download its
   `google-services.json` into `android/app/`. Without it the app builds and
   runs, and Calls settings says alerts aren't set up for the app.
2. **CRM.** In the same Firebase project, Project settings > Service accounts >
   Generate new private key. Put the whole JSON file in Vercel as
   `FCM_SERVICE_ACCOUNT_JSON` (production), then redeploy. Keep the file
   private: it can send messages to every install.
3. **Play Console.** The app now asks for `USE_FULL_SCREEN_INTENT`. Fill in the
   declaration (App content > Full-screen intent) as a calling app, so Android
   14+ lets the call screen show over the lock screen without asking. Without
   it, people get a heads-up notification and a button in Calls settings to
   allow full-screen alerts.

## Building a release

GitHub builds the signed bundle: Actions > "Build Play release". The one-time
key setup and the upload steps are in `docs/RELEASING.md`.

To build on a computer instead:

```
npm ci   # Node 22 or newer (Capacitor 8)
npx cap sync android
cd android && ./gradlew bundleRelease
```

Raise `versionCode` in `android/app/build.gradle` above the one live in Play
before each upload. Sign with the Growbro upload key.

## Checking it on a phone

1. Install the build, sign in, open Calls > Settings and turn on "Ring me when
   the CRM is closed". Allow notifications.
2. Send a test ring: it plays the ringtone once.
3. Close the app, lock the phone and call the business number on WhatsApp from
   another phone: the call screen should show and ring. Answer should unlock,
   open the CRM and connect; the first time, Android asks for the microphone.
4. Call again and answer on another device: the ring on the phone should stop.
5. If calls arrive late, set the app's battery use to Unrestricted.

## Known limits

- During a call, keep the app on screen. Android may cut the microphone of an
  app in the background; keeping a call alive behind other apps needs a
  foreground service, which is a later change.
- The channel names are in English; the alert text follows the language the
  person uses in the CRM.
