# Privacy and safety

Offset has no ads and no tracking, and never asks for a card number or bank login. This page explains what it stores and what protects it. The
formal version is the [privacy policy](https://offset-app.mihirnagda.in/privacy).

## What it connects to

| | When | What is sent |
|---|---|---|
| Firebase Authentication | When you sign in | Your email, and your name and photo if you use Google |
| Cloud Firestore | While you use Offset | Your cards, purchases and bills |
| The website's host, Netlify | When you open the web app or an emailed link | What any website receives, such as your IP address |
| Offset's feedback relay, on Cloudflare | Only when you send feedback | What you wrote, Offset's version, and your device's model and system. Nothing from your account |
| Your browser's push service | Only if you turn on web reminders | The reminder's text, which names no card or amount |

## What it keeps

| | Where |
|---|---|
| Your account, cards, purchases and bills | Firestore, in a project only Offset's maker manages |
| A copy, so it opens quickly and works offline | On your device |
| Android reminders | On your phone. They are never sent anywhere |
| Your email, while you wait for a sign-in link | On your device, until you have signed in |

## How it is protected

- **In transit**, everything is encrypted with HTTPS.
- **Firestore's rules** let an account reach only its own records. The rules are [public](../firestore.rules).
- **Before they are saved**, a purchase's name, amount, bucket and date are encrypted on your device.

**That last step is not end-to-end encryption.** The key is made from your account ID and a value built into the app, so Offset's maker could
work it out. It keeps your details from being readable at a glance in the database. What keeps other people out is signing in and the rules above.

## Feedback is public

What you send from **Settings > Send feedback** becomes a public page on GitHub, so leave out names, amounts and card details. To keep out floods, the
relay counts messages for each address in a scrambled form that changes every day. It never stores the address itself.

## What you control

- **Share** sends a bucket's list only when you tap it, and only to whoever you choose.
- **Reminders** are off until you turn them on.
- **Delete account** removes your cards, purchases, bills and profile. [How to do it](https://offset-app.mihirnagda.in/data-deletion)
