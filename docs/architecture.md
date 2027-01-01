# How Offset works

In short: Offset is one app that runs in two places. The website and the Android app share the same screens and the same code, your device
works out the bills, and Firebase looks after sign-in and storage.

<img src="images/overview.svg" width="100%" alt="The Android app and the website run the same Offset app, which uses Firebase for sign-in and for your data.">

There is no server of our own. That keeps Offset simple to run, and it means the sums happen on your device, even without a connection.

## System design

Each layer builds on the ones below it. The numbers are the steps under [Follow a purchase](#follow-a-purchase).

<img src="images/architecture.svg" width="100%" alt="Offset in layers: screens, shared state, rules about money and dates, and saving, with the device's own copy and Firestore underneath and Android features beside them. Six numbers follow a purchase.">

Four ideas shape it:

- **One copy of the truth.** [`bills-context`](../src/context/bills-context.tsx) listens to the selected card's purchases and bills, and every
  screen draws from it. Two screens cannot disagree, and switching tabs does not load anything.
- **Totals are worked out, never stored.** Only purchases are saved. What you spent, what came back and what is left are added up each time,
  so a total can't drift away from the purchases behind it.
- **Money and dates are kept apart from everything else.** That code has no screens and no network in it, which makes it easy to test.
- **The device's copy comes first.** Changes are saved there, shown at once, and sent when there is a connection.

## Follow a purchase

| | What happens | Where |
|---|---|---|
| **1. Type** | You enter `1200+300*2`. A small parser works it out. Nothing you type is ever run as code | [`calculator`](../src/lib/calculator.ts) |
| **2. Date** | The date decides which bill it belongs to | [`cycle-utils`](../src/lib/cycle-utils.ts) |
| **3. Scramble** | The name, amounts, bucket and date are encrypted on the device | [`crypto`](../src/lib/crypto.ts) |
| **4. Save** | It goes into the device's own copy, and the app carries on | [`firestore-write`](../src/lib/firestore-write.ts) |
| **5. Sync** | Firestore checks that the record is yours, then stores it | [`firestore.rules`](../firestore.rules) |
| **6. Show** | Every open screen updates, on all your devices | [`bills-context`](../src/context/bills-context.tsx) |

## How a bill is worked out

A card's bill rarely matches a calendar month. Each card has a **start day** from 1 to 28 and, if you set it, a number of days until payment.

<img src="images/bill-dates.svg" width="100%" alt="A bill that starts on 22 November closes on 21 December and is due on 8 January, with reminders on 19 December, 5 January and 8 January.">

- **Every day belongs to exactly one bill.** A test checks this for every start day, over two years.
- **A bill is known by the day it starts**, such as `2026-11-22`, so two devices that create the same bill end up with one.
- **The current bill always exists** on screen, even before anything is saved to it.

### When the start day changes

Old bills would overlap the new ones, so they are rebuilt:

1. The card gets its new day.
2. Purchases move to the bill that now covers their date.
3. Paid and locked marks carry over to the matching bill.
4. The old bills are removed, last of all.

If that stops halfway, the next launch finishes it. Running it twice changes nothing.

## What is stored

| Collection | One record for each | What it holds |
|---|---|---|
| `users` | Account | Name, email, photo and the selected card. Web reminder addresses sit underneath it |
| `cards` | Card | Name, start day, days to pay and buckets |
| `transactions` | Purchase | What, when, how much, who it was for and how much came back |
| `statementCycles` | Bill | Its dates, and whether it is paid or locked. Never its total |
| `notificationDeliveries` | Web reminder | Which were sent, so none is sent twice |

Every record carries its owner's ID. A deleted purchase is only marked as deleted, which is what makes **Undo** possible. Deleting the
account removes everything. For what the encryption does and does not protect, see [Privacy and safety](privacy.md#how-it-is-protected).

## Signing in

All three ways end in the same Firebase account.

| | On the web | In the Android app |
|---|---|---|
| **Google** | A Google window | The phone's own account picker |
| **Password** | Firebase checks it. Offset never stores it | The same |
| **Emailed link** | The link opens Offset and signs you in | The link opens the website, and its **Open Offset** button hands it to the app |

The handover names the Offset app itself, so no other app can claim it. The app only accepts links from Offset's own address, and Firebase
asks for the email again to prove it is the same person. Each link works once.

## Inside the Android app

[Capacitor](https://capacitorjs.com) puts the finished website inside an Android app. The files are packed in, so it opens without a connection.
Plugins add what a website can't do:

- **Reminders** are planned six months ahead and handed to Android. They are planned again at every launch and whenever a bill changes. [More](notifications.md)
- **Share** opens the phone's share sheet.
- **Google sign-in** uses the accounts already on the phone.

## When things go wrong

| What happens | What Offset does |
|---|---|
| There is no connection | Saves on the device and carries on. Firestore sends it later |
| The connection is too slow | Stops waiting after 5 seconds. The change is already queued |
| Two updates arrive out of order | Uses the newest and ignores the late one |
| A bill's own record is missing | Works out its dates from the purchases, so no money goes missing |
| A locked bill would be changed | Refuses, and says to reopen it first |
| You mark something by mistake | Offers **Undo** |
| The phone restarts | Android puts the reminders back |
| The phone blocks notifications | Says so, and explains where to allow them |
| A sign-in link was already used | Says so, and offers another way in |

To find your way around the code, see [Contributing](../CONTRIBUTING.md#where-things-are).
