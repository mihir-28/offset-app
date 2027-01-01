<div align="center">

<img src="public/icon.svg" width="112" alt="">

# Offset

**Know how much of your card bill is really yours.**

Dinner for four, groceries for home, a hotel for everyone: it all lands on your card.
Offset takes off what people paid back and shows what is left for you.

[![Get it on Google Play](https://img.shields.io/badge/Google_Play-Get_the_app-FFB020?logo=googleplay&logoColor=white)](https://play.google.com/store/apps/details?id=com.afterthought.offset)
[![Open the web app](https://img.shields.io/badge/Web-Open_Offset-14120F)](https://offset-app.mihirnagda.in)
![Android 7 or later](https://img.shields.io/badge/Android-7%2B-3DDC84?logo=android&logoColor=white)
![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![Capacitor 8](https://img.shields.io/badge/Capacitor-8-119EFF?logo=capacitor&logoColor=white)

[Features](#features) · [Get started](#get-started) · [Questions](#questions) · [For developers](#for-developers)

<img src="brand/banners/readme-banner-2400x1260.png" width="820" alt="Offset. Track. Allocate. Offset. Know how much of your card bill is really yours.">

</div>

## Why Offset

Budget apps ask what you spent. Offset answers a smaller question: **when the card bill arrives, how much of it is mine?**

| On your card | Spent | Paid back | Really yours |
|---|---:|---:|---:|
| Dinner for four | ₹2,000 | ₹1,500 | **₹500** |
| Hotel | ₹6,000 | ₹4,500 | **₹1,500** |
| Shoes | ₹2,165 | | **₹2,165** |
| **This bill** | **₹10,165** | **₹6,000** | **₹4,165** |

It replaces the spreadsheet you would otherwise keep for this. There are no budgets, no categories and no ads, and it never asks for
your card number or bank login.

## Features

<table>
<tr>
<td width="33%"><img src="brand/screens/03-home.png" alt="The home screen: 5,900 rupees yours to pay, the last bill with a Mark as paid button, and how much is for Home and Mine"></td>
<td width="33%"><img src="brand/screens/06-add.png" alt="The new purchase screen, with a large amount, who it is for, the date, and how much has been paid back"></td>
<td width="33%"><img src="brand/screens/07-bills.png" alt="The bills screen: one bill to pay by 8 January, the bill that is still open, and a chart of recent bills"></td>
</tr>
<tr>
<td align="center"><b>What is yours</b></td>
<td align="center"><b>Add a purchase</b></td>
<td align="center"><b>Your bills</b></td>
</tr>
</table>

### See what is yours to pay

One big number at the top of the home screen. Below it:

- your last bill, when it is due, and a button to mark it as paid
- who the spending is for
- your latest purchases and recent bills

### Add a purchase in seconds

Type the amount, say what it was, and pick who it is for.

- Type a sum like `1200+300*2` and Offset works it out.
- Already got some of it back? Add that too.
- You see your share before you save.

### Settle up when people pay back

Tap any purchase to see what has come back and what is left. One tap marks it as fully paid back. If that was a mistake, tap **Undo**.

### Split every bill by person

Sort purchases into **buckets**: Home, Mine, a friend, a trip. Each bill shows how much is left for each one.

Tap the share button to send someone the list of their purchases and what they still owe, on WhatsApp or anywhere else.

<table>
<tr>
<td width="33%"><img src="brand/screens/05-purchase.png" alt="A dinner of 1,800 rupees with 900 paid back and 900 left, and a Fully paid back button"></td>
<td width="33%"><img src="brand/screens/08-bill.png" alt="A bill of 4,727 rupees with 7 days left, split by bucket, with a share button"></td>
<td width="33%"><img src="brand/screens/04-spending.png" alt="The spending screen, with search, buckets and purchases grouped by month"></td>
</tr>
<tr>
<td align="center"><b>Settle up</b></td>
<td align="center"><b>Split by person</b></td>
<td align="center"><b>Every purchase</b></td>
</tr>
</table>

### Bills that match your bank's

Card bills rarely start on the 1st. Tell Offset which day yours starts, and each purchase goes on the right bill.

- See what is due, overdue and paid.
- Wrong start day? Change it, and every bill is rebuilt with its paid marks kept.
- Lock a finished bill so nothing on it changes by accident.

### And the small things

- **Reminders** on Android before a bill closes and before it is due, scheduled on the phone itself.
- **More than one card**, each with its own dates and buckets.
- **Search** every purchase, and filter by bucket or date.
- **Works offline.** Changes sync when you are back online.
- **Phone and computer** show the same account.
- **Sign in your way:** Google, a password, or a link sent to your email.

<img src="brand/screens/12-computer.png" width="820" alt="Offset on a computer, with the current bill as a ring, who it is for, the bill to pay, latest purchases and recent bills">

## Get started

1. Get it on [Google Play](https://play.google.com/store/apps/details?id=com.afterthought.offset), or open [the web app](https://offset-app.mihirnagda.in) in any browser.
2. Sign in, name your card, and choose the day its bill starts. That is the day after your bank's statement date.
3. In **Settings > Buckets and billing**, add your buckets and set when payment is due.
4. Add a purchase.

On an iPhone, open the web app in Safari and choose **Share > Add to Home Screen**.

## Questions

<details>
<summary><b>Does Offset connect to my bank?</b></summary>

No. You add purchases yourself. Offset never asks for a card number, a bank login or access to your messages.
</details>

<details>
<summary><b>Where is my data kept?</b></summary>

In Google Firebase, tied to your account, with a copy on your device so the app works offline. It is not sold or used for ads.
See the [privacy policy](https://offset-app.mihirnagda.in/privacy).
</details>

<details>
<summary><b>How do I delete everything?</b></summary>

Go to **Settings > Account > Delete account**. It removes your cards, purchases and bills for good.
</details>

<details>
<summary><b>I turned reminders on, but none arrive</b></summary>

In **Settings > Reminders**, tap **Send a test**. If nothing shows up after a minute, allow background activity for Offset in Android's
battery settings. Some phones stop apps in the background.
</details>

<details>
<summary><b>The sign-in link opened my browser, not the app</b></summary>

That is expected. Tap **Open Offset** on that page to finish signing in inside the app. Each link works once.
</details>

### Known limits

- Purchases are added by hand. There is no import from your bank.
- Amounts are in Indian rupees only.
- A bill can start on any day from the 1st to the 28th.
- In a browser, reminders depend on a daily job that is off by default. The Android app does not need it.

## For developers

Offset is one Next.js app, exported as static files. The same build runs on the web and, through Capacitor, inside the Android app. Firebase
handles sign-in and data.

You need Node.js 22, and your own Firebase project with Authentication and Firestore turned on.

```sh
npm install
npm run dev
```

Before you start it, put the values from **Firebase > Project settings > Your apps** in a file called `.env`:

```sh
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
```

| Command | What it does |
|---|---|
| `npm run dev` | Runs the app at `localhost:3000` |
| `npm run build` | Builds the static site into `out` |
| `npm test` | Tests dates, bills, reminders and sign-in links |
| `npm run test:emulator` | Tests rebuilding bills against a local Firestore. Needs the Firebase CLI and Java |
| `npm run lint` | Checks the code style |

To build the Android app, add `google-services.json` to `android/app`, then:

```sh
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```

Gradle needs JDK 21 or 22. If `npm run build` runs out of memory, use `npx next build --webpack`.

| Folder | What is inside |
|---|---|
| `src/app` | The screens |
| `src/components` | Shared parts of the interface |
| `src/lib` | Bills, dates, reminders and saving |
| `android` | The Android app |
| `brand` | Logo, banners, screens and the [brand book](brand/offset-brand-book.pdf) |
| `docs` | How [reminders](docs/notifications.md) work |

Found a problem? [Open an issue](../../issues).

---

Made by [Mihir Nagda](https://mihirnagda.in). Google Play and Android are trademarks of Google LLC.
