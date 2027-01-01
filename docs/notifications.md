# Billing reminders

## Android

Reminders are scheduled on the device with `@capacitor/local-notifications`. They need no server, and the plugin restores them after a reboot.

- 2 days before a statement closes.
- If the card has a payment due date: 3 days before, and on the due date.
- Otherwise: 1 and 10 days after the bill is generated.
- Payment reminders are skipped for statements that are marked as paid or locked.

The next six months are planned at each app launch and after each card or statement change (`src/lib/local-reminders.ts`, `src/lib/reminder-plan.ts`).

## Web / PWA

Browsers cannot schedule reminders, so a daily job sends Web Push: 3 days before a cycle starts, then 1 and 10 days after the bill is generated.

`.github/workflows/billing-reminders.yml` runs the job at 10:00 IST once it is turned on:

1. Add these repository secrets: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `FIREBASE_SERVICE_ACCOUNT_JSON`.
2. Set the repository variable `REMINDERS_ENABLED` to `true`.

The public key must match the `NEXT_PUBLIC_VAPID_PUBLIC_KEY` used for the web build. To run the job by hand: `npm run send-billing-reminders`. It sends real notifications.

Reminders are deduplicated per card, device, type, and date.
