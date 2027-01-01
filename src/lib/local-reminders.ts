import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "./firebase";
import { decryptStatementCycleDoc, getCards } from "./db-helpers";
import { formatDateKey, getCycleIdDate } from "./cycle-utils";
import { planReminders } from "./reminder-plan";

const CHANNEL_ID = "billing-reminders";
const TEST_NOTIFICATION_ID = 999_999;
const enabledKey = (userId: string) => `offset-reminders-${userId}`;
// Set by versions up to 1.2.5, which registered for server pushes that were never sent.
const legacyKey = (userId: string) => `offset-native-push-token-${userId}`;

export const isNativeAndroid = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";

export function remindersEnabled(userId: string): boolean {
  return localStorage.getItem(enabledKey(userId)) === "1" || localStorage.getItem(legacyKey(userId)) !== null;
}

// Cancel-then-schedule must not interleave with another sync, so runs are queued.
let queue: Promise<unknown> = Promise.resolve();
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}

async function cancelPending() {
  const { notifications } = await LocalNotifications.getPending();
  if (notifications.length) {
    await LocalNotifications.cancel({ notifications: notifications.map(({ id }) => ({ id })) });
  }
}

const createChannel = () => LocalNotifications.createChannel({
  id: CHANNEL_ID,
  name: "Billing reminders",
  description: "Billing-cycle and payment reminders",
  importance: 4,
  vibration: true,
});

const notificationDefaults = {
  channelId: CHANNEL_ID,
  smallIcon: "ic_stat_offset",
  iconColor: "#FFB020",
  isExactNotification: false,
  extra: { url: "/statements" },
};

/** Replaces all scheduled reminders with a fresh plan. Does nothing unless reminders are on. */
export function syncReminders(userId: string): Promise<void> {
  return enqueue(async () => {
    if (!isNativeAndroid() || !remindersEnabled(userId)) return;
    if ((await LocalNotifications.checkPermissions()).display !== "granted") return;

    const cards = (await getCards(userId)).filter((card) => !card.archived);
    const cycleSnap = await getDocs(query(collection(db, "statementCycles"), where("userId", "==", userId)));
    const cycles = await Promise.all(cycleSnap.docs.map((cycle) => decryptStatementCycleDoc(cycle.data(), cycle.id)));
    const settled = new Set(cycles
      .filter((cycle) => cycle.paidAt || cycle.status === "CLOSED")
      .map((cycle) => `${cycle.cardId}_${formatDateKey(getCycleIdDate(cycle.id) || cycle.startDate)}`));

    await createChannel();
    await cancelPending();
    const reminders = planReminders(cards, settled);
    if (!reminders.length) return;
    await LocalNotifications.schedule({
      notifications: reminders.map(({ at, title, body }, index) => ({
        ...notificationDefaults,
        id: index + 1,
        title,
        body,
        schedule: { at, allowWhileIdle: true },
      })),
    });
  });
}

export async function enableReminders(userId: string): Promise<void> {
  let permission = await LocalNotifications.checkPermissions();
  if (permission.display !== "granted") permission = await LocalNotifications.requestPermissions();
  if (permission.display !== "granted") throw new Error("Android notification permission was not granted.");
  localStorage.setItem(enabledKey(userId), "1");
  await syncReminders(userId);
}

export function disableReminders(userId: string): Promise<void> {
  return enqueue(async () => {
    localStorage.removeItem(enabledKey(userId));
    localStorage.removeItem(legacyKey(userId));
    await cancelPending();
  });
}

/** Removes this device's reminders on sign-out but remembers the preference for the next sign-in. */
export function clearScheduledReminders(): Promise<void> {
  return enqueue(async () => {
    if (isNativeAndroid()) await cancelPending();
  });
}

export async function getNextReminder(): Promise<{ title: string; at: Date } | null> {
  const { notifications } = await LocalNotifications.getPending();
  const upcoming = notifications
    .filter((item) => item.id !== TEST_NOTIFICATION_ID && item.schedule?.at)
    .map((item) => ({ title: item.title, at: new Date(item.schedule!.at!) }))
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  return upcoming[0] || null;
}

/** Uses the same alarm path as real reminders, so receiving it proves they can arrive. */
export async function sendTestReminder(): Promise<void> {
  await createChannel();
  await LocalNotifications.schedule({
    notifications: [{
      ...notificationDefaults,
      id: TEST_NOTIFICATION_ID,
      title: "Offset reminders are working",
      body: "Billing reminders will look like this.",
      schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true },
    }],
  });
}
