# Reminders

## On Android

The phone schedules its own reminders, so they need no server and arrive without a connection. Android puts them back after a restart.

| When | Which bills |
|---|---|
| 2 days before a bill closes | Every bill |
| 3 days before payment is due, and on the day | Cards with a due date |
| 1 and 10 days after the bill | Cards without a due date |

Bills that are paid or locked get no payment reminders. The next six months are planned at every launch, and again when a card or bill changes.

[`reminder-plan`](../src/lib/reminder-plan.ts) decides what to send and when. [`local-reminders`](../src/lib/local-reminders.ts) hands it to Android.

## On the web

A browser can't schedule anything for later, so a daily job sends these instead: 3 days before a bill closes, then 1 and 10 days after it. **It is
off until you turn it on:**

1. Add these secrets to the repository: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` and `FIREBASE_SERVICE_ACCOUNT_JSON`.
2. Set the repository variable `REMINDERS_ENABLED` to `true`.

[The job](../.github/workflows/billing-reminders.yml) then runs at 10:00 in India. The public key has to match `NEXT_PUBLIC_VAPID_PUBLIC_KEY` in the
website's build. To make a pair of keys, run `npx web-push generate-vapid-keys`.

`npm run send-billing-reminders` runs the job by hand. **It sends real reminders to real people.** Each one is sent only once per card, device and day.
