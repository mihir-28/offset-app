"use client";

import React, { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { useAuth } from "../context/auth-context";
import { Sidebar, BottomNav } from "./navigation";
import { PwaRegistration } from "./pwa-register";
import InstallToast from "./InstallToast";
import { BrandLoader } from "./brand-mark";
import { BillsProvider } from "../context/bills-context";
import { CardSetupDialog } from "./card-setup-dialog";
import { ConfirmHost } from "./confirm-dialog";
import { readAppLink } from "../lib/email-link";
import { siteConfig } from "../lib/siteConfig";
import { LocalNotifications } from "@capacitor/local-notifications";

export default function LayoutWrapper({ children }: { children: React.ReactNode }) {
  const { user, loading, cards, setAppLink } = useAuth();
  const handledLink = useRef<string | null>(null);
  const router = useRouter();
  const pathname = usePathname();
  const isPublicRoute = pathname === "/login" || pathname === "/privacy" || pathname === "/terms" || pathname === "/data-deletion";

  useEffect(() => {
    // Redirect authenticated users immediately; profile/card hydration can finish in the background.
    if (user && pathname === "/login") {
      router.replace("/");
      return;
    }

    if (!loading && !user && !isPublicRoute) {
      router.replace("/login");
    }
  }, [user, loading, pathname, router, isPublicRoute]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const shortcutPaths = new Set(["/add", "/transactions", "/statements", "/settings"]);
    const openShortcutPath = (url?: string) => {
      if (!url) return;
      const signInLink = readAppLink(url, siteConfig.url);
      if (signInLink) {
        // Android keeps returning the launch address, so each link is used only once.
        if (handledLink.current !== signInLink) {
          handledLink.current = signInLink;
          setAppLink(signInLink);
        }
        return;
      }
      try {
        const path = new URL(url).pathname;
        if (shortcutPaths.has(path) && path !== pathname) {
          router.replace(path);
        }
      } catch {
        // Ignore non-URL launch intents.
      }
    };

    let disposed = false;
    let removeListener: (() => void) | undefined;
    App.getLaunchUrl().then((launch) => openShortcutPath(launch?.url));
    App.addListener("appUrlOpen", ({ url }) => openShortcutPath(url)).then((listener) => {
      if (disposed) {
        listener.remove();
      } else {
        removeListener = () => listener.remove();
      }
    });

    return () => {
      disposed = true;
      removeListener?.();
    };
  }, [pathname, router, setAppLink]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const listener = LocalNotifications.addListener("localNotificationActionPerformed", ({ notification }) => {
      const url = notification.extra?.url;
      if (url === "/statements") router.push(url);
    });
    return () => { void listener.then((handle) => handle.remove()); };
  }, [router]);

  // Loading / Splash Screen
  if (loading) return <BrandLoader />;

  // Public pages always use a neutral shell, including for signed-in visitors.
  if (isPublicRoute) {
    return (
      <div className="flex min-h-screen flex-col bg-ink text-cream">{children}</div>
    );
  }

  if (!user) {
    return <div className="h-screen w-screen bg-[#14120F]" />;
  }

  // The purchase form is a full-screen task, so it hides the dock.
  const fullScreen = pathname === "/add";

  return (
    <BillsProvider>
    <div className="min-h-screen bg-ink text-cream">
      <Sidebar />
      <div className="lg:pl-[266px]">
        <main className={`mx-auto w-full max-w-7xl px-5 pt-6 lg:px-9 lg:pt-10 lg:pb-10 ${fullScreen ? "pb-8" : "pb-36"}`}>
          {children}
        </main>
      </div>
      {!fullScreen && <BottomNav />}

      {/* PWA Register & Toast components */}
      <PwaRegistration />
      <InstallToast />
      <ConfirmHost />
      {cards.length === 0 && <CardSetupDialog />}
    </div>
    </BillsProvider>
  );
}
