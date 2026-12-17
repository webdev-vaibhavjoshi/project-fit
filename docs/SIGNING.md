# Android Release Signing & Google Play Readiness Guide

## 1. Creating the Upload Keystore (Once, Keep Offline + Backed Up)

Generate an RSA 2048-bit (or 4096-bit) upload keystore outside the git repository (never commit `.jks`/`.keystore` files or passwords):

```bash
keytool -genkeypair -v \
  -keystore "$HOME/nutritrack-upload.jks" \
  -alias nutritrack-upload \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000
```

Back up the keystore and passwords in an encrypted password manager; register Play App Signing in Google Play Console so Google manages the final app signing key.

## 2. Environment Variables Required for Signed Releases

`apps/mobile/android/app/build.gradle` reads these four environment variables automatically during `./gradlew bundleRelease` / `./gradlew assembleRelease`:

| Variable                    | Purpose                                      | Example Value                        |
| :-------------------------- | :------------------------------------------- | :----------------------------------- |
| `ANDROID_KEYSTORE_PATH`     | Absolute path to `.jks` upload keystore file | `/Users/you/nutritrack-upload.jks`   |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore container password                  | Stored in CI Secret / Password Vault |
| `ANDROID_KEY_ALIAS`         | Key alias created with `keytool`             | `nutritrack-upload`                  |
| `ANDROID_KEY_PASSWORD`      | Private key password for the alias           | Stored in CI Secret / Password Vault |

Build & verify the signed Play Store AAB:

```bash
pnpm --filter @nutritrack/mobile build
pnpm --filter @nutritrack/mobile cap:sync
cd apps/mobile/android && ./gradlew bundleRelease
jarsigner -verify -verbose -certs app/build/outputs/bundle/release/app-release.aab
```

## 3. Google Play Store Readiness Checklist

- **Privacy Policy:**
  - Host a public HTTPS privacy policy URL matching in-app disclosures (`7.10_privacy_security_light` and `7.16_about_light`), covering local encrypted SQLite, optional self-hosted sync, Google Gemini BYOK photo/text transmission when enabled, and account deletion (`DELETE /v1/account`).
- **Play Data Safety Form:**
  - **Local-only mode:** Declare zero developer-collected data when using encrypted local mode without sync.
  - **Account & Sync:** Declare Account Info (email address) and Health & Fitness / Personal Logs (meals, weight, water, steps) encrypted in transit (`TLS 1.2+` / `usesCleartextTraffic="false"`), not shared for advertising, with user-initiated export (`/v1/account/export`) and full deletion (`DELETE /v1/account` + web deletion link).
  - **Gemini BYOK AI:** Disclose that meal descriptions and resized meal photos are sent directly to Google Gemini API only when the user enables Smart Log and provides their own key.
- **Target API Level:**
  - Verified `compileSdkVersion = 35` and `targetSdkVersion = 35` (Android 15) in `apps/mobile/android/variables.gradle`, `minSdkVersion = 24`, `versionCode 2`, `versionName "2.0.0"`.
- **Content Rating & Health Declaration:**
  - Declare IARC questionnaire honestly (`18+` adult calorie/weight planning enforced by `AgeGateStep` `3.1`, educational/tracking purpose, no medical diagnosis/treatment claim).
  - Complete Play Health Content & Services declaration citing Mifflin-St Jeor + safety calorie floors (`docs/NUTRITION_MATH.md`).
