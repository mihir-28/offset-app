# Contributing to Offset

Issues and pull requests are welcome. Add a test for anything that touches money, dates or saved data. For the design, see
[How Offset works](docs/architecture.md).

## Run it

You need [Node.js 22](https://nodejs.org) and a [Firebase](https://console.firebase.google.com) project of your own, with **Authentication**
(Google and Email/Password) and **Firestore** turned on.

1. Get the code:

   ```sh
   git clone https://github.com/mihir-28/offset-app.git
   cd offset-app
   npm install
   ```

2. Put the values from **Firebase > Project settings > Your apps** in a file called `.env`:

   ```sh
   NEXT_PUBLIC_FIREBASE_API_KEY=
   NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
   NEXT_PUBLIC_FIREBASE_PROJECT_ID=
   NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
   NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
   NEXT_PUBLIC_FIREBASE_APP_ID=
   ```

3. Publish the access rules to your project: `firebase deploy --only firestore:rules --project your-project-id`
4. Start it with `npm run dev`, and open `localhost:3000`.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Runs the app while you work on it |
| `npm run build` | Builds the finished site into `out` |
| `npm test` | Tests sums, dates, bills, reminders, sign-in links and the feedback relay |
| `npm run test:emulator` | Tests rebuilding bills against a local Firestore, with the real rules. Needs the Firebase CLI and Java |
| `npm run lint` | Checks the code for mistakes |

If a build runs out of memory, `npx next build --webpack` needs less.

## Build the Android app

You need the Android SDK and JDK 21 or 22. Add your Firebase project's `google-services.json` to `android/app`, then:

```sh
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```

**Google sign-in only works if Firebase knows who signed the app.** Run `./gradlew signingReport`, and add the SHA-1 it prints under
**Firebase > Project settings > Your apps > Android**.

## Where things are

| Folder | What is in it |
|---|---|
| `src/app` | The screens, one folder each. `transactions` is the Spending screen, and `statements` is Bills |
| `src/components` | Shared parts. `offset-ui` has the cards, buttons and ring, and `transaction-list` the rows and what opens when you tap one |
| `src/context` | What every screen shares: the account and cards, and the bills |
| `src/lib` | The rules. `cycle-utils` for dates, `bills` for totals, `calculator` for sums, `reminder-plan` for reminders, `db-helpers` for saving |
| `relay` | Turns feedback from the app into issues. [How it works](docs/feedback.md) |
| `src/jobs` | The daily job that sends web reminders |
| `tests` | The tests |
| `android` | The Android app around the website |
| `brand` | The logo, banners, screens and [brand book](brand/offset-brand-book.pdf) |
| `docs` | [Everything else](docs/README.md) |

Before you change something, it helps to know that:

- **Names differ.** The code says transaction, deposit and statement where the app says purchase, paid back and bill.
- **Never store a total.** Work it out from the purchases.
- **Saving goes through `firestore-write`.** Waiting for Firestore directly hangs when there is no connection.
- **There is no server.** The site is static files, so pages can't rely on anything that runs on one.
- **Next.js here is version 16**, and differs from older guides. Its own documents are in `node_modules/next/dist/docs`.
- **Colours and type** come from the brand palette at the top of `src/app/globals.css`.
