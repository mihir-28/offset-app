# Releasing a version

For maintainers. A release has two halves: the website, which updates itself, and the Android app, which goes through Google Play.

## 1. Choose the number

Versions look like `2.1.3`.

| What changed | Change | Example |
|---|---|---|
| A redesign, or something works very differently | The first number | `1.3.0` to `2.0.0` |
| New features | The second number | `2.0.0` to `2.1.0` |
| Only fixes | The third number | `2.1.0` to `2.1.1` |
| Only documents or tests | No release | |

Set it in two places, and add one to `versionCode` every time. Google Play never accepts the same code twice.

```sh
npm version 2.1.0 --no-git-tag-version     # package.json
```

```groovy
versionCode 10                             // android/app/build.gradle
versionName "2.1.0"
```

## 2. Check it

```sh
npm test
npm run test:emulator
npm run lint
```

## 3. Publish the website

Push to `main`. Netlify builds and publishes it within a minute or two. Publish the website **before** the app, because the app's emailed
sign-in links pass through it.

If `firestore.rules` changed, publish those too: `firebase deploy --only firestore:rules`.

## 4. Build the Android app

You need `android/app/google-services.json`, and `android/keystore.properties` with the signing key. Neither is in the repository. **Keep a backup of both.**

```sh
npm run build
npx cap sync android
cd android && ./gradlew bundleRelease
```

The file to upload is `android/app/build/outputs/bundle/release/app-release.aab`. Gradle needs JDK 21 or 22.

Google Play signs the app again with its own key. Google sign-in works in the Play version only while that key's SHA-1, from Play Console's app signing
page, is listed in **Firebase > Project settings > Your apps > Android**.

Install it on a real phone first. Check Google sign-in, an emailed link, a test reminder and sharing.

## 5. Publish on Google Play

1. In Play Console, go to **Production > Create new release** and upload the `.aab`.
2. Write the release notes inside `<en-GB>` tags.
3. Save, then send it for review from **Publishing overview**. It goes live once approved.

If sign-in or stored data changed, update **App content > Data safety** as well. Store images are in [`brand/play-store`](../brand/play-store).

## So far

| Version | What is new |
|---|---|
| `1.3.0` | The first public release. Bills rebuild when the start day changes, reminders on the phone, paid bills |
| `2.0.0` | A new design and logo, sharing a bucket, paying back in one tap, and signing in with an email |
| `2.1.0` | Sending feedback from the app |
