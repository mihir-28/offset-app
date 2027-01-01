# Using Offset

The details behind the [README](../README.md): how to set it up, and what every part does.

- [Get started](#get-started)
- [Home](#home)
- [Adding a purchase](#adding-a-purchase)
- [When people pay you back](#when-people-pay-you-back)
- [Buckets](#buckets)
- [Bills](#bills)
- [Reminders](#reminders)
- [More than one card](#more-than-one-card)
- [Your account](#your-account)
- [Sending feedback](#sending-feedback)
- [Questions](#questions)

## Get started

**On Android**, install it from [Google Play](https://play.google.com/store/apps/details?id=com.afterthought.offset). It needs Android 7 or later.

**On a computer or iPhone**, open [the web app](https://offset-app.mihirnagda.in). To keep it on an iPhone's home screen, open it in Safari and
choose **Share > Add to Home Screen**.

Then:

1. Sign in with Google, a password, or a link sent to your email.
2. Name your card, and choose the day its bill starts. That is **the day after** your bank's statement date.
3. In **Settings > Buckets and billing**, add your buckets and set when payment is due.
4. Tap **+** and add your first purchase.

## Home

<img src="../brand/screens/03-home.png" width="300" alt="The home screen">

- **Yours to pay** is everything on the current bill, minus what has been paid back.
- **The ring** shows the same thing: amber is what is left, cream is what came back.
- **Last bill** appears when a finished bill still needs paying.
- **Who it's for** splits the current bill by bucket. Tap one to see its purchases.

## Adding a purchase

| | |
|---|---|
| **Amount** | A number, or a sum such as `1200+300*2`. You can use `+ - * /` and brackets |
| **What was it?** | Anything that helps you remember |
| **Who is it for?** | One of your [buckets](#buckets) |
| **Date** | Decides which bill it goes on |
| **Paid back so far** | Leave it empty if nothing has come back yet |

To change or delete a purchase, tap it. If you delete one by mistake, tap **Undo** in the message that appears.

## When people pay you back

Tap the purchase, then:

- **Fully paid back** settles it in one tap.
- **Edit** lets you enter a part payment.

To ask for what is left, open the bill and tap the share button next to a bucket. It makes a message like this:

```
Home: card bill 22 Nov 2026 - 21 Dec 2026

Hotel, 3 Dec: ₹4,727 (₹1,200 paid back)

Left to pay back: ₹3,527
```

## Buckets

A bucket is who or what a purchase is for: Home, Mine, a friend, a trip. Each card has its own set, under
**Settings > Buckets and billing**. If you delete a bucket, its old purchases keep the name.

## Bills

<img src="../brand/screens/07-bills.png" width="300" alt="The bills screen">

| A bill says | When |
|---|---|
| **Still open** | It is the current one |
| **7 days left**, **Due today**, **Overdue** | It has closed, and you have set when payment is due |
| **Unpaid** | It has closed, and no due date is set |
| **Paid** | You marked it as paid |
| **Locked** | You locked it, so its purchases can't change. You can reopen it any time |

**Chose the wrong start day?** Change it under **Settings > Buckets and billing**. All of that card's bills are rebuilt, and paid and locked marks are kept.

## Reminders

Turn them on under **Settings > Reminders**. On Android they arrive at about 10 in the morning:

- 2 days before a bill closes
- 3 days before payment is due, and on the day

If you haven't set when payment is due, they come 1 and 10 days after the bill instead. Bills that are paid or locked don't remind you.

**Nothing arriving?** Tap **Send a test** and wait a minute. If it doesn't show up, allow background activity for Offset in Android's battery settings.

## More than one card

Add cards under **Settings > Cards**, and switch between them from the top of the home screen. Each has its own dates, buckets and bills.
Archiving a card hides it and keeps its history.

## Your account

**Settings > Account** is where you sign out or delete your account. Deleting removes every card, purchase and bill, and can't be undone.

## Sending feedback

Found a problem, or have an idea? Go to **Settings > Send feedback**. It becomes a numbered page on GitHub that anyone can follow, so leave out names,
amounts and card details. You don't need a GitHub account.

## Questions

<details>
<summary><b>The sign-in link opened my browser, not the app</b></summary>

That is expected. Tap **Open Offset** on that page to finish inside the app.
</details>

<details>
<summary><b>My password stopped working after I used an emailed link</b></summary>

If you had never confirmed your email, signing in by link replaces the password, to protect the account. Tap **Forgot it?** to set a new one.
</details>

<details>
<summary><b>Does it work offline?</b></summary>

The Android app does, including opening it. In a browser, a page that is already open keeps working, but you need a connection to open it. Either way,
your changes are sent once you are back online.
</details>

<details>
<summary><b>Can I use another currency?</b></summary>

Not yet. Amounts are in Indian rupees.
</details>
