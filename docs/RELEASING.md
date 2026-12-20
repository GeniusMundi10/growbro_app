# Releasing the app to Google Play

GitHub builds the signed app bundle (`.aab`); you upload it in Play Console.

## Once: add the upload key to GitHub

The upload key is the `.jks` or `.keystore` file the Play release was signed
with (Play Console > Test and release > App integrity > Upload key
certificate shows its fingerprint). Keep it out of the repository.

1. On the Mac, copy the key file as text:

   ```
   base64 -i path/to/upload-key.jks | pbcopy
   ```

2. In GitHub, open growbro_app > Settings > Secrets and variables > Actions >
   New repository secret, and add:

   | Name | Value |
   | --- | --- |
   | `ANDROID_KEYSTORE_BASE64` | paste what step 1 copied |
   | `ANDROID_KEYSTORE_PASSWORD` | the key file's password |
   | `ANDROID_KEY_ALIAS` | only if the file holds more than one key: the upload key's name |
   | `ANDROID_KEY_PASSWORD` | only if the key has its own password, different from the file's |

3. Make sure `android/app/google-services.json` is in the repository (see
   `docs/CALL_ALERTS.md`). The build stops without it, because call alerts
   would not work.

## Each release

1. Raise `versionCode` (and `versionName`) in `android/app/build.gradle` above
   the release that is live in Play, and merge to `main`.
2. In GitHub, open Actions > **Build Play release** > Run workflow (branch
   `main`). It takes about five minutes.
3. Open the finished run. Under "Show the version and the key that signed
   it", check that the SHA-256 matches the upload key certificate in Play
   Console > App integrity. Download the **play-release** file at the bottom
   of the run and unzip it to get `app-release.aab`.
4. In Play Console, upload it to **Internal testing** first (Test and release
   > Testing > Internal testing > Create new release), install it on a phone
   from the testing link and run the checks in `docs/CALL_ALERTS.md`.
5. When it works, promote the release to Production.
