"use client";

import { Bell, CheckCircle2, Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { LocalNotifications } from "@capacitor/local-notifications";
import { collection, deleteDoc, doc, serverTimestamp, setDoc } from "firebase/firestore";
import { useAuth } from "../../../context/auth-context";
import { db } from "../../../lib/firebase";
import { disableReminders, enableReminders, getNextReminder, isNativeAndroid as checkNativeAndroid, remindersEnabled, sendTestReminder, syncReminders } from "../../../lib/local-reminders";
import { cn, formatDay } from "../../../lib/utils";
import { BackTitle, Card, primaryButton, quietButton } from "../../../components/offset-ui";

function urlBase64ToUint8Array(value: string): Uint8Array<ArrayBuffer> {
  const base64 = `${value}${"=".repeat((4 - (value.length % 4)) % 4)}`.replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  return Uint8Array.from(raw, (character) => character.charCodeAt(0));
}

async function deviceId(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export default function NotificationSettingsPage() {
  const { user } = useAuth();
  const isNativeAndroid = checkNativeAndroid();
  const [supported, setSupported] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [permission, setPermission] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [nextReminder, setNextReminder] = useState<{ title: string; at: Date } | null>(null);
  const [testSent, setTestSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  const saveWebSubscription = useCallback(async (subscription: PushSubscription) => {
    if (!user) throw new Error("Sign in before enabling reminders.");
    const id = await deviceId(subscription.endpoint);
    const keys = subscription.toJSON().keys;
    await setDoc(doc(collection(db, "users", user.uid, "pushSubscriptions"), id), {
      userId: user.uid,
      endpoint: subscription.endpoint,
      keys: { auth: keys?.auth, p256dh: keys?.p256dh },
      userAgent: navigator.userAgent,
      updatedAt: serverTimestamp(),
    }, { merge: true });
  }, [user]);

  useEffect(() => {
    let alive = true;

    const checkSubscription = async () => {
      if (isNativeAndroid) {
        try {
          const status = await LocalNotifications.checkPermissions();
          const isOn = Boolean(user) && status.display === "granted" && remindersEnabled(user!.uid);
          if (isOn) await syncReminders(user!.uid);
          const next = isOn ? await getNextReminder() : null;
          if (alive) {
            setSupported(true);
            setEnabled(isOn);
            setNextReminder(next);
            setPermission(status.display);
          }
        } catch (cause) {
          console.error("Native notification support check failed:", cause);
          if (alive) setError("Could not prepare Android notifications. Please try again.");
        } finally {
          if (alive) setLoading(false);
        }
        return;
      }

      const isSupported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      if (!isSupported) {
        if (alive) { setSupported(false); setLoading(false); }
        return;
      }

      try {
        const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
        const subscription = await registration.pushManager.getSubscription();
        if (subscription && user) await saveWebSubscription(subscription);
        if (alive) {
          setSupported(true);
          setEnabled(Boolean(subscription));
          setPermission(Notification.permission);
        }
      } catch (cause) {
        console.error("Notification support check failed:", cause);
        if (alive) setError("Could not prepare notifications. Check your browser settings and try again.");
      } finally {
        if (alive) setLoading(false);
      }
    };

    void checkSubscription();
    // Pick up a permission changed in Android settings while the app was in the background.
    const onVisible = () => { if (document.visibilityState === "visible") void checkSubscription(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { alive = false; document.removeEventListener("visibilitychange", onVisible); };
  }, [isNativeAndroid, saveWebSubscription, user]);

  const enableNative = async () => {
    if (!user) throw new Error("Sign in before enabling reminders.");
    try {
      await enableReminders(user.uid);
    } finally {
      setPermission((await LocalNotifications.checkPermissions()).display);
    }
    setNextReminder(await getNextReminder());
    setEnabled(true);
  };

  const sendTest = async () => {
    setError(null);
    try {
      if (isNativeAndroid) {
        await sendTestReminder();
      } else {
        const registration = await navigator.serviceWorker.ready;
        await registration.showNotification("Offset reminders are working", { body: "Billing reminders will look like this.", icon: "/icon.png" });
      }
      setTestSent(true);
    } catch (cause) {
      setError(`Could not send a test: ${cause instanceof Error ? cause.message : String(cause)}`);
    }
  };

  const enable = async () => {
    if (!isNativeAndroid && !vapidPublicKey) {
      setError("Notifications are not configured yet.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      if (isNativeAndroid) {
        await enableNative();
        return;
      }
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey!),
      });
      await saveWebSubscription(subscription);
      setEnabled(true);
      setPermission(Notification.permission);
    } catch (cause) {
      console.error("Notification subscription failed:", cause);
      const denied = isNativeAndroid
        ? (await LocalNotifications.checkPermissions()).display === "denied"
        : Notification.permission === "denied";
      if (!isNativeAndroid) setPermission(Notification.permission);
      setError(denied
        ? "Notifications are blocked in device settings."
        : `Could not enable notifications: ${cause instanceof Error ? cause.message : String(cause)}`);
    } finally {
      setLoading(false);
    }
  };

  const disable = async () => {
    setLoading(true);
    setError(null);
    try {
      if (isNativeAndroid) {
        if (user) await disableReminders(user.uid);
        setNextReminder(null);
      } else {
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();
        if (subscription && user) {
          await deleteDoc(doc(db, "users", user.uid, "pushSubscriptions", await deviceId(subscription.endpoint)));
          await subscription.unsubscribe();
        }
      }
      setEnabled(false);
      setTestSent(false);
    } catch (cause) {
      console.error("Notification unsubscription failed:", cause);
      setError("Could not disable notifications. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const configured = isNativeAndroid || Boolean(vapidPublicKey);

  return (
    <div className="mx-auto w-full max-w-xl space-y-5">
      <BackTitle href="/settings" title="Reminders" note="Never miss a card bill." />
      <Card className="space-y-5">
        <div className="flex items-center gap-4">
          <span className={cn("grid size-14 shrink-0 place-items-center rounded-2xl", enabled ? "bg-good/15 text-good" : "bg-brand/15 text-brand")}>{enabled ? <CheckCircle2 className="size-7" /> : <Bell className="size-7" />}</span>
          <div className="min-w-0">
            <h2 className="text-xl font-bold">{enabled ? "Reminders are on" : "Reminders are off"}</h2>
            {enabled && nextReminder && <p className="text-base text-soft">Next: {nextReminder.title}, {formatDay(nextReminder.at)}</p>}
          </div>
        </div>
        <p className="text-base leading-relaxed text-soft">{isNativeAndroid ? "You get a reminder 2 days before a bill closes, 3 days before it is due, and on the due date. Without a due date, you get one 1 and 10 days after the bill." : "You get a reminder 3 days before a bill closes, then 1 and 10 days after it is ready."}</p>
        {error && <p role="alert" className="rounded-3xl bg-bad/15 p-5 text-base wrap-break-word text-bad select-text">{error}</p>}
        {!loading && !supported && <p className="rounded-3xl bg-due/15 p-5 text-base text-due">This device does not support notifications.</p>}
        {!loading && supported && !configured && <p className="rounded-3xl bg-due/15 p-5 text-base text-due">Notifications are not set up in this build.</p>}
        {!loading && permission === "denied" && <p className="rounded-3xl bg-due/15 p-5 text-base text-due">{isNativeAndroid ? "Notifications are blocked. Open Android Settings > Apps > Offset > Notifications, allow them, then come back here." : "Notifications are blocked. Allow them for this site in your browser settings, then reload."}</p>}
        {enabled && <button onClick={() => void sendTest()} disabled={loading} className={primaryButton}>Send a test</button>}
        {testSent && <p role="status" className="text-center text-base text-soft">{isNativeAndroid ? "Sent. It can take a minute. If it never arrives, allow background activity for Offset in Android's battery settings." : "Sent to this browser."}</p>}
        <button onClick={() => void (enabled ? disable() : enable())} disabled={loading || !supported || !configured || permission === "denied"} className={enabled ? quietButton : cn(primaryButton, "bg-brand")}>
          {loading ? <Loader2 aria-label="Loading" className="size-6 animate-spin" /> : enabled ? "Turn off" : "Turn on reminders"}
        </button>
      </Card>
    </div>
  );
}
